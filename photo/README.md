# The photograph of the nine
How the picture in `src/ninepic.js` is made. Everything comes from numbers in this folder: no downloaded pictures, no real people.

1. `node photo/export.mjs nine.json -0.25 7.3`: the soldiers of the game in the poses of `src/nine.js`, and Teague where the camera stands, for her shadow.
2. `python photo/render.py nine.json clean.png 1800 56`: new heads (`heads.py`), clothes, things, the trench and low sun, drawn in Blender's Cycles. About eight minutes on four cores. Also writes `clean.png.json`, where each of them is in the picture.
3. `python photo/develop.py clean.png print.webp 1800 66`: the darkroom. Tones, blur, folds, stains, scratches.
4. `python photo/pack.py print.webp clean.png.json`: into `src/ninepic.js`, about 100 kB. Then `node build.mjs`.

Python needs `bpy`, `numpy`, `scipy`, `scikit-image` and `pillow`. `python photo/look.py heads.png lo myr` draws only the heads, for work on a face: every person is one line in `WHO` in `heads.py`.

The grain, the names and the pencil lines are not in the picture. They are drawn by `src/photo.js`, so the lines can come and go.

Tried first: the soldiers of the game drawn as they are, and only made to look old. All nine had the same head with a mask on, so it was dropped.
