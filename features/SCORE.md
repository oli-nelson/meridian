# Meridian listening notes

On the first trip to Vela Mill, listen for a low swell under the drive. The strings gather speed as you reach the beacon. Start descending and the horn in Cosmic Loneliness comes up under the strings. On a longer trip to another planet, the horn can start at the surface beacon itself. Crossing the atmosphere then carries the same recording forward.

## Racing

[Hyperdrive Grand Prix](../music/Hyperdrive_Grand_Prix_2026-12-22T213359.mp3) plays during races and time trials. The grid opens at 33.123 seconds in the recording. Listen for the percussion building for ten beats before the first red light. The three lights each last two beats at 145 BPM, so the kick and the orchestral swell at 39.744 seconds land on **GO**. A flying start in a local time trial uses just one beat of pickup.

The driving section runs for 44 bars, from 39.731 to 112.559 seconds. The final drum phrase leads straight back into the kick, skipping the outro and the grid buildup. A 50 ms crossfade in the decoded stereo buffer smooths the join. The original recording measures −11.1 LUFS, with a playback gain of 0.61 before the music mix.

Opening a menu holds the beat. Finishing or withdrawing releases the race music, and the regular score returns. The Music switch in Settings applies to both. For an offline take use `"score": true` to capture the count-in and loop.

## The seven travel and story recordings

Each [original MP3](../music/) is about 30 seconds long. The table gives the measured loudness of the whole recording and the point where [score.js](score.js) starts playback. The music runs for 23–28 seconds before the end of the recorded tail. The next passage can overlap the last 3.2 seconds.

| Recording | Integrated LUFS | Start | Listen for |
| --- | ---: | ---: | --- |
| Stellar Horizon | −18.3 | 4.65 s | A soft swell builds into brass over the opening harbour shot, station arrivals and first steps on a planet. |
| Cosmic Threshold | −16.3 | 1.65 s | The drive engages under a rising chord. The first low impact comes about four seconds later and the rapid strings follow. This theme returns at the final crossing. |
| Cosmic Loneliness | −13.7 | 0.18 s | A low horn rises, recedes and builds again into a rush of air on descent. It also accompanies the lost sky in the archive. |
| Empty Orbit | −20.6 | 1.15 s | Bass and a distant high tone draw together during long crossings, spacewalks and the search for the convoy. |
| Signal Decay | −13.5 | 2.45 s | The rescue call starts with a distant wavering signal. The pulse follows about ten seconds later. |
| Echoes of Orbit | −16.9 | 0 s | Two widely spaced piano notes introduce the missing pilot. The fuller sound follows when the crew finds a keepsake or Pip admits a fear. |
| Stellar Solitude | −13.7 | 0.20 s | A soft rise and a pause lead into piano after a successful rescue, a reply from home and the reunion. |

## Following a conversation

The opening moves from harbour brass to piano as the crew learns about the missing pilot. Each scene has its own sequence. A scene that opens with the current recording keeps the playhead. Longer conversations crossfade to the next passage. When the scene closes the music fades over 2.4 seconds. Saving the grid brings back the brass. A blackout leaves the drone behind. Restoring power before the next call changes that call’s opening.

The score follows audio time while flight time is frozen. Pausing a scene or opening a menu holds the current phrase. When character chatter is audible, the music dips slightly around 1.1 kHz to leave room for the character tones. Muting chatter leaves the score at its regular level. Ship announcements get a little more room. Music, sound effects, ship voice and character tone level keep their separate controls.

## Between events

Routine events such as signing a contract, leaving the ship or finding an archive can start music when the score is quiet. They never interrupt the current track or queue up for later. Major flight events can change the music after the first 14 seconds of a passage. Starting the same theme again leaves it playing. Long jumps have a quieter middle passage if there are more than nine seconds of travel left.

Between events the next passage depends on whether you are in orbit, aboard a station, on a planet or in a suit. The last three recordings sit out. A break between exploration passages leaves room for wind, footfalls and engines.

Run `node tools/score-test.cjs` to check the timing with a simulated audio clock. The browser test in `tools/flight-test.cjs` checks the embedded recordings.
