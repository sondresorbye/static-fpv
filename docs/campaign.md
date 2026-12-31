# The campaign: twelve missions, one squad

This is the script and the direction. The code is in `src/campaign.js` (the framework) and `src/story/` (the missions). Everything that is said over the radio is in `src/lines.js`. How to make a new mission: the comment at the top of `src/campaign.js` explains the building blocks, and `src/story/tur.js` is a complete example.

The missions are described here the way they play in the game. The Train, The Last Bus and The Night Drive have their own scripts, `docs/train.md`, `docs/town.md` and `docs/nightdrive.md`. The code still uses the internal names from before the people got their English names (`orre` is Odell, `tur` is Last Light, and so on), because saved games depend on them. The list is in `src/story/crew.js`.

## What the player should be left with
You are the pilot, call sign **Magpie**. You never meet the people you help, you hear them and see them from above. The squad is nine. The squad leader has promised that all nine will get home. After every mission you know how many they are.

Rules for all of them:
1. Something happens within five seconds, in the picture, not in text.
2. One thing that you do in no other mission.
3. Halfway through, the task changes. Towards the end comes the part you talk about afterwards.
4. It can be lost, and nobody clears a mission on the first attempt. Every part has something that is lost if you are too slow or choose wrong, you see it coming, and then it is MISSION FAILED with the reason in one sentence. One button, and less than two seconds later you fly again from the last checkpoint. The same enemies come at the same times, so that what you learned is worth something. It is hard because it asks for speed, precision and the right choice, never because of luck or because something was hidden.
5. The camera is yours. Only when your drone is gone can the observer take over the picture.
6. Help comes from people on the radio and from what you see. One line about the keys at most, and only if you hesitate.

## Parts, checkpoints and MISSION FAILED
A mission is a chain of parts. Each part has one verb, one choice with a price, one way to lose it that belongs to the story, and a checkpoint before it. "Kill those who stand there" is at most one part in a mission, and the nearest enemy is the wrong answer.

A checkpoint (`cp: true` on a beat) stores what is true: who is alive, what is known, and the drones that are left, never fewer than the part can be done with (`drones`). It is shown as CHECKPOINT in the camera's lettering with two soft tones, and under it what he has just done (RADAR DESTROYED), never where he is going: the words stand in src/story/deeds.js. An opening gives nothing: no letters, no number, no tones, only the air along the frame. Every part ends with something hit, broken, dropped or saved, and he sees it happen, from outside if his drone is gone. test/deeds.mjs and test/sim/pass.mjs check it. `still: true` leaves the notice out where it would break a quiet moment. The mission card and the pause menu offer the last checkpoint beside starting over.

`S.fail(id, { at, cam: { on, offset, look } })` loses the mission. `fails` in the mission holds the reasons: `text` is the sentence on the screen, at most 45 characters and always the true cause, `hint` is a second line from the second time on, `say` is what is said when he flies again. The picture comes from a camera on what is lost where the story has a place for one: the bed of the pickup, the wall of the house, the edge of the trench. The blow tears it loose and kills it. Without a camera (`cam`) it is seen from beside, close and low. The code and all the options are at the top of `src/story/fail.js`. Nobody is seen being hurt.

Everything that decides how hard a mission is stands in one table, `NUM`, at the top of its file, for Low, Normal and High. `test/hard.py` flies every part with scripted pilots and counts.

## The people
| Name | Role | How they talk | What is at stake |
|---|---|---|---|
| **Odell** | Observer, 52. A surveyor before the war, has measured the valley twice | Numbers, distances, compass directions. Never raises her voice. Corrects mistakes without making a point of it | Her house is the white one by the church on the other side. She does not mention it. Bram does, in The Bridge |
| **Tully** | Squad leader, 24. Second in command until eleven days ago | Talks too fast when things are on fire, catches himself and starts again. Counts people | He has promised to get nine people home |
| **Bram** | Mechanic, 58. Drove a snow plow | Dry. Never asks for anything. Writes numbers on the drones in chalk | Joss is his sister's son. All he ever asks is whether the boy has eaten |
| **Hollis** | Command, 47 | As few words as possible. Asks, gets an answer, decides | She knows that the relief is two days late, and does not say so until mission 4 |
| **Joss** | Listener, 19 | Whispers. Precise when he is scared | Himself |
| **Sabine** | Medic | Short, practical sentences | |
| Duggan, Kemp, Rafferty, Pike, Linden, Vance | Machine gun, the oldest, two who quarrel over card games, marksman, radio | A line or two each, and one word in the roll call | |

The country has no name. The others are "they". The places: the Farm, Colver (the gas station and the village behind it), Tarn (the bombed-out town), the Viaduct.

## The whole story
**1. Last Light** (evening, day 11). Last night eighteen vehicles drove through the line. Bram comes across the fields with the last drones in the back and a car on his heels. You get him home, stop the ones who follow, and find the rest at Colver, where they are filling up from our own pumps. Colver burns. Odell counts wrecks. Eleven are missing. Fog is coming in.

**2. Daybreak** (day 12). The eleven come, and nobody can see them. Joss lies alone at the listening post. The squad holds the trench by ear, and you go out into it. When the fog lifts, they are all standing there. Afterwards there is a roll call. A motorcycle has been standing in the tree line behind us the whole time.

**3. Under the Canopy** (day 12, midday). The motorcycles are messengers: they do not shoot, they draw maps. Three of them have to be stopped before they are through the woods. Halfway through, you are hunted by a hunter drone yourself, and have to fly the way they ride. The last one has a map of Tarn in his bag. Tully's squad is already on its way there.

**4. Block 9** (day 13). The squad sleeps in the block with the ring around it, and the warning comes too late. At 05:30 they are cut off on the fourth floor. Room by room ahead of them, floor by floor down. Hollis has to say that the relief is late. Then a tank shoots the whole front of the building open, and you look straight in at them, and they look straight out at you. They have to cross the courtyard, and you are the only thing they have between them and the tank.

**5. High Rise** (day 13, late morning). The relief cannot hear the squad, so Tully has carried the radio up the tallest house in Tarn. The enemy wants the mast gone: snipers on the floors around, then a tank that shoots the legs off the house, then charges in the cellar. You fly from the twenty-fourth floor: up through a hole in the ceiling, straight down the lift shaft, up through one roof and down through the next, and out of the tower while it falls. They get the house, and nobody who was in it.

**6. Blind Them** (day 13, early afternoon). The enemy sees everything we do, and their artillery hits every time. Odell and Bram stand in the yard of the farm with a pickup, and something up there is looking for them. You take their eyes: a small quadcopter that hangs still, a scout plane, the same with a hunter drone beside it, and at last the big one that walks the shells in on the farm. Then it is quiet, for the first time that day. And then the wind turns.

**The Long Wire** (day 13, two o'clock, between Blind Them and The Bridge, no number of its own yet). With their eyes gone they switch on a jammer, and every drone we have falls out of the sky. The first one can still be reached blind. Then the radio is dead, and Bram takes out a reel of glass fiber he has been waiting years to use. Through a wood, a barn and a house in one line with the fiber behind you, against the two men who follow the last one home, and somebody with a red light who wants to cut it. When the big jammer dies, everybody can hear everybody again, and everything that can fly takes off.

**7. The Bridge** (day 14, storm). The map showed the time. The whole column is going to cross the Viaduct in one go. Odell has measured the bridge and knows where it is weakest, and she can see her house from there. Stop the first one and the last one, and the rest are stuck. Missiles from both sides. Bram uses up what he has been saving.

**8. Dead Water** (day 14, dusk). They have no bridge now, so what they lost comes by sea: one Voskarya freighter in a storm. The radar between the waves, the lanes between loose containers, the hatch and the engine, the fast boat, and the last drone home to a small boat in the swell. See the end of this page.

**9. The Train** (day 15, dusk). The river stopped their vehicles, so the shells come by rail, on their way to the guns that will fire at our trench the next day. The train never stops. You fly low beside it and in through the one open wagon to see what it carries, and in the next wagon sit seven of our people. Then the two gun wagons, which have to be still where the line runs through the lattice bridge, the wood and the gallery. Then the coupling: one hit in the curve, not before and not after, and the wagon with our people rolls free. After dark a rail car hunts you with a searchlight, from shadow to shadow along the wagons. At last the engine, through the one door that is open, in the last curve before the station. Five or seven of them get home. The script and the numbers are in `docs/train.md`.

**10. The Last Bus** (day 16, evening). Ostrey falls tonight, and one bus is still in there with eleven wounded and Sabine. Marlow drives by himself, and you clear the road ahead of him: gun trucks and a launcher on the way in, the marksman in the belfry, enemy drones that come for the bus on Gate Road, the last two at once, and one hit from behind on the carrier in the gate. Then the windows of the town go dark, one by one. The script, the map and the numbers are in docs/town.md.

**11. Blood Run** (day 17, evening). The hospital in Tarn is surrounded, and Sabine is in the cellar with the ones who cannot be moved. Two bags of blood go in under a drone, through the wards and down through the floors. Then the gun on the way out, through a slit, and three stretchers across the yard. See the end of this page.

**12. The Night Drive** (the night to day 18). Bram drives the last batteries to the trench without lights, and he does not come back. The script and the numbers are in docs/nightdrive.md.

**13. The Front Line** (the night to day 18, and dawn). It comes right after The Night Drive. The relief was due on day 12 and is six days late. The last attack, the trench, the duel with Nightjar in three passes, and the end: the last drone is put down in the trench, and those who are left of the nine stand dark against the dawn while Odell reads the names.

**The red light.** The whole week somebody watches us: Nightjar, the best pilot on the other side. A dark drone with a red lamp that looks and never attacks. It hangs far off over Colver while Odell counts (1), stands in the last gap in the woods (3), hangs past the corner of Block 9 and shows the tank the way (4), sits on the crane (5), flies once round Bram's mast, stops at the green lamp and goes a little way down the cable (6), stays in during the storm (7), counts the wagons (8), and at the end of The Last Bus it goes to the farm, where Bram is (9). Fly at it and it leaves. The code is `src/story/redlight.js`, the test is `test/red.py`. The dates on the cards follow the table in docs/story.md.

What the campaign remembers: which of the nine are alive, whether Joss got in, whether Bram was hurt, how many vehicles are still out there after Colver, which position the squad held at daybreak, and that the messengers were stopped. The number of vehicles in mission 2 is worked out from mission 1.

---

**14. Whiteout** (three months later, winter). After The Front Line, and closed until that is won (how often it is won stands in the career, so old saves count). Its own land: snow, a base with Cyrillic signs, deep inside Voskarya. The squad has found where the night drones are built.

| Part | You | Ends when | Lost when |
|---|---|---|---|
| **The storm** (3 drones) | Low over the snow from lamp to lamp, through eight openings, about 48 km/h. Over 5.2 m the radar sees you: a warning first, then they hit. The snow comes in waves, a truck comes straight at you out of it, and behind the last wall the crew at the radar fires | the radar is destroyed | the others are over the ridge first (88 s) |
| **The fence** (3 drones) | Five openings between fence, wall, pipes and houses while two searchlights sweep. In the light for more than a second and the tower hits. Speed gets you out of it | both generators are destroyed. They stand in the open yard behind the alley, to the side of the way out of it. When the first is gone the lights go, and come back: the reserve has started, and he gets a new drone close by and 30 s for that one. Then the base goes dark in waves, seen from far and high | the others are at the fence first (62 s) |
| **The hangar** (1 drone, again at once) | Under an aircraft, past a plow, in between two doors that close in 10.4 s while the aircraft start their engines and a pickup gets out, under a wing, between the wheels | the fuel truck is destroyed. It drives off along the back wall the moment he is inside, so he has to aim in front of it | the doors are shut, or the drone is lost |
| **The works** (1 drone, again at once) | Eight openings through shelves with numbered drones. Their red lamps wake row by row in front of you, and drones ride past overhead. Two fire doors come down | both racks of batteries are destroyed. They stand far behind the last shelf, one to each side of the way out of it. After the first he starts again behind the last fire door and has to find the second, with two drones for it | a fire door is shut, or the drone is lost |

Straight on out of the last opening hits nothing in any of them. Each hit is seen for 2.6 s from close by, `bang()` in snow.js, before anything else is shown.

Then the hall burns, and one red light comes on in the dark. Cold: the slower you fly, the more ice on the glass, and a gust brings some too. Speed clears it, and so does anything warm. Ice also makes the battery drain faster.

## 1. Last Light

Evening, and it has just stopped raining. Heavy cloud with one warm gap at the horizon in the north-west, wet mud with ruts and puddles, bare trees that go into the haze, water off the wheels. It has to look like the film that ends where it starts. Four minutes. The way home (the first four parts) was made anew on 29 December: before, there was one jeep to stop, and then other things to do. You sit in the pickup yourself now, and the ones who are after it are after you.

### First draft, and what was wrong with it
Start in the air over the field, fly through the barn, take a truck on the road, fly to the gas station, hit the tank.

Criticism, as a picky player:
- *Why am I flying through the barn?* Because the game wants me to. Then it is an obstacle course. **New:** a pickup drives through it ahead of me, at sixty, and I stay with it.
- *Who is the enemy, and who is a friend?* No idea for the first ten seconds. **New:** the one behind shoots at the one in front. That needs no explanation.
- *I am bored* from the barn to the road, because the truck has not arrived yet. **New:** the trucks set off while I am still chasing the jeep. When the next drone gets its picture, their dust is already in the air.
- *The truck is just a target.* **New:** one is hit, the other turns and flees, with men in the back shooting behind them. I chase it up the hill, and it shows me what is at the top. That is the turning point, and I am the one who finds it.
- *The last target is a cross on the map.* **New:** three visible ways in, and a machine gun that sees only one of them. If I wait, the vehicles start to leave.
- *What would I tell a friend?* That I flew through a barn behind a pickup, and that the water tower fell over the road.

### Part by part
| Part | Verb | You see and hear | The choice, and its price | How it is lost |
|---|---|---|---|---|
| **The start** | | Your own eyes, in the back of Bram's pickup. A jeep behind it fires, rounds hit the bodywork, Bram shouts. A drone on a board with a 1 in chalk, your gloves, goggles with a crack in the glass. On with them: dark, static, the picture from the drone on the board, the propellers, and it is off over the tailgate with your hands on it. 6.5 seconds, any button skips. A film before the mission ends in the first picture of this, see `Bed.eye()` in bed.js | | |
| **The fields** | Hit | One jeep, straight behind. It weaves, brakes for the banks between the fields, and turns away when it hears you. The first time you come at it, it throws itself out behind a ridge of earth, where nothing gets at it from the front, and then it stands on the brake. It comes closer all the time, and in the end it rams you | Wait over your truck until it comes out from the ridge, or up and over the ridge at once | *The jeep shot your truck to pieces.* |
| **Two behind you** | Choose | One on each side. The right one makes all the noise and does little. The left one has a launcher: the first rocket hits the ground beside you, the second takes half the truck, the third all of it | Whom first | *The launcher got your truck.*, or the jeep's text |
| **The motorcycles** | Keep off | Two of them, one on each side, small and quick. They come right up to the bed, take out a charge, throw it, fall back and come again. It smokes in the bed for a second before it goes off. The load is live from 2.6 m here, not 6 | Out to meet them, or wait beside the truck. A drone that goes off close to the truck costs the truck, one that hits it is the end | *The motorcycles blew up your truck.*, or *You hit your own truck.* |
| **The farm** | Follow | The field round the barn is covered. Bram drives through, and so do you: in at one end and out at the other at 60 km/h. Whoever goes round or over is shot down. A gun truck waits behind a wall on the other side, and shows its side when it comes out | Hit it as it comes out, or lose it behind you and turn. A drone sent after the barn starts on the far side | *The gun truck shot your truck to pieces.* |
| **The last one** | Get round | Bram does not lead them home: round the house and out on the field. A carrier with steel in front and a gun that fires three at a time. A drone in the front glances off | Past it and round, and then the side or the back. That takes time, and there is a salvo every five seconds | *The carrier's gun got your truck.* |
| **Colver** | Break open | The gas station, a tank, people with hoses. Hollis: let's not leave them any. Nets hang on our side of the fuel tanks, a machine gun by the sign, another towards the east. Then engines start, and one after the other they leave | One drone for the net and one for the fuel, or a long way around to the north with one. Each vehicle that leaves stands in the fog tomorrow | The tank is over the hill. *The tank got away from Colver.* |
| **The fire**, **The number** | | The fuel goes, the roof, the water tower lies down across the road. Odell counts wrecks. Hollis: so we're missing eleven | Watch | |

Each of the first four ends when the last one who follows is stopped, and that is the checkpoint. Nothing is saved for driving through the barn. Every new drone stands on the board, turned towards the nearest danger, and is off within a second with the speed of the truck and nothing else. The damage goes with the truck from part to part: the window, smoke, a burning tire, and things that fall off. How long it lasts is the same every time (NUM in pursuit.js) and stands still for a while when one of them has been scared by a near miss.

Running out of drones loses any part, and so does a drone in the back of your own truck.

What the campaign remembers: Bram's hand (he is hurt when the tire has caught fire before the last one is stopped), and every one of the eighteen vehicles that is not a wreck. They stand in the fog tomorrow. The game keeps that number between eight and fourteen.

## 2. Daybreak

Day 12, from 04:48. Six minutes when nothing goes wrong. It starts in dark gray and ends in gold. Beside the beats in `src/story/daggry.js`, the lights and the line are in `src/story/dawn.js`.

**State:** all six parts are built. The files in `src/story/`: `post.js` (1), `dawn.js` (2 and 4), `gun.js` (3), `chase.js` (5). `daggry.js` has the squad, the light, the numbers and the roll call.

### Second draft, and what was wrong with it
Hold the trench in the fog, five times: scouts, trucks, a machine gun, the armor, a tank.

Criticism, from somebody who can fly:
- *It is boring because it is easy, and it is easy because everything comes to me.* I hang by the trench and hit what shows up. More of them does not help. **New:** in no part does it pay to wait by the trench. What decides each part happens out there, and I have to go and do it.
- *It is the same picture five times.* **New:** each part has its own place, light, speed and side of the field. Center and still. East, between wrecks and lamps. North-west, inside ruins. The whole front from end to end. Then from the north, home.
- *Nothing asks me to fly well.* **New:** three parts are about flying (the lights, the gun, the line), one is about nerves (the listening post), one is about speed (the last one).
- *The salvo is a click on a map.* **New:** I draw it with the drone, along the whole line, while they shoot at me.

### Part by part
| Part | Verb | You see and hear | The choice, and its price | How it is lost | What you tell a friend |
|---|---|---|---|---|---|
| **1. Joss runs**, 60 to 75 s. Dark gray, ten quiet seconds, then a flare | Draw their fire | Joss whispers. Torches search the fog around him. One of them finds him, somebody shouts, a flare goes up, and he runs for the trench with all of them after him. Two at a time get him in their sights and hold him down. Behind a wreck, after a fall, behind some bags, and on his belly under the wire | Dive at the man who shoots at him. He ducks and turns on the drone, the red mark goes out, and Joss gets up and runs. The same man lets himself be scared for a shorter time each time. Hang still and you are shot down. A crash close to Joss throws him flat too. Our own may only fire when he is clear |
| **2. Lights in the fog**, 45 to 75 s. Halos of headlights between black wrecks | Find out | Five pairs of lights. Joss: I can only hear two engines. Lamps on poles that swing in the wind. A burnt-out car with lanterns in it. A truck full of men. And an empty truck that rolls by itself | Go close enough to see what it is, or strike and hope. A wrong one costs a drone, and the time you do not have | One with an engine gets to the wire. *The real one reached the trench.* | The lights were on an empty truck. The real one was right behind it, dark, pushing |
| **3. The gun**, 45 to 70 s. Tracers through black ruins | Go up the stream | Sabine and Kemp in the crater. The gun is deep inside a ruined farm and fires out through the holes in three walls. The holes are the only way in, and the tracers come out of them. Then he changes belts | Through one more hole before he is loaded, or in behind the wall and wait one belt. Kemp pays for the waiting | *Sabine and Kemp never got out.* Or the stream takes you | I flew up the barrel of a machine gun while he changed belts |
| **4. The line**, 60 to 90 s. Fog lifts, gold, long shadows | Run the line | Silence. A bird. Then all of them, from one end to the other. One battery, one salvo, and Odell cannot measure the line from where she is. She measures it from your picture: low, fast and close past each of them, in one run. She counts out loud | What you have after a run is enough for a salvo, or it is not. Then hit one of them: the battery fires on that smoke, so it is fired on what you have. Or go again for the rest, with the clock running. Get shot down and the run is worth nothing. Each one that is left shoots at you in part 5 | The battery's time is up and too few are measured. *The salvo had nothing to aim at.* | She got to eleven, and the whole line went up behind me |
| **5. The last one**, 30 to 45 s. Smoke, fire, sun | Chase | One tank comes out of the smoke with scrap on its roof and front, and drives flat out for the squad. You start behind it. It goes between the wrecks you made, and lays smoke | In through the smoke straight behind it, blind, or out around a wreck and in from the side with less time | It goes over the edge, seen from the trench. *The last tank broke through.* | I got it three meters before the trench |
| **6. The roll call**, 60 s. Gold | | Tully reads the names. A name without an answer | Fly quietly | Cannot be lost | |

The silence is no longer a part with its own checkpoint, it is how part 4 begins the first time. Saves with the old id (`stille`) go to part 4. After a failure part 4 starts with the fog already gone, and he flies at once.

What is kept: Joss whispering, the fog that lifts from the whole line, the one salvo, the roll call, and every fact that later missions use.

### Hard questions about this draft
- **1 was waiting with a stopwatch, and worse.** The first version asked the pilot to lure them away, and nobody ever shot at the drone, because the order to hold fire counted for both sides. It is gone. Now he runs, they chase, and every second they shoot at you is one they do not shoot at him.
- **2 is a riddle, and a riddle is fun once.** He who knows the answer flies straight to the two engines. So the flying has to carry the second attempt: wrecks close together, short sight, and the dark one can only be taken from above or behind, because the empty truck is in the way. If that is not enough, the part is too easy for whoever has failed it once.
- **2 must not feel like cheating.** Everything it does can be seen or heard before it costs anything: the poles swing, the bait makes no engine sound, Joss says the number out loud.
- **3 is the riskiest one to build.** Rounds that come at you through a hole you have to go through are only fair if the pause is always as long, and heard before it is seen.
- **4 is only as good as its count.** If he does not hear and see each one that is measured, it is a flight past parked cars. The voice, the click and the mark that goes out have to come in the same moment.
- **4 has a safe way that must not pay:** slow and high, or straight down the middle. Height and speed have limits, and the line stands in a bend, so that the straight way passes too few of them.
- **5 is 20 to 48 seconds.** The tank reaches the trench after about 48 on Normal. It is blind after 15, 26 and 37 s, and that is when it can be hit.
- **Three parts out of five are lost to a clock.** In 1 it is the pairs, not a clock. In 5 it is the tank itself. In 3 it is Kemp's voice, not a number on the screen. Only 4 shows seconds.

### What building 2 and 4 taught
- **The danger in the line needs an answer.** Guns that only follow him are not possible to shake off without leaving the line. So: fast and lower than their roofs, the men throw themselves down when he comes at them, and the vehicles have each other in the way. High or slow, and everybody shoots. That is the sentence a player has to find out, and Odell says it on the first try ("Low, close").
- **The salvo landed behind his back.** He was flying away from the best moment of the mission. Now it is seen from above the trench, and his drone hangs still meanwhile.
- **The same picture twice.** The fog goes and they stand there, lights on from one end to the other. A minute later the same view, and it burns from one end to the other.
- **A riddle needs answers you can sense, not marks to read.** The lights had question marks and arrows, and the radio told the answer. Now the lamps on poles sway, the lanterns flicker, the empty truck slides without a sound, and a real one has an engine you hear from the right side and lamps that jump with the ground. One area to search, and a mark only on what he has found out himself.
- **Which two are real changes with every try** (`DEAL` in dawn.js, always in the same order), so that the second attempt is not a memory test. The times never change.
- **A flare in the lights, no hunter.** It is said two seconds before it burns, and then everybody sees the drone for five seconds unless something solid is between.
- **All of them count.** 8 of 11 are enough to fire, more is a bigger salvo that is seen, and those that are left stand by the road in part 5.
- **Two gunners who do not lie down** in the line, each covering one side of his truck. Pass behind the first and in front of the second: a choice of line instead of a few meters of reach.
- **The edge is sharp.** Ten meters more reach for the men, and the good pilot goes from always to never. Here the numbers must be moved a little at a time.

### What building 1, 3 and 5 taught
- **1: a bang has to cost more than it gives.** Taking them one by one was the old mission again. Now a crash scares those around it for half a second only, throws Joss flat if it is close, and new men come out of the fog.
- **Hold fire has a side.** `S.cease` is for both sides. When only our own wait, it is `S.ours`. A check in seams.mjs hangs a drone in their light and wants it shot down.
- **2: say what gave it away.** After a failure the card says it at once (lamps on sticks sway, the empty truck is pushed, two have an engine), and Odell says it again when the next try begins.
- **3: the walls are the danger, the fog only hides it.** The holes have fire on both sides and brackets, so that they are seen from 80 m. He fires 7.4 s and loads 3.9 s, the same every time. The hunter comes after 4 s and breaks on the wall when he goes through a hole. It is back if he stays in one room for 8 s. Kemp is lost at 78 percent of the time, Sabine at 100.
- **5: a tank that can be outrun is no climax.** Whoever raced round it always got behind. Now a wall of scrap hangs on the turret and follows the drone faster than anybody flies round it, for as long as it can be seen. Its own smoke makes it blind for some seconds, always at the same times, with a bang and a flash one second before. Then the wall stays where the drone was last seen: change sides in the smoke, and go in low from there. The front and the roof never work. The two men on the back only reach those who hang close to it.

### The observer drone at each checkpoint
In `src/story/dawnplan.js`, up to six seconds at the start and about four after that. It must not give away the answer. It sees some of the way through the fog (`sky.thin`), as a heat camera does.
| Part | What it shows |
|---|---|
| 1 | Three small torches in the gray, searching around one man on the ground, not moving |
| 2 | From high up: five pairs of halos in the fog, and nothing else. Never closer than that, not the poles and not the dark one |
| 3 | The crater with two people in it. Then the burnt farm, and the first hole in it. Not a word about the hunter |
| 4 | Only fog. It must not show the line: the player sees that himself when the fog goes. Never shown once it has gone |
| 5 | The tank between the wrecks, with the wall of scrap turned towards our side. Not how it is taken |
| 6 | None. It is quiet |

### The numbers
All of them are in `NUM` in `src/story/daggry.js`, for Low, Normal and High. Tuned with the air resistance in quad.js.

Scripted pilots (`hard.py daggry A B S`). Won with the drones of one attempt, by one who flies straight / an ordinary one / one who knows the answer. They hold a line better than a person does and are never surprised, so they say what is possible, not how it feels:

| Part | Straight | Ordinary | Knows it | High, ordinary | High, knows it |
|---|---|---|---|---|---|
| 1 | 1 of 160 | 40 of 160 | 83 of 160 | 0 of 40 | 5 of 80 |
| 2 | 0 of 24 | 0 of 24 | 46 of 80 | 0 of 12 | 1 of 12 |
| 3 | 0 of 24 | 12 of 24 | 16 of 24 | 0 of 12 | 3 of 12 |
| 4 | 0 of 24 | 0 of 24 | 15 of 24 | 0 of 12 | 1 of 12 |
| 5 | 1 of 24 | 10 of 24 | 16 of 24 | 0 of 12 | 6 of 12 |

In part 1 the bar shows how much more Joss can stand. It falls while they shoot at him, and slower when he is behind something.

Who lives: whoever is standing where the pressure is greatest can fall, in any part, and Joss too once he is back in the trench. The squad you have at a checkpoint is the one you go on with. Somebody who is hit lies wounded first. If you manage to ease the pressure, Sabine gets to him, or Vance if she cannot, and he survives. Your own explosions can kill them too. Sabine is never the one who falls: The Last Bus and Blood Run need her. If your own load kills her, the part is lost, as with Tully in Block 9.

## 3. Under the Canopy

Midday, day 12. The sun is almost straight up and comes down through the crowns in spots. Three minutes without a mistake, and nobody does that the first time. The wood is the one in the south-west, on our side. Its three ways and the brook are in `src/woodway.js`, the mission is `src/story/canopy.js`, id `kroner`.

### First draft, and what was wrong with it
Three motorcycles ride through a wood. Catch one, catch the next, catch the last. A hunter drone in between. A map at the end.

Criticism, as a picky player:
- *It is the same motorcycle three times.* **New:** each rider has one idea. The first knows the wood: in three places he leaves the forest road, rides around between the trunks and under a low tree, and comes back farther up. The second has switched off his engine and sits still, and I have to find him before he starts, and then he goes where I do not want to go: a footpath between the trunks and over a brook. The third does not run from me, he runs to his friends, and their guns are what I have to get around.
- *I fly straight at him and hit him.* **New:** he hears me. When I come close he looks over his shoulder, and then he swerves or brakes so hard that I shoot past. The look comes first, every time. Learn it, and you hit him in the moment after.
- *I do not know how long I have.* **New:** the wood ends. There is a mark on the edge, meters and seconds on the screen, and it gets lighter between the trunks the closer we are.
- *What happens if he gets away?* **New:** nobody may get home. A camera on a stick stands where the wood ends. He rides out of the trees, straight at it, and over it, and the picture dies. Then you are back at the start of that rider, at once.
- *I am always the one who hunts.* **New:** in the middle something comes down through the crowns after me. It is faster than I am and turns badly. I have to fly the way they ride: low, close to the trunks, hard bends.
- *It is still a chase three times.* **New:** each part has its own verb. Head off the first. Search for the second, slowly, because speed is noise and he listens. Get through three gaps under fallen birches with a hunter behind you: it cannot follow, and outside them it has room and takes you. Then hit the crew that launches them. Set a trap for the third: he has to cross a bridge, and you are there before him.
- *The map is something they talk about.* **New:** the bag flies off in the crash. The observer goes down to it and I read it myself: streets, crosses, and a ring around one block.
- *What would I tell a friend?* That I got rid of the thing behind me by flying like the ones I was hunting.

### Part by part
Every part ends at a checkpoint, starts the same way each time (same place, same timing, same number of drones), and can be lost. A gap is not a checkpoint: a lost drone starts the gap run again from its beginning, with 0 of 3. And no new drone starts closer to the rider than the first one of that part did, along the way he rides. Only on Low do riders 2 and 3 get one that starts closer.

Stay under the crowns. In ten glades stand a machine gun and two riflemen each (`src/story/watch.js`). They see what is more than 12 m above the ground under it, and nothing below: first tracers that miss, the words ABOVE THE TREES, GET DOWN and the first time Odell, then after 1.3 to 2.6 seconds they hit.

The motorcycles turn the way motorcycles do: the lean comes first, with a limit on how fast, and the bike goes where it leans (`Rider.sway()`).

| Part | Verb | You see | The choice, and its price | Lost when | Changed afterwards |
|---|---|---|---|---|---|
| **The forest road**, 25 to 55 s, 3 drones | Head him off | 55 km/h under the crowns. He looks back, and is gone in between the trunks, under a fallen tree that lies too low for whoever flies at his height. A little later he is back on the road | Go in after him, or let him go, stay on the road, which is shorter, and be there where he comes out, slowly and with his eyes on the road. The places are the same every time | He is out of the wood | A motorcycle burns on the road |
| **The one who sits still**, 30 to 50 s, 3 drones | Search | A quiet wood, spots of sun, an engine that ticks | Slowly, unheard, while the time runs, or fast, and he hears you and is gone down the footpath and over the brook | He is out of the wood | The second wreck |
| **The hunter**, 35 to 50 s, 2 drones | Get in under a roof | A red light behind you. Birches have fallen across the path, with three openings under them, marked with brackets. Past the last one the two who launch the hunters sit under a low tarp | The gaps are the way in, the crew is what ends it. In under the tarp, not on top of it, with the next hunter already behind you | You pass outside a gap: it comes down in front of you and takes you, and that is the end of the attempt. Or it takes the last drone. A new drone has all three gaps before it, or only the last one if you have been through them all | The hunters hang in the birches |
| **The bridge**, 50 to 65 s, 3 drones | Set a trap | A plank bridge over the brook, a machine gun and three men on the far side. He starts in 17 seconds | Spend a drone on the bridge under fire, so that he has to walk the bike through the brook, or go around the guns and take him at full speed on the other side | The map gets home | The bridge lies in the brook |
| **The map**, 13 s | Read | The bag has opened. The camera goes closer: a ring around number nine, and a time | | | Tully: that's where we're sleeping tonight |

When the hunter has taken you, the last picture is from your own drone on the footpath: it comes down and looks at you.

The reasons on the screen: "You let the first rider get home." "You let the second rider get home." "You let the rider with the map get home." "The hunters took all your drones." "They shot your last drone down above the trees." "You missed the gap." "You ran out of drones."

What is passed on: `facts.canopy` (3) and `facts.canopyDrones` (how many drones it took). Joss listens in this mission if he got in at daybreak. If not, Odell has to do it, and what she says about where the engine ticks is less exact.

Who lives: Joss (the listening post), Kemp (the crater, the time it takes), and whoever is standing where the pressure is greatest. Somebody who is hit lies wounded first. If you manage to ease the pressure, Sabine gets to him, or Vance if she cannot, and he survives. Your own explosions can kill them too. Sabine is never the one who falls: The Last Bus and Blood Run need her. If your own load kills her, the part is lost, as with Tully in Block 9.

## 4. Block 9

Morning, day 13. Low sun, broken cloud, wind. About four minutes when nothing goes wrong, and it goes wrong the first time. The house is `src/story/block9house.js`, the mission `src/story/block9.js`. In the code the floors count from 0, so the fourth floor is 3.

**Before it begins.** The squad came to Tarn on the evening of day 12, and the caretaker of number nine let them in. Then the bag in Under the Canopy was opened: a map of Tarn, a ring around number nine, 05:30. The warning reached them, but the streets round the block were already full, and there was no way out that was not watched. At 05:30 the others came in through every door at once. When we get there, at 07:20, they have the building, and Tully has one room on the fourth floor. He says so himself in the first line. If the map was never found, he says that they knew which block.

The caretaker is why nobody simply runs: he was on his way down for water when they came, they have him on the third floor, and Tully will not leave the man who took them in. He is also the way out, for he has the key to the cellar across the yard.

### First draft, and what was wrong with it
Fly in, clear a room, clear the next, down the stairs, clear a room, out. A tank at the end.

Criticism, as a picky player:
- *It is the same room six times.* **New:** each part has its own verb. Hold off, bring down, lure, break, cover, get behind. Only the first one is about shooting those who stand there, and even there the order decides.
- *Why do they need me? They have rifles.* **New:** I can do one thing they cannot: be heard. The people in the rooms turn towards the opening where they hear me. That is a danger for me and a chance for the squad. The room where they hold the caretaker I am not allowed to hit at all.
- *I do not know which window is which.* **New:** a blue blanket hangs in the window that is ours. The holes I can use are open, those I cannot use are boarded up. Torches show where they are looking.
- *I cannot see that they are losing.* **New:** the cupboard in front of the door breaks piece by piece. Then somebody is hit, and has a name. The next time it is over.
- *They just keep coming up the stairs.* **New:** yes, until I take the stairs away.
- *The tank shoots the wall open and I watch a film.* **New:** the camera is mine. I hang in front of the house when it happens. Nothing moves for two seconds. A doll's house: the squad on the second floor, those who hunt them one floor up, those who wait for them one floor down, and everybody can see everybody.
- *The tank is a big target.* **New:** steel cage on the turret, thick in front. It has to be taken from behind, and its people stand there. When it looks at me, they can run. I choose between holding its eyes and going for its back, and there is not time for much of the first.
- *Hollis tells me about the relief in a cutscene.* **New:** she says it in the dark, in short lines, and is interrupted by somebody breathing behind a wall.
- *What would I tell a friend?* That the whole house fell open and they stood there looking at me.

### The parts
Every part ends at a checkpoint, except the yard, where nothing can go wrong. Who was lost before the checkpoint stays lost. The same people come at the same time in the same places every time.

| Part | Verb | What you do | The choice, and its price | Lost when |
|---|---|---|---|---|
| **The fourth floor** | Hold off | In through the window beside theirs while two guns in the yard hold the rest of the front. Two are breaking down the door, one covers the way in. At twelve seconds a man with a charge starts down the corridor | The two at the door cost time every second. The one with the charge costs everything, but not yet | They are through the door. Or the charge reaches it |
| **The stairwell** | Bring down | People come up two by two. The lowest landing hangs by its bars: hit it and nobody else gets up. The stairs are gone afterwards | Those who are already past it are the nearest danger. For every one of them you take first, two more get past | They reach the top |
| **The third floor** | Lure | Tully and Hollis about the relief. Then find the caretaker, through the windows. Hang outside and be heard until all three have turned, and the squad takes the room behind their backs. Then the two behind the squad: in through the one other open window, and hit them in their room | How close, and for how long: near enough to be heard is near enough to be shot. The two get out into the corridor early if it takes time, and can be taken before | They find the squad. Or you blow up the caretaker |
| **The gun** | Break | A machine gun owns the corridor. Through the room beside it, or in from the east end behind it | The gunner is easy to hit, and another man takes over. The gun itself is a small target, and then it is quiet | They are cut off on the stairs |
| *The yard* | Look | A tank. **The front falls.** Dust, silence, light. "We can see you, Magpie." | | |
| **The open house** | Cover | They climb down the rubble one by one, shot at from the floor above and the floor below. Two more come out on the top floor. Three get down, and the rest lie flat until two of those who fire are hit | Take them out, or be heard so that they turn to you. That buys seconds, and after a while nobody turns any more | More than a third of them are hit |
| **The crossing** | Get behind | Bus, wall, shed, cellar. They run when the tank looks at you. It comes round the shed after about half a minute | Hold its eyes, and they get across the yard alive. Go for its back, and it is over. There is no time for both for long | It gets round the shed, or shoots away what they lie behind |
| *The cellar* | | Tully has them say their names. Hollis: I should have told you. Tully: yes. Odell: a column is forming up. It is heading for the Viaduct | | |

How it is lost, everywhere but in the open house: `S.hold` falls for as long as somebody is on them. The first time it is empty, one of them is hit, and Sabine can save him if it calms down. The second time it is over: the picture from Tully's helmet, and then nothing. In the open house every man has his own luck (`toll()`): whoever is hit limps on, and it is a failure when more than a third of them have been. No single number decides that part, so it stands changes in the enemy's fire. The reasons are in `WHY`. How fast it goes is in `RATE`, one number for each part, and `test/b9_rate.py` measures what that does to a pilot who knows the house and one who does not. Sabine is never the one who falls: The Last Bus and Blood Run need her. If your own load kills her, the part is lost, as with Tully in Block 9.

Who lives: everybody who came out of the earlier missions is in the house. Kemp limps after the crater, and is the last one down. If Joss is gone, it is Tully who has to listen.

What is passed on: who was lost here, how many were left (`facts.block9`), and that the tank was stopped (`facts.tank`). What it takes from Under the Canopy is only whether the map was found (`facts.canopy`), and it works without.

## 5. High Rise

Id `tower`. Files: src/story/tower.js (the parts and all numbers, `TUNE`), towerfall.js (the way out of the tower, `RUN`, and light and wind), towerhouse.js (the houses), towerplan.js (the clips). Between Block 9 and Blind Them.

**What it is about.** The relief cannot hear the squad, so Tully carries the radio up the tallest house in Tarn. The enemy wants the mast gone: first with snipers, then with a tank that shoots the legs off the house, then with charges in the cellar. In the end he gets the house, and nobody who was in it.

**The rule of the mission.** It is the freestyle mission, and it never says so. No rings, no points, no prompt for a trick. The walls, the holes and the guns make one way the only sensible one.

| Part | What is asked for | Why it is flown like that | Lost when |
| --- | --- | --- | --- |
| The floors | Three problems. A man one floor up who shoots down through a hole. Two who see each other, at the end of the floor and in the crane outside. One in the unfinished house across the street who runs between two windows, sooner when he hears a drone | Up through the hole, out of the sight of the second man, and to the window he is on his way to | The squad's hold runs out, or the five drones |
| The drop | A short run at a torn-open lift door, nose down over the edge, 70 m down the lift shaft, out through the torn front and into the back of the tank | It stands with its back to the tower and its gun turned over the engine. The back and the roof are thin, the front and the sides are not. A stuck lift, a hanging floor and a girder are in the shaft, with room to pass. The big lift over the door tears loose when he goes over the edge and comes down behind him, so nobody can sink down slowly. A shell every 3.9 s, two for each leg. The guns in the street see nobody until he is out | The fourth leg goes, or the three drones |
| The market | Up through one roof, over on your back, down through the next, catch it, door, yellow corridor, blue room, firing post | The gates are shut, and two guns look over the roofs: 2.7 s in ACRO, 4.6 s in modes that cannot turn over. A chimney stands on the line of the loop, so there is something upside down in the picture at the top, and a red awning hangs into the second hole | The charges go after 28 s and a few seconds to listen |
| The last drone | From the back of the twenty-fourth floor, round two corners and out, and down on the truck that is after the squad | The ceiling comes down behind the drone, never more than 7 m back, however fast it is. The floors above fall in front of the window it is on its way to, and tear the wall to the left open | The truck reaches the squad, or both drones |

**Nothing in the fall runs on a clock.** It waits until the pilot has touched the throttle and starts from where the drone is. What falls can be hit, and where it lies it is solid (`DROPS` in towerhouse.js, `escape()` in towerfall.js).

**How hard.** The pilot in test/tower/pilot.mjs, whole mission without one failure: somebody who sees it for the first time 6 of 42, somebody who knows it 20 of 42. How much he errs is a guess.

**Without ACRO.** ANGLE and assist cannot go upside down. The game says so once, in one sentence, and Enter switches. It can still be flown: straight up, level over, straight down.

**Physics it is built on** (test/tower/acro.mjs, the real quad.js): a 90 m dive takes about 6 s and ends at 22 to 25 m/s, and pulling out needs 5 m at full throttle and 11 m at half. With the nose down and the motors on it reaches 28 m/s on the same way. Loops from 2 to 18 m high. The holes are 6.8 m wide and 13.5 m apart, the drone is 0.26 m wide.

**The shaft** (test/tower/shaft.mjs). A drone that tips 90 to 135 degrees over an edge drifts forward all the way, 10 to 20 m in 80 m, and up to 28 m when it goes in fast. So the shaft is 9 m wide and opens forward the further down it goes (`front()` in towerhouse.js), and from the ninth floor down the front wall is gone. Whoever drifts far comes out higher over the tank, and nobody is stopped by a wall for falling the way a drone falls. It is black in there: the light is bars from the doors, the eye goes to the tear at the bottom, and the camera needs half a second out in the day (`eyes()` in towerfall.js). Numbers, brackets and rails come at the same distance all the way down, which is what gives the speed.

**The lift** (`LIFT` and `plunge()` in towerfall.js). It hangs for 1.4 s after he is over the edge, 2 s in the modes that keep level, then it falls like a stone. It is never more than 17 m behind, so it is always heard, and it only gets closer by its own weight. Falling with the throttle shut keeps ahead of it in every mode. Sinking slowly never does. Whoever waits on the floor gets a call after 4.5 s and a man with a rifle behind him after 7.

**What ends each part.** The last sniper, the tank, the firing post, the gun truck. Never a place he gets to.

The clip cuts the house open with the near plane of the camera (`knife` in towerplan.js).

**Dropped:** the dive down the outside of the wall. The camera looked at the horizon until one had tipped over, there was nothing round one to steer by, and it ended in a hit with no pull-out. The second tank went with it: it asked for the same thing again.

## 6. Blind Them

Day thirteen, early afternoon. High sun, clouds with blue between them. Five minutes. You fly at things that fly.

### What was wrong with the first idea
- *I fly at a marker in the sky.* **New:** each of the four wants something, sees or hears you in its own way, and gets away from whoever takes the short way. How they fly is forces, the same as for you: a plane has to lean to turn, and pays with speed.
- *Why the hurry?* **New:** you see it. Their own camera is in the corner of your picture, and it comes closer to a roof you have just flown over.
- *I cannot see what I hunt.* **New:** the camera is tilted for the speed, sixty degrees. A wing catches the sun, the engine leaves a thin line, and against a cloud it is black.
- *What would I tell a friend?* That it stood on its wing and was gone, and that I saw their camera go in on the two of them.

| Part | Verb | Task | The choice, and what it costs | Failed when |
|---|---|---|---|---|
| **The Eye** (62 s) | Sneak, or a duel | A quadcopter that hangs still, high up | Out of the sun, which costs a climb and battery, or from right below, where it does not look: one clean hit. Seen, it fights for its place: it leans, then steps aside, and each pass wears it down (their battery is in the corner of their picture). After four passes with the same drone it flies home, slow and shaky. Home once, it comes back from another side. | They found Odell, or it got home twice |
| **The Wing** (checkpoint, 74 s) | Cut the turn | A scout plane, nearly as fast as you | It hears you, turns for home and breaks away in front of whoever comes straight behind. Follow the turn and it hangs there, slow. Fly past it, and it is gone | They found Odell. It got away |
| **The Escort** (checkpoint, 90 s) | Lure | The same plane, and a hunter drone that goes round it | Show yourself, take the hunter with you and come back before it does. Or wait until it is on the far side and go at once. Straight at it: the hunter puts itself between you and the plane, and that way is shut. It only follows when you turn off | The same, and out of drones |
| **The Big One** (checkpoint, 106 s) | Hit twice | It flies in a circle over the farm, and each shell lands nearer | The engine first, then once more. The engine sits at the back, and the propeller throws whoever comes straight from behind. Come from below, and when it flies into the wind and is slow. Only the engine counts: a wing or the tail costs a drone and gives nothing, a hit along the plane slides off, and it throws itself round towards whoever rushes at it | The same |
| **The wind** | Listen | | | |

The times are on Normal, and the clock runs at half speed while they flee. `NUM` in `src/story/hunts.js` holds every number, for the three levels. In assist the aircraft are slower, because a keyboard does 45 to 50 km/h.

The failure: *They found Odell.* Their picture fills the screen, goes in on the two of them in two steps, and becomes static.

The end: Bram: listen. Odell: I don't hear anything. Bram: no, that's what I mean. The light goes, dust runs across the yard, and Odell knows what they will use that weather for.

What is passed on: `facts.blind`.

### Not built: one of these in The Front Line
A small observer quadcopter over the front, now and then, on their side. While it is up, their artillery is as good as it is today. Take it down, and their shells fall wider for a while.
- **What is there:** `new Aircraft(G, 'eye', { x, y, z })` flies, sounds, glints, can be hit and falls. It needs `fly`, `update` and `sweep` once a step, and `free()` when it is gone. It knows nothing about a story. The way it slips aside is `Eye` in `src/story/hunts.js`: it reads `S.stage`, `S.say` and `S.mark`, and those three have to be handed in.
- **What to add:** `src/frontair.js` with one class that owns one aircraft: comes after two minutes, hangs 60 to 90 m up over the part of the front where they push, 80 to 150 m behind their trench. Gone when it is hit, a new one after 150 s.
- **What it does:** one factor on how wide their shells go, where `front.js` picks the point for a fire mission: 1 while it is up, 2.2 for 60 s after it is taken, then back over 20 s. It must be written so that nobody is worse off than today for leaving it alone.
- **How it is told:** the squad under it sees it first and says so, once. The marker is the ordinary one for an enemy, not the mission's. When it falls: "Their guns are guessing."
- **The price:** a drone, and the time to climb, while the trench below needs you. High up you are also in sight of the missile.
- **What it costs to draw:** 10 calls and about 630 triangles (measured), and a little more where it throws a shadow. No camera in the corner there.
- **To measure before it stays:** how often each side wins without it, with it, and with it taken every time. The Front Line's balance is made without it.

## The Long Wire
Id `wire`. Day thirteen, two o'clock, high sun. About six minutes. The only mission that is about flying exactly, and it is flown fast: 30 to 45 km/h in the wood, about 30 through the barn and the house, one line and no stops. The numbers are in `NUM` in src/story/wireplan.js, the fiber's own in `FIBRE` in src/fibre.js.

What would I tell a friend? That I flew through a barn, a gate, a front door, up the stairs and through four rooms in one go with a thread behind me, while two men followed the last thread back to my mate.

| Part | Verb | Task | The choice, and what it costs | Ends when |
|---|---|---|---|---|
| **Blind** | Line up | An ordinary drone, a timber frame in a field, and two jammer trucks side by side right behind it. The picture goes as you go through the frame, for three seconds at most, then the sticks | Line and speed are all you have the last of the way. The mark goes with the picture | Both trucks are hit. One takes the other with it, and Odell is cut off in the middle of a word: the big one comes on. Bram talks on over the next flight |
| **The reel** (checkpoint) | Thread | Through the wood and the barn on the fiber. Two men walk past the barn | The narrow window is the straight way and the fast one, the wide gate of the barn is easier and slower. Three gates of timber on the way. Wait for the two, or go in front of them | The generator is hit, and the gate has no lock any more. It stands to the right of the back door: straight on is the fence |
| **The gate** (checkpoint) | Flow | Ten openings in one line: barn window, back door, gate, front door, hall, stairs, four doorways. The next one can be seen from the last | A patrol has found the old fiber and follows it to Bram. The clock is theirs, 32, 17 or 15 seconds from when the drone moves, and it runs on from drone to drone: 21 km/h is too slow. A man upstairs hears the drone, gets up and fires at whoever lingers. Fly the line, or spend a drone on the two men and nobody comes | The jammer upstairs is hit. It stands in the far corner to the right of the last door, so he has to turn and aim. An opening gives nothing |
| **The red light** (checkpoint) | Ram | A red drone comes down on the fiber, mostly when you look the other way. The observer's clip shows it cutting one first | Fly straight into it: any touch takes both, whatever it is doing, and costs one of your drones. Wait, and it cuts the fiber, which costs one too and gives nothing | Its drones are down: one, two, two. You have five, four or three |
| **The smoke** (checkpoint) | Follow | They have lit smoke in the trees, and there is nothing to see but the old glass Bram lost a drone on this morning. It goes through three timber frames | Close to the glass and slow, or fast and you lose it. Nothing is marked until the machine is 13 m away | The smoke machine is hit, and it lifts |
| **The trees** (checkpoint) | Straight | Between the trees to the big jammer | Every tree you go round costs | The big one is hit |
| **The silence** | Listen | | | |

The marks on the way are rows in gaps.js with `skip`: the next opening clear, the one after it faint, and what is to be hit only when one opening is left. One he has flown past is gone, and nothing stands behind him. `test/wire/odd.mjs` flies the odd ways through, and into the red drone.

Lost: by running out of drones, or when the two men reach Bram. The reason says what took the last one: the fiber broke, he cut it, or the jammer took it.

The end: the mast falls, the hum stops, one voice, then all of them, and thirty drones rise from the field. What is passed on: `facts.wire`.

Old saves: whoever had finished Blind Them before this came keeps The Bridge open (`news` in the save, src/story/crew.js).

Balance, scripted pilots on Normal, the whole mission on one set of drones for each part and no second try: one who knows it 58 of 120, a first timer 1 of 60. From its own checkpoint a first timer gets through the gate 14 times in 60. The pilots know the line in the smoke, so that part is harder for people than for them. In ANGLE they fail in the house nearly every time, and they did before this too. Nobody has flown it by hand. The places to turn are `NUM.inside.clock` and `hear`, the drones of each part, and the widths in `DOORS` in wiresite.js.

### The lines, none recorded
| Id | Who | Text | How | Characters |
|---|---|---|---|---|
| lw.fall | Odell | They're falling, Magpie. Every drone we have. All at once. | low, she has never seen it before | 58 |
| lw.where | Odell | The truck with the mast. Line up early. Close in, you won't see a thing. | level, this is how it is done | 72 |
| lw.hold | Odell | Don't touch anything. | almost a whisper | 21 |
| lw.miss.1 | Odell | It went past. Same again, straighter. | level | 37 |
| lw.miss.2 | Odell | Faster. It has to carry you the last of the way. | level | 48 |
| lw.two | Odell | That's one. There's another, to the right. It just woke up. | level, no time to be pleased | 59 |
| lw.frame | Odell | There's a timber frame in front of it. Straight through that, and you're lined up. | precise, like aiming a rifle for somebody | 82 |
| lw.hit | Odell | That's both. But I still hear... Magpie? Mag... | pleased, then puzzled, and cut off in the middle of the word | 47 |
| lw.back | Odell | I hear you, Tully. I hear everybody. | lets go of a breath she has held for an hour | 36 |
| lw.dead | Bram | Radio's dead from here to the river. So we do it my way. | dry. He has waited years for this | 56 |
| lw.glass | Bram | Glass, thin as a hair. You can't jam a wire. | proud, tries to hide it | 44 |
| lw.rule | Bram | It lies where you've flown. | a mechanic explaining a machine. The drone has not taken off yet | 27 |
| lw.turn | Bram | Every corner strains it. One full turn and it snaps. | the same, a little quicker. The drone is in the air | 52 |
| lw.gen | Bram | Generator behind the barn. It holds their gate shut. | practical | 52 |
| lw.patrol | Bram | Two men by the barn. Let them walk past. | whispers | 40 |
| lw.creak | Bram | Hear that? Too many corners. Go back the way you came. | quick, low | 54 |
| lw.broke.1 | Bram | That was the glass. I've got another reel. | dry | 42 |
| lw.broke.2 | Bram | Snapped. Fewer corners. | dry, short | 23 |
| lw.open | Bram | No power, no lock. The gate's open. | satisfied | 35 |
| lw.in | Bram | Barn, gate, front door, stairs. It's one line all the way up. Don't stop. | whispers, like a street address | 73 |
| lw.up | Bram | There's a man upstairs. He can hear you. | whispers, quick | 40 |
| lw.track | Bram | They've found the old glass. They're following it to me. | very quiet. He can see them | 56 |
| lw.near | Bram | I can hear their boots. | whispers, and then he does not breathe | 23 |
| lw.again | Bram | New reel, new spot. They'll find the glass again. Go. | quick, low | 53 |
| lw.small | Bram | That's the small one. The big one's in the trees out back. | dry, a little out of breath | 58 |
| lw.yours | Bram | That's Nightjar. He followed her cable. Now he's got yours. | low, a warning, eyes on the sky | 60 |
| lw.dive.1 | Bram | He's going for the fiber! | quick | 25 |
| lw.dive.2 | Bram | He's coming down on it! | quick, louder | 23 |
| lw.cut | Bram | He cut it. New reel. Keep him off the line. | angry, quiet | 43 |
| lw.lead (not used now) | Bram | He's after you now. Take him through the trees. | quick, almost pleased | 47 |
| lw.second | Bram | He's got another one up. Of course he has. | dry | 42 |
| lw.out | Bram | No whine. No light. He went home. | listens, then lets go | 33 |
| lw.smoke | Bram | They've lit smoke in the trees. You won't see your own nose. | low, he had not counted on that | 60 |
| lw.thread | Bram | I lost one in there this morning. The glass still lies where it flew. Follow it. | slow, he gets the idea while he says it | 80 |
| lw.lift | Bram | It's lifting. Now you see them, and they see you. | relief, then not | 49 |
| lw.big | Bram | Now the big one. Straight through the trees, and don't go round any. | back to work | 68 |
| lw.listen | Bram | Listen. | whispers | 7 |
| lw.end | Bram | Look at that. Not one wire between them. | warm, dry. Last line of the mission | 40 |
| lw.any | Tully | ...anybody? This is Tully. Can anybody hear me? | hoarse, he has said it a hundred times | 47 |
| lw.all | Hollis | All stations. The air is ours again. Everything that can fly, up. Now. | level, and then the last word harder | 70 |

41 lines, 1923 characters.

## 7. The Bridge

Day fourteen, storm. Five to seven minutes. Low cloud, hard wind across the valley, rain on the lens. The river has gone over its banks and stands brown between the piers.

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
| **The trap** (checkpoint, 65 s) | Lie in wait | It starts with all but three of them out on the bridge, and the next two take ten seconds: as long as the flight there. Stop the first one when the rest are out on the bridge. Then close the way back | Wait under the arches. Too early, while the box still says wait, and those who are not on it turn round and are gone: it is lost, however few they are. Too late, and the first ones are over. When they back out: hit the last one, or the one before it and let one go | You stopped them before they were on the bridge. Too many vehicles crossed the bridge. Too many vehicles backed off the bridge. You ran out of drones | Both ends of the bridge burn |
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

## 10. Blood Run

Day seventeen, evening. Low sun through broken windows. A minute and a half of flying. Precision at speed: one tight opening after another through a ruin, and no time.

| Part | Verb | Task | What ends it | Failed when |
|---|---|---|---|---|
| **The way in** (17 s, 3 drones) | Thread | Two bags at four degrees. The ward window, beds, a swing door, the corridor, the operating room, out round the chimney and back through the long wing | A wire between two drip stands takes the first bag as he flies over it: saved, but without the word CHECKPOINT. No opening gives anything | The blood is warm. The bags broke. Out of drones |
| **The way down** (9 s, 2 drones) | Fall | Over the edge, between hanging slabs, the lift door, under a beam, pipes, an iron door, while the ceiling comes down just behind | He sets the bag down himself, low and slow over a blanket in front of Sabine, and sees her take it | The same |
| **The slit** (9 s, 3 drones) | Hit | The covered way: between two ambulances, through a burned out minibus, planks, the garden gate, and a charge through a firing slit 1.15 m wide and 0.64 m high | The gun is gone. A hit on the wall counts for nothing. The window on the north side is wide open: over the fence and round, about three seconds slower | The gun shot the cellar door to pieces (40 s) |
| **The way out** (30 s, 3 drones) | Chain | Three stretchers cross the yard and never stop. A gunner in the window he came in by, a gun car between the wings, a man on foot with a charge under the covered way. The next one is on its way in the moment the last one is hit | All three are gone, one clean hit each | They walked into his fire. The car or the man reached them. What is left is ground, in metres, never a clock |

**The blood.** The temperature is the clock, on the cooler in the lower edge of the picture and nowhere else. A red frame round it says that one bag has split. Ten degrees, and it is no use. A knock above 2.5 m/s splits a bag, the next one breaks the other, a brush is forgiven. The second bag always starts at 5.6 degrees, so a slow first leg never makes the second one impossible.

**The rhythm.** About 40 km/h and tight as far as the operating room. Then it opens: up to 50 round the chimney and into the long wing, where seconds can be won, and tight again at the wire.

**Finding the way down.** The hospital's own things show it: the orange line on the floor to the cellar, warning stripes on the edges that hang low, white door frames, and lamps that still burn in the next room. The ceiling comes down beside the line in view, and dust is pushed out through each opening.

**How hard.** test/blood/pilot.mjs, whole mission without one failure: somebody who sees it for the first time 1 of 48, somebody who knows it 24 of 48. With four drones in the way out instead of three: 5 of 48 and 38 of 48. How much he errs is a guess.

**More than one line.** The middle of the row is the fastest and the tightest. Beside it there are wider doors that cost a second or two.

**Too far out.** Outside the walls for more than a moment, and the guns in the houses find him.

The end: on the chimney sat something with one red light. It has seen all of it, and it leaves.

The line is in `src/story/bloodplan.js` (openings and starts), the numbers in TUNE in `src/story/blood.js`.

## Dead Water

Day fourteen, dusk. About two and a half minutes of flying. The openings move with the sea, and the player has to learn the beat of the roll: 8.6 seconds, everything loose on board keeps the same time.

| Part | Verb | Task | What ends it | Failed when |
|---|---|---|---|---|
| **The radar** (3 drones) | Hide | Come in ahead of her in a trough. The deck gun fires only when it can really see the drone over the waves | The mast falls | No drones left |
| **The lanes** (3) | Time | From astern, a tunnel between containers, then a loose stack and a crate in a sling that swing from side to side | The deck gun is gone | The same |
| **The hatch** (2) | Fall | Down through a hatch that is closing, past crates and nets, a sliding door, pipes, a ladder and a catwalk | The engine stops | The hatch is shut, 42 seconds |
| **The fast boat** (4) | Chase | It runs for the harbor and leaves the water on every crest. The gunner aft fires only while it lies steady | The boat is hit | It is inside the wall |
| **The way home** (1) | Land | Bram's boat in the swell, less than 3.4 m/s against the deck | It lies on the deck | It is lost |

**The ship and the walls.** story/hull.js turns the drone into the ship's own frame, tests it against still boxes, and turns the answer back, with the speed of the wall at that point. test/ship/walls.mjs compares it with the drawn ship. The ship stands still in the world and the sea runs past her.

**The sea.** story/sea.js. The same sum of waves is drawn and used for everything that touches it: the drone, the boats, and what the gun can see. A drone that touches a wave is lost. The lens gets wet, and salt dries on it until the next drone.

**How hard.** test/ship/pilot.mjs, the whole mission without one failure: somebody who sees it for the first time 7 of 80, somebody who knows it 48 of 80. The fast boat takes most of those who know it. How much the pilot errs is a guess.
