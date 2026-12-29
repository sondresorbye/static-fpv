# The Last Bus

A small town between the lines falls this evening. One bus is left in it, with the wounded and Sabine, the medic. **It drives by itself. You take out what is in its way.**

## The rule of the bus
- He knows the way and drives it from the first second. He stops for one thing only: somebody ahead who can hit him. When they are gone he drives on by himself.
- Everything that threatens him is called on the radio and has a mark: gun truck, launcher, carrier, marksman, enemy drone.
- One line under his bar says what he does: driving, waiting, or stopped. From the air: a red blanket with a white 7 on the roof, yellow lamps, dust.
- A drone that takes a gun truck, a launcher, a carrier or an enemy drone is replaced. Only misses cost.
- The first version (0.8.0, 0.9.0) had you lead the bus with a trail, and lure drones away from it. The owner flew it and did not find it clear, so it is gone.

## Stake
Eleven wounded, a medic and a driver. If the bus is lost, the mission is lost. How badly it is hit decides who gets out alive.

## The parts
| | The goal on the screen | What happens |
|---|---|---|
| 1. The way in | Clear the road ahead of the bus | Gun trucks drive at the bus, stop where they see it and fire. A carrier comes up behind. A launcher waits at the bend of Tanner's Row, and the bus stops short of it. Another truck comes from the square. Three ways in, dealt anew each time the mission starts |
| 2. The bell tower | Hit the marksman from behind | The bus waits at the corner while the carrier comes on. The marksman looks at the square and shoots what is in front of him. The opening at the back of the belfry is the way in; miss it and he shoots you down. Then the bus crosses, and one more gun truck comes |
| 3. Gate Road | Hit the drones before they hit the bus | Five enemy drones, one at a time: down the street, over the roofs, one that weaves, one from behind, one that dives from height. Each has a red lamp. Miss, and you can turn and chase it. Shells fall around the bus all the way. The next drone starts above the bus, facing the threat |
| 4. The gate | Open the gate. You have one drone | Through the space over the carrier in the gate, turn, and into its back. The front is caged: a hit there does nothing |

At the start of a part the bus is patched up (Low 100 %, Normal 92 %, High 75 %), but the number of wounded alive never goes up again.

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

- **The three ways in** are WAYS in lastbus.js. EVENINGS in townmap.js says which street is barred.
- **Mill Street** has a house across it round the bend. **School Lane** west of the arch is barred.
- **Tanner's Row** is narrow and crooked, with washing lines over it.
- **The arch** is high enough for a drone, too low for a bus.

The town is made from one row of dice: a change to a street or to the number of throws moves every house after it. Then check the bus's turns, the launchers' places and the difficulty again.

Every opening that looks flyable is flyable, and what you see is what you hit. Evening, low sun from the west, light in some windows, and lamps at the crossings.

## Limits
Made only when the mission starts, then kept. At most 150 draw calls and 1.3 million triangles from the worst view. Nothing is compiled or uploaded in flight.

## Difficulty
`node test/bus.mjs [A|B|straight|high] [way|bell|hunter|gate|whole] n=24 danger=[0.5|1|2]` flies it without a picture. A is a first timer, B knows the mission. "whole" counts the first failure as a loss, which a player with checkpoints does not have to. They are simulated pilots, not people.

The whole mission, n=24 each:

| | Low | Normal | High |
|---|---|---|---|
| B, knows it | 100 % | 54 % | 4 % |
| A, first timer | 88 % | 4 % | 0 % |

Straight and high: 0 of 24 on Normal. Numbers for High before this version were wrong: `level()` never found them, and High used Normal's.

## Files
townmap.js the streets, follow.js the driver, bus.js the bus, town.js the houses, ambush.js the launcher, trucks.js the gun trucks. lastbus.js builds it and has parts 1 and 2, raids.js part 3, gate.js part 4 and the end, shells.js the mortars, busride.js what they share. test/buspilot.js has the pilots.
