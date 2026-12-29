# The music
All of it is made for Static, note by note, by the programs in `tool/`. Nothing is taken from another piece and no music service was used. The owner approved the menu (draft A), the theme and the sound of the intro on 29 December 2026.

| File | What | Size |
|---|---|---|
| `menu.ogg` | The menu: 24 bars at 72, exactly 80 s, D minor with a low second. Half a second of its own end lies before it and half a second of its start after it, so the loop has no seam | 301 kB |
| `intro/*.ogg` | The opening in parts, 357 kB. **Not in the page until the film is there** | see below |

The rhythm in the low strings is Morse for MAGPIE. The theme is D, A, B flat, E flat, D.

## In the game
`src/music.js` has the player for the menu, the small menu sounds, and the player for the opening.
- The menu music starts softly at the first key or click. Browsers do not allow it before that, and sticks do not count for them.
- It fades when a mission starts, comes back when you are in the menu again, is silent while somebody speaks on the radio, and stops when the page is hidden.
- "Music" in the settings decides how loud it is, together with "Volume". At 0 nothing is decoded.
- Wind, far guns and a drone that passes are made on the spot, so they never repeat.

## The opening
`Score` in `src/music.js` is made to take the place of the sketch in `src/story/score.js` on the branch `play/intro`: the same `play('map' | 'night' | 'hit' | 'pickup')` and `stop(s)`. In `src/story/intro.js`, change the import to `import { Score } from '../music.js'`, and delete `score.js`. In `build.mjs`, take away the condition `INTRO`, so that the parts come into the page. `CUES` says what sounds when in each scene.
- The night stops dead where the signal is lost, 24.2 s in. The blow is for the title. The last note in the pickup falls 11.4 s in, where Last Light begins.
- The music is note for note the approved draft. It is cut at other places, since the film got other lengths. The parts for the map and the pickup are mono, the night and the blow are stereo.
- Pencil, lamp, shots, engines and motors are the game's own. That is also why the motors match when the player takes over.
- Music at 0 takes away the music here too, but not the sound of radio, wind and guns, which follows Volume.

`INTRO=1 OUT=/tmp/film node build.mjs` builds a page with the parts in it. Menu and opening take 0.88 MB of the page, the menu alone 0.40 MB.

## Making it again
`MUSIC=<folder> python3 tool/loop.py`, then `tool/film.py`. It needs numpy and ffmpeg, and in `<folder>/fx/` the seven sounds bought from ElevenLabs (guns, metal, radio, cab, column, bullets, breath; 500 credits). Those are not in git, only what is made of them is. The Ogg file of the menu is Opus, 32 kbit/s, stereo, from `loop.npy` with the half seconds round it.
The terms for sound effects from ElevenLabs in a game that is sold have not been read by anybody yet, since their pages were blocked here. Do that before a release.

Test: `python3 test/music.py`.
