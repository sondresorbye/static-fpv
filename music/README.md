# The music
All of it is made for Static, note by note, by the programs in `tool/`. Nothing is taken from another piece and no music service was used. The owner approved the menu (draft A), the theme and the sound of the intro on 29 December 2026.

| File | What | Size |
|---|---|---|
| `menu.ogg` | The menu: 24 bars at 72, exactly 80 s, D minor with a low second. Half a second of its own end lies before it and half a second of its start after it, so the loop has no seam | 301 kB |
| `intro/*.ogg` | The opening in parts, 370 kB. Those that `INTRO` names are in the page | see below |

The rhythm in the low strings is Morse for MAGPIE. The theme is D, A, B flat, E flat, D.

## In the game
`src/music.js` has the player for the menu, the small menu sounds, and the player for the film.
- The menu music starts softly at the first key or click. Browsers do not allow it before that, and sticks do not count for them.
- It fades when a mission starts, comes back when you are in the menu again, is silent while somebody speaks on the radio, and stops when the page is hidden.
- "Music" in the settings decides how loud it is, together with "Volume". At 0 nothing is decoded.
- Wind, far guns and a drone that passes are made on the spot, so they never repeat.

## The film
`INTRO` in `src/music.js` is the list of what sounds when. The film itself is `src/story/intro.js`, and engines, motors, hits and the static on her camera are the game's own, so `line-sound` and `pickup-sound` are not used. To move something, change `at`. After a change: `SOUND=1 node test/introfilm.mjs out.wav`. `new FilmSound(G)`, `await ready()` from a click or key, then `at(seconds)` for each picture and `stop()` at the end or when it is skipped. It has no sound for the town in Ostrey, the bus, the lamp or the jeep that passes: only what was in the approved draft.
The last piece of music begins in the film and ends in the mission: its last chord is when the goggles go on.

## Making it again
`MUSIC=<folder> python3 tool/loop.py`, then `tool/film.py`. It needs numpy and ffmpeg, and in `<folder>/fx/` the seven sounds bought from ElevenLabs (guns, metal, radio, cab, column, bullets, breath; 500 credits). Those are not in git, only what is made of them is. The Ogg file of the menu is Opus, 32 kbit/s, stereo, from `loop.npy` with the half seconds round it.
The terms for sound effects from ElevenLabs in a game that is sold have not been read by anybody yet, since their pages were blocked here. Do that before a release.

Test: `python3 test/music.py`.
