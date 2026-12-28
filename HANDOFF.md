# Handoff, 28 December 2026
The work moved here from a Claude chat. This is everything the next session needs.

## Branches
- `main`: version 8, playable, Norwegian text. Campaign missions 1 and 2, The Front Line, workshop, service record, new physics. `npm install && node build.mjs`, then open dist/frontlinje-fpv.html in Chrome.
- `eng`: the whole game in English plus a catalogue of 645 spoken lines (src/lines.js, voice/lines.csv) and a player for recorded voices (src/voice.js). STOPPED IN THE MIDDLE: text, catalogue and player are written, test/voice.py is new, tests were not finished, docs/kampanje.md is not translated, voice/README.md (cast) is not written, and the leftover-Norwegian test (test/english.py) does not exist yet. Built from version 7, so it lacks the new physics.

## Next steps, in this order
1. Merge `main` into `eng`. Known conflicts: src/index.html, src/parts.js, src/quad.js (new physics and the setting "Luftmotstand" against translated text). Keep the physics numbers from `main`, English text from `eng`. Then finish the English work and its tests, and make it `main`.
2. Voices. Tool: voice/tool/generate.mjs (run without --go: only counts and prices). cast.json holds a proposed cast, voice ids NOT yet verified against the account. It was never run against the real service, and not finished testing against a mock: review it first. Key: put ELEVENLABS_API_KEY in `.env` and check how the tool wants it. About 22,000 characters for one take of everything, plan for 30,000 with retakes. Starter plan is enough. Sondre has not added money yet: tell him before credits run out and how much is needed.
   FIRST make a short sample scene (45 to 60 s, several characters, with the radio effect) and let him approve the cast. Only then the rest. Check that the plan has a commercial licence before anything is released.
3. Branding: HE CHOSE direction A, "Static" (28 December: "Jeg likte static designet"). See section A in brand/merkevare.html, sources in brand/src/. Use both the look and the name Static as the working title. He only said he liked the design, so mention once that the name comes with it. A subagent puts it into the game after the English merge: TITLE in src/title.js, logo and tab icon, title screen, menus, mission cards, OSD and radio, report, colours and type. The mock-ups may show old squad names, use the names from `eng`. Trademarks are not checked.
4. Missions 3 to 5: Under the Canopy, Block 9, The Bridge, outlined in docs/kampanje.md. He played mission 1 and said it was "dritgøy": that is the level. Remaining old missions under "Eldre oppdrag" are deleted as these arrive.
5. Ask how the new physics feels. He should fly on Normal air resistance first, then High.

## Physics, version 8
He said it floated like on the moon. Main cause: too little drag when the drone is level (half speed from 80 km/h took 2.6 to 3.7 s, now 1.7 to 2.3 s). Also: launch help held the drone up, hover at too little throttle, slow motion below 20 fps. Numbers: `node test/feel_phys.mjs`. The "real" column is an estimate, not a flight log. Cruise speed at a given angle is up to 15 % below the reference. Convoy got a little harder.

## Not tested by anyone yet
Frame rate on his Mac, the real radio with this version, real sound and speech. All tests so far ran without a GPU, with a simulated radio. On the Mac you can test for real.

## Running the tests on a Mac
Tests are Python with Playwright and expect Chrome at /usr/bin/google-chrome (see test/lib.py) and write pictures to /tmp. Point lib.py at the Mac's Chrome. ffmpeg is needed for the voices.

## Known weak points
The Front Line is easy for the test pilot at the high tempo (`adv` in frontplan.js). Green fields look slightly like a lawn in full sun. Ruinløypa is lightly tested, the test pilot never finishes it. The report page is too tall on front and storm.
