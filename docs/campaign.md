# The campaign: six missions, one squad

This is the script and the direction. The code is in `src/campaign.js` (the framework) and `src/story/` (the missions). Everything that is said over the radio is in `src/lines.js`. How to make a new mission: the comment at the top of `src/campaign.js` explains the building blocks, and `src/story/tur.js` is a complete example.

All five missions are described here the way they play in the game. The code still uses the internal names from before the people got their English names (`orre` is Odell, `tur` is Last Light, and so on), because saved games depend on them. The list is in `src/story/crew.js`.

## What the player should be left with
You are the pilot, call sign **Magpie**. You never meet the people you help, you hear them and see them from above. The squad is nine. The squad leader has promised that all nine will get home. After every mission you know how many they are.

Rules for all six:
1. Something happens within five seconds, in the picture, not in text.
2. One thing that you do in no other mission.
3. Halfway through, the task changes. Towards the end comes the part you talk about afterwards.
4. It can be lost, and nobody clears a mission on the first attempt. Every part has something that is lost if you are too slow or choose wrong, you see it coming, and then it is MISSION FAILED with the reason in one sentence. One button, and less than two seconds later you fly again from the last checkpoint. The same enemies come at the same times, so that what you learned is worth something. It is hard because it asks for speed, precision and the right choice, never because of luck or because something was hidden.
5. The camera is yours. Only when your drone is gone can the observer take over the picture.
6. Help comes from people on the radio and from what you see. One line about the keys at most, and only if you hesitate.

## Parts, checkpoints and MISSION FAILED
A mission is a chain of parts. Each part has one verb, one choice with a price, one way to lose it that belongs to the story, and a checkpoint before it. "Kill those who stand there" is at most one part in a mission, and the nearest enemy is the wrong answer.

A checkpoint (`cp: true` on a beat) stores what is true: who is alive, what is known, and the drones that are left, never fewer than the part can be done with (`drones`). It is shown as CHECKPOINT in the camera's lettering with two soft tones. `still: true` leaves the notice out where it would break a quiet moment. The mission card and the pause menu offer the last checkpoint beside starting over.

`S.fail(id, { at, cam: { on, offset, look } })` loses the mission. `fails` in the mission holds the reasons: `text` is the sentence on the screen, at most 45 characters and always the true cause, `hint` is a second line from the second time on, `say` is what is said when he flies again. The picture comes from a camera on what is lost where the story has a place for one: the bed of the pickup, the wall of the house, the edge of the trench. The blow tears it loose and kills it. Without a camera (`cam`) it is seen from beside, close and low. The code and all the options are at the top of `src/story/fail.js`. Nobody is seen being hurt.

Everything that decides how hard a mission is stands in one table, `NUM`, at the top of its file, for Low, Normal and High. `test/hard.py` flies every part with scripted pilots and counts.

## The people
| Name | Role | How they talk | What is at stake |
|---|---|---|---|
| **Odell** | Observer, 52. A surveyor before the war, has measured the valley twice | Numbers, distances, compass directions. Never raises her voice. Corrects mistakes without making a point of it | Her house is the white one by the church on the other side. She does not mention it. Bram does, in mission 6 |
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

**4. Block 9** (day 13). The squad sleeps in the block with the ring around it, and the warning comes too late. At 05:30 they are cut off on the fourth floor. Room by room ahead of them, floor by floor down. Hollis has to say that the relief is late. Then a tank shoots the whole front of the building open, and you look straight in at them, and they look straight out at you. They have to cross the courtyard, and you are the only thing they have between them and the tank.

**5. Blind Them** (day 13, early afternoon). The enemy sees everything we do, and their artillery hits every time. Odell and Bram stand in the yard of the farm with a pickup, and something up there is looking for them. You take their eyes: a small quadcopter that hangs still, a scout plane, the same with a hunter drone beside it, and at last the big one that walks the shells in on the farm. Then it is quiet, for the first time that day. And then the wind turns.

**6. The Bridge** (day 13, storm). The map showed the time. The whole column is going to cross the Viaduct in one go. Odell has measured the bridge and knows where it is weakest, and she can see her house from there. Stop the first one and the last one, and the rest are stuck. Missiles from both sides. Bram uses up what he has been saving.

**7. The Front Line** (day 14). The living battle that exists today. The relief gets here in ten minutes. Those who are left of the squad are on the net. When the last drone lands in the trench, you see their faces for the first time. (The ending is made together with missions 3 to 6.)

What the campaign remembers: which of the nine are alive, whether Joss got in, whether Bram was hurt, how many vehicles are still out there after Colver, which position the squad held at daybreak, and that the messengers were stopped. The number of vehicles in mission 2 is worked out from mission 1.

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

### Part by part
| Part | Verb | You see and hear | The choice, and its price | How it is lost |
|---|---|---|---|---|
| **The fields** | Protect | Yellow grass at 65 km/h. A pickup with a blue roof bounces ahead of you, and a jeep breaks out of the trees and shoots at it. Bram: the one behind me isn't one of ours. The back window goes, then the engine smokes, then a tire burns and he swerves. A shell takes a power pole | Strike at once from a bad angle, or fly up beside it first. Late, and Bram loses the use of his hand | The jeep closes in and the pickup blows up, seen from its own bed. *You failed to protect Bram's truck.* |
| **The barn** | Get through | Machine guns on both sides of the field open up. Bram: barn's the only way in. The pickup drives into the dark, planks, a bright square. Behind it, two trucks come for the house where he hides | Fast through the doors and more time in the yard, or slow and safe. The first truck or the second: only the first one stops the other | A truck reaches the house, seen from its wall. *The trucks reached the house.* Whoever flies around the barn is shot down |
| **The hill** | Chase | The other truck turns and flees with men shooting out the back. Tully: is it right that there's people behind us? Odell: yes. Fewer in a minute | Follow it straight into two rifles, or cut the corner over the trees | It gets home. *The truck got back to Colver.* |
| **Colver** | Break open | The gas station, a tank, people with hoses. Hollis: let's not leave them any. Nets hang on our side of the fuel tanks, a machine gun by the sign, another towards the east. Then engines start, and one after the other they leave | One drone for the net and one for the fuel, or a long way around to the north with one. Each vehicle that leaves stands in the fog tomorrow | The tank is over the hill. *The tank got away from Colver.* |
| **The fire**, **The number** | | The fuel goes, the roof, the water tower lies down across the road. Odell counts wrecks. Hollis: so we're missing eleven | Watch | |

Running out of drones loses any part, and so does a drone in the back of Bram's pickup.

What the campaign remembers: Bram's hand (he is hurt when the jeep is stopped only after the tire has caught fire), and every one of the eighteen vehicles that is not a wreck. They stand in the fog tomorrow. The game keeps that number between eight and fourteen.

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

### Part by part
| Part | Verb | You see and hear | The choice, and its price | How it is lost |
|---|---|---|---|---|
| **The listening post** | Search | Gray. Joss whispers: don't answer, they're walking right past me. Three pairs of figures, bent low, and one man lying quite still in a hole | The first bang wakes them all, and they come for him. Strike now, or wait until two pairs are close together. After a bang they lie still: hit the next pair then | One of them stands over him. *They found Joss first.* |
| **The smoke** | Hold off | Lights in pairs in the fog. Engines. Men jump off and run at the trench, then a carrier with more behind it. If too many get in, the squad pulls back to the sandbags | A full truck far away, or the men who are nearly there | The second position falls too, or too many of the squad. *They took the trench.* |
| **The crater** | Get around | The fog flashes. Tracers go low over Sabine and Kemp. The gun is dug in towards them and towards you: what hits the front goes into sandbags | The way around takes time that Kemp does not have, and others go for the trench meanwhile | *Sabine and Kemp never got out.* |
| **The silence** | | The shooting stops. A bird. Tully: there's nine of us. We can all hear birds | Wait | Cannot be lost |
| **The fog lifting** | Choose | The whole line, silent, with the sun behind it. Hollis: I have one battery and one salvo. Magpie, you point | The salvo takes a part of the line and no more. Where, and when: later they stand closer together, and closer to us. The rest has to be flown at | One of them gets all the way. *The armor reached the trench.* |
| **The last one** | Bring down | One more tank out of the smoke, with a cage of scrap over the roof and the front | From behind it is one drone. From the front it is more than there is time for | *The last tank broke through.* |
| **The morning** | | Gold. Tully reads the names. A name without an answer | Fly quietly | Cannot be lost |

If you do not point in time, Odell does it for you, at the middle of the line, and that is seldom the best place.

Who lives: whoever is standing where the pressure is greatest can fall, in any part, and Joss too once he is back in the trench. The squad you have at a checkpoint is the one you go on with. Somebody who is hit lies wounded first. If you manage to ease the pressure, Sabine gets to him, or Vance if she cannot, and he survives. Your own explosions can kill them too.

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
- *It is still a chase three times.* **New:** each part has its own verb. Head off the first. Search for the second, slowly, because speed is noise and he listens. Get through three gaps under fallen birches with a hunter behind you: it cannot follow, and outside them it has room and takes you. Set a trap for the third: he has to cross a bridge, and you are there before him.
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
| **The hunter**, 30 to 45 s, 2 drones | Get through | A red light behind you. Birches have fallen across the path, and there are three openings under them, marked with brackets | Speed. Too fast and you miss the gap, too slow and it has you | You pass outside a gap: it comes down in front of you and takes you, and that is the end of the attempt. Or it takes the last drone. A new drone has all three gaps before it | The hunters hang in the birches |
| **The bridge**, 50 to 65 s, 3 drones | Set a trap | A plank bridge over the brook, a machine gun and three men on the far side. He starts in 17 seconds | Spend a drone on the bridge under fire, so that he has to walk the bike through the brook, or go around the guns and take him at full speed on the other side | The map gets home | The bridge lies in the brook |
| **The map**, 30 s | Read | The bag has opened. The camera goes closer and closer: Tarn, every street, a ring around number nine, 05:30 | | | Tully: that's where we're sleeping tonight |

When the hunter has taken you, the last picture is from your own drone on the footpath: it comes down and looks at you.

The reasons on the screen: "You let the first rider get home." "You let the second rider get home." "You let the rider with the map get home." "The hunters took all your drones." "They shot your last drone down above the trees." "You missed the gap." "You ran out of drones."

What is passed on: `facts.canopy` (3) and `facts.canopyDrones` (how many drones it took). Joss listens in this mission if he got in at daybreak. If not, Odell has to do it, and what she says about where the engine ticks is less exact.

Who lives: Joss (the listening post), Kemp (the crater, the time it takes), and whoever is standing where the pressure is greatest. Somebody who is hit lies wounded first. If you manage to ease the pressure, Sabine gets to him, or Vance if she cannot, and he survives. Your own explosions can kill them too.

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
| **The third floor** | Lure | Tully and Hollis about the relief. Then find the caretaker, through the windows. Hang outside and be heard until all three have turned, and the squad takes the room behind their backs | How close, and for how long: near enough to be heard is near enough to be shot. Two more in the next room get behind the squad if it takes time | They find the squad. Or you blow up the caretaker |
| **The gun** | Break | A machine gun owns the corridor. Through the room beside it, or in from the east end behind it | The gunner is easy to hit, and another man takes over. The gun itself is a small target, and then it is quiet | They are cut off on the stairs |
| *The yard* | Look | A tank. **The front falls.** Dust, silence, light. "We can see you, Magpie." | | |
| **The open house** | Cover | They climb down the rubble one by one, shot at from the floor above and the floor below. Two more come out on the top floor | Take them out, or hang in front of them so that they turn to you and leave the squad alone | More than a third of them are hit |
| **The crossing** | Get behind | Bus, wall, shed, cellar. They run when the tank looks at you. It comes round the shed after about half a minute | Hold its eyes, and they get across the yard alive. Go for its back, and it is over. There is no time for both for long | It gets round the shed, or shoots away what they lie behind |
| *The cellar* | | Tully has them say their names. Hollis: I should have told you. Tully: yes. Odell: a column is forming up. It is heading for the Viaduct | | |

How it is lost, everywhere but in the open house: `S.hold` falls for as long as somebody is on them. The first time it is empty, one of them is hit, and Sabine can save him if it calms down. The second time it is over: the picture from Tully's helmet, and then nothing. In the open house every man has his own luck (`toll()`): whoever is hit limps on, and it is a failure when more than a third of them have been. No single number decides that part, so it stands changes in the enemy's fire. The reasons are in `WHY`. How fast it goes is in `RATE`, one number for each part, and `test/b9_rate.py` measures what that does to a pilot who knows the house and one who does not.

Who lives: everybody who came out of the earlier missions is in the house. Kemp limps after the crater, and is the last one down. If Joss is gone, it is Tully who has to listen.

What is passed on: who was lost here, how many were left (`facts.block9`), and that the tank was stopped (`facts.tank`). What it takes from Under the Canopy is only whether the map was found (`facts.canopy`), and it works without.

## 5. Blind Them

Day thirteen, early afternoon. High sun, clouds with blue between them. Five minutes. You fly at things that fly.

### What was wrong with the first idea
- *I fly at a marker in the sky.* **New:** each of the four wants something, sees or hears you in its own way, and gets away from whoever takes the short way. How they fly is forces, the same as for you: a plane has to lean to turn, and pays with speed.
- *Why the hurry?* **New:** you see it. Their own camera is in the corner of your picture, and it comes closer to a roof you have just flown over.
- *I cannot see what I hunt.* **New:** the camera is tilted for the speed, sixty degrees. A wing catches the sun, the engine leaves a thin line, and against a cloud it is black.
- *What would I tell a friend?* That it stood on its wing and was gone, and that I saw their camera go in on the two of them.

| Part | Verb | Task | The choice, and what it costs | Failed when |
|---|---|---|---|---|
| **The Eye** (62 s) | Sneak | A quadcopter that hangs still, high up | Out of the sun, which costs a climb and battery, or from right below, where it does not look. Straight at it, and it slips aside | They found Odell |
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

## 6. The Bridge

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
