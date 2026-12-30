# Static: how the game looks
The owner chose direction A in brand/merkevare.html. This page says how it is used in the game. It is wired in. The "To do" notes tell what the wiring was. How the menu pages work in code is in NOTES.md, "How it looks".

- `src/brand.js`: colours, logo, symbol, tab icon, headline letters, the moving logo, the signal curve. Made by `brand/tool/build.py`, never edited by hand.
- `src/brand.css`: the whole style sheet. Replaces the `<style>` in index.html and the `CSS` strings in campaign.js and service.js.
- `brand/preview/static.html`: open it in Chrome to see everything.
- `node brand/preview/trial.mjs` builds the real game in the new clothes to /tmp/static-trial/trial.html, without changing src/. The new title page is not in it.

## The idea
Static is noise on the air, and a front that does not move. The logo is the picture at the moment the camera loses its hold. Everything around it is calm: a dark tube, light letters, one light thing to press. It is a serious war simulator. The fault belongs to the logo and to moments when signal is really lost.

## Rules
1. The thing to press next is light with dark text (`.go`, `.on`). One on each page. What the pointer or the keyboard is on turns light too, but only for the one of them he uses now: a pointer that lies still lights nothing while the keys or the sticks choose.
2. No frames. A button is a filled field. The only outline is keyboard focus.
3. Rows with rules between them are readings. Rows without rules can be pressed.
4. One fault at a time: either the logo slips or the picture does, never everything. On the title it is the logo, so the picture behind stays steady, and only the readings go with its big tears.
5. Numbers are in the camera's letters, everything else in Verdana. A column of values counts as numbers, also when one of them is a word.
6. No red and blue colour split. No scan lines, noise or tearing on menus, buttons or text. The logo on the title, and the air close round it, is the one exception.
7. Text has a contrast of at least 4.5 to 1. `shoot.py` checks every pair below.

## Black, grey and white
The owner did not like the purple the first version had. Since 0.9 everything in the menus and on the panels in flight is neutral: red, green and blue are the same number, never a tint, not even a cold one. Colour is only for what means something: blue is the mission, red the enemy, green ours, and `jam` is danger or a lost signal. Do not bring purple back, and do not add a new accent colour: what has to stand out is white.

The picture behind the menus is graded to black and white, hard and grainy like an old war photograph: `mono` in post.js, `MONO` in main.js (1 black and white, 2 nearly, with a little warm light left). In flight it is 0, and so in the workshop, where the paint has to be seen. One thing has colour: the tiny red light far out in the field, about once a minute. The pictures on the mission cards show the game as it is, in colour.

## Colours
CSS name, name in `C` in brand.js, value, role.

| CSS | C | Value | Role |
|---|---|---|---|
| --tube | tube | #141414 | Background, dark text on light |
| --deck | deck | #1f1f1f | Sheets and boxes on the tube |
| --panel | panel | #383838 | Fields, buttons, rules |
| --held | | #575757 | The option that is chosen, with a snow bar under it |
| --snow | snow | #e6e6e6 | Text, and the one thing to press |
| --soft | | #d2d2d2 | Running text |
| --dim | dim | #b4b4b4 | Labels, second text |
| --off | off | #919191 | Locked. Only on tube or deck, never on the picture |
| --sky | sky | #c0c0c0 | Light grey. Names on the radio, curves, "new" marks, level bar |
| --jam | jam | #f08a98 | Lost signal and danger. Nothing else |
| --foe | foe | #ff5a3c | The enemy. Only on maps, markers and lists that belong to a map |
| --own | own | #a9f0b0 | Our side. Same rule |
| | cloth | #a9f0b0 | Our side in the world: bands on the soldiers, panels on vehicles, flags |
| | goal | #55c8ff | The mission: where to go, and the frame round an enemy who is the mission. Same rule |
| --veil | | tube at 85 % | Behind text on the picture |
| | osd | #ffffff | The camera's own letters, with a black edge |

The marks must never be told apart by colour alone: see the shapes at the top of nav.js. Red and green are not brand colours. They stay because their soldiers wear red bands and ours green ones. The old names (`--ink --bone --sig --line --head --body --mono`) still work and point to the new values. The orange #e2562b is gone from everything but the training gates in world.js.

## Type
- Headlines: drawn letters, `headline(text)`. The font size is the height of the capitals: 2.1rem in `h2`, 1.8rem on screens up to 760 px high. Not below 16 px. Page titles, the mission in focus and the place name only, never sentences.
- Text: `Verdana, "DejaVu Sans", Geneva, sans-serif`, 15 px, line 1.5. Labels .88 to .93rem. Bold for names and the thing to press.
- Numbers and OSD: `Menlo, Consolas, "DejaVu Sans Mono", monospace`, bold.
- 1rem is 15 px, and 14 px on screens up to 760 px high. It was 16.

## Logo, symbol, tab icon
- Word: `logo()`, or `liveLogo(canvas)` on the title. Snow on tube, white on black or black on white. One colour, no shadow, no outline, never tilted or stretched.
- Clear space: half the height of the letters on all sides. Smallest width 200 px. Below that the lines run together: use the symbol.
- Symbol: `symbol(px)`. It picks one of three drawings: eight lines, six up to 40 px, four up to 22 px. Clear space: a quarter of its width.
- Tab icon: `favicon()`, dark on a light tab, light on a dark one.
- The torn zone is only in the word STATIC. Mission names are always whole.

## Motion
- On the title the logo is on the air (`live(true)`, `onAir()` in brand.src.js): the picture of a video link, 25 times a second and never quite still. Fine snow in the letters, at their edges and faintly round them, lines that lie a hair off, a weak echo to the right. The noise has 288 lines in the height of the window, the same as the static in post.js, and fades out before its canvas ends. Every number is in `AIR`.
- Tears come 2 to 5 seconds apart, and one in five is followed by a second at once. Each has its own length and strength. Every 16 to 34 seconds the whole word breaks up for a quarter of a second. Otherwise it can always be read. The light over the word as a whole stays nearly the same through all of it, so nothing flashes (`air` in test/menu.py counts).
- The MHz and LQ readings (`slip: (b) => ...`) go with the big tears and the losses only, about one in three. The picture behind stays steady (rule 4).
- With the same big ones comes a breath of static far down in the music (`hiss` in music.js, `HISS`): only while the menu music plays, through its gain, so Volume and Music in the settings rule it. Nothing else in the menus has such a sound.
- It costs nothing elsewhere: `ui.air()` in main.js has it on for the title only. In the mission list the logo rests nine seconds and slips for one, as `liveLogo` does by itself, and nothing runs but a timer in between. It waits when the page or the logo is out of sight, and stands quite still, without noise, with `prefers-reduced-motion`.
- What it costs: Chrome pays for every canvas on the page by its size, in each picture, also when it is empty. So the still word has no pixels while the one on the air covers for it, `#nav` is not there behind the pages (brand.css), and the logo draws in the same pictures as the menu (`beat` from `loop()` in main.js). Do not lay another large canvas over the title.
- The noise is five tiles of numbers, made one by one in the first five pictures. `grain()` and `empty()` put one picture of it together point by point. Its random numbers are its own, never `Math.random`, because the flight counts on those.
- When signal is lost in flight, post.js already breaks the picture. Add nothing on top.
- Static belongs to the change from one drone to the next, and to the change to and from a story's own picture. It is real video noise in post.js, never a drawing, it lasts under half a second after a strike and a little more when a drone is lost, and only what is said on the radio lies over it. The result of a strike is in OSD letters, and its shape tells it apart without colour.
- Nothing else moves, except the toast and the place name fading in and out. No hover animation.

## API
```js
import { C, FONT, logo, symbol, favicon, letters, headline, setHead, dress, liveLogo, signalCurve } from './brand.js';
logo()                     // SVG text. Works in node too, for build.mjs
symbol(32)                 // SVG text
favicon()                  // address for <link rel="icon">
headline('Block 9')        // HTML. Wraps between words. The plain text is inside, so textContent still reads "Block 9"
setHead(el, 'Block 9')     // the same into an element, only when it has changed
dress(root)                // every h2 under root, except those with data-plain
letters('BLOCK')           // {d, w}: path for a canvas, capitals 700 high
const l = liveLogo(canvas, { slip: (b) => {}, tear: (v, sec) => {} });  // l.slip() now, l.stop(), l.live(true) on the air, l.beat(t) in each picture of your own, then also l.slip('tear' | 'big' | 'loss')
signalCurve([1, .9, .4], { lost: true })          // SVG text, values 0 to 1
```
Letters: A to Z, 0 to 9 and `. , : ! ? ' " - + / ( )`. Accents are dropped, & becomes AND. Any other mark gives the whole text in bold Verdana. After `setHead` do not set `textContent` on the same element, use `setHead` again.

## Screens
Everything under "CSS" is done in brand.css. "To do" is the wiring.

### Loading: `#load`
Tube, logo standing still, one line of text. To do: index.html has `<b>{{TITLE}}</b>` there. Put `{{LOGO}}` instead and let build.mjs fill in `logo()`. The page title and the tab icon are filled in the same way.

### Title: `#menu[data-page="title"]`
Logo at the top left over the live picture, a story line, the menu at the bottom left, readings in OSD letters at the right. `.front .mn` holds: Continue (or Start) and the mission, Missions with "n of 6", Free flight, Workshop (class `dot` when there are new parts), Service record, Settings. At the top right `.osd.read.fq`: 5843 MHz, LQ 98. At the bottom right `button.osd.read.st`: the radio state, opens the radio page. The exact markup is in brand/preview/static.src.html, section `s-title`.
To do: campaign.js `menu()` builds it and switches `data-page` between `title` and `missions`. Stop and start nothing: the logo looks after itself. main.js `draw()` shows the menu picture with `u.mode.value = 2`. On the title use the analog picture (mode 0) with low noise, from the field after the opening film (src/field.js): night, rain, wet mud, posts and wire, a burnt tank far away that smoulders, and Magpie's goggles in the mud with the name on them. Dark and calm behind the text at the left, the light to the right. Slow and sad: a far flash every 8 to 25 seconds, a flare about once a minute, never a large area that flashes fast. Nobody lies there, and nothing says which country it is. Keys and Fullscreen move to the missions page and stay on F.

### Missions: `#menu[data-page="missions"]`, `#camp`
The list that exists today: `.now` with the mission in lettering, `ol` with six rows, practice. To do: `setHead` on `.now b`, a Back button to the title, remove `CSS` from campaign.js.

### Mission card: `#brief`
Lettering, text, facts, choices, the light button. The map is the picture. CSS: `#b-level`, `#b-launch`, `#b-pick`, `#b-alt` use the chosen look. To do: main.js `brief()` uses `setHead('#b-name')`. Add `<div class="facts" id="b-facts">` after `#b-text` with what is really known: drones, weather, best. Do not invent numbers. A picture above the text, as in the mock-up, needs a photo for each mission: later.

### OSD: post.js `Osd`
White bold letters with a black edge, nine dots, the four-stroke sight. It is almost there. To do: font from `FONT.osd`, dots and sight in white (`C.osd`). Danger stays white and blinks: a real OSD has one colour.

### Radio line: `#log`, `#h-hint`
A veil behind each message, the name in sky, the words in snow. CSS only. main.js `msgs()` already gives the right markup. nav.js keeps 100 px free at the bottom for messages: two messages on two lines need 118.

### Mission box, map and markers: `#h-top`, `#map`, `#ops`, `#nav`
`#h-top` moved down so it no longer covers the clock. To do: colours from `C` and text from `FONT` in nav.js, frontmap.js and opshud.js. `BONE` becomes snow, `SIG` becomes snow with tube text for "ready", our own support in the air becomes white (`C.osd`). `RED` and `BLUE` are `C.foe` and `C.own`, unchanged. Shapes keep the sides apart as well: squares for ours, circles and diamonds for theirs.

### Observer picture: cutin.js, `#h-obs`
A plain frame in the picture: replace the bone edge in the shader (`vec3(.95,.92,.86)*.75`) with grey `vec3(.68)`. The label "OBSERVER DRONE" in OSD letters. No tearing: this link is good.

### Report: `#debrief`
Name in lettering, what was said with the speaker in sky (`<b>` in `#d-why`), the signal of the last drone as a curve, readings at the right, one light button. Two columns, made in report.js. The curve is the margin of the video link, up to four values a second (signal.js), not how good the picture was. One sentence under it says how the drone ended. It is hidden with fewer than ten values. The picture behind is drawn without the camera's text (main.js `draw()`).

### Service record: `#service`
Three columns of readings, only the next level in bold. To do: `dress()` after `service()` has written the page, remove `CSS` from service.js.

### Workshop: `#shop`
Chosen parts in held, locked parts dark with their level, numbers in OSD letters on a veil. To do: `dress()` once. `Pages.draw` counts with `rem = 16`: read it from the page instead. The label on the battery in drone3d.js is part of the model and stays.

### Settings, radio, keys, calibration, pause
CSS only, plus `dress()` once at start (main.js `bind()`). Give `#w-t` the attribute `data-plain`: it holds whole sentences. `drawSticks` in main.js: lines in panel, dot in snow. Pause has no logo and no effect.

## Who does what
Three people can work at the same time. No file is in two lists. Nobody edits brand.js. Only the first edits brand.css, the others tell the first what they need.

1. Shell and title: index.html, build.mjs, src/title.js, src/main.js, src/campaign.js, src/brand.css, test/menu.py, test/camp.py
2. Pages: src/service.js, src/report.js, src/signal.js, test/career.py, test/career_look.py
3. On the picture: src/post.js, src/opshud.js, src/nav.js, src/frontmap.js, src/cutin.js, src/bomber.js, test/screen.py, test/feel.py

1 puts brand.css into index.html first, in a commit of its own, and the others start from it. In campaign.js, `report()` belongs to 1.
Changing the title renames the file in dist/ and the service record file. Saved games are not tied to the title (input.js uses its own prefix).

## Do and do not
- Do keep pages dark and quiet, with a lot of empty tube. Do write short plain sentences.
- Do not put the logo on the mission card, the pause page or in flight.
- Do not use sky for buttons or jam for decoration.
- Do not tear text, shake the screen or add a glitch sound to menus. The logo on the title is the only one that tears and hisses.
- Do not use em dashes.

## Making the kit again
```
pip install shapely
python brand/tool/build.py check     # writes src/brand.js, compares with brand/src/logos.json
node brand/preview/build.mjs         # writes brand/preview/static.html
python brand/preview/shoot.py        # pictures in /tmp/static, checks contrast, network and motion
```
