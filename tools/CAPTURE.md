# Recording Meridian

The runner opens a temporary Chromium profile on the packed game and advances one simulation step per frame. An expensive terrain frame can take as long as it needs. Wall-clock rendering speed does not set the video's playback speed. A capture does not use or change the player's saves.

## Preview a shot in the browser

Open **H → Developer tools → Shots**. Each view opens a silent preview in a separate tab. The four biome pairs are embedded in `meridian.html` and work offline in world `B-1A002956`. Run `python3 tools/pack.py` after editing their plans.

| Planet | Ground | Vista |
|---|---|---|
| Ferrum | [Forest floor](../meridian.html?shot=forest-ground) | [Wooded hills](../meridian.html?shot=forest-vista) |
| Iona | [Jungle plants](../meridian.html?shot=jungle-ground) | [Canopy valley](../meridian.html?shot=jungle-vista) |
| Maia | [Drifts](../meridian.html?shot=snow-ground) | [Snowfields](../meridian.html?shot=snow-vista) |
| Selene | [Waterline](../meridian.html?shot=swamp-ground) | [Wetlands](../meridian.html?shot=swamp-vista) |

The original **Vista**, **Ground** and **Summit** plans are external. If you opened `meridian.html` directly, select the matching file from `tools/shots/` when prompted. Restarting one of these local file previews asks for the file again.

For automatic loading, serve the repository root with `python3 -m http.server 8000 --bind 127.0.0.1` and open [Vista](http://127.0.0.1:8000/meridian.html?shot=vista), [Ground](http://127.0.0.1:8000/meridian.html?shot=ground) or [Summit](http://127.0.0.1:8000/meridian.html?shot=summit). Reload to pick up JSON edits without repacking. These shots use world `1A002956`. If you change the world in a plan, supply the matching `&world=...` in the URL.

- **Space** pauses or resumes. **→** advances one frame and pauses. The last frame stays on screen. Add `&frame=90` to run up to frame 90 and pause there.
- **H** hides or restores the controls. The view fits the shot's aspect ratio inside the browser window.
- **Explore** releases the scripted camera at the current position. Walk with **WASD**, hold **Shift** to run, and drag or use the arrow keys to look around. **Restart** reloads the original shot.

Run `node tools/shot-preview-test.cjs` to exercise browser playback. Use the capture runner below for still files, audio, replay plans and video export.

## Run a shot

Use Python 3 for packing, Node 20+, Chromium with WebGL 2, and FFmpeg with libx264 and ffprobe on PATH. Install the browser driver locally with `npm ci --prefix tools`. Set `CHROMIUM_PATH` to an installed Chrome or Chromium executable. The runner also checks the Playwright browser cache and standard macOS Chrome path.

From the repository root, use a fresh path for each output.

```sh
python3 tools/pack.py --check
node tools/capture.cjs tools/shots/scene.json --list
node tools/capture.cjs tools/shots/scene.json captures/scene-preview --stills 0,45,179
node tools/capture.cjs tools/shots/summit.json captures/summit.mp4
```

Run `npm run test:capture --prefix tools` to check the encoder, a scored cutscene, mission 12 and the summit walk in a temporary directory.

For ordinary plans, `--list` prints the 18 scenes, their chapter and shot counts, then planets and ports for the selected world. For a [Grand Prix replay](#film-a-grand-prix-replay), it prints the recorded timeline. Stills simulate through the last requested frame, writing numbered images and `frames.json`. Set `log` to true for a similar MP4 sidecar. Entry `log[i]` records the state after rendering index i. Its `frame` is the number of steps completed. Use `elapsed` for video seconds. The flight clock `time` pauses during cutscenes. Inspect `mode`, `shot`, `score`, `weather`, `eye` and `site` when revising a take.

## Check the terrain views

The [ground](shots/ground.json) and [vista](shots/vista.json) plans place a walker at two locations on Ferrum. Both use a native 1920×1080 framebuffer with the HUD hidden. Record frame 90 after the nearby terrain and vegetation have streamed in.

```sh
node tools/capture.cjs tools/shots/ground.json captures/ground --stills 90
node tools/capture.cjs tools/shots/vista.json captures/vista --stills 90
node tools/terrain-bench.cjs
node tools/terrain-bench.cjs --walk
node tools/terrain-bench.cjs fly
node tools/terrain-motion-test.cjs
```

For timing, close other GPU-intensive tasks. The benchmark runs the same plans on hardware WebGL 2, warms up for 60 frames and measures 120 consecutive game steps per view. A one-pixel readback waits for the GPU after each rendered frame. The times in milliseconds include simulation, rendering, post-processing and synchronization. They exclude loading, display refresh waits and PNG encoding. The 60 fps setting controls the simulation step.

Use `--walk` to test 180 moving frames after warm-up. The walker holds W and turns through 18 degrees with camera motion enabled. The benchmark checks that the walker moves and reports the horizontal displacement in metres.

The [Ferrum flyover](shots/fly.json) holds the camera for 86 warm-up frames, then runs a 5.56 km dolly move across the valley in 461 frames. Use `fly` to time that route with no file encoding. It exercises terrain streaming at about 720 m/s. The player stays at the vista. For a cockpit test use the Kestia plan below.

`terrain-motion-test.cjs` checks the final warp approach at 60 Hz, samples blade heights while holding the wind fixed, checks that the previous shadow map tracks the same world point during a walk and measures changes to the terrain mesh across lighting updates. It runs in an isolated browser. These checks are independent of frame timings.

The [Kestia approach](shots/kestia.json) starts in the cockpit at 43 km above Haze Works, before the first landing. Check frame 0 for visible terrain below the bright horizon and frame 60 for the settled cockpit view. Run `node tools/capture.cjs tools/shots/kestia.json captures/kestia --stills 0,60` to capture both. Use `node tools/terrain-bench.cjs kestia` to time this view in flight.

Each JSON line reports the browser, GPU, actual dimensions, mean, median, 95th percentile, maximum, count at or above 16 ms and the time for frame 90 when sampled. The process exits unsuccessfully if a sampled frame takes 16 ms or more, the rendering context fails, or the view or resolution is wrong. Supply `both`, `ground` or `vista` followed by a sample count of at least 31 to change the run, for example `node tools/terrain-bench.cjs both 240`.

### Save timed game frames

```sh
node tools/terrain-bench.cjs all 31 --save captures/biome-check
```

Use a new directory. `all` covers the two original Ferrum views and the eight atlas views. Select a single pair with `forest`, `jungle`, `snow` or `swamp`, or specify one shot such as `jungle-ground`. The forest floor and both swamp shots use fixed cameras. **Explore** starts on the surface beneath the camera. Use `--walk` with the other five atlas views or the original walking plans.

With `--save`, the sample window ends at the plan's last frame and leaves at least 60 frames for warm-up. The benchmark reads the actual timed draw from the canvas before advancing, then encodes a native PNG. Each JSON sidecar includes the frame number, `frameMs`, every sample in `times`, camera plan, game state, browser and GPU, and SHA-256 digests of the HTML and PNG. The last draw's time and the maximum across the window measure different things.

## Start a mission or a scene

Use **H → Developer tools** in the game to scout. Preview tabs have a staged history and no checkpoint writes. Direct links include `meridian.html?chapter=8` and `meridian.html?scene=13&ending=harbour`.

For the runner, pass a JSON file such as the [field scene](shots/scene.json). Replace `scene` and `shot` with `"chapter": 8, "skipIntro": true` to play a mission after its opening. Each mission restores required discoveries, resources and characters. Set `world` to a hex string such as `"1A040262"` for Kestia.

| Field | Meaning |
| --- | --- |
| `chapter` | 1–12, starts a playable mission. Omit for a standalone cutscene or free flight. |
| `scene`, `shot` | Scene 1–18, shot counted from 0. Scene determines the chapter and location. The game's cameras take over. |
| `ending` | For scene 13, `bridge` or `harbour`. |
| `shield` | For scene 15, `city` or `ship`. |
| `inputs` | Use `Space` for the next shot, `ArrowLeft` for the previous one, `KeyP` to pause and `Escape` to skip. Check the log to see when the scene ends. |

## Block a custom shot

Start from [summit.json](shots/summit.json). For an orbital approach, try this plan.

```json
{
  "world": "1A040262",
  "fps": 60,
  "frames": 300,
  "start": {
    "flight": { "port": 0, "position": [250, 90, 960], "lookAt": [0, 0, 0], "velocity": [0, 0, -30] },
    "target": 0,
    "orbit": true
  },
  "camera": {
    "azimuth": [[0, -45], [299, 12]],
    "elevation": [[0, 12], [299, 4]],
    "range": [[0, 2.2], [299, 1.4]]
  },
  "inputs": [{ "frame": 45, "key": "KeyW", "hold": 135 }]
}
```

Set `start.time` in simulation seconds. Choose at most one placement below. Positions are in metres, velocities in m/s. Refer to a port, planet or ship by zero-based index or exact name.

| Inside `start` | Placement |
| --- | --- |
| `port` | Dock at a port. Use `target` separately to select the destination. |
| `flight` | Supply `port`, port-local `position`, optional `lookAt` and `velocity` vectors. |
| `surface` | Supply `planet` and a direction `normal: [x,y,z]` to scout a landing. For a repeatable placement copy the logged `site` with planet-relative `offset` and rotation quaternion `[x,y,z,w]`. Keep the same world and ship. |
| `walk` | Start on foot. Local `x` and `z` default to 0 and 1.35. Set `area` to `ship` (default), `wild` at a surface site, or `deck` at a port. |
| `sun` | For ground shots, override lighting with [bearing from ship aft, altitude] in degrees. |
| `ship`, `credits`, `cargo`, `features` | Ship model, wallet, list of goods indices and optional feature checkpoint data. Use `features` only outside story presets. |

Each `inputs` entry runs before the step at its zero-based `frame`. Use a `key` like `KeyW` with optional `hold` in frames (default 1). Release happens before frame + hold. Keep holds within the take. Other entries accept `routeTo` for a port, `point` for relative mouse movement [dx,dy] on foot, or `expect` to abort if a mode like `wild` was not reached. Inputs on the same frame run in file order.

Each `camera` channel accepts increasing [frame,value] pairs with smooth interpolation. Angles are degrees. Use `yaw` and `pitch` on foot, `fov` for lens angle and `level` to blend from the hull's up vector (0) to local gravity (1) on an uneven ramp. Use `start.orbit` and `azimuth`, `elevation`, `range` (0.5–8) for an exterior chase shot. Camera keys override the corresponding manual view changes. Set `motion` to false to reduce head movement.

## Film a menu interaction

Set `hud: true`, open the panel with the normal gameplay key, then use an `inputs` entry with `button` set to the exact `data-do` value of an enabled button in that panel. The runner scrolls it into view and clicks it. The game checks stock, prices and available space. The take fails if the command is missing, disabled or outside a supported panel (`trade`, `ops`, `nav`, `yard` or `engineering`).

This example opens the broker at June Terminal and buys two tanks of coolant. In `buy 2` the number is the goods index. Each click buys one unit at the default quantity.

```json
{
  "world": "1A040262", "fps": 60, "frames": 180,
  "hud": true, "effects": true, "chatter": false, "log": true,
  "start": {"port": 0, "walk": {"area": "deck", "z": 53.7}, "credits": 4650},
  "inputs": [
    {"frame": 12, "key": "KeyE"},
    {"frame": 63, "button": "buy 2"},
    {"frame": 119, "button": "buy 2"}
  ]
}
```

With the HUD on, inspect `dialog`, the Operations `page`, `credits`, `cargo` and `capacity` in the frame log. On a click frame, `press` reports `{button, x, y, width, height}` for the target immediately before the click in viewport pixels. Use it to line up a pointer in the edit. Space clicks across separate frames to record each target. Only the last press on a frame is logged. Check the resulting wallet and cargo after each transaction.

### Search the star map

With `hud: true`, open the star map with `KeyM`. A `commodity` input changes the market selector by goods index. A `search` input focuses the search field and replaces its text. For a typing effect, supply progressively longer strings on different frames. Click a matching `locate` result, then add the stop and commit the flight plan. For example, from June Terminal in world `1A040262`, this sequence shows the price of coolant at Vela Mill.

```json
[
  {"frame": 16, "key": "KeyM"},
  {"frame": 56, "commodity": 2},
  {"frame": 95, "search": "Vel"},
  {"frame": 120, "search": "Vela Mill"},
  {"frame": 171, "button": "locate 3"},
  {"frame": 241, "button": "append"},
  {"frame": 316, "button": "commit"}
]
```

Check `focus` and `commodity` in the map log and `target` after closing it. The first frame that focuses a field reports `press.field` and its bounds. A later text change in the same field does not count as a new click.

## Picture and sound

- Set `frames` explicitly. Defaults are `width` 1920, `height` 1080 and `fps` 60. Use even dimensions and an integer rate from 10 to 120. `scale` controls internal render percentage (25–200). `grade` accepts the game's graphics settings shown in the summit plan.
- The default reads the WebGL canvas without HUD. `lossless: true` uses temporary PNGs in place of high-quality JPEGs. Both produce H.264 MP4 with Lanczos scaling and BT.709 tags. `hud: true` captures the whole viewport, including dialogue and menus. Browser UI transitions can follow wall time.
- `effects: true` renders game sounds offline in stereo at 48 kHz. Computer announcements are off.
- To balance effects under a separate recording, use `effectsGain` with increasing `[seconds, linear gain]` pairs. The recorder holds the first and last values and interpolates between them. Times run from the start of the tour for a tour excerpt, or from the start of the take otherwise. Omit this option with `score: true`, which mixes music and effects in the game.
- With effects enabled, `"chatter": false` mutes generated speech sounds for Pip, the player and NPCs. Subtitles, scene timing and other effects continue. Omit `chatter` to include speech sounds. Capture settings are independent of player preferences.
- To change chatter during a take, add `{"frame": 120, "chatter": false}` to `inputs` and use `{"frame": 240, "chatter": true}` to restore it. The change applies before that frame. `state.chatter` reports whether speech sounds are enabled. With `effects` off, they stay muted.
- Use `score: true` to record the game's musical cues and scene transitions. For a manually timed soundtrack, omit `score` and add `music` with a `track` such as `"Stellar_Horizon"`, `offset` in seconds and linear `gain`. Select a section long enough for the take from the [eight recordings](../features/SCORE.md). The encoder fades the mix at both ends and limits peaks.

For custom automation, open a fresh `meridian.html?capture=1` with matching world, chapter or scene query parameters. Inspect `MeridianCapture.scenes()` and `.atlas()`, await `.setup(plan)` once, then await `.step('png')` once per frame. Results contain `state` and base64 `data`. Use `'skip'` to simulate without reading pixels, `'screen'` to screenshot externally, or `'jpeg'` for fast frames. After all frames, `.pcm()` resolves to base64 interleaved stereo float samples when effects are enabled. Reload for each take.

## Steer through race gates

To film the Grand Prix grid at June Terminal, start from the default world with `hud` and `score` enabled. Hold Shift while opening **Z**, then use the real **Join grid** button. This nine-second take covers the buildup, count-in and launch.

```json
{
  "world": "1A040262", "frames": 540, "fps": 60,
  "hud": true, "effects": true, "score": true, "log": true,
  "start": {"orbit": true},
  "inputs": [
    {"frame": 0, "key": "ShiftLeft", "hold": 2},
    {"frame": 0, "key": "KeyZ"},
    {"frame": 1, "button": "feature races stage"},
    {"frame": 2, "key": "KeyW", "hold": 538}
  ]
}
```

The grid lasts 6.62 seconds, including 4.14 seconds of music before the first light. Check `race.countdown`, `race.phase`, `race.planet`, `race.place`, `race.resets` and `race.elapsed` in the log. The current `race.lap` and `race.gate` start at 1. The count in `race.passed` accumulates across laps. During warp, `race.stream` ranges from 0 to 1 and `race.assist` is the catch-up multiplier. Watch `race.flyby` for the gravity assist planet and `race.sling` for its strength from 0 to 1. Arrow key events steer in the tunnel. A finished race reports place, time, resets and `race.lapTimes` in seconds.

In manual flight `{"frame": 28, "stick": [-0.61, -0.28]}` holds the virtual flight stick left and up. The two components are right and down. Their combined length must be at most one. Send `[0, 0]` to centre it. The game applies its usual torque, inertia, thrust and braking. Keep the stick clear of autopilot, docking and menus. For the Swift at June Terminal, the following plan passes the first two gates.

```json
{
  "world": "1A040262", "fps": 60, "frames": 126, "hud": true, "log": true,
  "start": {"ship": 3, "features": {"races": {"staged": 0}}},
  "inputs": [
    {"frame": 0, "key": "KeyW", "hold": 126},
    {"frame": 16, "key": "ShiftLeft", "hold": 82},
    {"frame": 28, "stick": [-0.61, -0.28]},
    {"frame": 56, "stick": [-0.78, -0.31]},
    {"frame": 84, "stick": [-0.25, 0.07]}
  ]
}
```

With a race staged, inspect `race.passed` for credit, `race.penalty` for seconds lost and `race.remaining` for the vector in world metres from the ship to the next gate. That vector disappears after the last gate. Course zero requires docking to stop the clock. Check every gate in the trimmed sequence.

## Film a Grand Prix replay

Press **Z** during a Grand Prix or at the finish and choose **Download replay**. One export can supply every angle of the same race. The examples below use a recording named `race.meridian-race.json` in `captures/`, with the shot plans in the same folder. The runner resolves `replay.file` relative to the plan. It reads a local JSON file up to 128 MiB and renders in a fresh capture page.

### Scout the timeline

```sh
node tools/capture.cjs captures/race.meridian-race.json --list
node tools/capture.cjs captures/grid.json --list
node tools/capture.cjs captures/grid.json captures/grid-check --stills 0,250,398,539
node tools/capture.cjs captures/grid.json captures/grid.mp4
```

Both replay listings print JSON without launching Chrome. Check `duration`, `completed`, `truncated`, `course`, `cast`, `final` and `events`. Each event's `t` is in seconds from the opening of the grid. Use the `go` event to locate the launch. Older recordings have a shorter count-in. An export alone gives the nearest frame at 60 fps. A plan maps events to the nearest zero-based output `frame` at that shot's speed and frame rate. Events outside the shot have `frame: null`.

- Filter `events` by `lap` for a particular circuit. The `lap` event marks the line crossing and reports `lapTime` in racing seconds. Set `from` slightly before the crossing to film the lap change.
- Use `course.worlds` to match planet IDs to names. `course.warpGates` lists the cumulative gate numbers for all departures. Each `warp` event identifies its `destination` and `flyby`. The `slingshot` event marks closest approach and includes `planetName`, even when that world has no race gates. Follow it with `entry` and `pass` for a mountain run or `return` for the sprint to the station line.
- Older one-way race files still play as one lap using their original gates. On high-refresh displays, new recordings keep up to 120 regular samples per second plus extra samples at race events. The recorder stops at 72,000 samples. Use the timestamps to plan shots and check `truncated` before choosing a finish.

For a rival shot, choose one of that pilot’s `cast[].available` intervals. Each pair gives the first and last usable sample times in seconds. Keep the shot’s `take.from` and `take.last` in the same interval. If you follow one pilot while filming another, check that both are present. Rivals can disappear as they enter or leave warp.

Frame `i` samples the recording at `from + i × rate / fps`. The defaults are `from: 0` and `rate: 1`. Use a nonnegative start and a speed between 0.05 and 4. The last sample at `i = frames - 1` must fit in the recording. Keep camera keys in output frames even in slow motion. For a precise finish, set `from` to `duration - (frames - 1) × rate / fps`. The race supplies the world, ship, pilots and flight, so omit `world`, `chapter`, `scene`, `tour` and `inputs`. The only supported `start` is `{"orbit":true}` for the exterior chase camera.

### Cut three angles

**Grid launch.** Save this as `grid.json` for nine seconds of cockpit footage. To swing the chase camera around the pack, add `"start":{"orbit":true}` and key `camera.azimuth`, `elevation` and `range`. Set `hud` to false for clean footage.

```json
{
  "replay": {"file":"race.meridian-race.json"},
  "frames":540, "fps":60, "hud":true,
  "effects":true, "score":true, "log":true
}
```

**Rival tracking shot.** Use a name from `cast[].subject`. This three-second shot follows Vesper at half speed. A dolly uses the selected ship’s moving frame, with +X to starboard, +Y up and +Z aft in metres. The subject defaults to `"player"`. By default the lens tracks the same ship. Add `"lookAtSubject":"player"` inside the dolly to aim back at the player from Vesper’s frame. Leave out `start` with a dolly.

```json
{
  "replay": {"file":"race.meridian-race.json", "from":6.5, "rate":0.5},
  "frames":180, "fps":60, "log":true,
  "dolly": {
    "subject":"Vesper", "elasticity":0.22,
    "eye":[[0,[-32,8,36]],[179,[-22,5,45]]],
    "lookAt":[[0,[0,0,-4]]]
  },
  "camera":{"fov":[[0,46],[179,38]]}
}
```

**Trackside flyby.** `anchor` fixes the eye’s reference frame at a time in the original recording. A single eye key plants the camera there while the lens follows the passing ship. For a mountain flyby, replace 9.375 with a gate time after `pass` and start 0.375 seconds earlier. Keep the camera clear of terrain. Avoid crossing a reset or warp boundary in a fixed shot.

```json
{
  "replay": {"file":"race.meridian-race.json", "from":9, "rate":0.25},
  "frames":180, "fps":60, "log":true,
  "dolly": {
    "subject":"player", "anchor":9.375,
    "eye":[[0,[86,22,10]]], "lookAt":[[0,[0,0,0]]]
  },
  "camera":{"fov":[[0,38]]}
}
```

### Follow a planet from the cockpit

On a replay with no orbit or dolly, use `camera.glanceYaw` (−123° to 123°, positive left) and `camera.glancePitch` (−68° to 72°, positive up) to direct the pilot's gaze. The angles use output-frame keys. These offsets are relative to the pilot's normal view and retain seat motion. The ship and controls stay on the recording. Keep turns small for instrument shots and centre the view before the next gate. Check `viewRotation` in the frame log.

```json
{
  "replay":{"file":"race.meridian-race.json","from":74.18,"rate":1},
  "frames":198,"fps":60,"log":true,"effects":true,
  "camera":{"glanceYaw":[[0,-5],[98,-23],[197,-10]],
    "glancePitch":[[0,1],[98,4],[197,3]],"fov":[[0,57],[98,62],[197,55]]}
}
```

For a cockpit-to-exterior split in warp, pair each recorded `warp` event with the next `entry` or `return`. Count the displayed frames whose logged `replay.t` is at or after the first time and before the second. Divide the cockpit count by the total across all these intervals at a common frame rate. A gate approaching in the distance can already have a warp label before the drive engages.

### Follow a turn with an elastic camera

Use `dolly.elasticity` for chase, side and nose shots on a replay. It takes seconds of output time from 0 to 2. Try 0.18–0.30 for a chase and reduce to 0.13–0.18 for a rapid change of heading. The camera moves with the subject's position while two stages of quaternion interpolation ease the arm and its up vector through each turn. The same pilot's target offset uses this eased orientation. A separate `lookAtSubject` stays in the other pilot's frame. Animated `bank` remains under the operator's control. The filter starts aligned and resets at a marshal transfer.

The default 0 keeps a rigid mount. Reserve it for views from the hull or wing. Positive elasticity needs a moving replay subject and excludes `anchor`. Use a fixed position and pan for a stationary flyby. For real-time race edits, keep `replay.rate` at 1, use lower rates for selected details and cut out distance between shots. Verify consecutive `replay.t` values differ by at most `1 / fps`, allowing for floating-point rounding.

### Pull focus on atmospheric entry

For an optical zoom, key `camera.lens` in vertical degrees on any dolly. The range is 0.05–110°. It sets the final projection after the usual speed effects. Omit `camera.fov` when using this channel. For tight framing, estimate the vertical angle with `2 * atan(visibleHeight / (2 * distance))` in radians and convert to degrees. Check the actual angle in `log[i].fov`.

This example puts the camera about 3.18 km off the flight path. A 40° establishing view punches in to 0.395° over 32 frames, backs off slightly, then settles on the racer. Choose the anchor from your own entry event and inspect the whole move for occlusion. Keep shake well below the smallest lens angle.

```json
{
  "replay":{"file":"race.meridian-race.json","from":37.816,"rate":0.43},
  "width":1920,"height":804,"frames":199,"fps":60,"scale":125,"log":true,
  "dolly":{"anchor":38.8,"eye":[[0,[-2940,1210,50]]],
    "lookAt":[[0,[0,2,5]]],"bank":[[0,-8],[198,4]]},
  "camera":{
    "lens":[[0,40],[42,34],[53,7],[63,1.4],[74,0.395],[82,0.482],[119,0.38],[145,0.344],[198,0.52]],
    "shake":[[0,0],[55,0],[72,0.014],[93,0.002],[198,0.0008]]
  }
}
```

### Cut on a moving camera

Set `dolly.linear` to `true` for straight-line interpolation of the individual `eye`, `lookAt`, `bank` and `camera.lens` channels. Use keys at 0 and `frames - 1` to carry motion through the cut without easing to rest. Avoid extra keys unless you want to change speed or direction. This keeps the original smoothing on shake and vibration amplitudes. The default is still eased interpolation. A fixed camera can pan by keeping its anchor and one eye key, then tracking a ship or keying the target. Linear position keys do not force constant angular speed as a racer passes the lens.

For cuts that restrict camera types by flight mode, mark the actual `warp` through `entry` or `return` windows from the replay event list. Check the first and last frame of every cut against those times. If either rule applies mid-shot, split at that frame or use the stricter camera for the whole shot. Test a rigid mount in hull coordinates and verify that each fixed eye is stationary in world coordinates. An anchored eye with multiple different positions can still be moving.

When smoothing recorded AI for a broadcast, save a separate file and preserve the original times, gates, pilot data and results. Filter the rival trajectories in elapsed seconds, pin their positions at changes of gate and smooth the bank separately. Never interpolate in world coordinates across an entry or a drive transition. The warp field uses compressed offsets around the player in the local flow frame. Keep the existing visibility scale, including invisible intervals.

### Fly the cinematic tour spline over a replay

Set `dolly.tourSpline` and `dolly.lockAim` to true with a replay `anchor`. This calls the same `makeTourSpline` function as the cinematic tour. The anchor fixes the coordinate frame. The camera travels through it. The game uses timed Hermite interpolation for travel, with the harmonic mean of adjacent speeds controlling the tangents. The lens follows a separate sequence of orientations with spherical Bézier transitions. Both motions can continue right through a hard cut.

```json
{
  "replay":{"file":"race.meridian-race.json","from":0,"rate":0.1},
  "width":1920,"height":1080,"fps":60,"frames":181,"log":true,
  "dolly":{
    "anchor":0,"lockAim":true,"tourSpline":true,"linear":true,
    "eye":[[0,[-24,4,-24]],[60,[-26,6,-12]],[120,[-25,8,2]],[180,[-21,9,15]]],
    "lookAt":[[0,[1,1,-2]],[60,[1,1,-1]],[120,[0,2,1]],[180,[-1,2,3]]],
    "bank":[[0,-9],[60,-6],[120,0],[180,6]]
  },
  "camera":{"lens":[[0,40],[180,44]]}
}
```

Give `eye` and `lookAt` the same increasing output frame numbers. Use at least two pairs. Positions are metres right, up and aft from the anchor. Consecutive eye positions must differ, and each target must be separate from its eye. The renderer samples bank at those knots and interpolates orientation between them. The rounded orientation may look slightly past an intermediate target. Aim along the next stretch of track to lead a bend. With this mode `linear` controls the lens keys and the sampling of bank between authored keys. Leave out ground, elasticity, vibration, studio and lookAtSubject.

The replay clock still controls scenery, pilots and visible gates. For an empty course, frame the course ahead of the racers, check the entire view for traffic and use a separate scenic replay if needed. Review `eye` and `viewRotation` in the frame log. Check gate and terrain clearance between knots as well as at the knots. Use a single eye key with the spline disabled for a stationary camera.

### Mount a camera on the hull

For a replay, put the eye a short distance above the wing, give the eye, target and lens one key each, and omit the anchor and elasticity. A positive X offset puts the lens on the right wing. Aim at a smaller X farther forward for a slight inward angle.

On a rigid, unanchored replay dolly, set `dolly.subject` to a recorded pilot such as `Kite` or `Vesper` to mount the camera on that ship. The host now retains its recorded hull scale within 20 m of the eye. The usual close fade still applies to other racers, elastic chases, anchored cameras, studio setups and normal gameplay. A zero-scale interval in the recording is still off limits. Scout each model separately for wing and fin clearance.

| Pilot and mount | Eye | Look at | Vertical lens |
|---|---|---|---|
| Kite, roof | `[0,3.8,5.5]` | `[0,1.3,-17]` | 72° |
| Vesper, port fin | `[-6.8,2.4,4.6]` | `[-1.6,1,-9]` | 67° |
| Kestrel, nose facing aft | `[0.7,4.45,-8.4]` | `[0.1,5,14]` | 72° |
| Kestrel, underbody | `[-1,-0.5,1]` | `[-1,0.8,-25]` | 68° |

With `log:true`, subtract the host position from `eye` and apply the inverse host rotation. For a rival use the matching `replay.rivals[]` entry. The result should equal the mount offset throughout the take. For post-production lens effects, the sidecar has per-frame weather, altitude and speed for the player. Limit precipitation to low-altitude passes, use separate residue patterns per camera and composite titles last. Weather at the nearest planet alone cannot establish rain at the lens.

`camera.vibration` takes [output frame, amplitude in degrees] keys from 0 to 2 on a rigid replay dolly. The mounting point stays fixed. The camera gets a fine, repeatable angular vibration in output time, with frequencies reduced at lower frame rates. Try 0.12–0.22° for cruise, a brief 0.35° at boost and a softer decay. Use `camera.shake` for a slower trackside jolt. The cockpit already has flight vibration.

```json
{
  "replay":{"file":"race.meridian-race.json","from":71.243,"rate":1},
  "frames":149,"fps":60,"effects":true,"log":true,
  "dolly":{"eye":[[0,[7.1,3.8,11.8]]],"lookAt":[[0,[1.15,2.65,-11.5]]]},
  "camera":{"lens":[[0,61]],"vibration":[[0,0.15],[43,0.22],[57,0.37],[110,0.15],[148,0.095]]}
}
```

### Track entry from the ground

Set `dolly.ground` to true with an `anchor` during descent and a single `eye` key. The origin is the point on the nearest planet below the pilot at the anchor time. X is metres to the pilot's right and Z is metres aft in the horizontal plane. The renderer projects this offset onto the curved surface and adds Y as the camera height above the terrain or water. Choose a positive Y, usually 1.6–2 m. The pilot needs some horizontal heading at the anchor.

The tripod stays put, with the local vertical as up. The moving target still uses ship-relative `lookAt` keys. Omit `lockAim`. Start wide with ground in frame, tilt up to the racing line and tighten the lens only after the aim settles. The ground rig warms up the foliage and accounts for thinning air on steep sightlines to the hull. Check `ground.planet`, `ground.elevation`, `ground.height`, `ground.water` and the constant `eye` in the frame log. Scout several offsets to avoid trees, terrain and direct sun.

This example uses Enyo's first entry in the second Emerald Divide recording. Adapt both replay times to the actual entry in your file.

```json
{
  "replay":{"file":"race.meridian-race.json","from":97.455,"rate":0.81},
  "frames":149,"fps":60,"width":1920,"height":804,"scale":125,"log":true,
  "dolly":{"ground":true,"anchor":99.6,"eye":[[0,[-7700,1.8,4650]]],
    "lookAt":[[0,[0,-8130,920]],[10,[0,-7950,900]],[34,[0,1.65,4.2]],
      [55,[0,2.1,3.8]],[80,[0,1.5,4.7]],[148,[0,1.9,3.7]]]},
  "camera":{"lens":[[0,72],[25,64],[36,9],[44,0.65],[50,0.122],[58,0.151],[107,0.13],[148,0.158]],
    "shake":[[0,0],[34,0],[50,0.004],[63,0.0008],[148,0.0004]]}
}
```

### Light a rival in the studio

For a title sequence or a detail of the livery, choose a visible rival by name and set `dolly.studio` to `"black"` or `"pearl"`. The studio uses the actual rival meshes in an isolated scene with moving reflections. It changes the lighting and paint treatment for the portrait only. It requires a replay, a named rival, no HUD, no anchor and no second target. The regular flight audio would still follow the recording, so leave effects off for silent plates. Use the same clip length for repeatable reflection timing.

```json
{
  "replay":{"file":"race.meridian-race.json","from":0.08,"rate":0.36},
  "frames":100,"fps":60,"hud":false,"effects":false,
  "dolly":{"studio":"pearl","subject":"Kite","elasticity":0.215,
    "eye":[[0,[8,2,12]],[99,[5.3,1,13]]],"lookAt":[[0,[5.1,0,6.43]]],
    "bank":[[0,-12],[99,-5]]},
  "camera":{"lens":[[0,32],[99,26]]}
}
```

### Lock the lens at a gate

`anchor` alone lets the lens pan. To let the pack cross a stationary composition, add `dolly.lockAim: true`. Both `eye` and `lookAt` are then offsets in the anchored pilot's frame. Use a single key for each to hold the view or key the target for a manual pan. This requires an anchor and excludes `lookAtSubject`. Aim upstream from a small lateral offset so the ship rushes toward the camera. It will rapidly disappear behind the lens, so cut soon after the pass.

`camera.shake` accepts [output frame, amplitude in degrees] keys from 0 to 8 on any dolly. The same take reproduces the same pitch, yaw and roll disturbance in output time, independent of replay speed. It leaves the ship, field of view and microphone unchanged. Zero the first and last keys for clean handles. Use `camera.fov` for the zoom and inspect `viewRotation` (camera quaternion, xyzw), `eye` and `fov` in the frame log.

For example, this lens sits beside the racing line on Emerald Divide. The ship reaches the anchor on frame 30, calculated as `(109.3656 - 108.9806) × 60 / 0.77`. Adjust both times for your recording.

```json
{
  "replay":{"file":"race.meridian-race.json","from":108.9806,"rate":0.77},
  "frames":50,"fps":60,"effects":true,"log":true,
  "dolly":{"anchor":109.3656,"lockAim":true,
    "eye":[[0,[13,5,14]]],"lookAt":[[0,[0,1.8,5]]]},
  "camera":{"fov":[[0,49],[49,67]],"shake":[[0,0],[26,0],[30,2.4],[38,0.75],[49,0]]}
}
```

In the log, inspect `replay.t`, `replay.position`, `replay.rotation`, `replay.rivals` and the usual `race` telemetry. A rival with `scale` at or below 0.001 is unavailable as a camera subject at that moment. Scout in the player view first and select a span with the rival visible. `effects: true` reconstructs sound from the recorded flight. `score: true` cues the race music at `from` and plays at natural speed. For a montage with slow-motion inserts, render effects per take and lay one continuous music track under the edit.

## Check the live tour

Choose **Cinematic tour** from the main menu. On Rhea, one continuous spline passes through four biomes. At 60 fps, check the snow saddle at frame 6600, the autumn forest at 7600, the jungle at 8600 and the swamp at 9600. The closing chord is at 10500. The [listening notes](../features/SCORE.md#cinematic-tour) include the other cues.

`node tools/tour-test.cjs` opens the title-screen player, checks the embedded master, simulates uneven audio delivery at 60 and 120 Hz, exercises pause, labels and replay and returns to the game. `node tools/terrain-motion-test.cjs` checks the warps, airlock and Orchid Forge timing, time spent near each surface, flight clearance, speed through both forests, angular speed and distance travelled.

## Film a continuous crossing

A plan with `"tour": 10` starts the cinematic tour at second 10. The isolated renderer uses the same Hermite path, sky, drive, pressure doors and in-game sound effects as the live tour. The default take has a clean view and an independent soundtrack. Set `tourLabels` to true for the title cards and timed location labels. The recorder omits the transport controls, playback bar and flight instruments. The example runs from Caspian Exchange around Mira through the warp to Rhea, then across the coast to the broker at Birch.

```json
{
  "tour": 10, "frames": 2130, "fps": 60, "log": true, "effects": true,
  "camera": { "fov": [[0, 55], [935, 52], [2129, 57]] }
}
```

With `effects: true`, the offline mixer follows the same warp and atmospheric loops as the live tour. Check a sustained stretch of the jump and another over the coast separately from the launch and arrival cues.

The interval must fit inside the 180-second tour. Omit `start`, `world`, `scene`, `chapter`, `inputs`, `score` and `hud`. The tour uses its own world, `000E3842`. Log entries report the path clock in `time`, cumulative spline length in `metres`, speed in m/s and altitude in metres. Subtract the first distance for a trip counter. For custom drivers use `?capture=1&cinematic=capture` with this plan. A browser without GPU access can try `MERIDIAN_SOFTWARE=1` with a local Chromium headless shell for trusted, offline takes. Software rendering can be substantially slower.

### Render the labelled 24 fps tour

The complete crossing lasts three minutes. This plan exports 4,320 frames with the recording used by the title-screen player and the game’s spatial sound effects.

```json
{
  "tour": 0, "frames": 4320, "fps": 24, "width": 1920, "height": 1080,
  "scale": 150, "lossless": true, "tourLabels": true, "tourSamples": 16,
  "effects": true, "effectsGain": [[40, 0.32], [62, 0.88]],
  "music": {"track": "25-Emerald-Canopy-Skyward", "gain": 1.31},
  "log": true
}
```

Save this as `tour.json` and run `node tools/capture.cjs tour.json tour.mp4` from the repository root. For a shorter excerpt, set `music.offset` to the same time as `tour` and adjust `frames`.

`tourSamples` accepts 1–32 real camera samples per output frame. The default is 1. Higher values integrate light over a half-frame exposure ending on the exact cue. The first frame holds the requested starting pose. This needs floating-point colour buffers and increases render time. Labels remain sharp because the browser draws them after the exposure. With `tourLabels`, use the runner or request `screen` output and capture the browser viewport. The log records the active location in `label`.

## Follow a glider

At a port on the ground or a surface landing on a temperate planet, set `dolly.subject` to `"glider"`. The same live animal that the field scanner sees supplies the moving origin. Its heading turns with the flight path. The camera stays level as the wings flex. Negative Z is ahead of the animal. Allow at least 1.6 seconds for its appearance before the first usable frame. Frame the full 74 m wingspan at the final aspect ratio.

```json
{
  "world": "1A040262", "frames": 420, "fps": 60,
  "start": {"port": 3, "time": 27},
  "dolly": {
    "subject": "glider",
    "eye": [[0,[72,-7,-45]], [218,[32,-14,-65]], [419,[-12,-5,-92]]],
    "lookAt": [[0,[0,0,1]]]
  },
  "camera": {"fov": [[0,37],[419,32]]}
}
```

## Follow a subject or stage field work

A top-level `dolly` sets a camera independently of player movement. Supply `eye` and `lookAt` as arrays of increasing `[frame, [x, y, z]]` keys. Both are in metres relative to the ship, with +X starboard, +Y up, +Z aft. Optional `bank` takes scalar keys in degrees. Use `camera.fov` for lens changes. The dolly has no collision detection. Keep its two points separate, check walls and ceilings, and omit chase orbit, scenes and the tour. `start.sun` also works in free flight, using the initial ship frame.

```json
{
  "chapter": 3, "skipIntro": true, "frames": 300, "fps": 60,
  "start": {
    "expedition": 0, "walk": {"area": "wild", "x": 3.7, "z": -42.6},
    "sun": [48, 30]
  },
  "dolly": {
    "eye": [[0, [6.2, 3.15, -41.3]], [299, [6.62, 2.88, -45.41]]],
    "lookAt": [[0, [4, 2.53, -45.6]], [299, [4.18, 2.49, -46.3]]]
  }
}
```

Choose just one placement in `start`. The following use on-world coordinates determined by the world code. The ship lands to the rear of the activity. Walk in the negative Z direction to approach it.

| Placement | Use |
| --- | --- |
| `expedition: 0` or `1` | Chapter 3 search wreck or chapter 8 observatory with `skipIntro: true`. The ship is 62 m from the site. Leave the pilot still for a few seconds near a clue to let Pip investigate. |
| `archive: 0`, `1` or `2` | Stage a landing 49 m from an instrument. Match `start.features.mystery.step` to the index for a playable puzzle. The logged `chord` uses zero-based notes. Translate according to the inscription, then use Digit1 to Digit3. |
| `rescue: true` | Stage a located distress call 62 m from the ship in free flight. The pilot waits beside the flare, about 55 m forward of the ship. |
| `town: 0` through `3` | Stage successive construction phases at the same dry site in free flight. The ship sits 118 m from the centre. Use matching cameras to show the settlement growing. |

For multiple JSON files use `node tools/capture.cjs tools/shots captures/session --batch scene,summit`. Each name selects a JSON file in the first directory. Each shot starts in a fresh browser and writes a separate MP4 and optional log. Existing outputs are refused. The batch continues past individual failures and exits with a nonzero status if any take failed.
