# The Static film

`film.mp4` is a staged trailer made with the real game, about 17 seconds long. It is not a recording of ordinary play. `film_sheet.jpg` shows six pictures from each cut.

## The cuts

1. **Last Light.** Low behind the jeep that hunts Bram, over the field in the evening sun.
2. **Block 9.** In through the broken end wall, down the third floor corridor and past our own squad.
3. **Front Line.** Over our men as they run forward and shells land in front of them.
4. **The Train.** In at the back of the open wagon, between the shells, and out at the front.
5. **High Rise.** The dive on the tank, the hit, and the blast seen from the observer drone.
6. **Last Light, Colver.** Into the fuel tanks, then the whole gas station goes.
7. **The Bridge.** Tracers, missile lock, the missile hits, static, black.

## What is real

Pictures, sound, physics, explosions, vehicles, soldiers and the picture on the goggles all come from the game. The drone is always flown with the sticks through the game's own flight model. Nothing is painted in afterwards, and no text, music or logo is added.

## What is staged

- **Flight.** A script holds the sticks and follows planned paths. Each cut starts in the air, at a chosen place and speed. No person flew this.
- **Camera.** In cuts 1, 2, 4 and 7 the camera angle is set for the shot. Cuts 1 and 5 use a narrower lens than the game starts with, but one a player can choose.
- **Bullets.** They cannot take the drone down in the film.
- **Cut 3.** The attack is ordered by the script, the men are placed close together in the field, the weather is chosen, and the shells land at chosen places and times.
- **Cut 4.** The wagon door opens on cue.
- **Cut 7.** The missile is made to hit. Left alone, it passed close by.
- **Marks.** The marks on targets are turned off in cuts 1 and 5 (the N key in the game), so that the vehicle can be seen. The rings of the search drone are off in all cuts. The words CHECKPOINT and the names of places are hidden, and so are waiting messages at the start of cut 6.
- **Voices.** The radio voices are turned off. The subtitles are still there.
- **Sound.** It is the game's own, but half of the difference in loudness between the cuts is taken out, and the whole film is set to one level.
- **Speed.** The film was drawn one picture at a time, 30 for each second. It says nothing about how smoothly the game runs.

## The pairs

`pairs/` shows version 0.9.0 on the left and the new one on the right, with the same moment, the same camera and the same random numbers. Vehicles are turned towards the light, men are placed, and some smoke screens and text boxes are left out, in the same way in both.

## Make it again

    ROOT=<worktree> bash film/tools/run.sh draft
    ROOT=<worktree> bash film/tools/run.sh film
    ROOT=<worktree> bash film/tools/run.sh pairs

Work that is finished is kept, so a stopped run can be started again. Put `NEW=1` in front to start over. The order and length of the cuts are at the bottom of `shots.js`.

The scripts are in `tools/`. They were run from /tmp/look/film and have that path in them: put them there, or change it.
The film shows play/look deffc90, before look/small, look/chase and look/rain. So the thick tracers near the camera, "-0 m" and the jeep's old front are fixed in the game since.
