# Meridian rendering handoff

## Extended film review · 28 December 2026

[Play the updated game](meridian.html) · [Compare all 16 marks](captures/terrain-next/extended-review.html#compare) · [Watch the Firth pan](captures/terrain-next/extended/relief/firth.mp4) · [Read the measurements and limitations](captures/terrain-next/extended/README.md)

Build `ecded2ecc10e0933a3c287de8f3fb22b7463838c90d75b4025665493a220c592` passed [all 11 terrain criteria](captures/terrain-next/extended/relief/verdict.json) in [verified run_4e0e5a16e0c6ddd5eda2feff7e0946b3](captures/terrain-next/extended/relief/verified.json). The two judged stills are separate from the motion review.

Eight of the reported effects disappeared in the sampled views and eight improved. The camera comparison covers 92 matched frames across 14 shots. The 60-frame Firth pan shows a 53% reduction in abrupt brightness changes on the far shore. Some shimmer, flat leaf clusters, grass transitions, regular outcrops and angular edges remain. The original film is unchanged.

**The 16 ms target remains open.** Four of 1,140 measured frames exceeded it across two stationary views, two walks and Birch at 25–37 seconds. These numbers cover a shorter interval than the previous full tour.

In Play Game, open [**H → Developer tools**](captures/terrain-next/extended/relief/checks/developer.png) to select weather and the local hour. The controls apply to the current planet for the life of the tab. Selecting an hour positions the sun relative to the pilot at that moment. **Reset** clears both overrides on the current planet. The mission clock and checkpoint are unchanged.

## Earlier ridge and performance work

The [earlier build](captures/terrain-next/patches/meridian.html) is `9731216214a3fd185cc31c5c7d1262b4ce400d77653bcde7e193a502258d7cfb`. Its [report](captures/terrain-next/patches/README.md) keeps the 1080p timings, frame hashes and review together.

### Black patches on the Ferrum ridge

The [reported camera path](captures/terrain-next/patches/05h-amphitheatre.json) exposed a lighting error. When a filtered normal came from the other side of a steep ridge, the shader could flip the triangle normal into the ground. It now uses the direction away from the centre of the planet. The test detected [11,844 inward-facing pixels before](captures/terrain-next/patches/before.log) and [zero after](captures/terrain-next/patches/motion.log) at 768 × 432. The [fixed view](captures/terrain-next/patches/views/05h-amphitheatre-4-1920-150-play.png) also passed the camera and WebGL checks at 2880 × 1620.

Reproduce the view independently of the film with the [amphitheatre shot](tools/shots/amphitheatre.json).

```sh
node tools/capture.cjs tools/shots/amphitheatre.json captures/next-amphitheatre --stills 95
```

### Rendering changes

The [first review](captures/terrain-next/release/README.md) found that small crowns looked flat and the valley lost relief. The [second revision](captures/terrain-next/f/README.md) resolves branches on smaller crowns, embeds projecting rock shelves more deeply in the slope and preserves more shadow detail across hills. Shortening the lighting transition at altitude removed the full redraws at 27.13 and 129.12 s in the instrumented approaches.

An [experimental height change](captures/terrain-next/i/README.md) disturbed landings and caused a race reset on Slate Narrows. The playable build retains version 5 heights, the original summit pose and all existing race routes. The lighting map gives more depth to the banks and tributaries. Regional trees now follow moisture gradients in both the visible and shadow passes.

The active renderer shares complete cloud columns and clips partial rays at the actual surface. It draws a scissored shoreline reflection, warms up the shadow and terrain targets during preflight and fills the ground chart ahead of descent. Grass cells retain their height samples and random sequence across four updates. The [motion test](tools/terrain-motion-test.cjs) covers interrupted descent, a walk and sprint, shadow continuity and the final warp. The [mission test](tools/mission-test.cjs) also checks legacy flight and surface saves.

The [previous canopy](captures/terrain-next/j/README.md) lost volume in the shade. The [updated vista](captures/terrain-next/n/vista/000090.png) uses normals derived from the depth of leaf clusters. The renderer keeps dense foliage in the centre of each crown as the individual branches appear. Below 12 pixels, it skips the branch geometry entirely.

The [previous build](captures/terrain-next/m/README.md) passed 9 of 11 visual criteria. The review flagged streaks across the right slope. Steep banks now project vegetation in three dimensions and fine debris follows the rock face. The water shader also uses the sky outside the actual mirror. That removes the dark strip in the [open sea](captures/terrain-next/n/views/shore1920-19.jpg) while keeping [reflected trees](captures/terrain-next/n/views/shore1920-20.jpg) when facing land.

### Checks for the earlier ridge fix

**Visual quality passed all 11 criteria after the ridge fix.** Judge accepted the [ground](captures/terrain-next/patches/ground/000090.png) and [vista](captures/terrain-next/patches/vista/000090.png) frames in [run_c1bb19779f74a79c94bc56c3bde1bb8b](captures/terrain-next/patches/verdict.json) under the [terrain-quality policy](captures/terrain-next/patches/policy.json). [Verification](captures/terrain-next/patches/verified.json) found no mismatches. The [previous build](captures/terrain-next/n/README.md) retains its own verdict and paired tour traces.

The [gameplay](captures/terrain-next/patches/gameplay.log), [capture](captures/terrain-next/patches/capture.log), [motion](captures/terrain-next/patches/motion.log) and [preview](captures/terrain-next/patches/preview.log) suites passed. Slate Narrows completed all 150 gates. The final warp kept Rhea in frame with a 2.85° minimum margin.

The [Kestia cockpit](captures/terrain-next/patches/checks/kestia.jpg) shows the lit planet in Play Game at 42,832 m. All 29 sampled views, including the low shoreline reversals at three aspect ratios, returned zero WebGL errors.

**The 16 ms target remains open.** On the [full 1080p tour](captures/terrain-next/patches/full.json), 6,187 of 10,740 frames exceeded 16 ms after warm-up. The median was 19.3 ms, p95 was 56.1 ms and the peak was 94 ms. Camera updates and draw submission peaked at 7.4 ms before GPU readback. The [Birch approach from 25 to 37 s](captures/terrain-next/patches/birch.json) missed on 524 of 660 frames, versus 541 in the earlier handoff. A separate video render was running during testing. The [timing breakdown](captures/terrain-next/patches/README.md#where-the-time-went) shows why a run on an idle machine is still needed to evaluate standalone performance.

## Earlier handoff

The notes and commands below describe the previous build. The prototype patch is now integrated with changes. Do not apply it again.

Paused on 28 December 2026 at Oli’s request. Resume from [meridian.html](meridian.html). The HTML copies under `captures/terrain-motion/preview` and `tour-preview` are earlier builds. The latter predates the final camera correction.

### Previous playable build

The [build used for the one-minute film](captures/terrain-motion/experiments/playable.html) has SHA-256 `3c3a793784ea28ff6a88440b29cb3c9691e9730ad03411ec5c00f1e6b34a1f7d`.

- The regular **Play Game** path works. [Live Kestia at 42,832 m](captures/terrain-motion/experiments/liveFilm.png) shows the lit planet with capture mode off, a 1920 × 1080 drawing buffer and no WebGL errors. Use the same approach when checking the original black-planet report.
- Terrain ledges and their shadows now share a planet-fixed profile. CPU ground queries follow the same surface. Terrain version 5 refits old landings. The adjusted summit shot starts above ground. Detail transitions, grass coverage, terrain streaming and shadow handoffs have been revised.
- The Earth-like tour now visits Birch Clinic and Oriel Depot on Rhea. The [last warp exit](captures/terrain-motion/Rhea-arrival.mp4) keeps the planet in shot. The camera test samples the full 180 seconds and checks the exit around 122–128 seconds. Closest angular margin in the tested interval was 2.85°. Check the route again after changing any landing or spline.
- The only change after the C1 motion build was to warm up the actual shoreline reflection materials during preflight. This removed a roughly 2.1 s first-use stall in the test at 29.55 s. Experimental cloud and water shortcuts are saved separately below.

### What passed

[Judge accepted the two archived Ferrum frames from v08](captures/terrain-relief/README.md) under the stricter `terrain-quality` policy. The [run history](captures/terrain-relief/runs.json) and [verdict](captures/terrain-relief/v08/verdict.json) record 11/11 for `run_ce9a33bb3589382d8d88f617815a443a`. The reviewed HTML hash starts with `fa2c92e5d68e`. All 1,380 warmed frames in that benchmark were within 16 ms, with a maximum of 15.8 ms. Judge assessed the images. Frame timing was measured independently.

Subsequent movement fixes changed the HTML. The archived film build has **no new Judge verdict**. The C1 ground, walk and flyover [profile](captures/terrain-motion/experiments/stationaryC1.json) sampled 1,361 frames and peaked at 15.1 ms. The motion test measured zero centimetres of change at the sampled vista handoffs, at most 0.7 mm movement of tracked grass tips with time held fixed, and at least 99% shadow history during the three measured swaps. These checks cover selected views on an Apple M4 Pro using Chromium and ANGLE Metal.

### Original work list in priority order

1. **Bring the live tour within 16 ms.** The [current 1080p run](captures/terrain-motion/experiments/checkMainroot25-37.json) covers 25–37 s. After excluding 60 warm-up frames, 541 of 660 exceeded the target. Median 18.2 ms, p95 30.5 ms, peak 48.0 ms. Concentrate on the cloud crossings around 27–29 s and 130 s, the lake reflection near Birch, and the low approaches. Check normal gameplay and the actual cinematic route alongside isolated capture timings. Avoid hiding stalls behind a lower resolution.
2. **Evaluate the prototypes before integrating them.** [shore-cloud.patch](captures/terrain-motion/experiments/shore-cloud.patch) is a diff against the playable HTML, kept outside the game. It shares complete cloud columns in a 768 × 432 optical atlas, retains full-resolution terrain intersections, tests the visible water footprint, and uses a cheaper 640 px reflection with mirrored cover culling. Compare horizon detail, seams inside clouds, changing aspect ratios, view reversals, reflected trees and thin inlets, especially at 49.5–51 s. Check water from both sides of the shore and at low height. The [Birch prototype](captures/terrain-motion/experiments/livecoast225-40.json) still missed 50 of 840 frames with p95 16.3 ms and peak 22.4 ms. The [cloud-only Oriel run](captures/terrain-motion/experiments/livecloud2125-162.json) had p95 16.5 ms and peak 21.7 ms.
3. **Spread the remaining spikes over more frames.** A first `paintGround` pass takes about 7–8 ms as altitude falls below 2,150 m around 28.80 s and 132.13 s. Try prefetching the 2,048² ground chart in scissored strips starting at 3,800 m, publishing only a complete chart. Test splitting the 1,024 small cover candidates per cell across four updates while preserving the 17 × 17 height stencil, deterministic seed and partial rebase cursor. Profile simultaneous fringe and close cover streaming near 94 m above ground.
4. **Inspect motion beyond the measured routes.** Check ridge silhouettes and shadow detail during fast banking, hovering, reverse passes and descent. Walk through grass at several speeds with wind enabled and inspect shadows near the edges of the close and distant caches. Visit Birch and Oriel at ground level and from orbit. Check trees around the outposts, landing clearance, old saves and non-temperate planets. Keep the final warp aimed at Rhea. Recheck the Kestia cockpit after any shader change.
5. **When work resumes**, rerun gameplay, capture, motion and timing tests. Obtain a fresh ground/vista verdict on the exact build intended for release under the then-current policy. Keep the old evidence intact. Retain the new frame hashes, hardware and timing ranges together.

### Earlier reproduction commands

Run from the project root, one GPU job at a time. Use new names for subsequent tour traces.

```sh
python3 tools/pack.py --check
node tools/terrain-motion-test.cjs
node tools/shot-preview-test.cjs
npm test --prefix tools
npm run test:capture --prefix tools
node tools/terrain-bench.cjs both 120
node tools/terrain-bench.cjs both 180 --walk
node tools/terrain-bench.cjs fly
node tools/terrain-bench.cjs kestia 180
node captures/terrain-motion/experiments/liveBench.cjs birchNext 25-40 meridian.html 1920
node captures/terrain-motion/experiments/liveBench.cjs orielNext 125-162 meridian.html 1920
git apply --check captures/terrain-motion/experiments/shore-cloud.patch
```

The live harness enters ordinary cinematic mode, waits for preflight, drives the route at fixed 1/60 s steps and synchronizes using GPU readback. Each log row records tour time, total ms, CPU ms, update ms, bake ms, altitude, ground clearance, distance travelled, shadow passes and reflection weight. Summary statistics are median, p95, maximum and count over 16 ms. They exclude the first second, file encoding and display sync. The final patch command only checks applicability.
