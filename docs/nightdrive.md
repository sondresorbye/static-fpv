# The Night Drive

The night to day eighteen, just before The Front Line. Bram drives the last batteries to the trench on a road that is not on the map, without lights. You sit in the back, as in Last Light. Here nobody drives after you: small drones hunt the truck, one pilot shows them the way, and Nightjar waits where you usually fly. It is the last time anybody hears Bram.

What no other mission has: you **push** something off your own truck with the frame, you fly **towards a picture**, you make the enemy hit a wall by **not doing what you usually do**, and you **land** on a truck that drives.

## Part by part

| Part | What you do | It ends when | You lose when |
|---|---|---|---|
| The passengers | Two drones hold on to the truck and tell the guns where it is. No load. Touch them at the truck's speed. The first touch makes each jump to another place, the second throws it off. Harder than about 4 m/s breaks your drone and hurts the truck | Both are off | The shells have walked in on the truck |
| Their eyes | Their picture of the truck lies over yours. It gets clearer the nearer the sender is, and the straighter you fly at it. The sender stands behind one of three openings in a railway bank, a new one each try. Over the bank you are shot | The relay truck is hit, and every drone it led falls down | Their drones have hit the truck too often |
| The other way | Walls across the village street, an opening on each side. One hunts you, one goes for the truck, and Nightjar sits dark in the opening you took last. Take the other one, and the one behind you hits the wall | Both have hit a wall. Nightjar puts its lamp on, looks, and leaves | The truck is hit too often, or leaves the village first |
| The last battery | Three drones, the first with the rest of an old battery. Look at the crossroads under two lines of tracers. A gun truck stands there: hit it, and its rounds go up one after the other. Then land the last one on the board. It catches within 1.5 metres and about 2 m/s against the truck | A drone stands on the board | You lose both, or the truck arrives first |
| The lights | He lets you off, puts the lights on and drives the other way. Where they shine stands a truck with rockets, under a roof that is open in front and behind | The rockets are hit | They are fired |

## Bram

Nothing you do changes it, and no text says it is your fault. A drone falls on the cab at the end of part two whatever you did ("I'm fine. Keep flying."). In part five he chooses to be seen. When the rockets are gone the truck stands still with one lamp, the driver's door open and steam from the hood, and what he drove at burns ahead of it. The camera does not move. He asks what he always asks: `ll.eaten`, the line from the first evening. If Joss is dead he only says "Tully." Three seconds later the lamp goes out, and after two more it is over (`stands` in nightend.js). Nobody is shown, and nobody says what it means. The Front Line knows.

## The night

Near black above, a little lighter along the horizon, and the fog (`air` in `SKYN`, nightroad.js) must always be darker than the horizon (`hor`), or trees far away get a pale ragged edge. What one sees comes from something: the moon on the wet wheel tracks (`wet`), the fires, and what the camera of the drone sees close up. The last two borrow the two lamps of the explosions when nothing goes off (`light`, through `idle` in fx.js), so they cost nothing.

## How it is made

- `nightdrive.js` the parts and every number (NUM: Low, Normal, High). `nightroad.js` the road, the forest, the bank, the light. `nightvillage.js` the walls, `Pack` and where Nightjar waits. `nightfoes.js` passengers, divers, relay. `nightend.js` tracers, landing, headlights, rockets. The truck, its damage and the bed are those of Last Light: `ours(S, at, {track})` in pursuit.js.
- What Nightjar believes is `S.m.way`, kept by `Habit`, `learn` and `expects` in `nightjar.js`. That file is the one from The Front Line, unchanged: change it there.
- The ground is painted once (`paint` in nightroad.js) and put back in `close`. The map ends at 1200 metres.
- `S.pick.vel` tells units.js how fast the truck goes, so that a touch counts by the speed against it. Other missions do not set it.
- `S.bare(true)`: no load. The words PAYLOAD SAFE are not shown then.
- `S.feed.mix`: their picture over all of his own, see `leak` in nightdrive.js.

- Their picture, how much of it is clear: straight at the sender 20 % from 237 metres, 36 % from 126, 61 % from 84. Flying away from it, a third of that within a second.

## Tests

`node test/night.mjs [passengers eyes way home lights | whole] [first | knows] [acro] n=25`. The pilot is test/nightpilot.js, with the hands from chasepilot.js. Pictures: `NIGHT=1 node test/chaselook.mjs out.jpg way knows 1 2 5 9` (BIG=1: large, and every picture is kept). Film: `NIGHT=1 node test/chasefilm.mjs out.mp4 way:0:14`.

The whole mission without failing, Normal: in ACRO (`acro`, how the owner flies) one who has never seen it 11 of 100, one who knows it 58 of 100. In ANGLE 1 of 25 and 8 of 25. High, ACRO, knows it: 4 of 25. The strongest number is `close` in the village, the seconds before the one behind has him: 4.2. At 3.6 nobody new gets through, at 3.1 nobody at all. Low: 19 of 20, and never seen it 14 of 20 (before the rockets got more time there). About two minutes. The rockets are counted from when his lamps find them, not from the film before it, so that nobody loses time by flying on.
