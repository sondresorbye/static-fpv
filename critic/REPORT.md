# STATIC: an independent critic's report

Version seen: label 0.11.0, commit 90ea7f1 on play/next13. No game code was changed.

**In one paragraph.** The best of this game is very good: Whiteout, Dead Water, Blood Run and the lift shaft in High Rise can stand beside a big studio's ideas. What pulls it down is mostly not the flying. It is what happens right after a hit: the camera looks at a wall, a white card says HIT when nothing was finished, the film goes on for half a minute, or no drone comes. Most of those are small fixes. Three missions have a deeper problem: The Bridge starts with waiting, The Long Wire starts with noise, and Blind Them has nothing tight to fly through.

## How I looked, and what I could not judge

- I built the game, went through page, menu, opening film, all 15 briefings and a failure screen for every mission, then flew the missions with the repo's own scripted pilots, one picture about every 2.5 seconds with text and radio lines on.
- **I could not hear anything.** Nothing here is about sound, voices or music. A radio line in this report is a line I read.
- **I could not fly with a real radio.** I say nothing about how the sticks feel or whether the drone floats.
- **No graphics card here.** I cannot judge smoothness, and some edges and grain look rougher than on a real Mac.
- The scripted pilots are clumsy in places. When one got stuck I started later parts directly. Their misses are not counted as faults. **Not seen flown to the end:** The Bridge (last part), the final gun wagon in The Train as one unbroken flight (its ending was started on its own), and The Front Line's first attack to its win.
- Times are seconds of game time in my flight, so yours will differ a little.

Picture strips, read left to right: [film](strip_00_film.jpg), [Last Light](strip_01_last_light.jpg), [Daybreak](strip_02_daybreak.jpg), [Under the Canopy](strip_03_canopy.jpg), [Block 9](strip_04_block9.jpg), [High Rise](strip_05_high_rise.jpg), [Blind Them](strip_06_blind.jpg), [The Long Wire](strip_07_long_wire.jpg), [The Bridge](strip_08_bridge.jpg), [Dead Water](strip_09_dead_water.jpg), [The Train](strip_10_train.jpg), [The Last Bus](strip_11_last_bus.jpg), [Blood Run](strip_12_blood_run.jpg), [The Night Drive](strip_13_night_drive.jpg), [The Front Line](strip_14_front_line.jpg), [Whiteout](strip_15_whiteout.jpg). Also [all failure screens](failure_screens.jpg) and [menus](menus.jpg).

## Scores, 1 to 10

Clarity means: would I know what to do in the first 10 seconds of each part? The scores are my judgement from pictures and text, without sound.

| Mission | Excitement | Clarity | Variety | Looks | Story |
|---|---|---|---|---|---|
| Last Light (tur) | 6 | 7 | 6 | 6 | 7 |
| Daybreak (daggry) | 6 | 6 | 7 | 6 | 7 |
| Under the Canopy (kroner) | 6 | 7 | 8 | 7 | 8 |
| Block 9 (blokk) | 6 | 4 | 6 | 5 | 7 |
| High Rise (tower) | 8 | 6 | 8 | 7 | 6 |
| Blind Them (blind) | 5 | 7 | 6 | 6 | 5 |
| The Long Wire (wire) | 6 | 7 | 8 | 6 | 8 |
| The Bridge (bro) | 5 | 5 | 6 | 7 | 5 |
| Dead Water (ship) | 9 | 8 | 9 | 8 | 6 |
| The Train (train) | 7 | 5 | 8 | 7 | 7 |
| The Last Bus (lastbus) | 7 | 8 | 7 | 8 | 8 |
| Blood Run (blood) | 8 | 9 | 8 | 7 | 7 |
| The Night Drive (nightdrive) | 8 | 6 | 9 | 7 | 8 |
| The Front Line (front) | 7 | 7 | 6 | 6 | 8 |
| Whiteout (snow) | 9 | 9 | 8 | 9 | 7 |

- **Last Light.** A decent first mission with a warm ending. But you mostly fly over open field, and Colver is a few small buildings in it.
- **Daybreak.** The fog lifting and the measuring run are good. The search in fog before that is slow, grey and does the same thing several times.
- **Under the Canopy.** Chase, stealth and hunter are three different things, and the story bites. Then the game takes the drone away for half a minute at a time.
- **Block 9.** Good people and good x-ray pictures inside a pale box in an empty field. Same roof approach again and again at 20 to 30 km/h, and it is the least clear mission.
- **High Rise.** Diving the shaft with the lift falling behind you is a moment you tell others about. The snipers part before it is far more ordinary.
- **Blind Them.** Three aircraft in open sky, no tight openings. The third took about 95 seconds of the same climb in my flight.
- **The Long Wire.** The fiber through gate, door and stairs is excellent. The first minute is the worst opening in the game.
- **The Bridge.** Lightning over a bridge full of armour is a great picture, and then you are asked to wait. A lot.
- **Dead Water.** Real sea, a ship that looms, a hatch, an engine room, a fast boat and a landing. Every part is a new thing to do.
- **The Train.** Flying through the shell wagon is superb. Repeated lines, a jumping countdown and one part without a drone spoil it.
- **The Last Bus.** Most beautiful town, and the number of wounded on board makes every mistake hurt. The drones against the bus come one after another for a bit too long.
- **Blood Run.** A thermometer on the box tells you everything. Short, fast, tight and clear: this is how a mission should be built.
- **The Night Drive.** Pushing drones off the truck and flying on the enemy's picture are new ideas. Their camera laid over yours is hard to read, and the game takes a working drone from you three times.
- **The Front Line.** A strong end to the story against the Nightjar. The attack is a flat field with the same approach each time, and the duel floats in open air between small sheds.
- **Whiteout.** The best looking and best shaped mission: lamps in a storm, a closing hangar, hundreds of numbered drones on shelves. Always one clear thing ahead of you.

## The ten worst things, worst first

"Fault" means it does not do what the game itself intends. "Design" means it works as built and I think it is wrong.

### 1. The Train gives you an order and no drone. Fault.
![](fault_01_train_empty_track.jpg)
- **Seen:** You hit the man with the radio. The train rolls out of the picture, and you look at empty rails with "1 DOWN" for about 20 seconds. Meanwhile the objective says "Fly beside the wagon with the boards", with a countdown "To the woods", and the radio says "Those are hands." You never see the hands.
- **Where:** The Train, first part, about 97 to 118 s.
- **Why it matters:** It is the emotional centre of the mission, the discovery of the prisoners, and the player sees gravel.
- **Cause:** `src/story/train.js:486` sets `S.wait = true`. While that is on, both `gap()` in `src/campaign.js` and `next` in `src/ops.js` hold back the next drone, so the launch point beside the wagon set at line 488 is never used after the drone is spent on him.
- **Smallest fix:** Let that one launch through before `S.wait` is set, or show a short film of the boards and hands from beside the wagon.

### 2. The picture of your hit shows a wall or a tree. Fault.
![](fault_02_reward_camera.jpg)
- **Seen:** You hit, and the observer drone shows brick, a boarded window, the outside of a deckhouse or a tree trunk.
- **Where:** High Rise, the loop, 18 to 26 s of that part (about 8 s of brick). Block 9, 51 s. Dead Water, 101 s, MAIN ENGINE HIT with nothing happening. Under the Canopy, 110 s, and the motorcycle later.
- **Why it matters:** This is the reward for every hard flight. It decides whether a hit feels like Call of Duty or like a form being stamped.
- **Cause:** In `stand()` in `src/cutin.js`, a clear line of sight is only a bonus of 9 points. If no place sees the target, one is chosen anyway.
- **Smallest fix:** If no place has a clear view, use a fixed viewpoint for that target, or the x-ray that Block 9 already has, or cut the picture to about 1.5 s. Dead Water needs one camera inside the engine room.

### 3. A white success card when it was not a success. Fault.
![](fault_03_false_card.jpg)
- **Seen:** "[X] FUEL TANK HIT" when the net took the blast and the objective stays. "[X] SPOTTER PLANE HIT" three times while the plane flies on.
- **Where:** Last Light, Colver, 124 s. Blind Them, third plane, 203, 226 and 255 s.
- **Why it matters:** It is the same card as for a finished job. You relax, and then lose the next drone wondering why nothing changed. In Blind Them the radio says it still flies, against the big white card.
- **Cause:** `src/strike.js`, about lines 60 to 93: anything that is a thing and not a vehicle counts as a kill.
- **Smallest fix:** Use the style The Bridge already has, "DAMAGED, NOT DESTROYED". For the tanks: "THE NET TOOK IT".

### 4. The Bridge starts with more than 40 seconds of waiting. Design, with one fault.
![](fault_04_bridge_wait.jpg)
- **Seen:** "Wait. 2 of 11 on the bridge", counting slowly up to 9. Later you wait again: "Next drone is a big one", "Big drone in 11 s". **The fault:** in the moment you hit the first vehicle, the objective goes back to "Wait. 9 of 11 on the bridge".
- **Where:** 1 to 44 s; the wrong text at 46.6 s, a few seconds until the next part; the later waits about 170 s and on.
- **Why it matters:** Little time is what makes this game hard. Here there is too much of it, in the opening.
- **Smallest fix:** Start with 7 on the bridge. In `src/story/bridge.js:904`, drop the "Wait" text once the first one is hit.

### 5. The Long Wire opens with noise, twice. Design.
![](fault_05_wire_noise.jpg)
- **Seen:** A straight flight over a flat field where the last 9 to 11 seconds are pure white noise. Then the same again. Then about 16 seconds of a burnt jammer.
- **Where:** 0 to 58 s.
- **Why it matters:** The best thing to do in noise is nothing. A minute goes by before the mission's real idea, the fiber, arrives, and somebody will think the game is broken.
- **Smallest fix:** Keep one run, cut the second, let full noise last 3 seconds at most, and go to Bram's line about doing it his way at once.

### 6. The game takes the sticks away for too long, and the old card comes back. Design, with one fault.
![](fault_06_no_control.jpg)
- **Seen:** Long films with little happening. **The fault:** when the film ends, the frozen picture of the old hit comes back, so "LAUNCH CREW HIT" and "JAMMER DESTROYED" are shown a second time.
- **Where:** Under the Canopy, 110 to 141 s and 193 to about 228 s. The Long Wire, 150 to 179 s, with the card back at 160 s. Shorter ones: Last Light's ending and Daybreak's roll call, about 20 s each.
- **Why it matters:** The writing is good, but every one of these is a player holding sticks that do nothing. The old card makes it look like an error.
- **Smallest fix:** Clear the hit card when a story film starts. Keep films in the middle of a mission under 10 seconds and let the lines go on over the next flight.

### 7. Block 9 does not tell you what to do. Fault.
![](fault_07_objectives.jpg)
- **Seen:** After a checkpoint you are in the air with no objective and no marker while people talk. In my flight one and a half drones went on that. Later the objective is "Look in the yard", and then "Everybody can see everybody", which is not something you can do.
- **Where:** Third floor, 54 to 71 s. The yard, about 150 s. The open house, 171 s. Daybreak has about 9 s of the same empty box when its third part starts.
- **Why it matters:** "The player must always understand where to go and what to do" is the owner's own rule.
- **Cause:** `src/story/block9.js` waits for all four lines (`yield S.said`) before it sets the goal and marker.
- **Smallest fix:** Set goal and marker first, then let them talk. Replace the text with a deed, for example "Stop them on the floors above and below".

### 8. Training gates stand in the war. Fault.
![](fault_08_training_gates.jpg)
- **Seen:** Red posts with a white bar, from the free flight course, in the field beside the enemy station.
- **Where:** Last Light, Colver, 114 and 142 s, and far away until the end.
- **Why it matters:** It is the first mission. One football goal in a war zone says "level editor".
- **Cause:** `src/world.js:1126` to 1147 builds them in every mission.
- **Smallest fix:** Show them only in free flight and practice.

### 9. The words do not agree with each other. Fault.
![](fault_09_words.jpg)
- **Seen:** The card says GUN TRUCK DESTROYED and Odell says "That's the jeep." A bar reads "He hears you: HOLDING". In the duel the Nightjar takes your drone, and Odell says "We lost that one. Ground fire."
- **Where:** The Last Bus, 38 and 106 s. Under the Canopy, 4 and 39 s. The Front Line, the duel, 17 s. The Train also says "There she is, Magpie. On the viaduct." and "Stay below the rails" twice, the second time while you are inside the wagon (6 to 11 s).
- **Why it matters:** The wrong reason for a loss teaches the wrong thing: you would look for a gun on the ground.
- **Smallest fix:** "Gun truck" in all lines. Give the bar its own words per mission, for example QUIET, LISTENING, HEARD. Give losses to the Nightjar their own reason (`src/story/nightjar.js:389` now says `shot`). In `train.js`, do not queue the two lines the film has already said.

### 10. Steel looks like planks. Partly taste.
![](fault_10_steel_is_wood.jpg)
- **Seen:** The freighter's deckhouse, funnel and mast have wood grain. The tanks in The Front Line look like garden sheds with headlights. The fuel tanks in Last Light have it too.
- **Where:** Dead Water, 60 to 101 s. The Front Line, failure picture at 84 s. Last Light, 124 s.
- **Why it matters:** Dead Water is otherwise the closest to AAA. A wooden ship breaks that at once.
- **Smallest fix:** One painted steel surface (flat paint, weld lines, rust running down from edges) for ship, tanks and armour plates. No new models needed.

## One decision for the owner, not counted above

![](decision_russian_signs.jpg)

The signs in Whiteout and on enemy vehicles are real Russian, `src/sound/shouts.js` has Russian shouts, and `docs/story.md` says outright that the enemy's name for Magpie is Russian. That file made Cyrillic a choice on purpose. But the standing rule says no real nations, and a player who reads it will not think "Voskarya", they will think Russia. Either accept that openly, or use invented words and letters.

## Three things that must not be touched

**1. Whiteout.** Lamps in the storm, the hangar closing, the numbered drones on the shelves, the lights going out over the whole base.
![](good_1_whiteout.jpg)

**2. Dead Water's sea and its order of parts.** The freighter rising over the waves, the hatch, the red engine room, the fast boat, the landing. Change the paint, nothing else.
![](good_2_dead_water.jpg)

**3. The shaft in High Rise, with the lift falling behind you.** Precision, speed and fear in five seconds.
![](good_3_shaft.jpg)

Close behind: the opening film ("Are we alone up here?" "Yes." and then the red light), the thermometer in Blood Run, and the failure screens that give the reason in one plain sentence.

## Smaller things

Faults:
- The Night Drive takes a working drone from you between parts and shows NEW DRONE, with lines like "Fine. Take another.", as if you had asked for it (24, 40 and 62 s).
- The Train, the coupling: "Curve in" goes 90, 30, 20, 60, 80, 90, 70, 30 m, because it depends on the train's speed. A countdown must only go down.
- The Last Bus opens with the title OSTREY, not its own name.
- Six [briefings](briefings.jpg) have no picture of their own, the other nine do: Dead Water, The Train, The Last Bus, Blood Run, The Night Drive and Whiteout. These are some of the best looking missions. The Front Line's picture is in bright daylight, and the mission is at night.
- The service record says "Missions completed 0 of 0" while the menu says "0 of 15".

Taste:
- Fireballs are often yellow and round like cotton wool. Smoke and dust are much better.
- Leaves close to the camera are large flat cards.
- The end report fills the top third and leaves the rest empty. Good place for a last picture from the mission.
- No briefing has a map, so the first look at the ground is from the air.
- The hint on the failure screen comes only the second time you fail in the same way. For a new pilot, the first time is when it is needed.
- The prisoners' arms out of the wagon in The Train look like sticks.

## If only one day is spent on this

Do 1, 3, 7 and 8, the "Wait" text in 4 and the returning card in 6. They look like small changes, and they remove most of the moments where the game seems broken. Then 2, which lifts every mission at once.
