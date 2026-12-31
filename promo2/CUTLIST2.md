# STATIC, promo 2: second rough cut
`promo2-rough2.mp4`: 59.4 s, 1152x648, 30 pictures a second. `stills2.jpg`: four stills of every cut. Story, film clips and ending as in the first (`CUTLIST.md`).

Changed: the collapsing tower is out, the ship has its time. Whiteout's hangar is only half a second before the hit, and the blast. The train is flown in ACRO. Block 9 is a new shot, flown. The Front Line at night has a carrier, a flare and fires. The blows of the music are moved to the new cuts.

```
 0.00 to  0.90  0.90 s        black, wind
 0.90 to  2.03  1.13 s  FILM  Opening film: her goggles in her lap, MAGPIE on them
 2.03 to  3.07  1.03 s  FILM  Opening film: goggles on, her breath in the cold
 3.07 to  4.00  0.93 s  FILM  Opening film: her thumbs on the sticks
 4.00 to 13.70  9.70 s  GAME  High Rise: one take. 24th floor, over the edge of the lift shaft on the drop of the music, 90 m straight down, out at the bottom, into the tank. It burns
13.70 to 15.63  1.93 s  GAME  The Front Line, night: a carrier comes at you under a flare, fires on both sides
15.63 to 16.60  0.97 s  GAME  The Front Line, night: the hit, the wreck burns in its own reflection
16.60 to 19.50  2.90 s  GAME  Last Light: after the gun truck at 79 km/h, hit from behind, fire
19.50 to 21.90  2.40 s  GAME  Block 9: in through the window at the end of the corridor, straight at the machine gun. Cut on the hit
21.90 to 24.33  2.43 s  GAME  Last Light: in through the barn behind our own pickup, and out again
24.33 to 26.73  2.40 s  GAME  The train: in through the ammunition wagon
26.73 to 28.67  1.93 s  GAME  Whiteout: half a second before the fuel truck, and the biggest blow
28.67 to 30.60  1.93 s  FILM  Opening film: ours think it is over. A red light goes on in the smoke
30.60 to 33.97  3.37 s  FILM  Opening film: it comes down behind her, she looks up, the blast
33.97 to 35.40  1.43 s  FILM  Opening film: her goggles in the mud, the light in them dies
35.40 to 37.83  2.43 s  FILM  Opening film: the same goggles in your hands. You put them on, static
37.83 to 42.63  4.80 s  GAME  The Front Line, dawn: one take after the red light, through the pylon, past burning tanks mirrored in the mud
42.63 to 44.57  1.93 s  GAME  Whiteout: hundreds of red drones on the shelves, through the gap in them
44.57 to 48.43  3.87 s  GAME  The ship: over the waves to it, up along the hull through the tracers
48.43 to 49.87  1.43 s  GAME  The ship: over the waves, into the fast boat
49.87 to 50.83  0.97 s  GAME  Whiteout: into the battery racks
50.83 to 52.77  1.93 s  GAME  Whiteout: the hall burns from end to end
52.77 to 55.67  2.90 s  GAME  The Front Line, dawn: the music is cut dead. The red drone comes straight at you. Static
55.67 to 59.40  3.73 s        STATIC, and where to play it
gameplay 42.5 s, film 12.3 s, whole 59.4 s: gameplay is 72 %
```

## What is real
- Every GAME picture is drawn by the game, with its own display, physics, effects and sounds. Film has black bars, the game fills the picture. At 30.6 to 32 the film has a drone display drawn in it: that is film, not game.
- **All game shots are flown by the test pilots of the repo, from the game's own start, with the sticks only.** No drone is placed or held by a script any more. The pilots are programs, not people. In the train and in Block 9 they fly through the repo's own ACRO hand (`test/acro.js`).
- In all of them: bullets do no harm to the drone (`safe`), and messages and goals on the screen are hidden. Failed tries are cut away.
- The pictures after a hit are the ones the game itself shows then. At 15.6 about two seconds of the same flight are cut away before the hit.

## Rough
Small picture, no smoothing of edges, film clips from 24 to 30 pictures a second. Checked in stills and by measuring the sound (-12.8 LUFS, true peak -1.3 dB). Nobody has watched it in motion or listened to it.
