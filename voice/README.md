# The voices

Everything that is said over the radio is in `src/lines.js`: 645 lines, 16 speakers, 21,932 characters. Each line can be recorded once and shipped as a sound file. Nothing is recorded yet. Where there is no recording, the game uses the browser's own English voice, or text only, depending on the setting "Radio voices".

This file has the cast and the direction first, then how the files work, then the tool that makes them. The story behind the people is in `docs/campaign.md`.

**Make a short sample scene first and have Sondre approve the cast. Only then record the rest.**

## For every voice
- This is radio traffic between people who know each other. Nobody performs. The more serious it gets, the less they put into it.
- Record clean and dry, close to the microphone, one voice, no music, no room, no noise. **Do not add a radio effect.** The game does that while it plays (`src/voice.js`): narrow band, a little distortion, hiss, and the click of the key. It also evens out the level, so a whisper can be a real whisper.
- Many messages are put together from two or three lines: "Good hit." and "Three down." Where the direction says "end open", the voice must not fall as if it were finished.
- All the lines of one person must sound like the same person on the same day. Record one speaker at a time.
- Colver is said COL-ver. The pilot is called Magpie and never speaks.
- Nobody may sound like a real, known person. The accents suggested below are only there to tell the voices apart. They do not say where anybody is from: the country has no name.
- Every line has its own direction and situation in `lines.csv` (`direction`, `context`). They go before the general notes here.

## The cast
"Lines" is counted from the catalogue. `node voice/csv.mjs count` prints it again. Ages in brackets are suggestions for casting: the story does not give them.

| Speaker | On the screen outside the story | Who | Age | Lines | Characters |
|---|---|---|---|---|---|
| Odell | Observer | Observer, once a surveyor, woman | 52 | 269 | 6,975 |
| Tully | Squad leader | Squad leader, man | 24 | 72 | 1,971 |
| Bram | Workshop | Mechanic, man | 58 | 44 | 1,616 |
| Hollis | Command | Command, woman | 47 | 93 | 4,041 |
| Joss | Listening post | Listener, man | 19 | 23 | 405 |
| Sabine | Medic | Medic, woman | (about 30) | 23 | 879 |
| Duggan | Machine gun | Machine gunner, man | (40s) | 2 | 14 |
| Kemp | Rifleman | The oldest in the squad, man | (60 or so) | 1 | 5 |
| Rafferty | Rifleman | Rifleman, man | (20s) | 2 | 24 |
| Pike | Rifleman | Rifleman, man | (30s) | 3 | 55 |
| Linden | Marksman | Marksman, man | (30s) | 3 | 47 |
| Vance | Radio operator | Radio operator, man | (20s) | 3 | 73 |
| West | Squad number | Squad in the west of the front, man | (30s) | 35 | 1,908 |
| Center | Squad number | Squad in the center, man | (30s) | 35 | 1,912 |
| East | Squad number | Squad in the east, man | (30s) | 35 | 1,884 |
| Carrier | Carrier | Drives our armored carrier, man | (40s) | 2 | 123 |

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
**Direction:** weak, but it is him. An older man's voice.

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

## The files
- One file for each line, named after its id: `voice/<id>.mp3`, for example `voice/ll.picture.mp3`. `.ogg` and `.wav` work too. Use only one of them for a line. The files lie directly in `voice/`, not in folders.
- An id never changes. A recording belongs to it. If a line is rewritten so that the old recording is wrong, it must be recorded again under the same id, or get a new one.
- `node build.mjs` packs every clip into the HTML file, so the game is still one file. It prints how many lines are recorded, and warns about a file with a name that is not in the catalogue and leaves it out. Clips from another folder: `VOICE=some/folder node build.mjs`.
- A clip is read when it is needed, so the clips cost nothing at start-up, but they make the file a third bigger than they are themselves. Keep them small. The tool makes mono mp3 at 32 kbps, about 4 kB a second.
- If one part of a joined message has no recording, the whole message falls back to the browser's voice. "Recorded voices only" in the settings turns that off.

## The list
`lines.csv` is made from `src/lines.js`. Do not edit it by hand. After a change in the lines:

    node voice/csv.mjs          writes voice/lines.csv
    node voice/csv.mjs count    lines, characters and what is recorded in voice/, for each speaker

`spoken` is what is said, `subtitle` is what stands on the screen, and `spoken_with_tags` has the audio tag for the voice service in front.

## Making them with ElevenLabs
The tool is `voice/tool/generate.mjs`. It needs Node (tried with version 22) and ffmpeg (`brew install ffmpeg` on a Mac). **It has never been run against the real service.** What follows is what the code does today.

**The key** lives in `.env` in the top folder of the project, as `ELEVENLABS_API_KEY=...`. That file is ignored by git. Never commit the key, print it, or build it into the game. The tool does **not** find `.env` by itself, so point to it, from the top folder:

    ELEVENLABS_ENV=.env node voice/tool/generate.mjs status

A variable called `ELEVENLABS_API_KEY` in the terminal is used first, if there is one. The key must be allowed to read the account and the voices, not only to make speech: every paid run asks for the credits first.

**The voice ids in `cast.json` are not verified.** They are a proposal. Nobody has checked that they exist for our account or that they sound right. The same goes for the model name in `cast.json` and the price in the tool. Check the ids first, it is free. Each person has two voices to choose from: `infinity` is used now, `default` with `--set default`.

| Command (after `ELEVENLABS_ENV=.env node voice/tool/generate.mjs`) | What it does |
|---|---|
| nothing | Counts what is missing and what it costs. Sends nothing, needs no key |
| `status` | The plan and the credits left. Free |
| `voices` | Which voices in `cast.json` the account can use. Free. Writes `voices.json` |
| `--go` | **Spends credits.** Makes everything that is missing or changed, then cuts and levels it |
| `--only Odell,ll.picture,db.*` | Only these speakers, ids or patterns |
| `--takes 3` | Versions 1 to 3 of each line, in `takes/`. At most 5 |
| `--pick ll.picture=2` | Use version 2 from now on. Add `--only ll.picture` to have the clip made at once |
| `--voice Odell=ID` | Try another voice, result in `auditions/`. **Always together with `--only`** |
| `--max 5000` | Refuses to start if the run needs more characters than this |
| `--post` | Cuts and levels again from the recordings already paid for. Free |
| `--no-group` | One request for each line. Otherwise up to eight short lines share a request and are cut apart |
| `--lines FILE`, `--out DIR` | Another list, another folder for the finished clips |

Good to know before you add `--go`:
- **Always run the same command without `--go` first** and read the number at the bottom. A misspelled option is ignored without a word, and the run is then for everything.
- One take of everything is counted as 26,724 characters, not 21,932: tags and the space between lines are paid for too. The tool stops at 60,000 for all runs together. Check with `status` that the plan covers it, with room for retakes. Tell Sondre before the credits run out.
- What is made is kept in `raw/` and `manifest.json`, and what was sent is written in `ledger.jsonl`, all in `voice/tool/`. Do not delete them: without them the tool pays for the same lines again. Running the same command again only makes what is missing.
- To get a new version of a line that came out badly, use `--takes 2` with `--only`, listen, and pick.
- At the end it lists clips that look wrong: too slow, too short, silent, a long pause. Listen to those.
- The finished clips end up in `voice/tool/out/`. The build does not look there. Listen to them in the game with `VOICE=voice/tool/out node build.mjs`, and copy the approved ones to `voice/`.

### First: the sample scene
45 to 60 seconds with several people and the radio effect. Sondre approves the cast from this **before** the full recording. The tool makes the lines but does not put a scene together. The easiest way to hear them with the real radio effect is to build with `VOICE=voice/tool/out` and play the start of Last Light and Daybreak. For a file to send him, the lines must be joined and put through the same effect separately.

A proposal with eight voices, 17 lines, counted as 853 characters:

    ELEVENLABS_ENV=.env node voice/tool/generate.mjs --only ll.picture,ll.pickup,ll.notus,ll.trucks,ll.atfarm,ll.why,ll.behind,ll.fewer,ll.lookup,ll.looking,ll.station,ll.nothing,db.dont,db.nothim,db.crater,db.lastbox,fr.mg.ask.a.w1

### Before anything is released
Check that the plan has a commercial license, and that it covers the voices that were used.
