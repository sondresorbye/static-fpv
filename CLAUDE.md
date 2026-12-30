# Static (working title, earlier Frontline FPV / Frontlinje FPV)
FPV drone war simulator for Mac: three.js, one HTML file opened in Chrome. Owner: Sondre. Read HANDOFF.md first (state, what is unfinished, next steps), then NOTES.md (how the code works) and docs/.

## How Sondre wants to work
- You are the ORCHESTRATOR. Every code change is done by a subagent, never by you. You plan, brief, review, merge without conflicts, test, look at pictures and talk to him. Conflicts are merged by a subagent.
- Give parallel subagents a git worktree and branch each.
- He writes Norwegian and sometimes English: answer in the language he uses. The GAME is in English only, nothing in Norwegian for the player.
- Never use em dashes, in the game, in code or in messages.
- He is not technical on the code side. Explain in plain words, short.

## Standing rules from Sondre
- A deed ends every part of a mission: something is hit, broken, dropped or saved. Never passing a gap or arriving somewhere. `test/sim/pass.mjs` checks it, with no exceptions.
- Only the controller is needed during play. Yes, no and pause are on the radio. The keyboard is extra.
- No choice of drone in missions. The mission hands you the right one.
- What is hard is precision at speed: many tight openings, little time.
- The enemy is Voskarya and we are Tarnistan. Both are invented: no real nations, people or emblems.
- Menus and panels are black, grey and white. No tint, no purple, no new accent colour (docs/static.md).

## What the game must be
- A real war simulator that is as exciting as CoD. Not arcade, not cartoon, not Roblox. AAA ambition.
- Very realistic FPV physics. It must not float.
- Bullets are fast, can be dodged, and the drone tolerates a few hits.
- Missions are fun and memorable. Dull ones are deleted.
- Fictional war: no real nations, people or insignia, no gore. Weapon effects are game numbers.
- Must work with his RadioMaster Pocket (EdgeTX, USB joystick) and run smoothly on a MacBook Air M4.

## Secrets
The ElevenLabs key lives in `.env` (git-ignored) as ELEVENLABS_API_KEY. Never print it, commit it or build it into the game.
