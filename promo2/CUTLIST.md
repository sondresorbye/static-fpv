# STATIC, promo 2: rough cut
`promo2-rough.mp4`: 59.4 s, 1152x648, 30 pictures a second. `stills.jpg`: four stills of every cut, the second in yellow. Tools: `promo/` on `play/promo2`.

Game: version 0.18.1 (main a2fd612). Film: the opening film (media/opening). Music: the score of the opening film, laid out anew so its blows fall on these cuts. Voices: lines already in the game.

```
 0.00 to  0.90  0.90 s        black, wind
 0.90 to  2.03  1.13 s  FILM  Opening film: her goggles in her lap, MAGPIE on them
 2.03 to  3.07  1.03 s  FILM  Opening film: goggles on, her breath in the cold
 3.07 to  4.00  0.93 s  FILM  Opening film: her thumbs on the sticks
 4.00 to 13.70  9.70 s  GAME  High Rise: one take. 24th floor, over the edge of the lift shaft on the drop of the music, 90 m straight down, out at the bottom, into the tank. It burns
13.70 to 15.63  1.93 s  GAME  The Front Line, night: low over the wet mud, the flare mirrored in it, tracers
15.63 to 16.60  0.97 s  GAME  The Front Line, night: the hit, the wreck burns in its own reflection
16.60 to 19.50  2.90 s  GAME  Last Light: after the gun truck at 79 km/h, hit from behind, fire
19.50 to 20.93  1.43 s  GAME  Block 9: in through the window
20.93 to 22.40  1.47 s  GAME  Last Light: in through the barn behind our own pickup
22.40 to 23.83  1.43 s  GAME  The train: in through the ammunition wagon
23.83 to 28.67  4.83 s  GAME  Whiteout: under the plane, between its wheels, into the fuel truck. Biggest blow
28.67 to 30.60  1.93 s  FILM  Opening film: ours think it is over. A red light goes on in the smoke
30.60 to 33.97  3.37 s  FILM  Opening film: it comes down behind her, she looks up, the blast
33.97 to 35.40  1.43 s  FILM  Opening film: her goggles in the mud, the light in them dies
35.40 to 37.83  2.43 s  FILM  Opening film: the same goggles in your hands. You put them on, static
37.83 to 42.63  4.80 s  GAME  The Front Line, dawn: one take after the red light, through the pylon, past burning tanks mirrored in the mud
42.63 to 44.57  1.93 s  GAME  Whiteout: hundreds of red drones on the shelves, through the gap in them
44.57 to 46.97  2.40 s  GAME  High Rise: the floor falls down around the drone, out into the open air
46.97 to 48.43  1.47 s  GAME  The ship: up along the hull through the tracers
48.43 to 49.87  1.43 s  GAME  The ship: over the waves, into the fast boat
49.87 to 50.83  0.97 s  GAME  Whiteout: into the battery racks
50.83 to 52.77  1.93 s  GAME  Whiteout: the hall burns from end to end
52.77 to 55.67  2.90 s  GAME  The Front Line, dawn: the music is cut dead. The red drone comes straight at you. Static
55.67 to 59.40  3.73 s        STATIC, and where to play it
gameplay 42.5 s, film 12.3 s, whole 59.4 s: gameplay is 72 %
```

## What is real
- Every GAME picture is drawn by the game as the player gets it: its own display, its own physics, its own effects and sounds. Film has black bars, the game fills the whole picture. The two film pictures with a flight display in them (30.6 to 32) are film, not game.
- **Flown by the test pilots of the repo** (they only move the sticks): all game shots but one.
- **Staged by a script:** `window` (Block 9, 19.5 to 20.9). The drone is put in the air outside and held on a line through the window. The flight model and the picture are the game's.
- In all of them: bullets do no harm to the drone (`safe`), and the messages and goals on the screen are hidden. The instruments are not.
- The pictures after a hit are the ones the game itself shows then.

## Rough
- Smaller picture and no smoothing of edges. The final one is drawn in 1920x1080 with it.
- The film clips are 24 pictures a second and the promo 30, so slow movements in them can jerk a little. In the final they are drawn at 30.
- Nobody has seen it in motion or heard it: it is checked in stills and by measuring the sound (-13 LUFS, true peak -1.3 dB).
