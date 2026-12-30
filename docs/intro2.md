# The opening, version 6 of the rough film: "Magpie"

61 seconds. **Six calm seconds with her, then everything at once, then the static.** There is no map, and only one name is said: Magpie.

The music is B3 (`media/intro2` music/): 124.44 beats a minute, drop at 6.0 s. Cuts and blows are on the beat. It is cut dead at 43.42 s, when the hunter stands still in front of her. After that there is only its motor, a blink of nothing, the blast, and static. No words stand on the screen except STATIC.

**The story in four sentences.** Magpie is our best drone pilot. Twenty tanks come at our trench, and she kills them one after another until the rest turn back. Just as our people think they have won, one drone with a red light comes out of the smoke, passes all the soldiers, follows her cable and kills her: she dies because she won. The next day her cracked goggles are put in your hands: "Magpie was the best we had. You're Magpie now."

**Four things that are always the same, so that nobody gets lost**
- **She** has a hood with a white band, and MAGPIE painted by hand on her goggles. Her eyes are never shown.
- **Her place:** a box in the trench under a tall antenna with a GREEN lamp. A cable runs from the antenna down to her.
- **The hunter** has a RED lamp. Nothing else in the film is red.
- **Ours** have green light tape on helmet and arms. Green is us. The white band is only hers.
- **Every kill** goes: her hands, the flight in her goggles, the tank dies, back to her.

## Shot by shot
The number in brackets is the shot in the code (`?shot=N`). The order and the times live in one place: `cine/edit.mjs`.
1. **0 to 4.2 s. Her (17, 20, 27).** The green lamp on the mast, down along the cable to her. Close: gloves and goggles with MAGPIE in her lap. Then from the side, goggles on, only mouth and chin, breath in the cold. **"Magpie. I count twenty."**
2. **4.2 to 9.9 s. The edge, and the drop (1).** We lie in the mud. Men wait on the edge. The one who kneels where the tank comes springs aside and drops flat; it goes past him, and then he is up and runs. The water trembles. **At 6.0 s** the flare opens, the tank is over the edge and the music falls in, all at once. It slams down, a shell lands, her drone tears past the lens.
3. **9.9 to 12.8 s. All of them (2).** From behind two of ours in the rain; the lens lifts over them, and there are tanks as far as the light reaches. **"And there's all of them."**
4. **12.8 to 27.2 s. She kills them.** Her thumbs (21). Flight one: under a gun, round, into the back (3). The turret lifts (4). Her goggles in the light of the blast (26). Flight two: through the flames beside a burning wreck and under a gun, never through steel (12). Two tanks with one drone (15). She from behind (22). Flight three: straight down (13).
5. **27.2 to 30.1 s. The line goes back (16).** From behind three of ours at the edge: two fires, the headlights turn away, the tanks go into the smoke. **"They're turning around."**
6. **30.1 to 33 s. They think they have won (14).** Two of ours raise an arm, they turn to her. One red light goes on in the smoke where the tanks vanished.
7. **33 to 39.3 s. It is not after her drone (7).** In her goggles, far out over those who run. The red light grows out of the smoke and tears past her. She throws her drone round and hunts it home. **"There's a red light up there. That's not ours."**
8. **39.3 to 41.2 s. Not after them either (6).** Past the soldiers, one ducks. It brakes hard at the green lamp, snaps round, and goes down the cable. **"Magpie, it's following your cable. Get out of there!"**
9. **41.2 to 44.3 s. She sees herself (8, 23).** Her drone comes over the edge: a woman in the rain with MAGPIE on her goggles, and the red one drops down behind her. It stands still for half a second. She tears the goggles off and looks up, it is there already, and it dives.
10. **44.3 to 46.6 s. The blast (9).** Cut at the very instant to the field: white, earth and planks, the mast tips and the green lamp goes out, men thrown flat, things that rain down. Sound: a blink of nothing, the heaviest blow of the film, ringing ears.
11. **46.6 to 48.5 s. (24)** Her goggles land in the mud. The light in them dies.
12. **48.5 to 54 s. Static (snow, title).** The picture loses its hold and dies into living static. **"Magpie."** Nobody answers. Then the torn STATIC out of it, with one blow.
13. **54 to 61.2 s. You (25, boot).** Daylight comes out of the static. The same cracked goggles in your hands, on a truck that shakes. **"Magpie was the best we had. You're Magpie now."** You put them on. **"Get one up, Magpie! He's right behind us!"** Static, and out of it the drone's picture: the game.

## One clock
Both drones have ONE path, in `cine/clock.js`, in seconds of the whole film. Shots 14, 7, 6, 8 and 23 read it at their own time, so a cut can never go back. `node cine/clockcheck.mjs` prints how far both are from her and stops at a fault. Run it after every change of `edit.mjs` or `clock.js`.

## The full film
`cine/go.sh <1..4>` draws one machine's part, saves every piece on `media/intro2-full-<n>` and starts again where it stopped. 16 part-pictures: 24 pictures took 581 s, with 24 part-pictures 859 s, and no difference could be seen. When all four are done: every piece into `cine/out/full`, `cut.sh` for the sound, then `fullcut.sh` gives `out/opening.mp4`.

`cine/go.sh <1..4> b` drew shots 2 and 7 again (wet mud without a repeat, seen from above) and `c` shots 17 and 25 (land behind the trench, soft sunlight). Their pieces are in the folders `b` and `c` on the same branches. For the film: all pieces in `cine/out/full`, those from `b` and `c` in place of the first ones, `out/sound.wav` from `cut.sh`, then `cine/fullcut.sh`.

**The film as delivered (30 December):** `media/intro2`, `engine/opening.mp4`: 1920x804, 1469 pictures, 61.2 s, 39 MB, -11.9 LUFS, true peak -1.4 dB, sha256 6d85d8f8fed7cd537560024a22b2d1ecac66eaa9b7c87fb875b7349435ec7369. Every jump at a joint between pieces was compared with the rough film and is the same there.

A flash is never a white sheet: `dir.over` in film.js draws a ball of fire that is white only at its heart, for two or three pictures.

## Nothing goes through anything
`node cine/check.mjs [shots]` goes through every one of the 1277 pictures and measures: bodies (capsules on their real bones) against vehicles, bags, posts, trees, wire, ground and each other; the lens and both drones (25 cm clear); vehicles against each other, things and the ground; dirt and wreckage against tanks. Run it after every change of a path or a place. A minus in the list is how much is missing. For the lens and the drones that is counted from the 25 cm, so -0.08 means 17 cm away, not inside.

What it lets pass without a line: a body up to 16 cm in the mud (24 cm for one who walks or runs) or 14 cm over it (22 cm), touch of up to 2 to 3.5 cm, men while a blast throws them, and the lens against the ground of the trench when it is down in it.

It found 408 on version 4. What is left are 12, all looked at and kept:
- **The tank over the edge (1), 5 lines:** it touches wire, bags, wall and a post by 3 to 5 cm. It is driving over them.
- **The lens, 5 lines (17, 27, 13, 8, 23):** 15 to 21 cm from a wall, a plank or a tank, never inside.
- **The hunter (6), one picture:** 24 cm from the mast, where it brakes at it.
- **Dirt (4), one picture:** one piece of 350, out of the picture.

## The words
| Where | Who | Line | File |
|---|---|---|---|
| 1 | Odell | Magpie. I count twenty. | `in.twenty` |
| 3 | Odell | And there's all of them. | `br.all` |
| 5 | see lines.js | They're turning around. | `db.turning` |
| 7 | Bram | There's a red light up there. That's not ours. | `lw.red` |
| 8 | Odell | Magpie, it's following your cable. Get out of there! | `in.cable`, new, three takes on `media/intro2` voice/, t1 in use |
| 12 | Odell | Magpie. (once) | `in.magpie` |
| 13 | Bram | Magpie was the best we had. You're Magpie now. | `in.best`, new, three takes on `media/intro2` voice/, t1 in use |
| 13 | Bram | Get one up, Magpie! He's right behind us! | `ll.up` |

## How it is put together
`cine/rough.sh` draws the shots, `cine/cut.sh` cuts them after `edit.mjs` and calls `cine/static.mjs` (the static and the logo, with the game's own `src/post.js`) and `cine/sound.py`.

## Tests (fresh subagents, not people, 30 December, on version 2)
- **With all the words:** understood in one go. Remembered most: she sees herself. Unclear: what the green lamp is, and that the red drone was first unknown and then "the hunter".
- **Only stills, no words:** pilot, name, her death and the inheritance came through. Not understood: how she is found, that the tanks turn back, and whose the three standing men are. Explosions and the daylight pickup looked cheap.
- That is why version 3 began with lamp and cable and had green tape on ours, a longer retreat, a new line, new explosions, and ended in the goggles and not on the pickup.
- **Version 3, only stills:** pilot, name, kills, the green mast, the way down to her, her death and the inheritance were understood. Not clear: the retreat.
