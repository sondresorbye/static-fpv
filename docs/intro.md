# The intro: the 62 seconds before Last Light

What plays before the first mission, as it is built on the branch `play/intro`. The code is `src/story/intro.js` (the director, the title, the pickup), `map.js` and `night.js`. The first storyboard is on `media/story`, films of the real thing are on `media/intro`.

**What the player should know afterwards:** there is a river and a bridge. Voskarya wants it, Tarnistan is in the way. Nine people hold the trench. The pilot before you was very good, and something up there was better. She is not coming back. You have her goggles now.

**What the player should feel:** first cold, then fast, then sick, then in a hurry.

## The names
Decided: Voskarya and Tarnistan.

| | Name | Why |
|---|---|---|
| **Them** | **Voskarya** | Sounds Slavic, and like something large. No such country, town or game that we could find |
| **Us** | **Tarnistan** | The land around Tarn, the town that is already on the map and in recorded lines |
| If not | Voskovia or Morozovia, and Velistan or Ardistan | Second choice. Valestan is a village in Iran, and Ardistan is in a novel by Karl May |

They are written in one place, `src/names.js`. Change them there and the map and the subtitles follow. The recording of `in.wants` must then be made again. The enemy is an army and a regime, not a people: nobody in the game has a name for them that is meant to hurt.

## Rules for the whole thing
1. Nobody explains. Odell reads a map, a pilot works, a mechanic drives. We overhear them.
2. The music is the signal: five notes, first as Morse, so quiet on the map that you are not sure. It grows through the night and stops dead when the red eyes have gone past her. After 1.15 seconds of nothing comes the blow at the title. In the pickup it begins again under the engine, and its last chord is when you put the goggles on, inside the mission. The low note under the map is a motor, and in the night it comes nearer.
3. Everything is the game's own picture. The night looks exactly like flying, because the player shall think: this is what I am going to do.
4. Any key, any switch on the radio, or yes on the sticks (throttle down, roll right) skips to the start of Last Light, at any moment, at once. It plays by itself the first time only. After that there is a button on the page of the mission, "Watch the opening".
5. Subtitles as everywhere else in the game. No other text on the screen than the camera's own and what is written on the map.
6. Black, grey and white in the title. No purple.
7. Nobody dies on the screen.

---

## Scene 1. The map (0:00 to 0:20)
Odell, 52, was a surveyor before the war. This is her map, and she draws on it while she speaks. It is drawn from the ground of the game, so what the pencil shows is where the missions are.

| Time | Picture | Words |
|---|---|---|
| 0:00.1 | A click, and a lamp comes on at the second try over a worn map. The blue pencil is already moving: along the river to the bridge, and a ring round it | |
| 0:02.0 | | **Odell:** "One river. One bridge that will take a tank." |
| 0:05.4 | She writes VOSKARYA in red north of the river while she says it, and TARNISTAN in green south of it | **Odell:** "Voskarya wants it. We're Tarnistan. |
| 0:08.4 | Dusk, a country road, a long lens. A column with its lights on comes at us out of the dust. We never see the end of it | We're in the way." |
| 0:10.3 | A street in Ostrey, evening. Light in the windows, people on their way home, two children with a red ball | |
| 0:11.4 | | **Odell:** "Ten days ago nine thousand people lived here." |
| 0:12.9 | The same picture, today. The washing still hangs there, and the ball lies where it stopped. The last bus stands with its lights on | |
| 0:15.4 | The whole map. Twenty red boxes in the north, nine green strokes behind a trench | |
| 0:15.9 | | **Odell:** "Nine people, in a trench dug for thirty." |
| 0:19.4 | The third red arrow is not finished. The lamp goes out | |

## Scene 2. The night the line broke (0:20 to 0:46)
Through a drone camera. Somebody else is flying. An FPV drone can only be used once, so she has three.

| Time | Picture | Words |
|---|---|---|
| 0:20.0 | Drone one, low over our own trench. Shells fall round her. A flare goes up and lights everything at once: twenty vehicles, men running between them, tracers across the picture. The light moves, and the shadows run | |
| 0:20.8 | | **Odell:** "Magpie. I count twenty." |
| 0:23.0 | She lets the first vehicles go by, a metre away | **Teague:** "I've got three." |
| 0:27.0 | She goes left, into a truck. It fills the picture and blows up. Then static | **Odell:** "One." |
| 0:28.4 | Drone two, from behind, past the truck she just hit. Its tank goes as she passes | **Teague:** "They're through. Coming round behind." |
| 0:32.0 | Left again, in under the cage of a tank, which fills the picture. Static | **Odell:** "Two." |
| 0:33.0 | Drone three. It has gone quiet. She flies slowly past what she burned. For half a second there are two tiny red points above the flames. Nobody sees them the first time | |
| 0:36.8 | | **Teague:** "Odell. Are we alone up here?" |
| 0:40.0 | | **Odell:** "Yes." |
| 0:43.0 | Two red eyes come at her, and **go past**. It could have hit her drone. It does not want it | |
| 0:44.2 | She turns after it, and sees where it is going: to the dugout with the antenna, where the signal comes from. A flash | |
| 0:44.4 | FAILSAFE. The picture is still there, but nobody is flying. The motors stop and the drone falls into the grass. Static | |
| 0:45.0 | | **Odell:** "Magpie." |

Nobody answers. That is the clue, and there is no other. The drone was fine. The link was fine. It was the other end that went away. Somebody who flies FPV understands it at the word FAILSAFE, everybody else when Bram says "Those were hers."

Twenty attack, she takes two, eighteen get through. That is the number Odell already says in Last Light.

Odell's "Yes" is wrong. She is the one who is never wrong, and this time she is. The story uses that later (`docs/story.md`). And it is how Nightjar works from now on: first it finds your drone, then it follows your picture home.

## Scene 3. The title (0:46 to 0:51)
The sound is cut, not faded: 1.15 seconds of nothing. Then one deep stroke, and STATIC comes together out of the noise, in white on black. A click: somebody lets go of a radio key.

## Scene 4. You (0:51 to 1:02)
The evening after, on the bed of Bram's pickup, facing backwards.

| Time | Picture | Words |
|---|---|---|
| 0:50.6 | The field runs away behind you. In your gloves is a pair of goggles with a cracked glass | |
| 0:52.1 | You turn them. The sky is in the glass, and your own head, with the crack across it | **Bram:** "Those were hers." |
| 0:54.3 | You look up. Far away behind you something is following | **Bram:** "She always went left. So it waited there." |
| 0:59.2 | The drone on the board, and a number in chalk | **Bram:** "You're Magpie now." |
| 1:02.0 | Last Light. The goggles go on, and the picture comes | |

The scene reads the start of the mission (place, speed and heading) and plays its seconds backwards from there, so it ends in the first picture of Last Light whatever that is.

---

## The words
| Id | Who | Line | Direction | Status |
|---|---|---|---|---|
| `in.river` | Odell | One river. One bridge that will take a tank. | low, dry, close. She draws while she talks | new |
| `in.wants` | Odell | Voskarya wants it. We're Tarnistan. We're in the way. | the same tone. The last sentence is as near to a joke as she gets. Say vos-KAR-ya, TAR-ni-stan | new |
| `in.ostrey` | Odell | Ten days ago nine thousand people lived here. | no weight on it. The number does that | new |
| `in.nine` | Odell | Nine people, in a trench dug for thirty. | slower. She knows all nine | new |
| `in.twenty` | Odell | Magpie. I count twenty. | fast, low, on the radio. A number, not a warning | new |
| `in.three` | Teague | I've got three. | flat, a fact. Three drones, twenty vehicles, and she does not comment on it | new voice |
| `db.m.n1` | Odell | One. | | recorded |
| `in.behind` | Teague | They're through. Coming round behind. | dry, no hurry, although there is one | new voice |
| `db.m.n2` | Odell | Two. | | recorded |
| `in.alone` | Teague | Odell. Are we alone up here? | an ordinary question, like "did you lock the door?" | new voice |
| `ll.yes` | Odell | Yes. | | recorded |
| `in.magpie` | Odell | Magpie. | flat, as if she reads it off a list. Not a question | new |
| `in.hers` | Bram | Those were hers. | over the engine, does not turn round | new |
| `in.left` | Bram | She always went left. So it waited there. | the same. A mechanic who says why something broke | new |
| `in.now` | Bram | You're Magpie now. | after a pause. An order, and a kindness | new |

**12 new lines, 367 characters**, about 150 of the budget for one take of each.

### Teague's voice
Chosen by the owner out of three: Juno (`voice/tool/cast.json` on `play/music`). "Dry, Detached", a young Canadian voice. Dark, calm, flat, matter of fact: somebody who is very good and does not need to say so. Slow is fine, every line has room for it. She does not sound like a heroine, and not like somebody who is about to die.

Close to the microphone, headset sound, no breath, no whisper, no "action". Must be easy to tell from Odell (older, drier, slower) and Sabine (softer).

## Twenty seconds for a promo video
Scenes 2 and 3 only, no text before the logo: headlights and "I count twenty", the truck, "One.", the tank, "Two.", then the quiet, "Are we alone up here?" "Yes.", the red eyes, the flash, FAILSAFE, "Magpie.", nothing, STATIC. Everything important is in the middle third, so it can be cropped to a standing picture for phones.

---

## What the editor said about the first draft
- *"They need that bridge to get into our country" is a line from a briefing.* Nobody talks like that about their own valley. **New:** "Voskarya wants it. We're Tarnistan. We're in the way."
- *"It worked that out" is a line from a trailer.* **New:** "So it waited there." It says what happened, and it is worse.
- *The numbers do not add up.* Eighteen attacked, she took two, and the next evening Odell counts eighteen. **New:** twenty attack.
- *You burned Ostrey down on day ten. In The Last Bus it falls on another day.* **New:** the town is empty, not dead. The lamps are on, and the bus still runs.
- *Odell answered "No" to "Is there anybody else up here?".* Correct, and forgettable. **New:** "Are we alone up here?" "Yes." Now one word from a careful woman is wrong, and she has to live with it.
- *Too much was said in the pickup.* Bram had four lines in seven seconds, while somebody shot at him. **New:** three, with air between them.
- *Why does she have three lives?* Because it is a drone, and nobody had told the player. **New:** the counter in the corner, "I've got three", and static between them. After that nobody needs to have it explained in the first mission.
