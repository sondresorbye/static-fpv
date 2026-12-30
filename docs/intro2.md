# The opening, third version: "Magpie"

68 seconds. **Six calm seconds with her, then everything at once, then the silence.** There is no map, and only one name is said: Magpie.

The music is B3 (`media/intro2` music/): 124.44 beats a minute, drop at 6.0 s. Cuts and blows are on the beat. It breaks off dead at 44.93 s, when she sees herself. After that only the uneven motor of the hunter is left.

**The story in four sentences.** Magpie is our best drone pilot. Twenty tanks come at our trench, and she kills them one after another until the rest turn back. Just as our people think they have won, one drone with a red light comes out of the smoke, passes all the soldiers, follows her cable and kills her: she dies because she won. The next day her cracked goggles are put in your hands: "Magpie was the best we had. You're Magpie now."

**Four things that are always the same, so that nobody gets lost**
- **She** has a hood with a white band, and MAGPIE painted by hand on her goggles. Her eyes are never shown.
- **Her place:** a box in the trench under a tall antenna with a GREEN lamp. A cable runs from the antenna down to her.
- **The hunter** has a RED lamp. Nothing else in the film is red.
- **Every kill** goes: her hands, the flight in her goggles, the tank dies, back to her.

## Shot by shot
The number in brackets is the shot in the code (`?shot=N`). The order and the times live in one place: `cine/edit.mjs`.
1. **0 to 3.4 s. Her (20, 27).** Close: gloves and goggles with MAGPIE in her lap, rain on the glass. Then from the side, goggles on, only mouth and chin, breath in the cold. **"Magpie. I count twenty."**
2. **3.4 to 9.9 s. The edge, and the drop (1).** We lie in the mud. Men wait on the edge, black against the sky. The water trembles, loose earth hops. **At 6.0 s** the flare opens, the tank is over the edge and the music falls in, all at once. It slams down, a shell lands, her drone tears past the lens.
3. **9.9 to 12.8 s. All of them (2).** One short trench with a green lamp, then tanks as far as the light reaches. **"And there's all of them."**
4. **12.8 to 29.1 s. She kills them.** Her thumbs (21). Flight one: under a gun, round, into the back (3). The turret lifts (4). Her goggles in the light of the blast (26). Flight two: through a burning wreck (12). Two tanks with one drone (15). She from behind (22). Flight three: straight down (13). It blows, and the whole line stops and goes back (16).
5. **29.1 to 33 s. They think they have won (14).** **"They're turning around."** Our men stand up, one lifts a rifle, they turn to her. One red light goes on in the smoke where the tanks vanished.
6. **33 to 38.8 s. It is not after them (6).** The red light passes the soldiers. One ducks, it does not turn. It goes to the green lamp, and down the cable. **"There's a red light up there. That's not ours."**
7. **38.8 to 42.6 s. Home (7).** She throws her drone round and flies back as fast as it goes. **"The hunter's coming for you."**
8. **42.6 to 49.4 s. She sees herself (8, 23).** In her goggles: a woman in the rain with MAGPIE on her goggles, and the red light above her. The music breaks off. She has torn the goggles off and looks up. It hangs there. It falls.
9. **49.4 to 55 s. Gone (9, 24).** From far away, no sound: a flash where she sat, the green lamp goes out. Her goggles in the mud, MAGPIE, cracked, their light dying. **"Magpie."** Nobody answers. **"Magpie."**
10. **55 to 59.5 s.** White on black: **It doesn't hunt drones. It hunts pilots.** Then STATIC.
11. **59.5 to 67.8 s. You (25, truck).** Daylight. The same cracked goggles in your hands. **"Magpie was the best we had. You're Magpie now."** The pickup, the car behind, the red light in the sky. **"Get one up, Magpie! He's right behind us!"** The game begins without a cut.

## The words
| Where | Who | Line | File |
|---|---|---|---|
| 1 | Odell | Magpie. I count twenty. | `in.twenty` |
| 3 | Odell | And there's all of them. | `br.all` |
| 5 | see voice/README | They're turning around. | `db.turning` |
| 6 | Bram | There's a red light up there. That's not ours. | `lw.red` |
| 7 | Odell | The hunter's coming for you. | `bt.esc.on.1` |
| 9 | Odell | Magpie. (twice) | `in.magpie` |
| 11 | Bram | Magpie was the best we had. You're Magpie now. | `in.best`, new, three takes on `media/intro2` voice/. The owner has not picked one; the rough film uses t1 |
| 11 | Bram | Get one up, Magpie! He's right behind us! | `ll.up` |

## How it is put together
`cine/rough.sh` draws the shots, `cine/cut.sh` cuts them after `edit.mjs` and calls `cine/sound.py`.

## Tests
Retelling tests of this version: not made yet.
