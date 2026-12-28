# The campaign: six missions, one squad

This is the script and the direction. The code is in `src/campaign.js` (the framework) and `src/story/` (the missions). Everything that is said over the radio is in `src/lines.js`. How to make a new mission: the comment at the top of `src/campaign.js` explains the building blocks, and `src/story/tur.js` is a complete example.

Missions 1, 2 and 5 are described here the way they play in the game. For the others that are not made yet, what is written is the plan. The code still uses the internal names from before the people got their English names (`orre` is Odell, `tur` is Last Light, and so on), because saved games depend on them. The list is in `src/story/crew.js`.

## What the player should be left with
You are the pilot, call sign **Magpie**. You never meet the people you help, you hear them and see them from above. The squad is nine. The squad leader has promised that all nine will get home. After every mission you know how many they are.

Rules for all six:
1. Something happens within five seconds, in the picture, not in text.
2. One thing that you do in no other mission.
3. Halfway through, the task changes. Towards the end comes the part you talk about afterwards.
4. You never play the same thing twice in the same way. If it goes badly it gets worse, it does not end. If it goes completely wrong, you are back at the last checkpoint in less than two seconds.
5. The camera is yours. Only when your drone is gone can the observer take over the picture.
6. Help comes from people on the radio and from what you see. One line about the keys at most, and only if you hesitate.

## The people
| Name | Role | How they talk | What is at stake |
|---|---|---|---|
| **Odell** | Observer, 52. A surveyor before the war, has measured the valley twice | Numbers, distances, compass directions. Never raises her voice. Corrects mistakes without making a point of it | Her house is the white one by the church on the other side. She does not mention it. Bram does, in mission 5 |
| **Tully** | Squad leader, 24. Second in command until eleven days ago | Talks too fast when things are on fire, catches himself and starts again. Counts people | He has promised to get nine people home |
| **Bram** | Mechanic, 58. Drove a snow plow | Dry. Never asks for anything. Writes numbers on the drones in chalk | Joss is his sister's son. All he ever asks is whether the boy has eaten |
| **Hollis** | Command, 47 | As few words as possible. Asks, gets an answer, decides | She knows that the relief is two days late, and does not say so until mission 4 |
| **Joss** | Listener, 19 | Whispers. Precise when he is scared | Himself |
| **Sabine** | Medic | Short, practical sentences | |
| Duggan, Kemp, Rafferty, Pike, Linden, Vance | Machine gun, the oldest, two who quarrel over card games, marksman, radio | A line or two each, and one word in the roll call | |

The country has no name. The others are "they". The places: the Farm, Colver (the gas station and the village behind it), Tarn (the bombed-out town), the Viaduct.

## The whole story
**1. Last Light** (evening, day 11). Last night eighteen vehicles drove through the line. Bram comes across the fields with the last drones in the back and a car on his heels. You get him home, stop the ones who follow, and find the rest at Colver, where they are filling up from our own pumps. Colver burns. Odell counts wrecks. Eleven are missing. Fog is coming in.

**2. Daybreak** (day 12). The eleven come, and nobody can see them. Joss lies alone at the listening post. The squad holds the trench by ear. When the fog lifts, they are all standing there. Afterwards there is a roll call. A motorcycle has been standing in the tree line behind us the whole time.

**3. Under the Canopy** (day 12, midday). The motorcycles are messengers: they do not shoot, they draw maps. Three of them have to be stopped before they are through the woods. Halfway through, you are hunted by a hunter drone yourself, and have to fly the way they ride. The last one has a map of Tarn in his bag. Tully's squad is already on its way there.

**4. Block 9** (day 13). The squad is stuck in an apartment block in Tarn. Room by room ahead of them, floor by floor down. Hollis has to say that the relief is late. Then a tank shoots the whole front of the building open, and you look straight in at them, and they look straight out at you. They have to cross the courtyard, and you are the only thing they have between them and the tank.

**5. The Bridge** (day 13, storm). The map showed the time. The whole column is going to cross the Viaduct in one go. Odell has measured the bridge and knows where it is weakest, and she can see her house from there. Stop the first one and the last one, and the rest are stuck. Missiles from both sides. Bram uses up what he has been saving.

**6. The Front Line** (day 14). The living battle that exists today. The relief gets here in ten minutes. Those who are left of the squad are on the net. When the last drone lands in the trench, you see their faces for the first time. (The ending is made together with missions 3 to 5.)

What the campaign remembers: which of the nine are alive, whether Joss got in, whether Bram was hurt, how many vehicles are still out there after Colver, and which position the squad held at daybreak. The number of vehicles in mission 2 is worked out from mission 1.

---

## 1. Last Light

Evening sun low in the north-west. Everything has long shadows, and the dust glows. Three minutes.

### First draft, and what was wrong with it
Start in the air over the field, fly through the barn, take a truck on the road, fly to the gas station, hit the tank.

Criticism, as a picky player:
- *Why am I flying through the barn?* Because the game wants me to. Then it is an obstacle course. **New:** a pickup drives through it ahead of me, at sixty, and I stay with it.
- *Who is the enemy, and who is a friend?* No idea for the first ten seconds. **New:** the one behind shoots at the one in front. That needs no explanation.
- *I am bored* from the barn to the road, because the truck has not arrived yet. **New:** the trucks set off while I am still chasing the jeep. When the next drone gets its picture, their dust is already in the air.
- *The truck is just a target.* **New:** one is hit, the other turns and flees, with men in the back shooting behind them. I chase it up the hill, and it shows me what is at the top. That is the turning point, and I am the one who finds it.
- *The last target is a cross on the map.* **New:** three visible ways in, and a machine gun that sees only one of them. If I wait, the vehicles start to leave.
- *What would I tell a friend?* That I flew through a barn behind a pickup, and that the water tower fell over the road.

### Beat by beat
| Time | Beat | You see | You hear | You do | Feeling |
|---|---|---|---|---|---|
| 0:00 | **The fields** (checkpoint) | Snow on the screen for half a second. Then yellow grass at 65 km/h, four meters off the ground. A pickup with a blue roof bounces across the field ahead of you. Two shells throw up earth | Your motor. Odell: Magpie, your picture's in. Bram: that's me in the pickup | Stay with it | Already under way |
| 0:04 | | A jeep breaks out of the trees on the left and shoots at the pickup. Tracers in front of you | Bram: the one behind me isn't one of ours | Choose: follow or hit | It is clear who is who |
| 0:10 | | A shell takes a power pole. It falls across the track, the wires throw sparks | A crack like a string breaking. Bram: there goes the power | Under or over | Reflex |
| 0:18 | | The pickup drives straight into the barn. The light goes, planks, hay bales, a bright square | Bram: barn's open at both ends. The motor beats off the walls | Through | The first thing you tell people about |
| 0:24 | **The yard** (checkpoint) | The jeep comes around the corner and brakes in the yard | Odell: he's gone around the north side. Take him in the yard | First hit | Payoff |
| 0:32 | **The road** (checkpoint) | The next drone is already in the air. Two clouds of dust on the road down from the hill, men in the back | Odell: they're headed for the farm. Bram: I'm at the farm. Odell: that's why I'm telling you | Hit one of them | Defense |
| 0:55 | | The other one turns out onto the field and flees up the hill. The men in the back shoot behind them | Cracks going past, close. Tully, from the trench: is it right that there's people behind us? Odell: yes. Fewer in a minute | A chase into the light | Speed |
| 1:20 | **Colver** (checkpoint) | At the top of the hill: the roof of the gas station, a tank, an armored carrier, people with hoses | Odell: look up now. Hollis: what am I looking at? Odell: they're filling up from our own tanks | Look | **Turning point** |
| 1:30 | | Three fuel tanks behind the building, the water tower above them. A machine gun by the sign | Hollis: then let's not leave them any. Odell: machine gun by the sign. It sees the road, not the back | Choose a way in: the road, the field in the east, from behind | Your own choice |
| 2:10 | | The first vehicle starts up and drives. Then the next | Odell: they're starting engines | Have to get there | Pressure |
| 2:20 | **The fire** | The tank goes. Then the next. The pumps. The roof comes down. The third takes a truck with it. The water tower stands for a moment longer, then one leg bends, and it lies down across the road | Bangs, pressure, steel giving way, water. Bram: there's the water | Watch | **The peak** |
| 2:45 | **The number** | The column of smoke in the evening light, from the observer drone | Hollis: Odell. Numbers. Odell: seven wrecks. I counted eighteen go in last night. Hollis: so we're missing eleven. Bram: Tully. Has Joss eaten? Tully: he's asleep, Bram. Fog's coming in down here | | Unease |

If it goes badly: Bram gets home with the pickup whatever happens, but if the jeep is left alive in the yard for too long, he is hit in the hand. If one of the trucks gets through, the men jump off and go for the house, and Bram sits in the cellar until you have cleared the yard. If that takes too long, they get in, and his hand is hurt then. The campaign remembers the hand. (The plan was that a hurt Bram brings fewer drones for the rest of the campaign. That is not made yet.) If you wait at Colver, the vehicles leave one by one. Every one of the eighteen that is not a wreck when the mission is over stands in the fog tomorrow. The game keeps that number between eight and fourteen.

## 2. Daybreak

Six minutes, from 04:48. Blue-gray before sunrise, 60 to 80 meters of visibility.

### First draft, and what was wrong with it
Fog. A wave of scouts, a wave of vehicles, machine gun, tank, artillery, done.

Criticism:
- *I fly around in gray and see nothing.* **New:** everything happens within ninety meters of the trench. A burning wreck on the road is my lighthouse. Flares, headlights, muzzle flashes and tracers are what the fog is there for.
- *It is the same soldiers five times.* **New:** each part has one idea. A friend in the middle of the enemy. Headlights coming towards me. Flashes I have to follow back. Silence. A whole line at once. One tank at forty meters.
- *Why should I care about the trench?* **New:** Joss. He whispers to me the second I get a picture.
- *When the fog lifts, all I get is a better view.* **New:** the fog has been hiding me too. When I see them, they see me. The shooting afterwards is a different kind.
- *The artillery is a button.* **New:** there is one battery and one salvo, and it is not ready until the line is standing in front of us. I point it out myself.
- *The ending is a score page.* **New:** a roll call. I fly quietly over the trench while Tully reads the names. Some do not answer.

### Beat by beat
| Time | Beat | You see | You hear | You do | Feeling |
|---|---|---|---|---|---|
| 0:00 | **The listening post** (checkpoint) | Gray. The ground below you, the trench, faces looking up. A wreck glowing on the road | Joss whispers: don't answer. They're walking right past me. Tully: Joss is seventy meters out in front of us. Hit them. Not him | Fly towards the voice | A bad feeling in the stomach |
| 0:06 | | Flares. Three pairs of figures, bent low. One man lying quite still in a hole behind a low ring of sandbags, with a blue band | Joss: fifteen meters. North-east. Two of them | Hit them, not him | Precision |
| 0:45 | | Joss runs. The people in the trench wave him in | Bram: was that Joss? Tully: yes. He's in one piece | | Relief, or not |
| 0:55 | **The smoke** (checkpoint) | White in the gray. Lights in pairs in the fog on the road | Engines, metal, shouts. Joss, back in the trench: engines. More than one. Odell: they're laying smoke on top of the fog. Somebody doesn't want to be counted | Hit the trucks before they are emptied | Hunting by ear |
| 1:35 | | People running out of the smoke. Ours are shooting. Then an armored carrier, with more men behind it | Tully: they're jumping off. Duggan: last box. Joss: tracks. That one's heavier | Clear them | The pressure rises |
| 2:15 | **The crater** (checkpoint) | The fog flashes on the left side. Tracers go low over a crater where two of ours are lying | Sabine: we're in the crater. Kemp's hit, and we can't get out. Odell: follow the tracers back | Find the machine gun | The answer is in the picture |
| 2:55 | | Sabine drags Kemp in. If the line falls, the squad pulls back to the sandbags by the road | Sabine: we're in. He's breathing | | |
| 3:05 | **The silence** (checkpoint) | The shooting stops. The light gets warmer | Nothing. Then a bird. Tully: why did they stop? Odell: listen. Tully: there's nine of us. We can all hear birds. Hollis: what am I going to see when it burns off the fog? Odell: I don't know | Wait | **Turning point** |
| 3:30 | **The fog lifting** (checkpoint) | The fog draws back. First the wrecks, then the field, then them: the whole line, silent, with the sun behind it | The birds stop. All the engines start at the same time. Odell: eleven. Tully: the ones from Colver. Odell: yes. And now they can see you too, Magpie | | The number from yesterday |
| 3:45 | **The assault** | Armor side by side, people behind it. A missile team, now that they can see | Hollis: I have one battery and one salvo. Then: ready. Magpie, you point | Hold them, wait, point | Earned |
| 4:30 | | The field rises into the air | Hollis: rounds on the way. Keep your heads down. Afterwards Tully, too loud: I can't hear anything. I can't see anything | | Release |
| 4:45 | **The last one** (checkpoint) | One more tank comes out of the smoke | Tully: one of them's still alive. It's coming straight at us | The last hit, forty meters in front of the trench | **The peak** |
| 5:15 | **The morning** (checkpoint) | Gold. Smoke. People stand up and look at the sky. One of them waves. One of theirs has his hands up | Odell: they're turning around. Tully: sound off. Names. Here. Here. A name without an answer | Fly quietly | It lands |
| 5:50 | | | Hollis: rest while you can. Odell: there's a motorcycle track in the tree line behind you. Tully: we don't have a motorcycle. Odell: no. He's been standing there a while | | Onwards |

If you do not point in time, Odell does it for you.

If it goes badly: Joss is taken, and from then on Odell has to listen in his place, and she is worse at telling where the sounds are. If too many get in, the squad pulls back to the second position, and the assault is met from there. If they hold it, they go back and take the trench in the morning. If that one falls too, you are back at the checkpoint. The same happens if the last tank gets all the way through.

Who lives: Joss (the listening post), Kemp (the crater, the time it takes), and whoever is standing where the pressure is greatest. Somebody who is hit lies wounded first. If you manage to ease the pressure, Sabine gets to him, or Vance if she cannot, and he survives. Your own explosions can kill them too.

## 5. The Bridge

Day thirteen, storm. Five to seven minutes. Low cloud, hard wind across the valley, rain on the lens. The river has gone over its banks and stands brown between the piers.

### First draft, and what was wrong with it
Hit the first vehicle, hit the last one, hit three crosses on the bridge, watch it fall.

Criticism, as a picky player:
- *It is a shooting gallery.* They stand in a row on a deck, and I pick them off. **New:** they do not stand. They drive, and every one that gets over is counted out loud. The first hit is a race against the far bank, and the second against somebody who has understood and is backing out.
- *The bridge is scenery.* **New:** it is my cover. Their guns cannot shoot down through the deck. Low over the water I am safe, over the parapet I am not. And the wind stops under the arches, so that is where I line up.
- *The wind is just annoying.* **New:** it comes in gusts, and it tells me first. The rain leans over and the sound rises a second before it takes me. Between two gusts there is room for one good run.
- *Then the plan works, and I wait for the next cross.* **New:** the plan works, and then it does not. A tank puts its nose against the wreck I am proud of and pushes it over the edge. It is a long way down. Everything I stopped starts to roll again.
- *Why do I know where the bridge is weak?* **New:** because Odell measured it nine years ago, and painted three white rings on it so that nobody would forget. They are still there. She does not say how she knows her way around here. Bram says it.
- *Three hits and a film.* **New:** each hit changes the bridge. The deck sags, and I see it in the headlights. An arch goes, and the way I flew in is gone. They slow down, stop, and start again. The film is the last step of something I have watched all the way.
- *The big drone is the same drone with a bigger number.* **New:** Bram has saved a few. They are heavy, they answer late, and it takes him time to get one ready. In the meantime I have the small ones, and the column must not get over.
- *What would I tell a friend?* That one truck was left hanging on the edge with its lights on, and that nobody said anything until it let go.

### After the owner's word: hard, in parts, and never "the nearest one"
A chain of four parts with a checkpoint before each. No two in a row have the same verb, and in every part the nearest target is the wrong answer. Three vehicles may get away. One more, and the mission is failed at once.

| Part | Verb | Task | The choice, and what it costs | Failed when | What it changes |
|---|---|---|---|---|---|
| **The trap** (checkpoint, 65 s) | Lie in wait | Stop the first one when the rest are out on the bridge. Then close the way back | Wait under the arches. Too early, and those who are not on it turn round and are gone. Too late, and the first ones are over. When they back out: hit the last one, or the one before it and let one go | You stopped them before they were on the bridge. Too many vehicles crossed the bridge. Too many vehicles backed off the bridge. You ran out of drones | Both ends of the bridge burn |
| **The wreck** (checkpoint, 55 s) | Hold off | A tank pushes the wreck towards the edge. Keep it there until Bram has his heavy drones ready | The tank is what you see first, and its front is armour: a hit there only shakes it for two or three seconds. The engine is at the back. To get there you fly past the men, up over the rail and down into the hole behind it, and that stops it for eleven seconds. It takes two. The machine gun is the other wrong answer: it costs a drone and more time than you have | They opened the road before Bram was ready. You ran out of drones | The parapet is broken, and at the end the wreck goes over all the same |
| **The piers** (checkpoint, 45 s) | Bring down | Three heavy drones, two rings. A ring takes a hit within four meters | Wait for the calm between two gusts, or go now, because the first one is nearly over. A small drone holds it back, and then the heavy one waits | You used up the heavy drones. Too many vehicles crossed the bridge | The deck sinks, and an arch comes down: that way through is closed |
| **The last ring** (checkpoint, 30 s) | Get through | Under the bridge through the arch that still stands, out over the river, round, and back in against the wind | Which moment to turn. Two heavy drones, one if Bram's hand was hurt | The same as above, and shot down by going around the arch | Everything |
| **The fall** and **The house** | Watch, then fly quietly | | | | The bridge is gone |

The box says one thing to do and the count: "Got away 0 of 3". From the moment it is failed nobody talks about the drone.

What is lost stays lost, but a part never begins with less than two to spare. Gusts, missiles and the push come at the same time in each attempt. Each part gives the drones it can be done with.

### Beat by beat
| Time | Beat | You see | You hear | Feeling |
|---|---|---|---|---|
| 0:00 | **The first one** | Rain on the glass. Brown water close below. Then the sky lights up, and there is a bridge in front of you with a row of headlights on it | Odell: there's your bridge. And there's all of them. Not yet. If you stop the first one now, the rest just turn around | They are above you, and you wait |
| 0:40 | | Nearly all of them are out on it | Odell: now. The one in front | A held breath |
| 0:52 | **The way back** | It burns across the whole width of the deck. All the red lights turn white: they back out | Hollis: now they can only go back. Close that too | The trap closes |
| 1:05 | **The wreck** | Men jump down and lie behind the parapet. A tank puts its nose against the wreck. Sparks | Bram: I've been saving something. I need forty seconds. Odell: the front is all armour. The engine's at the back, where the men are | Two clocks |
| 1:50 | | Bram is ready. In the same second the wreck tips, hangs, and falls twenty meters into the river | Odell: no. No, no. Then: they're moving again | **Turning point** |
| 2:05 | **The piers** | White rings under the bridge, painted long ago. The column rolls above your head | Hollis: can you take the bridge itself? Odell: three places. I painted them myself | It is about the bridge now |
| 2:20 | | The first ring: a side of the pier slides into the river, and the deck sinks a meter. The headlights tilt. The two at the back stop out on the steel | Stone. Odell: it moved. Everybody on it felt that | The bridge answers |
| 2:45 | | The second ring: an arch comes down and closes the opening | Bram: next one's up. Mind the left motor | Nothing stays the same |
| 2:55 | **The last ring** | The far side of the stump in the middle | Odell: under the bridge, out over the river, and turn back in | One way through |
| 3:25 | **The fall** | For a second nothing happens. Then the steel folds slowly in the middle, and what stands on it slides down into the fold with its lights on, seen from above with the spray blowing away. No radio until it has settled. Lightning, and you see all of it at once. One arch goes on each side | A sound from underneath. Then all the others | **The peak** |
| 3:40 | | One truck is left on the edge, half of it over nothing. It rocks. Then it lets go | Rain. Nobody says anything | |
| 3:50 | **The house** (checkpoint) | It eases. A strip of light under the cloud. A white house on the hill behind what is left | Hollis: how many got away? Bram: that house up there. Odell: yes. Bram: isn't that yours? Odell: there's still a light on | It lands |

A pilot who knows it needs four and a half to five minutes. With the tries it takes to learn it, six to seven.

When it is lost, the picture comes from a camera that stands where it was lost: low on the road in the south, and the one that got over drives across it. For those who backed out, on the ramp in the north.

What is used from before: how many vehicles were missing after Colver (the column is nine to twelve), Bram's hand, and who is alive. What is passed on: how many got over (`facts.over`), for The Front Line.
