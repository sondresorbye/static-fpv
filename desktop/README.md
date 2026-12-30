# Static as a program of its own

The same game as on the web, in a window without a browser. Nothing is published, signed or paid for. This is preparation only.
Everything about prices and rules below was looked up on **30 December 2026**. Look again before you pay for anything.

## What is ready
- It starts straight in full screen, with no address bar, and the menu has a **Quit** button that the radio can press too. F goes in and out of full screen.
- The progress is saved in one file on your computer, `progress.json`. The one before it is kept as `progress.old.json`, in case the file is damaged.
  - Mac: `~/Library/Application Support/Static/`
  - Windows: `%APPDATA%\Static\`
- **To bring along what you have done in the browser:** in the browser, Service record, "Save to file". In the program, Service record, "Load from file". Recorded flights (developer mode) are not part of that file.
- It works with no network, and it cannot reach the network even if it wanted to.
- The page can ask the program for two things only: quit, and full screen. It has no access to your files, microphone, camera or location.
- The web version is unchanged for those who play it there, and needs nothing new installed.

## Making it
You need Node 22.12 or newer. Do `npm install` in the main folder first, as for the web version, and then in here:

    npm install
    npm start            try it without making a package
    npm run mac          out/Static-darwin-arm64/Static.app
    npm run windows      out/Static-win32-x64/Static.exe, and everything beside it

The packages take up 285 MB (Mac) and 390 MB (Windows) unpacked. Almost all of it is Chrome, which is inside. They are in `out/`, which is not kept in git. Never add them.

**Make the Mac version on a Mac.** One made on another system does not open before it has been signed on a Mac: `npm run sign-here` does that for free, but only for trying it on your own machine.

## Tested and not tested
| | |
|---|---|
| Linux, the finished package with the network taken away | starts, fills the screen, flies, music plays, saves, loads the file from the browser, quits (`npm test`) |
| Mac and Windows packages | they can be made. **Nobody has opened them yet** |
| The RadioMaster in this program | **not tried.** There is no radio here. The page has both ways of reading it, the same as in Chrome |
| How smooth it is on a MacBook Air M4 | not tried |

First thing to do, on the Mac: `npm start`, plug in the radio, fly, quit, start again and see that the progress is there.
"Connect directly over USB" takes the radio by itself here, without Chrome's list. If several are plugged in, an EdgeTX radio goes first.

## Why Electron and not Tauri
Electron brings its own Chrome, the same on both systems, and the game is made for and tested in Chrome. Tauri makes a much smaller program because it borrows the web view of the machine: [Edge's on Windows, Apple's WebKit on the Mac](https://v2.tauri.app/reference/webview-versions/). That is the problem:
- WebKit has [no WebHID](https://github.com/mdn/browser-compat-data/blob/main/api/HID.json), so "Connect directly over USB" would be gone on the Mac. It would need to be written again outside the page.
- The game would have two different browsers to be tested in, and the Mac one changes with the version of macOS.
- Keeping the screen awake is fine in both ([Safari 16.4 and newer](https://github.com/mdn/browser-compat-data/blob/main/api/WakeLock.json)). How WebKit reads the RadioMaster as an ordinary gamepad I found no official word on, and have not tried.

The price is size, and that Electron has to be updated now and then: change the version in `package.json`, `npm install`, `npm test`.

## What a person must do, and what it costs
None of this has been started. Each needs a person, with a name, a bank account and agreements to read.

| What | Needed for | Price | Source |
|---|---|---|---|
| Apple Developer Program | Signing the Mac version and having Apple check it ("notarization"), so that it opens without a warning | 99 USD a year | [Apple](https://developer.apple.com/programs/), read directly |
| Signing for Windows, as a company | Windows shows who made it, and trust is built up from version to version | Artifact Signing, about 9.99 USD a month | [Microsoft's comparison](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options), read directly (1) |
| Signing for Windows, as a private person in Norway | The same | A certificate from a certificate company, 150 to 300 USD a year | The same page (1) |
| Steam Direct | One game on Steam | 100 USD for each game. Comes back when the game has earned 1000 USD | [Steam](https://partner.steamgames.com/doc/gettingstarted/appfee), (2) |

(1) Artifact Signing takes companies in Norway, but private persons only in the USA and Canada ([Microsoft, requirements](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart)). It also needs a paid Azure subscription. The more expensive "EV" certificates no longer remove the warning, so they are not worth the money for that. **Even a signed program can give a blue warning on Windows in the beginning**, until enough people have downloaded it ([Microsoft](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)).

(2) Steam's pages could not be opened from where this was written. What is said about Steam comes from a search that quoted those pages. **Open the links and check before you pay.**

### Steam, in order (2)
1. Sign up as a partner, with identity, bank and tax papers, and pay the fee. [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
2. Wait at least 21 days from the payment before the first game can be released. [Steam Direct](https://partner.steamgames.com/steamdirect)
3. Make the store page: texts, pictures, film. It is reviewed, usually in 3 to 5 working days, and must be public as "coming soon" for at least two weeks. [Release](https://partner.steamgames.com/doc/store/releasing), [review](https://partner.steamgames.com/doc/store/review_process)
4. Answer the content survey. It asks, among other things, about **anything made with AI that is in the game. The voices are, so that must be declared**, and much of the answer is shown on the store page. [Content survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey)
5. Upload the game. It is reviewed separately. The Mac version must be 64-bit, which it is, and notarized by Apple, so the 99 USD are needed for Steam too. [Platforms](https://partner.steamgames.com/doc/store/application/platforms)
6. Press the release button yourself. It does not happen by itself.

I have not found out whether Steam wants the Windows version signed, or what share of the sales Steam keeps. Ask or look before you decide on a price.

### Before the first signed version
- Choose the program's own id, a name like `com.yourname.static`, and never change it afterwards. It says `com.example.static` in `make.mjs` now.
- Signing itself is not set up. It is a few lines in `make.mjs` when the accounts exist ([Electron's guide](https://www.electronjs.org/docs/latest/tutorial/code-signing)). Keys and passwords must never be put in this folder, since the repository is public.
- Achievements, saves in the cloud and the Steam overlay need Steam's own kit, which requires a partner account. None of it is in here.

## The files
`main.cjs` the window and everything that is closed off. `preload.cjs` the little the page is given. `progress.cjs` the file with the progress. `make.mjs` makes the packages. `test.mjs` the test. `icon/` the icon, drawn from the mark in `src/brand.js`.
