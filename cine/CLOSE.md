# What is close to the lens
`photo.js` (surfaces from photographs), `tank.js`, `ground.js`, `start.js` (loads the photographs, then the film), `look.mjs` (one part in plain light).
Only for the rendered film. None of the photographs may go into the game page.

    git archive origin/media/assets | tar x -C some/folder
    ASSETS=some/folder node render.mjs still 3.9 1920 24
    ASSETS=some/folder node look.mjs tank -4.5,1.3,3.5 -1.4,0.9,0.3 45

Used, all CC0 1.0 from https://polyhaven.com/a/NAME: brown_mud_02, brown_mud_rocks_01, excavated_soil_wall, green_metal_rust, rusty_metal_02, metal_plate_02, raw_plank_wall. The shapes are our own.
