# STATIC: second look, version 0.13.0

Version seen: 0.13.0, commit ad89429 on main. No game code was changed. This follows [REPORT.md](REPORT.md), and the numbers in brackets are the numbers from there.

**In short.** This is a clear step up. Of the ten: **5 fixed, 5 better, none untouched.** The Long Wire's opening, the lying success cards, the training gates and the ship's steel are the biggest wins. What is left is mostly small, and three small things are new: the curve countdown in The Train now stands still, its first radio lines come in the wrong order, and The Long Wire says "damaged" about a truck that is destroyed.

**How I looked.** Same way as last time: the repo's scripted pilots, one picture every 2 seconds, text and radio lines on. I could not hear sound, could not fly with a real radio, and have no graphics card here, so nothing below is about sound, stick feel or smoothness. Times are seconds in my flight. A pilot that misses is not counted against the game.

| # | From the first report | Now |
|---|---|---|
| 1 | The Train: an order and no drone | **Fixed**, but two new small faults (B and C) |
| 2 | Picture after a hit shows a wall or a tree | **Better** (D) |
| 3 | White success card that was not true | **Fixed** |
| 4 | The Bridge starts with waiting | **Better** (E) |
| 5 | The Long Wire opens with noise twice | **Fixed** |
| 6 | Sticks taken away too long, old card returns | **Better** (F) |
| 7 | Block 9 does not say what to do | **Better** (A) |
| 8 | Training gates in the war | **Fixed** |
| 9 | Words do not agree | **Better** (G) |
| 10 | Steel looks like planks | **Fixed**, one mast left (H) |

## What is left, worst first

### A. Block 9 still goes quiet about what to do. (7)
![](r2_02_block9.jpg)
- **Good now:** the third floor has its goal and its markers from the first second, and they talk over it.
- **Left:** when the machine gun is silenced, the goal goes empty while the squad crosses. That was 17 s (120 to 137 s), and two more drones were used in that time without the game asking for anything. One enemy is even drawn in red.
- **Cause:** `src/story/block9.js:1102` sets the goal to an empty text when the gun is out.
- **Smallest fix:** "Cover them while they cross", with a marker on the ones who can still shoot.
- **Also:** "Find out what is in the yard" stayed for about 16 s after Odell had already said "Tank. In the yard." Change the goal when she says it.

### B. New: the countdown to the curve stands still. (1, smaller things)
![](r2_04_curve.jpg)
- **Seen:** The Train, the coupling: 90, 50, 10 m in 5 seconds, and then "Curve in 10 m" for 16 seconds. It no longer jumps up, which was my complaint, but "10 m" for that long tells the player to strike now, and too early is wrong.
- **Cause:** `src/story/trainend.js:312` keeps the lowest number ever seen, and the train slows down right after.
- **Smallest fix:** no number. "Wait for the curve", then "Cut the coupling now".

### C. New: The Train's first lines are in the wrong order. (1, 9)
![](r2_03_train.jpg)
- **Good now:** after the man with the radio you get a drone at once, a marker on the boards, and you are beside the wagon when Odell says "Those are hands." The centre of the mission works. The boards are still dark, so the hands are hard to make out at that distance.
- **New:** the film opens with "One wagon is open at both ends" and "The front door is loose". Only later, in the air, comes "There she is, Magpie. On the viaduct.", and "Stay below the rails" when you are already up at the wagon.
- **Cause:** `src/story/train.js:460` and 461 queue those two lines before the film queues its own at line 348. After a failure, without the film, the order is right.
- **Smallest fix:** let the film say all four, in order.

### D. The picture after a hit is in the right place, but there is little to see. (2)
![](r2_05_after_hit.jpg)
- **Good now:** no more brick wall. High Rise and Block 9 are inside the room, Dead Water is at the engine. Under the Canopy still shows trees for the launch crew, but only for a moment.
- **Left:** "2 DOWN" over an empty floor, for over 7 s in High Rise. I understand the fallen men and the rain below deck are already on their way for 0.13.1.
- **Not on that list as far as I know:** the main engine looks whole and freshly painted after MAIN ENGINE HIT. It needs smoke, a black hole and fire, or the picture says the opposite of the card.

### E. The Bridge waits less, but "Next drone is a big one" is not a goal. (4)
![](r2_08_bridge.jpg)
- **Good now:** you strike at 14 s, before it was 44 s. "Wait" does not come back after the hit.
- **Left:** at the piers you hold a loaded drone while the text says "Next drone is a big one". In my flight that was about 16 s, until the drone was shot down. Nothing says what this drone is for, or that you must spend it to get the big one.
- **Cause:** `bigline` in `src/story/bridge.js:791`.
- **Smallest fix:** give the small drone a job in that line, for example "Hit the guns on the bank. Big drone next".

### F. The film in Under the Canopy is still long at the end. (6)
![](r2_06_film.jpg)
- **Good now:** the film in the middle went from about 31 s to about 10 s. The old card no longer comes back, here or in The Long Wire.
- **Left:** the map at the end: 33 s from the hit to the report, and the last 14 s or so are one unmoving picture. The Long Wire's ending is about 26 s, but there the drones rise from the field, and that is worth it.
- **Smallest fix:** cut after "Somebody's put a ring around one of the blocks. Twice."

### G. Two places where the words still disagree. (9)
![](r2_01_words.jpg)
- **Good now:** NIGHTJAR TOOK IT in the duel, and gun truck in The Last Bus.
- **Left:** Last Light, after the barn: the goal, the marker and Odell say "gun truck". One second later the card says SUPPLY TRUCK DESTROYED and Odell says "Supply truck's out." `src/story/tower.js:805` and `trucks.js:22` rename theirs, `pursuit.js` does not.
- **New:** The Long Wire: JAMMER DESTROYED, and under it JAMMER DAMAGED, while both burn and Odell says "That's both." The second truck is finished 0.35 s after the card is written (`src/story/wire.js`, about line 314). Finish both first, and write "2 VEHICLES DESTROYED" or just JAMMER DESTROYED.

### H. Steel is steel now. One mast is not. (10)
![](r2_10_steel.jpg)
- **Good now:** hull, deckhouse and engine room have plates, seams and running rust. The biggest lift in looks in this version. The fuel tanks in Last Light are fine too.
- **Left:** the radar mast on the freighter is still yellow beams that read as timber, and you look straight at it after RADAR HIT. Paint it grey or white.
- **Taste:** the cages on the tanks in The Front Line are better, but from the side they are still a shed with a tank inside.

## Fixed, with a picture

**Cards tell the truth (3).** THE NET TOOK IT, and DAMAGED, STILL FLYING. I now know why nothing changed.
![](r2_07_cards.jpg)

**The Long Wire (5).** One run, through a frame, full noise for 2 to 3 seconds, and the fiber starts at 22 s. It was 58 s. From the worst opening in the game to a good one.
![](r2_09_wire.jpg)

**The Night Drive and the training gates (8).** It now says why your drone is taken: "That one carries no load. Bram takes it in and sends one that does." The text is small, and it lies over noise with NEW DRONE in the middle, so I would let it stay a little into the next flight, as the first one does. No gates at Colver.
![](r2_11_night.jpg)

**Smaller things that are fixed:** the service record says 0 of 15, all fifteen briefings have their own picture, The Front Line's is at night, and The Last Bus opens with its own name.

## Not checked

- Whiteout was not flown again.
- Daybreak: my pilot did not reach the third part, so I do not know if its 9 seconds without a goal are gone.
- The Bridge's last ring, the end of Blind Them and the later parts of The Front Line's story.

## If only three things are done

1. A goal while the squad crosses in Block 9 (A).
2. Remove the number from "Curve in" and put The Train's four lines in order (B, C).
3. Damage on the engine in Dead Water, and "gun truck" on the card in Last Light (D, G).
