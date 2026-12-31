# Promo 2
1. `python3 plan.py` writes `promo2.json` and prints the list of shots. All times are in beats after the drop at 6.0 s.
2. `python3 camp.py <game folder> out/camp.json` takes out the pilots of `test/camp.py` (Block 9).
   `CUT=promo2.json W=1152 FPS=30 node film.mjs shot` records the game (about 45 minutes; from 1200 wide edges are smoothed and it takes many times longer). `builds.json` says where the built game lies.
3. `python3 score/score3.py out/m/score.wav`: the music. Its parts and blows are in the same beats as plan.py. Copy `b2.py`, `b3.py`, `music.py` and `samples/` from media/intro2 into `score/` first.
4. `out/m/fx.wav`: the effects of the opening film alone: `cine/sound.py` (play/intro2) with every `say(...)` taken out and no music.
5. `OPEN=opening.mp4 GAME=<game folder> python3 cut2.py 1152 promo2.mp4 sheet.jpg`.

`node film.mjs walk <shot> [every] [from] [to]` flies a whole part of a mission with its test pilot and makes a sheet with the seconds on it: that is how the moments were found.
