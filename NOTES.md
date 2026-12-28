# Notes for anyone working on this code
Frontlinje FPV: a single-file FPV drone war game (three.js, runs in Chrome on a MacBook Air M4). All text the player sees is Norwegian bokmål. Never use em dashes anywhere. The war is fictional, no real nations or insignia, no gore, weapon effects are game numbers.

- Build: `node build.mjs` -> dist/frontlinje-fpv.html (everything inlined, no external assets, no network).
- quad.js physics + flight controller. input.js radio. world.js terrain/buildings/collision. units.js vehicles + soldiers + enemy fire. fx.js particles. signal.js radio link. post.js video look + OSD. nav.js target markers + minimap. missions.js missions. main.js game loop, menus, camera. index.html markup + CSS.
- Colliders: `world.solid(geo, x, yBottom, z, w, h, d, yaw, color, opts)` draws a box AND registers a collider. geo=null gives collider only, opts.ghost gives drawing only. Drone radius is about 0.13 m.
- Convention: x east, z south, y up. Own side is south (z about 430 trench, blue), enemy north (z about -40 trench, red). Base at (30, 860). Vehicles/soldiers face +z at yaw 0, the drone flies towards -z at yaw 0.
- Tests: Python + Playwright in test/ (run from the test folder). lib.py `page(p,w,h,test=True)` opens the built file with `#test`, which stops the real-time loop. Then drive it by hand: `G.start('storm')`, `G.input.poll(); G.fly(1/60)`, `G.draw(.06)`, then g.screenshot. Set `G.snd.start=()=>{}` when simulating faster than real time. play.py defines MOCK (simulated radio) and BOT (`bot(target,opts)`, `step()`, `shot(g,name)` -> /tmp/p_name.png); new.py and forest.py show missions played by the bot. See units.py/look.py for close-up renders.
- `g.evaluate("...;0")`: end with `;0`, otherwise a function value gets called.
- There is no GPU here (SwiftShader), a frame takes about 0.2 to 1 s. Render only the frames you need to look at, and Read the PNG to look at it. Judge performance from `G.r.info.render` triangles/calls: the target machine is a fanless M4 Air, 60 fps. Keep a view under about 1.5 M triangles and 250 draw calls.
- Screenshots go to a /tmp subfolder of your own; several people work at the same time.
