# Meridian feature interface

`python3 tools/pack.py` inserts the styles, scripts and eight MP3s into marked blocks in `meridian.html`. The shipped file has no runtime dependencies outside the browser. Edit the sources in this directory, then repack.

## Lifecycle

`core.js` loads first. The remaining files run in filename order in the game's script scope before `prepareFlight()`. Files use isolated closures and register systems with `F.add(id, spec)`. Only access another module through `F.modules[id]` after registration finishes. The separate cinematic tour skips feature boot.

- `init(saved)` restores this system's part of the checkpoint. Handle missing data from older games. `state()` returns JSON-safe progress. Keep transient scene objects and references to other systems out of it.
- `F.save()` checkpoints the world, cargo, wallet and systems together. Trade and touchdown save after their callbacks. Flight checkpoints resume at rest above terrain, with the old target and no active guidance. `F.log(title, detail, id)` adds a plain-text entry to the captain's log.
- `tick(dt)` follows simulation and telemetry. `camera(dt)` runs after head movement. `draw(dt)` positions objects relative to the eye. `light()` updates lighting before rendering. During story playback the simulation pauses, but world drawing continues from the shot camera.
- `hud(ctx, scale)` draws overlays. `F.modules.objectives.bounds` gives the bottom and right edges of the navigation panel in CSS pixels. `hidePort()` can hide the base berth marker while guiding the pilot locally.
- `key(code)` returns true to consume a gameplay key. `prompt()` can return a contextual tuple such as `['E','SEARCH','KeyE',amber]`. `F.first` stops on the first truthy answer. `F.call` broadcasts. `F.veto` stops on an explicit false from `canWalk(x,z)` or `allowLanding(site)`.
- `launch(port)`, `touchdown(port)` and `transaction(port,good,buy,quantity,total)` update progress from gameplay.

## Operations and dialogue

Give dashboard modules a `title`, `subtitle`, `summary()` and `html()`. Register the tile in `core.js`. `F.open()` opens Operations and `F.open(id)` opens or refreshes a page. Use `F.btn(id, command, label, active, disabled)` for controls. The module receives the command in `action(command)`. Escape dynamic content with `F.esc(value)` before interpolating HTML.

`F.say(name, text, kind, emotion)` queues a subtitle and character tones. Kinds are `pip`, `crew` and `radio`. Emotions are `calm`, `curious`, `worried`, `happy` and `urgent`. Urgent lines interrupt earlier dialogue. `F.pulse(dt)` advances the text and sound while menus are open. `F.dismiss()` clears the queue. `F.getLine()` and `F.speaking(kind)` support character animation.

`selectMode()` waits for Play or Continue before shader warmup. The seed picker launches with `?play=1` to skip this choice once. The initial system is `defaultSeed` unless a URL, selected world or existing save specifies another. The tour always uses `cinematicSeed` in its own frame. `startFlight()` calls `story.begin()` after preflight on a new world. A restored checkpoint retains its original story progress.

`F.modules.cinematics.play(id, onDone, shot = 0)` borrows the live camera while the flight simulation stays paused. The director uses the local world, equipment, player and Pip. Both a skip and the natural end release temporary objects and restore the camera before invoking the callback. Scenes 1–12 introduce chapters, 13 is the epilogue, 14–16 follow orbital encounters and 17–18 follow planetary expeditions. The story saves choices and progress before playback. Replays bypass reward logic.

- `story.caller()` returns the pending caller’s name, role and subject when Enter can answer. `calls.display()` shows the invitation independently of mission focus and optional tips. The button dispatches the same command as the keyboard.
- `score.play(event)` requests a one-shot cue. Use `score.arrive(from, to)` for a completed transit. The director owns `score.scene(id)` and `score.endScene()`. The frame loop runs `score.update()` during menus and scenes as well as gameplay. Only the list of visited planets is saved. See [the listening notes](SCORE.md).

## Preview and capture

The `chapter` and `scene` query parameters activate `developer.checkpoint()` during feature boot. It constructs a temporary history using the ordinary save schemas. Keep prerequisites in sync when changing a chapter. The game skips normal checkpoint loading and saving during previews.

With `?capture=1`, boot waits for `MeridianCapture.setup(plan)`. The capture runner and live game both call `advanceFrame(dt)`. Use simulation time or the supplied delta for gameplay, and `MeridianCapture.elapsed` for video time across scenes. `score.ready()` lets offline recording wait for a new cue to decode before rendering the next audio block. See the [shot format](../tools/CAPTURE.md).

Grand Prix replays use a separate path. The recorder samples in simulation time after the grid resolves its positions. A capture page reads a versioned file via `plan.replay.data`. For output frame `i`, `replay.js` reads time `from + i * rate / fps`, restores the recorded transforms, drive and timing, then draws the world and optionally the race HUD. The race controller and AI never advance during playback. Keep sample positions as double-precision world coordinates until the camera origin has been subtracted. Version the file before changing the layout. Exercise export, cuts and playback with `node tools/replay-test.cjs`.

## Navigation and objectives

- Register an activity in `assignments.js` and return `{title, goal, step, ready, matches}` from its `assignment()` while active. Set `matches` when the plotted target serves that step. Keep `step` stable across timer and distance changes. Add the short explanation and any story connection in `objectives.js`.
- `objectives.read()` combines the current `story.brief()` and side assignments. The mission in focus is independent of the plotted destination. The HUD, Operations and star map use this data. Save the mission and route source IDs, leaving the labels and distances to be recalculated.
- `coolant.transaction()` tracks the source of a loose coolant tank during chapter one. The receiver must be a different ground broker. A completed sale in an older save still counts. `coolant.nextPort()` supplies the current pickup or delivery location to the story, tips and HUD.

## Field interactions

- `command` routes Tab to mission focus, Enter to the story, I to an available orbital encounter and / to contextual help before module key handlers run. A held instrument uses `equipment.use()` for G or a captured primary click. A free mouse click captures pointer lock first. The active Choir instrument takes over number keys while listening.
- `equipment.held()` returns zero when stowed or hidden. The handheld scanner uses `expeditions.readout()` for nearby story evidence and otherwise uses `survey.readout()`. A successful evidence scan checkpoints the next reading. Discovered sites keep their geometry and collision when the story is paused or complete.
- `pois()` returns nearby objects with a stable `id`, a world-space `point`, a `kind` and a short `label`. `F.pois()` adds crew and cargo points, filters by distance and sorts them for Pip. Use world coordinates independent of the camera or mesh lifetime.
- `tips.context()` selects a single relevant instruction. Use a distinct stable ID per lesson. The tip clock runs on simulation time and seen IDs are stored per world. Manual recall works when automatic tips are off.
- `recall.press()` and `recall.release()` handle T outside the pilot seat. The on-screen button uses pointer capture. `recall.frame(dt)` checks the hold against real time, then moves the player during blackout. EVA transfers use the standard boarding path for salvage rewards.

## World and economy

- Use `F.rng(id)` to derive a deterministic random stream from the world seed. `F.point()` gives the player's absolute location.
- `F.travel(id, planet, point, label)` plots a waypoint at an absolute world position. Use `F.tracking(id)`, `F.clearTarget(id)` and `F.mark(id, point, label, color)` to manage guidance. Call `route(port, remainingStops, ownerId)` for a mission route or `route(port)` for manual navigation.
- `hold()` includes the space cost of fitted modules. `cargo.length` counts all occupied slots. `count(good)` excludes sealed cargo. Call `F.cargo()` after manifest changes to rebuild physical racks. Use the markets module's `limit`, `total`, `afford`, `bid` and `trade` methods for variable quotes and stock.
