# STATIC, the promo video

- `static-promo.mp4`: lying, 1920x1080, 30 pictures a second, 60.0 s
- `static-promo-standing.mp4`: standing, 1080x1920, 30 pictures a second, 19.2 s. Drawn standing, not cut out of the lying one

All shots are flown in the game, version 0.12.0 (df14847). The tools are in `promo/` on the branch `play/promo`.

**The idea.** You are a pilot, and you only see what the drone sees. The link gets a little worse with every shot, until it is gone. Silence. Then somebody hands you another drone.
The music goes at 100 beats a minute, one beat is 0.6 s. Every cut stands on a beat. The noise comes in short bursts between what happens, not over it.

## The lying film
| # | From | Length | Name | Shot | What lands on the beat | Link |
|---|---|---|---|---|---|---|
| 1 | 0 | 2.4 | `search` | Black. Static that searches | The picture finds its signal. **Bram: "You're Magpie now."** | - |
| 2 | 2.4 | 3.6 | `jeep` | Last Light. Low over the field, up beside the jeep in its dust |  | 100 % |
| 3 | 6.0 | 2.4 | `block` | Block 9. In through the wall, down the corridor | The squad at the end | 98 % |
| 4 | 8.4 | 3.0 | `train` | The Train. In at the back of the open wagon, out at the front | Out in the light | 96 % |
| 5 | 11.4 | 3.6 | `bow` | Dead Water. Down between the waves, past the bow | The bow stands up over him | 93 % |
| 6 | 15.0 | 2.4 | `assault` | The Front Line, before dawn. Under a flare, low between the tank and the men beside it | Shells on both sides | 88 % |
| 7 | 17.4 | 4.2 | `dive` | High Rise. Straight down on the tank, then from outside | The hit, at 19.7 s | 84 % |
| 8 | 21.6 | 3.0 | `ward` | Blood Run. Through the rooms, out of the hole in the wall | Out in the light | 81 % |
| 9 | 24.6 | 3.0 | `bus` | The Last Bus. Behind the drone that flies at the bus | He takes it, at 27.0 s. The picture dies | 77 % |
| 10 | 27.6 | 3.0 | `boat` | Dead Water, dusk. Down on Bram's boat | Touch down | 74 % |
| 11 | 30.6 | 2.4 | `glass` | The Long Wire. Smoke, a glass thread and two frames | Through the second frame | wire |
| 12 | 33.0 | 1.8 | `doors` | Whiteout. In between the hangar doors | The hall opens | 69 % |
| 13 | 34.8 | 4.2 | `rows` | Whiteout. Along the shelves, all of them blinking | **Odell: "There are hundreds. All of them numbered."** | 62 % |
| 14 | 39.0 | 3.6 | `fuel` | Colver. Over the truck, past the pumps and the house, into the fuel | The hit, at 41.4 s | 55 % |
| 15 | 42.6 | 4.2 | `duel` | The duel. Nightjar crosses close in front of the lens, turns round out there and comes back | **Odell: "It's right behind you."** It fills the picture at 43.8 s | 49 % |
| 16 | 46.8 | 4.2 | `missile` | The Bridge. Missile lock, the numbers count down | The hit, at 50.4 s. SHOT DOWN for a blink | 48 to 0 % |
| 17 | 51.0 | 2.4 | `silence` | Black | Nothing at all | - |
| 18 | 53.4 | 2.4 | `again` | A new picture finds its signal: off the back of the pickup | **Bram: "Get one up, Magpie!"** | - |
| 19 | 55.8 | 4.2 | `title` | **STATIC.** A little later: Play it in your browser, sondresorbye.github.io/static-fpv | The title on the blow | - |

## The standing film
| # | From | Length | Name | Shot | What lands on the beat | Link |
|---|---|---|---|---|---|---|
| 1 | 0 | 2.4 | `jeep` | Last Light. Low over the field, up beside the jeep in its dust |  | 100 % |
| 2 | 2.4 | 1.8 | `train` | The Train. In at the back of the open wagon, out at the front |  | 92 % |
| 3 | 4.2 | 1.8 | `block` | Block 9. In through the wall, down the corridor |  | 86 % |
| 4 | 6.0 | 3.0 | `fuel` | Colver. Over the truck, past the pumps and the house, into the fuel |  | 74 % |
| 5 | 9.0 | 1.8 | `rows` | Whiteout. Along the shelves, all of them blinking |  | 68 % |
| 6 | 10.8 | 1.8 | `duel` | The duel. Nightjar crosses close in front of the lens, turns round out there and comes back | **Odell: "It's right behind you."** It fills the picture | 56 % |
| 7 | 12.6 | 2.4 | `missile` | The Bridge. Missile lock, the numbers count down | The hit. SHOT DOWN for a blink | 48 to 0 % |
| 8 | 15.0 | 1.2 | `silence` | Black | Nothing at all | - |
| 9 | 16.2 | 3.0 | `title` | **STATIC.** A little later: Play it in your browser, sondresorbye.github.io/static-fpv | The title on the blow | - |

## Three shots the owner should fly himself
`jeep`, `dive` and `duel`: there a hand on the stick is seen best. Developer mode, fly, "Save all", then make a film of the flight and give it the name of the cut. How: `promo/README.md` on `play/promo`. The rest of the film stays as it is.

## What is arranged for the film
- The flying is done by test pilots and along lines laid out for the film, with the game's own physics in acro. Rounds do not take the drone except where the film needs it.
- In `duel` the way Nightjar flies is laid out. In the game it chooses for itself.
- In `assault` the men, the flare and the shells are placed for the camera. In `bus` the smoke behind the enemy drone is taken away, because it hid it.
- How good the link is, is chosen for each cut. The game's messages are taken away. The instruments in the goggles are the game's own.
- Signs with Cyrillic letters are blank in the film. **They are still in the game**: the fuel drums at Colver and the sign over the hangar in Whiteout.

Not shown: how Bram's story ends, the roll call, the wreck of Nightjar.
