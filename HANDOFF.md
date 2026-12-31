# Handoff, 30 December 2026
The work moved here from a Claude chat. This is everything the next session needs.

## Where it stands
0.17.1 is live (main 8a9ced8, 30 December 2026). `play/menu-field` has two more tests on top. The whole release run on 1623646, with the game code of 0.17.1, was 128 of 128. No real Mac and no real controller has been tried. The version number is set by the one who publishes.
**Since 0.13.1:** 0.13.2 (play/next16) and the living logo on the title, 0.14.0 (Last Light after the rain), 0.15.0 (the new opening film and the story that follows on from it), 0.16.0 (The Front Line on the battlefield of the film).
**A crash that was live for a short while, in 0.17.0:** after the camera angle was changed in a mission, the next start and the way to the menu stopped. A new method on Game, `own()`, had the name of a field. 0.17.1 has it as `ownWeather()`. `test/names.mjs` and `test/onward.mjs`, both in quick, look for this kind now. Lesson: search for a name on Game before it is used, and do not publish before the whole release run is done.
**In 0.17.0:**
- src/field.js: the battlefield behind the menus in place of the barn. The owner chose composition B and the size of the goggles. The ground is drawn once into two pictures, only light, rain, smoke and water move. The rules are in docs/static.md. A picture costs about half of what the barn did here, without a graphics card.
- src/quiet.js: when the title has stood for 1.5 s and nobody touches anything, what the first mission needs is made ready in small bites. Whoever presses Start before that waits 1 to 2 s longer here than with the barn.
- What The Front Line and Last Light need is made ready in the menu in small steps too (`ready` in wetfront.js, `forming` in units.js), and quiet.js waits for it.
- The player's own weather is put back by `ownWeather()` in main.js on the way to the menu. The barn did that before, and `camp cp` found it missing.
- src/brand.js is made from brand/tool/brand.src.js: a repair by hand must go in both.
- The logo costs about half: no empty canvas over the title, one clock for the menu and the logo.
- Known: back to the menu from a mission takes about 2.5 s here against 1.6, since the field is given back in missions and drawn again. Building shaders side by side (KHR_parallel_shader_compile) is not tried, the Chrome here lacks it. No real Mac has been tried.
**In 0.13.0:**
- play/faster: the page opens faster: the game first, then music, pictures and voices in the order of the missions, src/blocks.js.
- play/controllers: more controllers known by name, a guided setup with pictures, a flight that goes on when the cable is back, medal limits from whole flights.
- The menu music is no longer silent after a reload.
- look/armor: hit zones that follow the shape of the vehicle, and tank frames that work.
- play/enemies: smarter enemies.
- fix/steel (208108a): scrap plates, cage and freighter in their own steel, and new briefing pictures.
- fix/missions (32cf415): shorter waits and films, a drone is never taken without the reason on the screen, medal limits counted again. The Long Wire's silver, 150 s, is set by hand.
- fix/hits (b6dd349): the picture after a hit shows what was hit, the white card is only for what is finished, no training gates in missions.
- 18e164e: the rust in Dead Water no longer shines in the dark.
- The Bridge (b395139): hitting the first one while the box says Wait is lost again.
- The Night Drive (8544bd8): a drone just handed out is never taken, and those the mission takes back do not count as lost. The limits for lost drones are silver 5 and gold 3.

**Tests of 0.13.0:** the full release run on d5b7efc was 115 of 118. The three that failed were the red light, every start with nobody on the sticks, and camp cp. All three are fixed. On 8544bd8: quick 43 of 43, and 73 of 73 of the release jobs the fixes touch. The whole list was not run again after the fixes. The page is 15.6 MB. Most in one picture: 212 draw calls and 1.68 M triangles, at the searchlight in The Train.
**How hard it is, with test pilots, 0.12.0 to 0.13.0:** Front attack 161 to 159 of 180, Block 9 293 to 303 of 480, Daybreak 253 to 239 of 450. The second part of Daybreak, `royken`, went from 52 to 42 of 90, which may be chance.
The Train, pilot B, 0.12.0 to 0.13.0: all parts together 50 to 46 % of 360. The two parts that looked worse, last and cut, were flown 300 times more on each version: 42 to 41 % and 44 to 42 %. No change, 60 flights were too few.
**Not checked in 0.13.0:** no person has flown it, no real controller and no real Mac has been tried.
**In 0.13.1:**
- The rest of fix/hits (34f7448): after a hit indoors the camera is in the room, the fallen lie on their own floor, no rain below deck.
- A turret in the shade is as dark as its hull (2f26252). Close up it took no shadow, in every mission, and looked yellow at the gate in The Last Bus.
- fix/missions 7ee4d70, eight points from the critic's second look (critic/REPORT2.md on media/critic): goals that say what to do in Block 9 and The Bridge, The Train's first lines in order and no number that stands still, a main engine that is a wreck, a shorter map in Under the Canopy. Three recorded lines are not played there any more: uc.tarn, uc.which, uc.stopthem.
- dd75e67: those he is told to hit have a mark. A mark of the kind `foe` only shows on the pulse, so a goal that says hit needs the kind `goal`. The Long Wire counts both jammers.
- Medal limits from 64 whole flights each: Block 9 easier, gold in Under the Canopy harder, The Bridge unchanged.

**Tests of 0.13.1:** the full release run on 6ff4c3c was 118 of 118. On 9969824, with dd75e67 on top: quick 43 of 43 and 58 of 58 of the release jobs it touches. The page is 15.6 MB, at most 212 draw calls and 1.68 M triangles.
**Daybreak's second part** is not clearly harder: with a new pilot for each flight 54.5 % of 2880 in 0.12.0 and 52.4 % of 960 now. Careful: `hard.py` flies the same n pilots whatever SEED says, so more seeds do not give more independent flights.
**Not checked in 0.13.1:** no person has flown it, no real controller, no real Mac.
**Left for later:**
- The wrecked main engine in Dead Water is coarse close up, and its flames are cut off in straight lines against the metal.
- `clip()` in src/sound/people.js lists shouts only once. It matters when shouts are recorded.
- test/ship/walls.mjs has a wrong test spot. `hard.py` should use SEED for the pilots too.

**For the owner to decide:** there is real Russian text on enemy vehicles (src/armor.js) and on signs in Whiteout (src/story/snowbase.js). docs/story.md wants Cyrillic, the rule says no real nations.
**Good to know for 0.13.0:** a new mission needs a group in GROUPS in src/blocks.js, `test/blocks.mjs` checks it. A medal that is earned is saved and never drops when the limits change. The RadioMaster Pocket was compared with 0.12.0 by made-up signals, 120,000 samples, and reads the same. No real controller has been tried.
**In 0.11.0 (main 74b07b8):** the opening film before Last Light, the car chase in Last Light in five parts, Blood Run, flights recorded and flown again (play/recorder), the photograph of the nine (play/photo), the sound of the fight (play/sound), the new vehicles with wear and wrecks (look/story, look/chase), rain and lamps (look/rain), the mission list for 16 missions, fewer draw calls at the searchlight in The Train, TARNISTAN on the map.
**Not in 0.11.0:** The Long Wire, Whiteout, The Night Drive, The Front Line's new ending, Dead Water, medals, story2.
**A crash that was found late:** Last Light stopped when the first parked truck drove off, if the player was still at Colver after about 44 s. The mission and the shadows in units.js kept different things in the same field, `v.was`. Fixed in 9b919f6, e74b7c4 and d7ece62. Lesson: before a mission puts a new field on a Vehicle, look in units.js for the name. `test/lastlight.mjs` flies it to the end, and an error in the page now fails every game test in Chrome.
**Tests of 0.11.0:** the full release run on af05e9b was 99 of 99. With the crash fix, and with two tests added, it was 99 of 101: the two that failed were test/screen.py, and both pass after the fix of the hint (6f4e750). The full list is not run again after that. On 6f4e750 these are green: quick 31 of 31, screen, budget, lastlight, strike, radioonly. The page is 15.6 MB. Most in one picture: 213 draw calls and 1.68 M triangles, both at the searchlight in The Train.
**In 0.12.0:** all of 0.11.0, and Dead Water, The Night Drive, the new Front Line, The Long Wire, Whiteout, medals, the calendar of docs/story.md (story2), the shader test (look/glsl), the new vehicles (look/chase) and the gunner (look/gunner). The page is 15.2 MB, 18 is the most.
**Tests of 0.12.0:** the full release run on b473fa6 was 94 of 102. Seven of the eight were fixed and rerun by themselves, there has been no full run after that. The one that is left is `dodge.py table`: low and straight flight reaches the target 55 % of the time, the limit is 50. All of it comes from The Front Line: in `attack` whoever flies straight at the first tanks gets through (32 of 32, Normal), so dodging does not pay there. 0ebb33a changed the attack because of it: straight flight costs the drone now. In 0.13.0 the test is green.
**No person has flown** the new missions in 0.12.0, not with the RadioMaster and not on the MacBook Air. The medal limits come from scripted pilots.
Words that must not be mixed: `m.bare` no mission name on the screen, `m.away` a mission on its own land or at sea (nothing of the common map), `S.bare` indoors, `S.empty` this drone has no load. Never `was` on a vehicle.
Good to know when merging: wall patterns in ruins.js have numbers, board is 10 and tile is 11. The Train's `engine` and The Last Bus's `market` are no checkpoints. The choice of drone (`#h-pick`) is gone and stays gone.

## Standing rules from the owner
1. A deed ends every part: hit, break, drop or save something. Never passing or arriving. `node test/sim/pass.mjs` checks every checkpoint, and nothing is excepted now.
2. Only the controller is needed during play. `node test/radioonly.mjs` checks it.
3. No choice of drone in missions.
4. Precision at speed: many tight openings and little time.
5. The enemy is Voskarya and we are Tarnistan, both invented. No real nations or emblems.
6. Menus are black, grey and white (docs/static.md). No purple.

## Branches
- `main`: version 8 in English, playable. New physics, campaign missions 1 and 2, The Front Line, workshop, service record. Catalogue of 645 spoken lines (src/lines.js, voice/lines.csv), player for recorded voices (src/voice.js), campaign script (docs/campaign.md), cast (voice/README.md) and a test for leftover Norwegian (test/english.py). `npm install && node build.mjs`, then open the HTML file in dist/.
- `static/*`: parts of the Static design on their way into `main`.

## Next steps, in this order
1. Done: the English version is `main`.
2. Voices: THE CAST IS APPROVED, Dylan as East included. 1128 recorded lines from 28 and 29 December 2026 are in voice/. What is left, and why, is in voice/README.md. Ask him before more is recorded, and count again.
   - The sample scene with radio sound A, which he chose: voice/tool/sample/sample-infinity-A.mp3, 58 s. The first sample, with the set `default` on the free plan, is still there. sample/, raw/ and log/ are not in git. Keep them, they are what is paid for.
   - The voices in `infinity` come from the library and work without being added to the account. East is a new voice, Dylan, since the old one is gone.
   - About 25,000 characters are left on the plan until 28 January. The price was 0.4 for each character of text.
   - Licence: Starter has a commercial one, but not for beta services. Nothing found that calls eleven_v4 beta. Look at elevenlabs.io/bsa before a release. Clips from the free plan are not to be released.
   - The tool: voice/tool/generate.mjs. Without --go it only counts. The key goes in `.env` as ELEVENLABS_API_KEY. Everything else is in voice/README.md. Tests: `node voice/tool/test.mjs`, and `python3 voice/tool/radio_test.py` after any change in the radio in src/voice.js or src/hitsound.js.
3. Static, direction A, is chosen, both the look and the name as the working title, and is being wired in now, on top of the English `main`: TITLE in src/title.js, logo and tab icon, title screen, menus, mission cards, OSD and radio, report, colours and type. See section A in brand/merkevare.html, sources in brand/src/. The mock-ups may show old squad names: use the names in the game. Mention once that the name comes with the design. Trademarks are not checked.
4. Missions 3 to 5: Under the Canopy, Block 9, The Bridge, outlined in docs/campaign.md. He played mission 1 and said it was "dritgøy": that is the level. The last three old missions (The Forest, The Ruins, The Convoy) and the list "Older missions" are deleted.
5. Air resistance: he liked High. It is fixed at 70 % of the way from Normal to High (`AIR` in quad.js) and the setting is gone.

## Physics, version 8
He said it floated like on the moon. Main cause: too little drag when the drone is level (half speed from 80 km/h took 2.6 to 3.7 s, now 1.7 to 2.3 s). Also: launch help held the drone up, hover at too little throttle, slow motion below 20 fps. Numbers: `node test/feel_phys.mjs`. The "real" column is an estimate, not a flight log. Cruise speed at a given angle was up to 15 % below the reference, and with `AIR` it is up to 28 % below. That is his choice of feel.

## Not tested by anyone yet
- How smooth it is on a real Mac. Settings, Performance: On (or I while flying) shows it, and gives a summary to copy after each mission.
Frame rate on his Mac, the real radio with this version, real sound and speech. All tests so far ran without a GPU, with a simulated radio. On the Mac you can test for real.

## Running the tests on a Mac
Tests are Python with Playwright and expect Chrome at /usr/bin/google-chrome (see test/lib.py) and write pictures to /tmp. Point lib.py at the Mac's Chrome. ffmpeg is needed for the voices.

## Known weak points
Green fields look slightly like a lawn in full sun. Ruin Run is lightly tested, the test pilot never finishes it. With everything on the screen at once (test/screen.py) the text of a target marker now and then lies over the strike log or the battery numbers: nav.js does not move the text away from them.
