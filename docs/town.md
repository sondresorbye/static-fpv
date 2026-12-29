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
| 1. Find a way | Lead the bus from the depot to the square | An enemy carrier comes down behind it, street by street. A launcher waits at the end of Tanner's Row | Which street, and what to spend drones on: the carrier behind him or the launcher in front | A wrong street must be backed out of. Go high and he stops, but every second the carrier is closer |
| 2. The bell | Kill the sniper in the bell tower, through the belfry from behind | The sniper. He hears you, unless the bell rings. The carrier creeps up on the bus at the corner | Rush for the first ring, or stop the carrier and wait for the next | Miss the opening and he shoots you down |
| 3. Market street | Get past two ambush teams | One team on each side of the covered market | Take one team, or lead the bus through the market hall | Hall: slow and tight. Street: the other team gets its shot |
| 4. The hunter | Shake off an enemy drone | It goes for the bus, and for you | Lose it round corners and under arches, or make it hit a wall | Your last drones |
| 5. The gate | One exact hit to open the way out | Everything behind you | None. One drone | Miss, and the town closes |

**Finish:** the bus goes over the hill in the last light. The bell rings once more. The town goes dark behind it.

**Failure:** the camera is inside the bus, looking out. A flash, static, MISSION FAILED, and one sentence that says why.

## Checkpoints
At the start of every part. The state of the bus is kept.

## The town
About 250 by 250 m, centre at x -325, z 562. North is up. Streets are 5 to 9 m wide.

```
      N   own trench, 150 m
                                   [DEPOT]
     .------ Mill Street ---X------+  J1
     |       (house fell)          |
     |                        Kiln |
     |      Tanner's Row           |
     |     +--------------J3-------+  J2
     |     |               |low    |
   +-+-----+--+            |arch   | School Lane
   |  SQUARE  |            |       | (enemy carrier)
   |          |            +---X---+
   |[CHURCH]  |
   +--+-------+
      | Market Street
  J8 -+=[ MARKET HALL ]
   |
 [PETROL]     [SCHOOL]
   |
 [ GATE ]
   |
   '---- road over the hill, south
```

- **Mill Street** looks best from the depot: wide and straight. A house lies across it round the bend.
- **Tanner's Row** is the way: narrow and crooked, with washing lines over it.
- **School Lane** has an enemy carrier parked in it.
- **The arch** is high enough for a drone, too low for a bus.

Every opening that looks flyable is flyable, and what you see is what you hit. Evening, low sun from the west, light in some windows, and lamps at the crossings where you choose.

## Limits
Made only when the mission starts, then kept. At most 150 draw calls and 1.3 million triangles from the worst view. Nothing is compiled or uploaded in flight.

## Difficulty on Normal
Beginner under 15 %, good pilot 40 to 60 %, flying straight 0. Measured part by part.
