# The intro: storyboard

Fourteen pictures for the 70 seconds before Last Light, and `contact_sheet.jpg` with all of them, numbered and timed. The script is `docs/intro.md` on the branch `play/story`. The numbers are the same in both.

They show framing and light, not finish.

| Pictures | What they are |
|---|---|
| 02, 04, 06 to 11, 14 | Frames from the game itself, everything set up by script |
| 03 | A frame from the game. The people in the street are missing: the game has no civilians yet |
| 01, 05 | Drawn. The contours, roads, towns, trenches and river are read from the game's own ground, so the map is the real map |
| 12 | Drawn, from the game's own logo |
| 13 | A frame from the game with sketched goggles, gloves and chalk number |

## Making them again
In a copy of the repository (0.9.0): `patch -p1 < tool/expose.patch`, `node build.mjs`, put the files from `tool/` in the root, make a folder `out`, then `node shoot.mjs 06_line,07_left`. At full size, two at a time: more runs out of memory. `python3 sheet.py` makes the contact sheet. The patch is only for pictures and must never go into the game.
