# The new opening in the game: the plan
No code yet. Read against main at e2e471f. Nothing here has been tried in the game.

**The file.** `opening.mp4` (about 36 MB) lies beside `static.html`. `build.mjs` copies it to `dist/` and writes its name and length into the page. If the file is not there at build time, the page is built with the old film alone. The film should not go into the history of main; take it from the media branch or a release.

**Where it goes in.** `src/story/intro.js`, class `Intro`. A new file `src/story/film.js` gives one scene, and `scenes` becomes `[film(this)]` when the film can play, else the four scenes of today. The scene has `handed: 1`: goggles on and "Get one up" are in the film, so Last Light starts in the picture of the drone. That path (`S.handed`, `bed.intro(1)`) exists already.

**How it plays**
- A `<video>` over the whole window, black behind, never cropped. The game's own picture is not drawn meanwhile.
- **The video is the clock**, not the steps of the game. The scene ends at `ended`. Today a scene ends at `t >= len`, so that rule needs an exception.
- **Volume:** `video.volume` from the Sound setting. Do NOT send it through the game's sound mixer: the page is opened as a file, and Chrome then gives silence from a video sent that way.
- Escape or a hidden window pauses the video together with the game.

**Loading**
- It starts by itself after the page, the voices and the music, so it never delays the menu. `<video preload="auto">` works from a file and from a server; `fetch` does not work from a file.

| When he starts Last Light | What he sees |
|---|---|
| Ready (`canplaythrough`) | The new film |
| Still loading | Calm static with the logo, 3 s at most. Then the new film if it is ready, else the old one |
| Missing, broken, or cannot be played | The old film at once |
| It stops in the middle | The last picture stands for 1 s, then static for 2 s, then the mission from its normal start |
| Chrome refuses sound (nothing but the radio touched since the page opened) | The old film. Never a silent new one |

**Leaving it.** `pressed()` as today: any key, any switch, or yes on the sticks. No radio is needed. The first 0.4 s do not count. If he leaves early, `handed` is not set, so he gets the normal start and hears the line there. The video is stopped and removed in `end()`, also if he leaves for the menu.

**Who sees it.** New players, by themselves, once. Those who have seen the old one find it under "Watch the opening" on the page of Last Light. If it should come by itself for everybody once, that is a choice for the owner.

## Tests
- **`test/firstdrone.mjs` stays as it is and green.** There is no video there, so it covers the old film. Add with a pretend video: new film to its end (starts in the drone's picture, 1.5 to 1.9 s, `ll.up` not said again), left at 0.5, 20 and 60 s (normal start, `ll.up` once), missing, too late, stopped in the middle, refused sound, back to the checkpoint afterwards.
- **`test/sim/clips.mjs`, `test/lastlight.mjs`, `test/sim/nostick.mjs`:** green without changes.
- **New `test/openingfile.mjs`, real Chrome:** the built page opened as a file AND from a server, with and without the film beside it. It really plays, sound is not silent, volume follows the setting, Escape pauses both, nothing is left afterwards.
- **`test/radioonly.mjs`:** started, seen and left with the radio alone.
- **By hand, on the MacBook:** the join from the last picture to the drone's picture, smooth playing, and sound against the mission after it.
