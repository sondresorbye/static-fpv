# The music
All of it is made for Static, note by note, by the programs in `tool/`. Nothing is taken from another piece and no music service was used. The owner approved the menu (draft A), the theme and the sound of the intro on 29 December 2026.

| File | What | Size |
|---|---|---|
| `menu.ogg` | The menu: 24 bars at 72, exactly 80 s, D minor with a low second. Half a second of its own end lies before it and half a second of its start after it, so the loop has no seam | 301 kB |
| `intro/*.ogg` | The intro film in parts, 370 kB. **Not in the page until the film is there** | see below |

The rhythm in the low strings is Morse for MAGPIE. The theme is D, A, B flat, E flat, D.

## In the game
`src/music.js` has the player for the menu, the small menu sounds, and the player for the film.
- The menu music starts softly at the first key or click. Browsers do not allow it before that, and sticks do not count for them.
- It fades when a mission starts, comes back when you are in the menu again, is silent while somebody speaks on the radio, and stops when the page is hidden.
- "Music" in the settings decides how loud it is, together with "Volume". At 0 nothing is decoded.
- Wind, far guns and a drone that passes are made on the spot, so they never repeat.

## The film
`INTRO` in `src/music.js` is the list of what sounds when, after `docs/intro.md`. To move something, change `at`. `new FilmSound(G)`, `await ready()` from a click or key, then `at(seconds)` for each picture and `stop()` at the end or when it is skipped. It has no sound for the town in Ostrey, the bus, the lamp or the jeep that passes: only what was in the approved draft.
At the end it runs the game's own motors (`snd.drone`) up to the speed they have in flight, so nothing changes when the player takes over. Set `carry` and `speed` if the mission starts in another way.
`INTRO=1 OUT=/tmp/film node build.mjs` builds a page with the parts in it. Menu and film take 0.89 MB of the page, the menu alone 0.40 MB.

## Making it again
`MUSIC=<folder> python3 tool/loop.py`, then `tool/film.py`. It needs numpy and ffmpeg, and in `<folder>/fx/` the seven sounds bought from ElevenLabs (guns, metal, radio, cab, column, bullets, breath; 500 credits). Those are not in git, only what is made of them is. The Ogg file of the menu is Opus, 32 kbit/s, stereo, from `loop.npy` with the half seconds round it.
The terms for sound effects from ElevenLabs in a game that is sold have not been read by anybody yet, since their pages were blocked here. Do that before a release.

Test: `python3 test/music.py`.
