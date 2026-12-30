# The opening, fourth version: "Magpie"

67 seconds. **Six calm seconds with her, then everything at once, then the silence.** There is no map, and only one name is said: Magpie.

The music is B3 (`media/intro2` music/): 124.44 beats a minute, drop at 6.0 s. Cuts and blows are on the beat. It breaks off dead at 44.93 s, when she sees herself. After that only the uneven motor of the hunter is left.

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
2. **4.2 to 9.9 s. The edge, and the drop (1).** We lie in the mud. Men wait on the edge. The water trembles. **At 6.0 s** the flare opens, the tank is over the edge and the music falls in, all at once. It slams down, a shell lands, her drone tears past the lens.
3. **9.9 to 12.8 s. All of them (2).** One short trench with a green lamp, then tanks as far as the light reaches. **"And there's all of them."**
4. **12.8 to 27.2 s. She kills them.** Her thumbs (21). Flight one: under a gun, round, into the back (3). The turret lifts (4). Her goggles in the light of the blast (26). Flight two: through a burning wreck (12). Two tanks with one drone (15). She from behind (22). Flight three: straight down (13).
5. **27.2 to 30.1 s. The line goes back (16).** From behind three of ours at the edge: two fires, the headlights turn away, the tanks go into the smoke. **"They're turning around."**
6. **30.1 to 33 s. They think they have won (14).** Two of ours raise an arm, they turn to her. One red light goes on in the smoke where the tanks vanished.
7. **33 to 38.8 s. It is not after them (6).** The red light passes the soldiers. One ducks, it does not turn. It goes to the green lamp, and down the cable: the first move of the film once more. **"There's a red light up there. That's not ours."**
8. **38.8 to 42.6 s. Home (7).** She throws her drone round and flies back as fast as it goes. **"Magpie, it's following your cable. Get out of there!"**
9. **42.6 to 49.4 s. She sees herself (8, 23).** In her goggles: a woman in the rain with MAGPIE on her goggles, and the red light above her. The music breaks off. She has torn the goggles off and looks up. It hangs there. It falls.
10. **49.4 to 55 s. Gone (9, 24).** From far away, no sound: a flash where she sat, the green lamp goes out. Her goggles in the mud, cracked, their light dying. **"Magpie."** Nobody answers. **"Magpie."**
11. **55 to 59.5 s.** White on black: **It doesn't hunt drones. It hunts pilots.** Then STATIC.
12. **59.5 to 67.2 s. You (25, boot).** Daylight. The same cracked goggles in your hands, on a truck that shakes. **"Magpie was the best we had. You're Magpie now."** A small red point slides across the glass. You put them on. Black. **"Get one up, Magpie! He's right behind us!"** The set wakes, and the drone's picture is the game.

## The words
| Where | Who | Line | File |
|---|---|---|---|
| 1 | Odell | Magpie. I count twenty. | `in.twenty` |
| 3 | Odell | And there's all of them. | `br.all` |
| 5 | see lines.js | They're turning around. | `db.turning` |
| 7 | Bram | There's a red light up there. That's not ours. | `lw.red` |
| 8 | Odell | Magpie, it's following your cable. Get out of there! | `in.cable`, new, three takes on `media/intro2` voice/, t1 in use |
| 10 | Odell | Magpie. (twice) | `in.magpie` |
| 12 | Bram | Magpie was the best we had. You're Magpie now. | `in.best`, new, three takes on `media/intro2` voice/, t1 in use |
| 12 | Bram | Get one up, Magpie! He's right behind us! | `ll.up` |

## How it is put together
`cine/rough.sh` draws the shots, `cine/cut.sh` cuts them after `edit.mjs` and calls `cine/sound.py`.

## Tests (fresh subagents, not people, 30 December, on the version before this one)
- **With all the words:** understood in one go. Remembered most: she sees herself. Unclear: what the green lamp is, and that the red drone was first unknown and then "the hunter".
- **Only stills, no words:** pilot, name, her death and the inheritance came through. Not understood: how she is found, that the tanks turn back, and whose the three standing men are. Explosions and the daylight pickup looked cheap.
- That is why this version begins with lamp and cable, has green tape on ours, a longer retreat, a new line, new explosions, and ends in the goggles and not on the pickup.
