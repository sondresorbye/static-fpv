# Frontlinje FPV
Bygg: `npm install`, så `node build.mjs`. Resultatet er `dist/frontlinje-fpv.html`.
- `src/quad.js` fysikk og flight controller, `src/input.js` radio og kalibrering, `src/world.js` kart, `src/units.js` kjøretøy og soldater
- `src/fx.js` eksplosjoner, `src/signal.js` radiolink, `src/post.js` video og OSD, `src/audio.js` lyd, `src/missions.js` oppdrag, `src/main.js` spillet
- Tester: `node test/phys.mjs` og Python-skriptene i `test/` (Playwright)
