"""Offline checks for the live race feed. No Codex or ElevenLabs account needed."""
import asyncio
from contextlib import asynccontextmanager
import unittest
from unittest.mock import patch

from aiohttp import ClientSession, WSServerHandshakeError
from aiohttp.test_utils import TestServer

import commentary as radio


def window(start, end, done=False):
    return {"race": {"track": "Black Spires"}, "done": done,
            "rows": [{"t": n // 2, "seq": n} for n in range(start, end + 1)]}


class RadioTest(unittest.IsolatedAsyncioTestCase):
    async def test_names_and_playback(self):
        self.assertEqual(radio.player_label("   "), "The Player")
        self.assertEqual(radio.player_label(" [ ] "), "The Player")
        self.assertEqual(radio.player_label("  Zoë   O’Neil  "), "Zoë O’Neil")
        self.assertEqual(radio.voice_line("[excited] The Player's ahead!", "Ari"), "[excited] Ari's ahead!")
        feed = radio.Feed()
        def send(end, received, left, done=False):
            feed.add(dict(window(max(1, end-8), end, done), playerName="Ari",
                          playback={"remaining": left, "received": received}))
        send(4, 0, 0)
        opening = await feed.take()
        self.assertNotIn("Ari", str(opening))
        send(8, 0, 0)
        feed.sent_clip()
        self.assertFalse(feed.ready.is_set())
        send(12, 0, 0)
        self.assertFalse(feed.ready.is_set())
        send(16, 1, 5)
        self.assertFalse(feed.ready.is_set())
        send(20, 1, 2.8)
        self.assertTrue(feed.ready.is_set())
        self.assertEqual([r["seq"] for r in (await feed.take())["rows"]], list(range(5, 21)))
        feed.sent_clip()
        send(21, 1, 4, True)
        self.assertTrue(feed.ready.is_set())

    async def test_overlap_while_busy(self):
        feed = radio.Feed()
        feed.add(window(1, 4))
        first = await feed.take()
        feed.add(window(1, 8))
        feed.add(window(1, 8))
        feed.add(window(4, 12))
        feed.add(window(1, 4))
        feed.add(window(5, 13, True))
        second = await feed.take()
        self.assertIn("race", first)
        self.assertNotIn("race", second)
        self.assertEqual([r["seq"] for r in first["rows"] + second["rows"]], list(range(1, 14)))
        self.assertTrue(second["done"])
        self.assertFalse(feed.ready.is_set())

    async def test_single_thread_and_voice_order(self):
        sessions = []
        calls = []

        class FakeCodex:
            async def script(self, update):
                calls.append(update)
                return [{"speaker": "Kinesh" if update["done"] else "David",
                         "text": "[excited] The Player!"}]

        @asynccontextmanager
        async def session():
            sessions.append(FakeCodex())
            yield sessions[-1]

        async def speech(http, speaker, text):
            self.assertEqual(text, "[excited] Ari!" if speaker == "David" else "[excited] The Player!")
            return radio.VOICES[speaker].encode()

        with patch.object(radio, "session", session), patch.object(radio, "synthesize", speech):
            async with TestServer(radio.application()) as server, ClientSession() as client:
                url = server.make_url("/commentary")
                with self.assertRaises(WSServerHandshakeError) as error:
                    await client.ws_connect(url, origin="https://elsewhere.invalid")
                self.assertEqual(error.exception.status, 403)
                for attempt in (1, 2):
                    async with client.ws_connect(url, origin=str(url.origin())) as ws:
                        for packet, expected in [(dict(window(1, 4), playerName="Ari"), b"9rR45HW0vcBmpCbkc4m9"),
                                                 (window(1, 8, True), b"URgDTjqBVr48zeu6FETI")]:
                            await ws.send_json(packet)
                            self.assertEqual(await asyncio.wait_for(ws.receive_bytes(), 3), expected)
                        await asyncio.wait_for(ws.receive(), 3)
                        self.assertTrue(ws.closed)
                    self.assertEqual(len(sessions), attempt)
                    self.assertEqual([r["seq"] for r in calls[-1]["rows"]], [5, 6, 7, 8])
                    self.assertEqual(calls[-2]["rows"][0]["seq"], 1)

    async def test_codex_protocol(self):
        class FakeProcess:
            def __init__(self):
                self.stdout = asyncio.StreamReader()
                self.stdin = self
                self.messages = []

            def write(self, data):
                self.messages.append(radio.json.loads(data))

            async def drain(self):
                pass

            def reply(self, **data):
                self.stdout.feed_data((radio.json.dumps(data) + "\n").encode())

        proc = FakeProcess()
        agent = radio.Codex(proc)
        proc.reply(id=1, result={})
        proc.reply(id=2, result={"thread": {"id": "race"}, "model": radio.MODEL})
        await agent.start()
        for turn_id in (3, 4):
            proc.reply(id=turn_id, result={"turn": {"id": turn_id}})
            proc.reply(method="item/completed", params={"threadId": "race", "turnId": turn_id,
                       "item": {"type": "agentMessage", "text": '{"lines":[]}'}})
            proc.reply(method="turn/completed", params={"threadId": "race",
                       "turn": {"id": turn_id, "status": "completed"}})
            self.assertEqual(await agent.script({"rows": [], "done": False}), [])
        turns = [m["params"] for m in proc.messages if m["method"] == "turn/start"]
        self.assertEqual(len(turns), 2)
        self.assertIn("David", turns[0]["input"][0]["text"])
        self.assertIn("Kinesh", turns[1]["input"][0]["text"])
        for turn in turns:
            self.assertEqual(turn["threadId"], "race")
            self.assertEqual(turn["model"], "gpt-6.1-terra")
            self.assertEqual(turn["serviceTier"], "priority")
            self.assertEqual(turn["effort"], "low")
            self.assertEqual(turn["outputSchema"], radio.SCRIPT)


if __name__ == "__main__":
    unittest.main()
