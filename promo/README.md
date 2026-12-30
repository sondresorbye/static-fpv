# The promo video
The cut list with the reasons is CUTLIST.md on the branch `media/promo`. The films are there too. Here are the tools.

    builds.json        where the builds are: {"next": folder, "ship": folder, "front": folder}. Each is a checkout with dist/static.html built.
                       From 0.12.0 all is in one build: the same folder three times
    cut.json           the cut: which shot, from which second, how long, how good the link is, and the lines that are said
    shots.js, rig.js   the shots, and what flies them
    node film.mjs look <shot>      stills of a shot on one sheet
    ./all.sh                       pictures and sound of every cut, four at a time (W=960 FPS=15 for a rough one; what is made is kept). FILM=stand for the standing film
    python3 music.py out           the music. python3 music.py out stand: for the standing one
    python3 cut.py lie 1920 30 film.mp4 sheet.jpg

## A flight of your own
Three shots are best flown by a person: `jeep`, `dive` and `duel`. Record in Developer mode, "Save all", then

    node test/replayfilm.mjs FILE cam=pilot size=1920x1080 out=somewhere

and put the film in `promo/own/<cut id>.mp4`. It takes the place of the cut with that name. `"own": 12.5` on the cut in cut.json says at which second of it to start.

## What is arranged
The flying is done by the test pilots and by lines laid out for the film, in the game's own physics. The link quality is chosen for each cut. Messages and marks are hidden, the instruments in the goggles are not. The sounds that are bought are only heard as the game plays them.
