# The voices

Everything that is said over the radio is in `src/lines.js`: 1184 lines, 17 speakers, 44,476 characters. Each line can be recorded once and shipped as a sound file. 1317 are here: 638 and 222 from two rounds on 28 December 2026, and 114, 21, 51, 47, 40, 26, 12 (the opening), 10 (the car chase in Last Light), 16 (Blood Run), 15 (Whiteout), 34 (The Night Drive), 41 (The Long Wire), 30 (the new end of The Front Line), 15 (the red light) and 16 (Dead Water) from 29 and 30 December, less 31 that nobody says any more (24 in The Last Bus, six in High Rise and `db.enough`). How many of them are in the game is printed by build.mjs. The number of lines is from before the opening, the chase, Blood Run, Whiteout, The Night Drive, The Long Wire, The Front Line, the red light and Dead Water: count again after the merge. The other eight belong to what is gone: `fr.act.storm.*`, `fr.act.own.*` and `fr.act.foe` to the old version of The Front Line, and `own.3`. The files stay here, and build.mjs leaves them out of the page. Where there is no recording, the game shows the text with the click of the key. The browser's own voice is a choice in the setting "Radio voices" ("Computer voice when not recorded"), and does not go through the radio.

This file has the cast and the direction first, then how the files work, then the tool that makes them. The story behind the people is in `docs/campaign.md`.

**The owner has approved the cast, Dylan as East included.** He approved each round of recording, and on 30 December 2026 he approved recording in general, when the lines are finished. Not recorded, with the reason:
- The old lines of The Front Line (`fr.*`, unused now). The new ones are `fr2.*`.
- Lines that may be rewritten: `ll.net` and `ll.again.tank` (how to come in at Colver), `br.wait`, `bl.closer`. `ll.sign`, about the same thing, was recorded in the first round.

## For every voice
- This is radio traffic between people who know each other. Nobody performs. The more serious it gets, the less they put into it.
- Record clean and dry, close to the microphone, one voice, no music, no room, no noise. **Do not add a radio effect.** The game does that while it plays, see "The radio sound" below. It also evens out the level, so a whisper can be a real whisper.
- Many messages are put together from two or three lines: "Good hit." and "Three down." Where the direction says "end open", the voice must not fall as if it were finished.
- All the lines of one person must sound like the same person on the same day. Record one speaker at a time.
- Colver is said COL-ver. The pilot is called Magpie and never speaks.
- Nobody may sound like a real, known person. The accents suggested below are only there to tell the voices apart. They do not say where anybody is from: the countries, Tarnistan (ours) and Voskarya (the enemy), are invented.
- Every line has its own direction and situation in `lines.csv` (`direction`, `context`). They go before the general notes here.

## The cast
"Lines" is counted from the catalogue. `node voice/csv.mjs count` prints it again. Ages in brackets are suggestions for casting: the story does not give them.

| Speaker | On the screen outside the story | Who | Age | Lines | Characters |
|---|---|---|---|---|---|
| Odell | Observer | Observer, once a surveyor, woman | 52 | 399 | 12,914 |
| Tully | Squad leader | Squad leader, man | 24 | 133 | 4,084 |
| Bram | Workshop | Mechanic, man | 58 | 63 | 2,471 |
| Hollis | Command | Command, woman | 47 | 126 | 5,509 |
| Joss | Listening post | Listener, man | 19 | 28 | 630 |
| Sabine | Medic | Medic, woman | (about 30) | 23 | 879 |
| Duggan | Machine gun | Machine gunner, man | (40s) | 4 | 61 |
| Kemp | Rifleman | The oldest in the squad, man | (60 or so) | 3 | 114 |
| Rafferty | Rifleman | Rifleman, man | (20s) | 3 | 67 |
| Pike | Rifleman | Rifleman, man | (30s) | 4 | 70 |
| Linden | Marksman | Marksman, man | (30s) | 3 | 47 |
| Vance | Radio operator | Radio operator, man | (20s) | 3 | 73 |
| West | Squad number | Squad in the west of the front, man | (30s) | 35 | 1,908 |
| Center | Squad number | Squad in the center, man | (30s) | 35 | 1,912 |
| East | Squad number | Squad in the east, man | (30s) | 35 | 1,884 |
| Carrier | Carrier | Drives our armored carrier, man | (40s) | 2 | 123 |
| Marlow | Bus driver | Drives the last bus out of Ostrey, man | (about 60) | 17 | 664 |

### Odell
**Temperament:** calm, exact, dry. She measured this valley twice before the war. Her house is on the other side, and she does not mention it.
**How she talks:** numbers, distances, compass directions. Never raises her voice. Corrects a mistake without making a point of it.
**Direction:** lower register, unhurried, like somebody reading off an instrument. A good hit pleases her, but it is never excitement. In danger she gets quicker, not louder. She is hard only when you have hit your own people. The player hears her more than anybody else, so she must be easy to listen to for hours. Hits, misses and distances come in many versions: keep them alike in level and pace, since they are joined to each other.

### Tully
**Temperament:** young, responsible, frightened for the others. He was second in command until eleven days ago, and has promised to get nine people home.
**How he talks:** too fast when things are on fire, then he catches himself and starts again. Counts people.
**Direction:** clear and light, breath in the voice. Let the nerves show in the speed, not in the volume. He shouts only where the direction says so. The names in the roll call are read slowly from a list, with room for an answer that may not come. "That was Kemp. That was one of ours." is cold and quiet.

### Bram
**Temperament:** dry, stubborn, warm underneath. Drove a snow plow. Joss is his sister's son.
**How he talks:** short remarks, as if it were about the weather. Never asks for anything. All he ever asks is whether the boy has eaten.
**Direction:** old, deep, some gravel. Never play the joke, he does not know that he is funny. In pain he is just as dry, through his teeth. "Was that Joss?" is the one time he forgets to hide it.

### Hollis
**Temperament:** controlled, tired, carries more than she tells. She knows that the relief is late.
**How she talks:** as few words as possible. Asks, gets an answer, decides.
**Direction:** low, clipped, colder and flatter than Odell. The two must be easy to tell apart with eyes closed. Orders are not barked. The few kind lines ("Rest while you can.") are worth more because there are so few.

### Joss
**Temperament:** scared and precise at the same time. The more scared, the more precise.
**How he talks:** whispers one fact at a time. Distance, direction, number.
**Direction:** a real whisper, close to the microphone, breath held. Not a stage whisper. The pieces of his reports ("Twenty meters." "North-east." "Two of them.") must fit together in any order. Back in the trench he speaks low. "Here." in the roll call is the first time we hear him out loud, and his voice breaks a little.

### Sabine
**Temperament:** practical, stubborn, tired. Works while she talks.
**How she talks:** short, useful sentences. What she needs, how long it takes.
**Direction:** lighter and quicker than Odell and Hollis, short of breath, hands busy. Fear shows only as a slightly tighter voice. When it goes wrong she goes flat, not sad.

### Duggan
**Temperament:** immovable.
**How he talks:** a word or two.
**Direction:** the deepest voice in the squad, slow, no drama.

### Kemp
**Temperament:** the oldest, a quiet man. We mostly hear about him.
**How he talks:** one word, "Here.", in the roll call, after the night in the crater.
**Direction:** weak, but it is him. An older man's voice. Shares a voice with the carrier driver, who is never in the same mission.

### Rafferty
**Temperament:** nervous, friendly. Owes Pike twenty from the card game.
**How he talks:** talks because he is nervous.
**Direction:** young and light. "Here." is almost cheerful.

### Pike
**Temperament:** sour, and likes being sour.
**How he talks:** a complaint, or a dry remark.
**Direction:** baritone, deadpan. "Here. Rafferty owes me twenty." is the only joke of the morning. Do not sell it.

### Linden
**Temperament:** patient, unmoved.
**How he talks:** low and brief.
**Direction:** low, close, no feeling in it. Irritated when he cannot see.

### Vance
**Temperament:** quick, helpful, out of his depth when he has to bandage somebody.
**How he talks:** fast, like a man who works on the radio all day.
**Direction:** light and quick. Unsure in "Bandage is on. I think it'll hold."

### West, Center and East
Three squads in The Front Line, one voice for each part of the front. The squad never says which part it is, so the player tells them apart by the voice alone. They have nearly the same lines, so the voices must be clearly different.

| Speaker | Temperament | How he talks | Direction |
|---|---|---|---|
| West | rough, direct | over noise, pushes the words out | broad and open. The proposal is an Australian accent |
| Center | relaxed, even now | over noise, but never hurried | warm, laid back. The proposal is an American accent |
| East | worn, tense | over noise, short of breath | husky, narrow |

All three: calls for help are clear and loud over noise. When it is over the noise is behind them, and the voice drops to relief. "We can hear tracks." is low and listening, not shouted.

### Carrier
**Temperament:** cheerful in the way of somebody who drives a steel box towards rockets.
**How he talks:** loud, over his own engine.
**Direction:** big, warm, gallows humor.

### Marlow
**Temperament:** calm because he has decided to be. Thirty years on the same line, and tired of what is left of the town.
**How he talks:** short and dry. Polite, also when they are being hit.
**Direction:** an older man, low and unhurried, close to the microphone in a noisy bus. "Thirty years on this line" is said to himself. Shares the voice Darian with Kemp and the carrier driver, who are never in the same mission. The owner has not heard him yet.

## The files
- One file for each line, named after its id: `voice/<id>.mp3`, for example `voice/ll.gotyou.mp3`. `.ogg` and `.wav` work too. Use only one of them for a line. The files lie directly in `voice/`, not in folders.
- An id never changes. A recording belongs to it. If a line is rewritten so that the old recording is wrong, it must be recorded again under the same id, or get a new one.
- `node build.mjs` packs every clip into the HTML file, so the game is still one file. It prints how many lines are recorded, and warns about a file with a name that is not in the catalogue and leaves it out. The recording of a line marked `unused` in lines.js is left out too: the 227 `fr.*` lines of the old battle. Clips from another folder: `VOICE=some/folder node build.mjs`.
- A clip is read when it is needed, so the clips cost nothing at start-up, but they make the file a third bigger than they are themselves. Keep them small. The tool makes mono mp3 at 24 kbps and 22,050 Hz, about 3 kB a second.
- **It was 32 kbps until 29 December 2026.** To go back: `"kbps": 32` under `clip` in `voice/tool/cast.json`, then `node voice/tool/generate.mjs --post` (free, about six minutes, needs `voice/tool/raw`). The page gets about 3.5 MB bigger. Measured on 48 clips through the game's radio, against the originals: the bands from 400 to 2700 Hz are off by 1.1 dB on average at 24 and 0.9 at 32, and a recogniser gets 20 of 281 words wrong at both. 16 kbps was clearly worse (1.7 dB). Whispers lose some treble and are lifted a little for it, at most 1.2 dB after the radio in the 15 clips that changed most. The one line that got harder to make out is `bt.return`. No person has compared them.
- If one part of a joined message has no recording, the whole message is text only (or the browser's voice, if the player has chosen that).

## The shouts of the enemy (not recorded)
`src/sound/shouts.js` has 12 short shouts in Russian (`ru.heard.1` and so on) with how they sound, what they mean and how to say them. They are not in `lines.csv`, they do not go through the radio, and they are silent until there is a file. **They must be checked by a Russian speaker before anything is recorded.** Record them clean and dry like the rest: the game adds distance, side and echo. Two or three different voices are better than one. The file is `voice/<id>.mp3`, then build.

## The radio sound
`src/voice.js` makes it while the game plays. In order: a headset microphone without bass, a compressor that brings whispers and shouts to one level, clipping, fading with short dropouts, a faint second copy of the signal (the warble), receiver noise that ducks a little under the speech, and a steep band from about 400 to 2700 Hz with a hump at 1400. When the key is let go there is a rush of noise, and the squelch shuts. After that nothing runs.

**How rough it is** is one number from 0 to 1, `RADIO` near the top of `src/voice.js`. There are three versions: A (0.3), B (0.55) and C (0.85). **The owner chose A.** To change, replace the last letter in `RADIO = VERSIONS.A`. The numbers are measured on the sample scene:

| | Before | A | B | C |
|---|---|---|---|---|
| Speech above the noise | 47 dB | 19 dB | 14 dB | 7 dB |
| Dropouts in 58 s | 0 | 5 | 9 | 29 |
| Wrong words of 113, by a speech recogniser | 0 | 3 | 12 | 35 |

- Who talks changes it a little (`PLACES`, chosen by speaker, tag and direction): command is cleanest, then observer and workshop, then the trench. Whispers from the listening post, and lines with "over noise", are the roughest.
- In flight it gets worse only when the control link of the drone is nearly lost, by distance, hills or jammers: from the moment the picture says WEAK SIGNAL it moves from A towards a point between B and C.
- `node voice/tool/radio.mjs` mixes the sample scene in all three, to `voice/tool/sample/radio-A.mp3`, `-B` and `-C`. Free, but it needs the clips of the sample.

## The list
`lines.csv` is made from `src/lines.js`. Do not edit it by hand. After a change in the lines:

    node voice/csv.mjs          writes voice/lines.csv
    node voice/csv.mjs count    lines, characters and what is recorded in voice/, for each speaker

`spoken` is what is said, `subtitle` is what stands on the screen, and `spoken_with_tags` has the audio tag for the voice service in front.

## Making them with ElevenLabs
The tool is `voice/tool/generate.mjs`. It needs Node 22 and ffmpeg (`brew install ffmpeg` on a Mac). It is tested against a stand-in (`node voice/tool/test.mjs`, free, a minute or two). On 28 December 2026 it made the sample scene twice with the real service, with `--set default` on the free plan and with `--set infinity` on Starter, and then the 616 lines that were missing.

**The key** lives in `.env` in the top folder of the project, as `ELEVENLABS_API_KEY=...`. Git ignores that file. Never commit the key, print it, or build it into the game. The tool looks in this order: the variable `ELEVENLABS_API_KEY`, the file named by the variable `ELEVENLABS_ENV`, then `.env`. The key is only sent to `https://api.elevenlabs.io`. It must be allowed to read the account and the voices, not only to make speech.

### The two sets of voices
Each person in `cast.json` has two voices:

| Set | Where | Good to know |
|---|---|---|
| `infinity` (chosen in `cast.json`) | in the voice library | For the full recording. **They work on a paid plan without being added to the account**, and they take none of the 10 voice slots. After the first use a voice shows up in the list of the account by itself. `/v1/voices/<id>` says "not found" for a library voice that has not been used, so the tool looks in the library too. They cost nothing extra, and are to be kept for 4,015 days after a notice, which the API confirmed for all of them on 29 December 2026. Not for the free plan |
| `default` | on the account, all 16 | Used for the first sample, with `--set default`. **Reported to stop working after 31 December 2026.** That is from ElevenLabs' help pages as a search showed them, the pages themselves were not read. On 29 December 2026 the API still had all of them, with no end date. None of the lines in the game use them |

East was Callum. That voice is gone from the service, so on 28 December East got **Dylan** (`kWjdIkuzqBCnHbyAOYlF`): the library calls him anxious and richly textured, New York. In the voice samples he is by far the highest of the men, about 196 Hz against 99 to 129 for the other ten that were measured, so he cannot be taken for West or Center. East has no line in the sample scene, so three of his lines were made for the owner, who approved him.

**Teague**, the first Magpie, is only in the intro. The owner heard three voices read her lines and chose **Juno** (`3T3dPoABJjGZZAI1eif7`), to be kept for 730 days after a notice. The test cost 123, and 15,187 were left. The takes from that test are the ones in the opening (`in.three`, `in.behind`, `in.alone`). They were made outside the tool, so its book does not know them: do not run it on those three. The originals are in `/home/user/voice-originals/teague/`. The other nine lines of the opening took about 165. Speech recognition hears `in.wants` as "Vosgaria" and "Tarnistan", with the weight on the second and the first syllable, as it should be. 14,391 were left after all of this.

### The plan and the cost
- The plan is Starter, bought 28 December 2026: 35,808 characters a month, 35,507 left after the sample, and three lines with Dylan took 74 more. New ones come on 28 January.
- **What was paid: 0.4 for each character of text**, in all runs on Starter, both by the answers and by the account. The last 616 lines, 25,481 characters of text, took 10,194, and seven second versions 184. The second round, 222 lines, 10,161 characters of text, took 4,066. The account counted all of it at the same price. After that about 21,000 were left. The third, all that was missing of Blind Them (`bt.*`) and Daybreak (`db.*`), 4,445 characters of text, took 1,774. The fourth, 21 lines that were new in the same two missions, 840 characters of text, took 418 with one second version. The 51 lines of The Train (`tn.*`), 2,203 characters of text, took 986 with one second version. The 47 lines of The Last Bus (`lb.*`), 1,974 characters of text, took 979 with three second versions, and 16,832 characters were left after that. The 40 lines of High Rise (`hr.*`), 2,265 characters of text, took 1,022 with one second version, and 15,810 were left. After that came 26 lines that were new in six missions, 1,340 characters of text, which took about 630 with one second version. The 12 of the opening are under Teague above. The 10 lines of the car chase in Last Light, 342 characters of text, took 177, and 14,214 were left on 29 December. The 16 lines of Blood Run (`bd.*`), 784 characters of text, took 428 with one second version, and 13,786 were left. The 15 lines of Whiteout (`sn.*`), 744 characters of text, took 504 with five extra recordings, and 13,282 were left. The 34 lines of The Night Drive (`nd.*`), 1,194 characters of text, took 787 with eight extra versions, and 12,495 were left. The 41 lines of The Long Wire (`lw.*`), 1,923 characters of text, took 979 with one second version, and 11,516 were left. The 30 new lines of The Front Line (`fr2.*`) and the 15 about the red light, 1,477 characters of text, took 976 with everything that was made again, and 10,540 were left. The 16 lines of Dead Water (`dw.*`), 825 characters of text, and `db.name.sabine` once more took 624 with everything that was made again, and 9,916 were left. On the free plan it was 1 for each character. We found no explanation, so do not count on it: the limits below are checked against the full price before a run.

### The license
- The price page lists "Commercial License" under Starter. The help page says that all paid plans have it, **except for what is made with Beta Services**, which may not be used commercially.
- We found nothing on elevenlabs.io that marks `eleven_v4` as beta: the changelog of 28 September 2026 and the launch post say that it is available, and the API says `requires_alpha_access: false`. This is from a web search, since the pages could not be opened from here, and their list of beta services was not read. Look at elevenlabs.io/bsa before the game is released.
- Clips made on the free plan (the set `default`) are not for commercial use. Do not ship them.

### Commands
All of them start with `node voice/tool/generate.mjs`.

| Command | What it does |
|---|---|
| nothing | Counts what is missing and what it costs. Sends nothing, needs no key |
| `check` | The plan, characters left, when new ones come, the license, and which voices work. Free. Ends with code 2 if the chosen set cannot be used |
| `sample` | The sample scene: who says what, and how many characters. Sends nothing |
| `sample --go` | **Spends credits.** Makes the clips that are missing and mixes the scene with the radio sound to `voice/tool/sample/sample-<set>.mp3` |
| `--go` | **Spends credits.** Makes everything that is missing or changed, then cuts and levels it |
| `--only Odell,ll.gotyou,db.*` | Only these speakers, ids or patterns |
| `--takes 3` | Versions 1 to 3 of each line, in `takes/`. At most 5 |
| `--pick ll.gotyou=2` | Use version 2 from now on, and cut its clip. Free |
| `--voice Odell=ID` | Try another voice on that speaker's lines, result in `auditions/`. Add `--only` for a few of them |
| `--set default` | The other column of voices |
| `--max 8000` | How many characters this run may use. Without it 5,000 |
| `--post` | Cuts and levels again from the recordings already paid for. Free |
| `--no-group` | One request for each line. Otherwise up to eight short lines share a request and are cut apart |
| `--again` | Pays once more for lines that were held back, see below |
| `--at-once 2` | Requests at the same time, 1 to 4 |
| `--lines FILE`, `--out DIR` | Another list, another folder for the finished clips |

### What keeps it from wasting money
- An unknown, misspelled or incomplete option stops the run before anything is sent.
- One run stops at 5,000 characters unless `--max` says more. All runs together stop at 40,000. One full take of everything is about 26,600 characters of text: tags and the space between lines are paid for too. What the service takes for it can be less, see "The plan and the cost". Tell the owner before the credits run out.
- Before the first paid request it checks the credits left and that every voice can be used.
- Each request is written in `log/ledger.jsonl` before it is sent and after the answer. If the answer never came, or the sound is no good, the line may be paid for all the same. Then it is **held back**: the tool says so and does not ask again until you add `--again`. Look in the history on elevenlabs.io first.
- What is made is kept in `raw/` and `log/`, in `voice/tool/`. Git ignores them. **Back them up, and do not delete them:** without them the tool does not know what is paid for. The clips in `voice/` are the ones that go into the game and into git.
- At the end of a run it compares our own count with the account. The account is updated late: right after the first real run it showed 0 of the 745. That is normal. The limits go by our own count, and `check` shows the account later. Only when the account says **more** than we count is there something to find out.
- Two runs at the same time are refused. A run that was stopped can be started again with the same command.

At the end it lists clips that look wrong: too slow, too short, silent, a long pause. Listen to those. To get a new version of a line that came out badly, use `--takes 2` with `--only`, listen, and pick.

The finished clips go to `voice/`, where `build.mjs` finds them.

### First: the sample scene
The owner approved the cast from this. It is a night in Daybreak, 19 lines, 9 voices, 745 characters in all, 58 s. It was made on 28 December 2026 with the set `default`, and again the same day with the set `infinity`, `sample-infinity.mp3`. That is the cast he approved. The lines and the pauses are in `voice/tool/sample.json`. After a change in the pauses or the radio, the last command below mixes it again for free, as long as `raw/` and `log/` are there. They are lines from the game, so they are not paid for again in the full recording, as long as the voice, the settings and the tag stay the same. If the set is changed, they are.

    node voice/tool/generate.mjs check
    node voice/tool/generate.mjs sample
    node voice/tool/generate.mjs sample --go

The radio sound in the file is worked out in `voice/tool/radio.mjs`, the same way as `src/voice.js` does it. The settings and the curves for noise and fading are read from the game, the filters are written twice. If one is changed, change the other: `python3 voice/tool/radio_test.py` plays both (in Chrome, with Playwright) and fails if they are not the same. Between the messages it is silent, as in the game.

### Known from the real runs
- It gives letter times (`with-timestamps`), for all lines.
- The first time a library voice is used, the service adds it to its list, and answers HTTP 409 `already_running` to another request for the same voice in the meantime. It costs nothing. The tool waits and asks again.
- `eleven_v4` took the values of `stability` in `cast.json` for all 16 voices in `infinity`.
- Several short lines in one request are cut apart well: 638 lines came from 369 recordings, none failed, and a speech recogniser found the right line in each clip.
- A recogniser (Whisper small, on this machine) read all the clips without the radio, and 33 of 638 were not letter for letter the same. Most of them only sound alike ("wrecks" and "rex"). Six were made once more and version 2 was chosen: `db.one`, `ll.barn`, `fr.mg.no.b`, `fr.as.ok.a.east`, `fr.mg.ask.b.w0` and `fr.mg.ask.b.w1`. In `fr.mg.ask.b.w2` it hears "one done" for "one gun" in both versions, so version 1 is kept. Nobody has listened to them all.
- In the second round one group was cut 0.2 s too late: `bl.eyes` had the start of `bl.atus` on its end. The recogniser did not hear it, the level at the end of the file showed it. Both were cut again from the same recording. Of the 222, the recogniser hears a word wrong in `br.arch` ("art"), `br.stopped` ("rose") and `br.ready2` ("a left motor").
- In the third round, 114 lines, the recogniser heard every word right but "High" ("Hi") in `bt.big.see` and "it, Magpie" ("at night pie") in `db.along`. They only sound alike, and nothing was made again.
- In The Train, 51 lines, "The guards" in `tn.c.rear` sounded like "The cards". Its second version is clear and is the one in use.
- In the fourth round, 21 lines, "cutting him off" in `db.run.west` sounded like "coming him off". Its second version is clear and is the one in use.
- In The Last Bus, 47 lines, the recogniser hears "launches" for "launchers" in `lb.two`, "hole" for "hall" in `lb.roof` and `lb.hallclear`, and "Austria" for "Ostrey" in `lb.dark`. The first three were made once more and sounded the same, so it is Odell's British accent, and the first versions are kept.
- In High Rise, 40 lines, "Two gone" in `hr.leg2` ran together. Its second version is clearer and is the one in use.
- In the car chase of Last Light, 10 lines (`ll.up`, `ll.two`, `ll.bikes`, `ll.loop`, `ll.gun`, `ll.carrier`, `ll.notfront` and three `ll.again.*`), the recogniser heard every word right, and nothing was made again. `ll.loop` runs its two sentences together. Bram's three shouts are high, about 310 to 370 Hz against 160 for most of his lines, like the one other time he raises his voice (`hr.goes`, 297). `ll.gun` and `ll.notfront` are high for Odell, about 325, as `lb.fpv2` is. Nobody has listened to them.
- In Blood Run, 16 lines, the first word of `bd.car` sounded like "Ka!". Its second version is clear and is the one in use. Every other word was heard right. When Odell is sharp (`bd.out`, `bd.car`, `bd.ward`, `bd.run`, `bd.quiet`) she is high, about 275 to 335 Hz, as in `ll.gun`. Nobody has listened to them.
- In Whiteout, 15 lines, the model read the tag "level, exact" out loud in `sn.low`, and said "Lights out" twice in `sn.dark` with the tag "exhales, quietly". Both were made again with the tags "calm" and "relieved, quietly", and are right now. So look for the tag and for repeated words in what the recogniser hears. `sn.red`, the last line, was a pure whisper with "very quietly, almost whispering", and its second version said the line twice. With "very quiet, low" it is almost a whisper with some of her voice left, and that one is in use. `sn.done` has two versions, and the first is in use. In `sn.works` "hall" can sound like "hole", as before with her accent. Nobody has listened to them.
- In The Night Drive, 34 lines, the first version of `nd.tully` sounded like "Toei". The second is heard as "Tully" or "Tolly" and is in use. `nd.fine`, `nd.landed`, `nd.lights` and `nd.tully` have three versions each, in takes/: `nd.fine` uses the second, which is the quickest, `nd.landed` the first, which has one "Ha" as in the text (the others laugh two and three times), and `nd.lights` the first. No direction was read aloud and nothing was said twice. Nobody has listened to them.
- In The Long Wire, 41 lines, "flown" in `lw.rule` sounded like "flum". Its second version is clear and is the one in use. The recogniser writes "wine" for "whine" (`lw.nightjar`, `lw.out`) and "real" for "reel" (`lw.again`), which only sound alike. `lw.listen` is the same recording as `bt.end.1`: same man, same word, same tag, so the tool did not pay for it twice. No direction was read aloud and nothing was said twice. Nobody has listened to them.
- In The Front Line and the red light, 45 lines, the names in the roll call were the hard part. "slowly" in a tag made the voice say a short line twice (`fr2.en.bram`, `fr2.hu.waits`), and "quietly" turned a single word into a pure whisper. `calm` is right for a name on its own. In use: `fr2.en.bram` version 1 of 3, `fr2.en.joss` and `fr2.en.magpie` version 2, `fr2.en.here` version 1 of 2. "Sabine" on its own came out as "Sabina", so `fr2.en.sabine` has `"say": "Sabeen."` in cast.json: only the voice gets that spelling. Tully's `db.name.sabine` sounded like "Sabina" too, and is made again in the same way. `br.relief` is recorded with both "Three more days." and "Four more days.": the tool takes the one that lines.js has, for free. Nobody has listened to them.
- In Dead Water, 16 lines, the voice read "Relieved" out loud in `dw.home` with the tag "laughs, relieved". With "laughing" it is right. `dw.end` is a pure whisper: with more voice in it "Magpie" or "Wind's" got unclear. In `dw.hatch` "aft" sounded like "off" in every version, so the text was changed to "at the back", and that is heard right. Nobody has listened to them.
- Sixteen lines were written again after the new opening film (docs/story-intro.md). They have new ids, so an old recording is never played under new words. The old lines are marked `unused` in lines.js: the recordings stay here and are left out of the page.
