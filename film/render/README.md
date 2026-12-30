# The opening as a pre-rendered film: test B, Blender with Cycles
Not part of the game. One shot, 7.5 s, 180 pictures.

    python3 -m venv bv && bv/bin/pip install bpy numpy scipy pillow OpenEXR
    git archive origin/media/assets | tar x -C some/folder          # scanned mud, metal, sky and wood
    ASSETS=some/folder W=1920 SPP=48 GRID=1800 bv/bin/python shot1.py raw 86      # one picture
    ASSETS=some/folder W=1280 SPP=24 bv/bin/python shot1.py raw 1:180:4           # every fourth from number 1, for the second of four machines
    bv/bin/python grade.py raw png                                                # glow, grain, tone
    ffmpeg -framerate 24 -i png/%04d.png -c:v libx264 -crf 18 -pix_fmt yuv420p clip.mp4

Every picture is worked out from its number alone, so any machine can draw any of them, and what is there already is skipped.

- `kit.py` noise, meshes, materials, keys. `models.py` the tank, the men, the drone: all built here in code. `shot1.py` the shot. `grade.py` the darkroom. `see.py` the models in plain light.

## Where things come from
Built by us: tank, men, drone, sandbags, boards, wire, ground shape, smoke, rain, fire.
From Poly Haven, all CC0 1.0, page https://polyhaven.com/a/NAME (kept on the branch media/assets):
- surfaces: brown_mud_02, brown_mud_rocks_01, mud_forest, muddy_tracks, excavated_soil_wall, green_metal_rust, rusty_metal_02, metal_plate_02, raw_plank_wall
- models: tree_stump_01, wooden_military_crate, dry_branches_medium_01, grass_medium_01
- sky: overcast_soil_puresky
