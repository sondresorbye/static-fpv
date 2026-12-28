# Mission review

Version 0.3.0 (196af67), Normal. Flown by scripted pilots (a "first-timer" and an "expert") and judged from still pictures. No human has flown for this review. Marks are my judgement; numbers are measured.

## 1. The missions

| Mission | Tension | Variety | Clarity | Memorable | In one sentence |
|---|---|---|---|---|---|
| Last Light | 6 | 8 | 5 | 8 | Great opening and barn, then an unfair chase and a quiet flight to the fuel. |
| Under the Canopy | 7 | 6 | 7 | 8 | The hunter is the best idea in the game, but you hardly see it. |
| Block 9 | 7 | 8 | 6 | 9 | The front of the house falling open is the story you tell a friend. |
| The Bridge | 9 | 8 | 6 | 9 | The best mission, but its last strike can be won by flying high. |
| The Front Line | 5 | 4 | 4 | 2 | Ten minutes of similar calls, ending in a report page. |
| Ruin Run | 5 | 6 | 8 | 4 | A good course with nobody to beat but yourself. |
| Free Flight | 2 | 3 | 6 | 2 | A place to test, not a mission. |
| The way through | 6 | 6 | 5 | 4 | Quick start, but the finale is open from day one and has no ending. |

**Where the time goes.** Tense means a round within 4 m, a hit, or a hunter or missile on you.

| Part | Length | Tense | Transport, waiting |
|---|---|---|---|
| Last Light, fuel at Colver | 63 s, 33 of them film | 0 s | 27 s |
| Canopy, hunter (first-timer) | 33 s | 23 s | 10 s |
| Block 9, third floor | 32 s | 3 s | 26 s |
| Bridge, first two parts | 79 s | 34 s | 14 s |
| The Front Line, whole (expert wins) | 606 s | about 183 s | about 336 s |

## 2. The ten best improvements

Most fun for the work first.

1. **Make the last ring on The Bridge a real gap.** *Now:* fly the heavy drone high, dive at the mark, and the bridge falls 15 seconds after the checkpoint. *Instead:* the charge only counts from the far side, through the arch. A drone shot down early breaks nothing. **Small.** `src/story/bridge.js`, `src/gaps.js`

2. **Fix the chase in Last Light.** *Now:* the first try starts about 350 m behind the truck, with the marker still on the barn. The retry starts 62 m behind and is over in 7 seconds. *Instead:* always start about 120 m behind, with men firing from the truck bed and a bend that punishes a straight line. **Small.** `src/story/tur.js`

3. **Make the radio tell the truth.** *Now:* it sends you into a machine gun, tells you to wait while trucks escape, and scolds you for hovering when hovering was the order. *Instead:* fix the faults in section 3. **Small.** `src/lines.js`, `src/threats.js`, `src/story/`

4. **Lock The Front Line until The Bridge is done.** *Now:* a new player can start with the finale. *Instead:* it is earned. **Small.** `src/campaign.js`

5. **Cut The Front Line from six parts to four.** *Now:* five breathers of 16 seconds, and repeated gather, stretcher and probe calls. *Instead:* one new problem in each part, and a last push into the trench itself. Use Hollis, Odell and Bram, not "Command" and "Observer". **Medium.** `src/frontplan.js`, `src/stake.js`

6. **Let the player see the hunter.** *Now:* it comes from behind, so it is mostly sound and text. *Instead:* it first crosses in front of you between the trees, then turns. After a miss it comes back from the side. **Medium.** `src/story/canopy.js`, `src/airthreats.js`

7. **Make Colver dangerous.** *Now:* the northern route gives 27 seconds without a shot near you, and the fuel burns before the escaping tank matters. *Instead:* the vehicles start leaving as you arrive, and the gun turns north when it hears you. Choose: fast and heard, or slow and maybe too late. **Medium.** `src/story/tur.js`

8. **Give the campaign an ending.** *Now:* "The line held", numbers, "Fly again". *Instead:* relief walks in at dawn, you land the last drone in the trench, and Odell calls the names. Who answers depends on what you did, which the game already saves but The Front Line never reads. **Large.** `src/frontplan.js`, `src/campaign.js`, `src/story/`

9. **Make straight flight fail in the wood and the stairwell.** *Now:* the first two riders and the stairwell fall to a straight run. *Instead:* the first rider leaves the road when he hears you, the second runs if you come fast, and the landing is hidden until you are inside. Give the player a job while they talk on Block 9's third floor. **Medium.** `src/story/canopy.js`, `src/story/block9.js`

10. **Give Ruin Run a rival, and cut Free Flight as a mission.** *Now:* only your own best time. *Instead:* a ghost of your best lap, three target times, and a lap with a hunter behind you. Turn Free Flight into a two-minute school in dodging and gaps, offered before Last Light. **Medium.** `src/gaps.js`, `src/missions.js`

**Order:** Last Light, Under the Canopy, Block 9, Blind Them, The Bridge, The Front Line. Keep Blind Them away from Canopy, since both are air hunts. Daybreak belongs second, where its story follows Last Light, but only if it is no longer calm. Otherwise cut it.

## 3. Dull tricks and faults

**Tricks that win** (from the checkpoint):

| Where | Trick | Wins |
|---|---|---|
| Bridge, last ring | High, then dive at the mark | 12 of 12 |
| Bridge, piers | Same | 8 of 8 |
| Block 9, stairwell | Same | 8 of 8, in 11 s |
| Last Light, chase | High, level or straight | 9 of 9 |
| Canopy, first rider | Straight or level | 6 of 6 |
| Canopy, sitting rider | Straight, ignoring stealth | 3 of 3 |

Hovering at the mark never won. No trick won in the fields, barn, Colver, the hunter part, the rest of Block 9, or the first bridge parts.

**Faults:**

- **Last Light, chase:** play on from the barn without a restart. The new drone starts far behind. All four runs I checked lost the truck.
- **Last Light, Colver:** Odell says to come from the east "if you want some peace". From the east, the machine gun shot down 2 of 3 drones. The north is the quiet side.
- **The Bridge, first part:** do not fly. At 77 seconds, after two trucks have escaped, the goal changes from "Stop the first one" back to "Wait. 8 of 10 on the bridge". Ten seconds later you fail.
- **Block 9, third floor:** you are told to be heard outside his window. Get shot there and the game says "You stood still." There are also about 15 seconds with no goal on screen.
- **Block 9, start:** "There's an open window right beside it" can come when you are already inside.
- **Canopy:** one kill can be counted twice, "That was one" together with "That's two". "The hunter found a tree" came three times in 30 seconds.
- **The Front Line:** up to seven lines of information over small arrows and an almost empty field.

**Is it hard enough?** Mostly. The first-timer failed 4 to 6 times on Block 9 and 5 or 6 times on The Bridge before finishing. In The Front Line the expert won 2 of 3 and the first-timer 1 of 3.

## 4. Questions for you, after ten minutes

1. Last Light: did you understand why you lost the truck?
2. Canopy: did you know where the hunter was, and did it scare you?
3. Block 9: is the stairwell exciting, even though it is easy?
4. The Bridge: did you go through the arch, or straight at the mark?
5. The Front Line: when did you first want it to end?
6. When you were shot down, did you know who did it and what to do differently?
7. Which moment would you show a friend?

## Pictures and repeating the tests

[Pictures](https://github.com/sondresorbye/static-fpv/tree/media/review). Timelines and tricks: `cd test; python3 review.py parts bro B,A,straight,high,level,hover n=6`. Results vary a little.
