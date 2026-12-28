# Frontline FPV
Build: `npm install`, then `node build.mjs`. The result is `dist/frontline-fpv.html`, one file that you open in Chrome.
- `src/quad.js` physics and flight controller, `src/input.js` radio and calibration, `src/world.js` map, `src/units.js` vehicles and soldiers
- `src/fx.js` explosions, `src/signal.js` radio link, `src/post.js` video and OSD, `src/audio.js` sound, `src/missions.js` missions, `src/campaign.js` and `src/story/` the campaign, `src/lines.js` everything that is said, `src/main.js` the game
- Tests: `node test/feel_phys.mjs` and the Python scripts in `test/` (Playwright, run from the test folder)
- More: `NOTES.md` how the code works, `HANDOFF.md` where the work stands, `docs/campaign.md` the script, `voice/README.md` the voices
