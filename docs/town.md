# The Last Bus

A small town between the lines falls this evening. One bus is left in it, with the wounded and Sabine, the medic. The driver cannot see round the corners. You can. **He drives the street you lead him into.**

## The rule of the bus
- Fly low along the streets and he drives your trail, however far ahead you are, up to about ten metres behind the furthest point. Turn back to look: the trail stays, and he keeps coming. 35 to 45 km/h on the straights.
- Take another street and the trail goes that way from there. He backs out if he has to. It is slow, and it costs the time you have.
- Above the roofs he stops and the trail is forgotten. It begins again where he sees you low. Climb to look for the way, but up there you are seen and shot at.
- What you have seen, he knows: he does not drive into a street you have seen is shut, nor in front of a launcher you have found. What you have not looked at, he drives into.
- Out of his sight and with no trail he waits and flashes his lights.
- One line under his bar always says what he does. From the air: a red blanket with a white 7 on the roof, yellow lamps, dust.

## Stake
Eleven wounded, a medic and a driver. If the bus is lost, the mission is lost. How badly it is hit decides who gets out alive.

## The parts
| | What you do | What hunts you | The choice | The price |
|---|---|---|---|---|
| 1. The way in | Lead the bus 210 to 310 m from the depot to the square | A carrier comes up the road behind it. A launcher waits at the end of Tanner's Row | Weir Street, Rope Walk or Mill Lane. One is barred and one has a gun in it, dealt anew each time the mission starts, and the same after a failure | A wrong street must be backed out of. A drone 60 to 80 m ahead has seen it in time |
| 2. The bell tower | Kill the sniper in the bell tower, through the belfry from behind | The sniper. He hears you, unless the bell rings. The carrier creeps up on the bus | Rush for the first ring, or stop the carrier and wait for the next | Miss the opening and he shoots you down |
| 3. Market Street | Take one of two launchers and lead the bus through the street it covered | Mortars. A bus that stands still is found: the first shell is 12 m off, the second 7, the third hits | The launcher by the pump (Market Street, wide) or the one behind the hall (tight, but the roof stops shells) | One rocket is the end of the bus |
| 4. Gate Road | Get him to the last corner | Armed drones, one after another. Each that gets through is half the bus | Fly close in front of it and take it round a corner, or give a drone for it. Lead fast and fewer come | Five drones |
| 5. The gate | Through the space over the carrier in the gate, turn, and into its back | Two men on the towers shoot whoever goes over the wall. The carrier behind comes on | None. One drone | Miss, and the part starts again |

Front and roof of the carrier in the gate are caged: a hit there does nothing. At the start of a part the bus is patched up to at least three quarters, but the number of wounded alive never goes up again.

**Finish:** the bus goes over the hill in the last light. He pushes the wreck out of the gate in front of him. The bell rings once more. The lamps of the town go out one by one behind it, and Sabine says how many are left.

**Failure:** the camera is inside the bus, looking out. A flash, static, MISSION FAILED, and one sentence that says why.

## Checkpoints
At the start of every part. The state of the bus is kept.

## The town
About 250 by 250 m, centre at x -325, z 562. North is up. Streets are 5 to 9 m wide.

```
      N   own trench, 150 m
         .----- Mill Street ------+---- Mill Lane ---.
         |     (house fell)       | J1               |
         |                   Kiln |                  |
         |     .--- Tanner's Row--+-- Rope Walk -----+ E1
   +-----+-----+ NE     |low      | J2               |
   |  SQUARE   |        |arch     | School Lane      | Canal
   | [CHURCH]  |        |         + M1               | Road
   +--+--------+        +---------' `--- Weir St. ---+ E0
   J7 | Market Street                                | \
  J8 -+=[ MARKET HALL ]                              |  South Road
   |                                              [DEPOT] (enemy)
   | Gate Road  [SCHOOL]
   '-------------------.
                    [ GATE ]
                       '---- road over the hill, south
```

- **The three ways in** are EVENINGS in townmap.js: which street is barred, and where the gun is.
- **Mill Street** has a house across it round the bend. **School Lane** west of the arch is barred.
- **Tanner's Row** is narrow and crooked, with washing lines over it.
- **The arch** is high enough for a drone, too low for a bus.

The town is made from one row of dice: a change to a street or to the number of throws moves every house after it. Then check the bus's turns, the launchers' places and the difficulty again.

Every opening that looks flyable is flyable, and what you see is what you hit. Evening, low sun from the west, light in some windows, and lamps at the crossings where you choose.

## Limits
Made only when the mission starts, then kept. At most 150 draw calls and 1.3 million triangles from the worst view. Nothing is compiled or uploaded in flight.

## Difficulty on Normal
Beginner under 15 %, good pilot 40 to 60 %, flying straight 0. Measured part by part. `node test/bus.mjs [A|B|straight|high] [way|bell|market|hunter|gate|whole] n=20` flies it without a picture. "whole" counts the first failure as a loss, which a player with checkpoints does not have to.

The whole mission on Normal, last build: beginner 15 % (n=20), good pilot 63 % and 38 % (two runs of 24, 50 % together), straight and high 0 (n=12 each). On High the good pilot gets 1 of 12.

The numbers for High in the code (the last one in every `level(...)`) are not in use: `level()` never found them, and with them the good pilot got 0 of 12 through the market. High is Normal with better aim until they are measured. Low has its own numbers from 0.8.0.

## Files
townmap.js the streets, follow.js the driver, bus.js the bus, town.js the houses, ambush.js the launchers. lastbus.js builds it and has parts 1 and 2, market.js part 3, duel.js part 4, gate.js part 5 and the end, busride.js what they share. test/buspilot.js has the pilots.
