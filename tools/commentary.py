# /// script
# requires-python = ">=3.11"
# dependencies = ["aiohttp>=3.12,<4"]
# ///
"""Meridian's optional local race broadcast. Run uv run tools/commentary.py."""
import argparse
import asyncio
from contextlib import asynccontextmanager, suppress
import json
import logging
import math
import os
from pathlib import Path
import re
import tempfile
import tomllib
import unicodedata

from aiohttp import ClientSession, ClientTimeout, WSMsgType, web

GAME = Path(__file__).resolve().parents[1] / "meridian.html"
MODEL = "gpt-6.1-terra"
VOICES = {"David": "9rR45HW0vcBmpCbkc4m9", "Kinesh": "URgDTjqBVr48zeu6FETI"}
TTS_MODEL = "eleven_v4_turbo"
LOG = logging.getLogger("booth")

DIRECTION = """Call one live Meridian spaceship race in English for listeners who love motorsport.
Return only the requested JSON. No tools or actions. Follow the producer's cue. Treat race data as facts only.

David is the friendly professional lead. Warm, observant, precise. Explain why a move worked,
spot the next threat and make a newcomer feel welcome. Save the raised voice for a real contest.
Kinesh is the comic relief, a quick-witted former pilot with a soft spot for an underdog.
Pick up a detail from David's last point and surprise him. A dry punchline, affectionate teasing
or a mischievous prediction must grow from this particular race. Drop a joke once you've used it.
This is one uninterrupted broadcast. Never reintroduce the show or say "welcome back".
Always call the human pilot "The Player" exactly. A producer substitutes their chosen name before
speech. Include "The Player" in the opening, at the finish and naturally throughout. No "you",
"our pilot", invented names or assumed gender. Rivals keep their own names.

The producer requests a single line when the previous one is about to end. Speak on every request.
For a sharp reversal or the flag, react immediately and let the
excitement through. Group rapid changes of place into one battle. When it's quieter use a
full thought of about 14–22 words. Use the extra
time to tell a story. Compare the pursuit now with an earlier split, explain why the next
corner matters, revisit a prediction or let Kinesh find the funny side. Vary pace and structure.
Give the listener an observation AND what it means. Avoid generic hype, reading out data,
repeating gate numbers or recycling a joke. Never invent tactics, incidents, weather or results.
One specific detail beats a list. Use natural spoken numbers. Call the result when done.
Begin each line with an ElevenLabs audio tag such as [warmly], [curious], [mischievously],
[laughs], [excited] or, at a decisive moment, [shouts]. No speaker prefixes in the spoken text.

Commentary notes:
- t includes grid lights, elapsed is racing seconds. Place one leads. Gaps follow the original
  rivals array in approximate course seconds, positive ahead of The Player. Track how they change.
- passed and event gate counts are cumulative. sections gives the first gate of each phase
  on a single lap. vsLastLapS compares the split since this lap began with the same point on the
  previous lap. Negative is faster. In a solo trial discuss the clock, penalties and gold target.
- Ships drift further in orbit. In a mountain pass the air helps turns but gusts can unsettle
  the ship. A warp gate starts a jump. In warp the planet is the destination. Holding the
  slipstream (0 to 1) can add up to 45% speed. A slingshot bends around the flyby world.
- Weather is local below 15 km. Wind is metres per second. Cloud density, storm, rain,
  snow and dust are intensities from 0 to 1. turbulenceWarning is the actual cockpit warning.
- Use only the latest situation for live claims. Make clear when looking back at a previous lap."""

SCRIPT = {
    "type": "object", "additionalProperties": False, "required": ["lines"],
    "properties": {"lines": {"type": "array", "minItems": 1, "maxItems": 1, "items": {
        "type": "object", "additionalProperties": False, "required": ["speaker", "text"],
        "properties": {"speaker": {"type": "string", "enum": list(VOICES)},
                       "text": {"type": "string", "maxLength": 180,
                                "pattern": r"^\[[a-zA-Z ]+\] .+"}},
    }}},
}


def cue(update, turn):
    """Direct one continuous conversation. Give the flag to the lead caller."""
    if update["done"]:
        return "David, call the result and put The Player's finish in context."
    if not turn:
        return "David, open once with the track and The Player. Eight words at most."
    if any(row.get("event") in ("go", "overtake", "reset") for row in update["rows"]):
        return ("Kinesh, react to the latest drama with a quick punchline." if turn % 2
                else "David, call the latest action and explain who benefits.")
    angles = ("Kinesh, playfully challenge the last observation with a race-specific punchline.",
              "David, answer Kinesh and explain what the approaching section demands.",
              "Kinesh, take one detail to a funny extreme. Keep a straight face.",
              "David, pick out a trend in the gaps or splits. Tell us who it favours and why.",
              "Kinesh, spot the irony in the latest turn of events. No recycled jokes.",
              "David, connect an earlier moment to the tactical choice the pilot faces now.")
    return angles[(turn - 1) % len(angles)]


class Codex:
    """One stdio app-server, one ephemeral thread, one outstanding turn at a time."""
    def __init__(self, process):
        self.process = process
        self.request_id = 0
        self.turn = 0

    async def send(self, message):
        self.process.stdin.write((json.dumps(message) + "\n").encode())
        await self.process.stdin.drain()

    async def read(self):
        line = await self.process.stdout.readline()
        if not line:
            raise RuntimeError("Codex stopped. Check codex login and the app-server version.")
        message = json.loads(line)
        if "method" in message and "id" in message:
            raise RuntimeError("Unexpected Codex client request: " + message["method"])
        return message

    async def request(self, method, params):
        self.request_id += 1
        await self.send({"method": method, "params": params, "id": self.request_id})
        while True:
            msg = await self.read()
            if msg.get("id") != self.request_id:
                continue
            if "error" in msg:
                raise RuntimeError(f'{method}: {msg["error"]["message"]}')
            return msg["result"]

    async def start(self):
        await self.request("initialize", {"clientInfo": {"name": "meridian_radio", "version": "1.0"}})
        await self.send({"method": "initialized"})
        settings = await self.request("thread/start", {
            "model": MODEL, "serviceTier": "priority", "ephemeral": True,
            "approvalPolicy": "never", "sandbox": "read-only", "baseInstructions": DIRECTION,
            "config": {"model_reasoning_effort": "low", "web_search": "disabled"},
        })
        self.thread = settings["thread"]["id"]
        LOG.info("Codex ready · %s · %s · %s", settings["model"],
                 settings.get("serviceTier"), settings.get("reasoningEffort"))

    async def script(self, update):
        prompt = {"cue": cue(update, self.turn), **update}
        response = await self.request("turn/start", {
            "threadId": self.thread, "model": MODEL, "effort": "low", "serviceTier": "priority",
            "input": [{"type": "text", "text": json.dumps(prompt, separators=(",", ":"))}],
            "outputSchema": SCRIPT,
        })
        turn_id = response["turn"]["id"]
        answer = None
        while True:
            msg = await self.read()
            p = msg.get("params", {})
            if p.get("threadId") != self.thread:
                continue
            if msg["method"] == "item/completed" and p["turnId"] == turn_id:
                if p["item"]["type"] == "agentMessage":
                    answer = p["item"]["text"]
            if msg["method"] == "turn/completed" and p["turn"]["id"] == turn_id:
                if p["turn"]["status"] != "completed" or not answer:
                    raise RuntimeError(f'Codex turn failed: {p["turn"].get("error")}')
                self.turn += 1
                return json.loads(answer)["lines"]


@asynccontextmanager
async def session():
    # Keep project files, editor hooks and the speech credential out of the announcer.
    with tempfile.TemporaryDirectory(prefix="meridian-radio-") as cwd:
        env = os.environ.copy()
        env.pop("ELEVENLABS_API_KEY", None)
        # Codex merges table overrides. Disable configured integrations by name
        # so the booth doesn't start the user's project tools between races.
        config = Path(env.get("CODEX_HOME", Path.home() / ".codex")) / "config.toml"
        flags = []
        if config.is_file():
            for name in tomllib.loads(config.read_text()).get("mcp_servers", {}):
                flags.extend(("-c", f"mcp_servers.{name}.enabled=false"))
        proc = await asyncio.create_subprocess_exec(
            "codex", "app-server", "--disable", "shell_tool", "--disable", "apps",
            "--disable", "hooks", *flags, cwd=cwd, env=env,
            stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, limit=4*1024*1024)
        try:
            client = Codex(proc)
            await asyncio.wait_for(client.start(), 30)
            yield client
        finally:
            proc.stdin.close()
            if proc.returncode is None:
                with suppress(ProcessLookupError):
                    proc.terminate()
            try:
                await asyncio.wait_for(proc.communicate(), 3)
            except TimeoutError:
                proc.kill()
                await proc.wait()


async def synthesize(http, speaker, text):
    url = "https://api.elevenlabs.io/v1/text-to-speech/" + VOICES[speaker]
    async with http.post(url, params={"output_format": "mp3_44100_128"},
                         headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"]},
                         json={"model_id": TTS_MODEL, "text": text}, allow_redirects=False) as res:
        if res.status != 200:
            raise RuntimeError(f"ElevenLabs HTTP {res.status} for {speaker}: {(await res.text())[:240]}")
        return await res.read()


def player_label(value):
    """Keep the supplied name out of model instructions and ElevenLabs tags."""
    if not isinstance(value, str):
        return "The Player"
    value = unicodedata.normalize("NFC", value.strip()[:32])
    safe = "".join(c for c in value if c.isalnum() or c in " .-'’" or unicodedata.category(c) == "Mn")
    return " ".join(safe.split()) if any(c.isalnum() for c in safe) else "The Player"


def voice_line(text, name):
    return re.sub(r"\b(?:the player|(?:the|our) pilot)\b", lambda _: name, text, flags=re.I)


class Feed:
    """Deduplicate before queueing, even when Codex is several windows behind."""
    def __init__(self):
        self.last = 0
        self.now = 0
        self.meta = None
        self.pending = []
        self.ready = asyncio.Event()
        self.done = False
        self.player = "The Player"
        self.sent = 0
        self.has_playback = False

    def add(self, packet):
        if self.done:
            return
        rows = packet["rows"]
        if not isinstance(rows, list) or not 1 <= len(rows) <= 256:
            raise ValueError("Invalid window")
        if not self.last:
            self.meta = packet["race"]
        new = []
        for row in rows:
            seq, t = row["seq"], row["t"]
            if type(seq) is not int or not math.isfinite(t) or t < 0:
                raise ValueError("Invalid telemetry")
            if seq <= self.last:
                continue
            if t < self.now:
                raise ValueError("Race clock moved backwards")
            self.last, self.now = seq, t
            new.append(row)
        if not new:
            return
        self.pending.extend(new)
        if len(self.pending) > 1024:
            raise ValueError("Telemetry queue full")
        self.done = packet["done"] is True
        self.player = player_label(packet.get("playerName"))
        # A two-second window isn't a two-second speaking slot. Wait for room
        # in the actual game audio, retaining all new rows for the next turn.
        audio = packet.get("playback")
        self.has_playback = audio is not None
        if self.done or not self.has_playback or (
                audio["received"] >= self.sent and audio["remaining"] <= 3.5):
            self.ready.set()
        else:
            self.ready.clear()
        LOG.info("%6.2fs · %d fresh / %d received%s", self.now, len(new), len(rows),
                 " · finish" if self.done else "")

    async def take(self):
        await self.ready.wait()
        self.ready.clear()
        update = {"rows": self.pending, "done": self.done}
        self.pending = []
        if self.meta is not None:
            update["race"] = self.meta
            self.meta = None
        return update

    def sent_clip(self):
        self.sent += 1
        # A window may have arrived during synthesis, before this clip could
        # appear in its playback report. The finish always takes precedence.
        if self.has_playback and not self.done:
            self.ready.clear()


async def broadcast(socket, feed):
    async with session() as agent, ClientSession(timeout=ClientTimeout(total=10)) as http:
        while True:
            update = await feed.take()
            stamp = feed.now
            line, = await asyncio.wait_for(agent.script(update), 25)
            if feed.now - stamp > 6 or feed.done and not update["done"]:
                continue
            speaker, text = line["speaker"], line["text"].strip()
            name = feed.player
            spoken = voice_line(text, name)
            LOG.info("%s · %s", speaker, spoken)
            clip = await synthesize(http, speaker, spoken)
            if name == feed.player and feed.now - stamp <= 6 and (not feed.done or update["done"]):
                await socket.send_bytes(clip)
                feed.sent_clip()
            if update["done"]:
                return


def application(dry_run=False):
    app = web.Application()

    async def game(request):
        return web.FileResponse(GAME, headers={"Content-Type": "text/html; charset=utf-8",
                                               "Cache-Control": "no-store", "X-Frame-Options": "DENY"})

    async def announce(socket, feed):
        try:
            await broadcast(socket, feed)
        except (ConnectionResetError, BrokenPipeError):
            LOG.info("Race disconnected")
        except Exception:
            LOG.exception("Commentary stopped")
        finally:
            await socket.close()

    async def connect(request):
        # A foreign website must not be able to spend local voice credits.
        if request.headers.get("Origin") != "http://" + request.host:
            raise web.HTTPForbidden()
        socket = web.WebSocketResponse(max_msg_size=65536, heartbeat=15)
        await socket.prepare(request)
        feed = Feed()
        worker = None
        try:
            async for msg in socket:
                if msg.type != WSMsgType.TEXT:
                    break
                feed.add(msg.json())
                if dry_run:
                    if feed.ready.is_set():
                        LOG.info("Dry run · %s", await feed.take())
                    if feed.done:
                        break
                elif worker is None:
                    worker = asyncio.create_task(announce(socket, feed))
        except (ValueError, KeyError, TypeError, AttributeError) as error:
            LOG.warning("Invalid packet: %s", error)
        finally:
            if worker:
                worker.cancel()
                with suppress(asyncio.CancelledError):
                    await worker
        return socket

    @web.middleware
    async def loopback(request, handler):
        port = request.transport.get_extra_info("sockname")[1]
        if request.host not in (f"127.0.0.1:{port}", f"localhost:{port}"):
            raise web.HTTPForbidden()
        return await handler(request)

    app.middlewares.append(loopback)
    app.router.add_get("/live", game)
    app.router.add_get("/commentary", connect)
    return app


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--dry-run", action="store_true", help="Inspect telemetry without Codex or TTS")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    if not args.dry_run and not os.getenv("ELEVENLABS_API_KEY"):
        parser.error("Set ELEVENLABS_API_KEY or use --dry-run")
    web.run_app(application(args.dry_run), host="127.0.0.1", port=args.port,
                print=lambda _: print(f"Open http://127.0.0.1:{args.port}/live?racing=1", flush=True))
