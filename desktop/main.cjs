// The program around the game. It opens one window in full screen, shows the page from its own package, and keeps the progress in a file.
// The page is the same as on the web. It gets no Node, no network and no files: only the few questions in preload.cjs.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, session } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { Progress } = require('./progress.cjs');

const HOME = 'static://game/',
  PAGE = path.join(__dirname, 'index.html'),
  WINDOWED = process.argv.includes('--window'), // for whoever works on it
  // what the page may ask for. Everything else is refused
  MAY = new Set(['hid', 'screen-wake-lock', 'fullscreen', 'clipboard-sanitized-write']),
  // nothing from outside, whatever the page tries
  RULES = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

if (process.env.STATIC_USERDATA && !app.isPackaged) app.setPath('userData', process.env.STATIC_USERDATA); // the test has its own folder
protocol.registerSchemesAsPrivileged([{ scheme: 'static', privileges: { standard: true, secure: true } }]);
app.enableSandbox();
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops with two graphics cards
for (const s of ['disable-background-networking', 'disable-component-update', 'disable-domain-reliability', 'no-pings']) app.commandLine.appendSwitch(s);
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND'); // no address can be looked up, by the page or by the program itself
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(start);

let win = null;
const mine = (e) => !!e.senderFrame && e.senderFrame.url.startsWith(HOME) && win && e.sender === win.webContents;

function start() {
  const s = session.defaultSession,
    progress = new Progress(app.getPath('userData')),
    radio = path.join(app.getPath('userData'), 'radio.json'); // the radio he has chosen with "direct USB"
  s.protocol.handle('static', async (q) => {
    if (q.url.split(/[?#]/)[0] !== HOME) return new Response('', { status: 404 });
    const r = await net.fetch(pathToFileURL(PAGE).href);
    return new Response(r.body, { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': RULES, 'x-content-type-options': 'nosniff' } });
  });
  // the spelling check fetches a dictionary from Google as soon as there is a session, also when it is off for the window
  s.setSpellCheckerDictionaryDownloadURL('static://none/');
  s.setSpellCheckerLanguages([]);
  s.setSpellCheckerEnabled(false);
  // no way out to the network
  s.webRequest.onBeforeRequest((d, go) => go({ cancel: !/^(static|data|blob|devtools):/.test(d.url) && d.url !== pathToFileURL(PAGE).href }));
  s.setPermissionCheckHandler((c, what, from) => MAY.has(what) && from.startsWith(HOME.slice(0, -1)));
  s.setPermissionRequestHandler((c, what, go) => go(MAY.has(what) && !!c && c.getURL().startsWith(HOME)));

  // The radio over USB without the browser's list: the page asks for a joystick, and gets the radio (EdgeTX is 0x1209) or else the first one.
  // It is remembered, and only that one is opened by itself the next time
  let known = [];
  try {
    known = JSON.parse(fs.readFileSync(radio, 'utf8')).filter((d) => Number.isInteger(d.v) && Number.isInteger(d.p));
  } catch {}
  s.setDevicePermissionHandler((d) => d.deviceType === 'hid' && known.some((k) => k.v === d.device.vendorId && k.p === d.device.productId));
  s.on('select-hid-device', (e, d, pick) => {
    e.preventDefault();
    const h = d.deviceList.find((q) => q.vendorId === 0x1209) || d.deviceList[0];
    if (h) {
      known = [{ v: h.vendorId, p: h.productId }];
      fs.writeFile(radio, JSON.stringify(known), () => {});
    }
    pick(h ? h.deviceId : '');
  });
  // "Save to file" in the service record: straight to the downloads folder, as the page says
  s.on('will-download', (e, item) => {
    const { name, ext } = path.parse(path.basename(item.getFilename()));
    if (ext !== '.txt' && !item.getURL().startsWith('blob:')) return e.preventDefault();
    let f,
      n = 0;
    do f = path.join(app.getPath('downloads'), name + (n ? ` (${n})` : '') + ext);
    while (++n < 1000 && fs.existsSync(f));
    item.setSavePath(f);
  });

  ipcMain.on('load', (e) => (e.returnValue = mine(e) ? progress.read() : null));
  ipcMain.on('save', (e, o) => (e.returnValue = mine(e) && progress.write(o)));
  ipcMain.on('quit', (e) => mine(e) && app.quit());
  ipcMain.on('full', (e) => mine(e) && win.setFullScreen(!win.isFullScreen()));

  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { label: 'Window', submenu: [{ role: 'togglefullscreen' }, { role: 'minimize' }] }]) : null);
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    fullscreen: !WINDOWED,
    backgroundColor: '#000000',
    title: app.name,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false,
      devTools: !app.isPackaged,
      autoplayPolicy: 'no-user-gesture-required', // the music starts with the menu
    },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => (win = null));
  const c = win.webContents;
  c.setWindowOpenHandler(() => ({ action: 'deny' }));
  c.on('will-navigate', (e) => e.url.split('#')[0] !== HOME && e.preventDefault());
  c.on('will-attach-webview', (e) => e.preventDefault());
  // the picture has died, the graphics driver for instance: once more, but not for ever
  let died = 0;
  c.on('render-process-gone', (e, d) => (d.reason === 'clean-exit' || Date.now() - died < 30000 ? app.quit() : ((died = Date.now()), c.reload())));
  win.loadURL(HOME + (process.env.STATIC_HASH && !app.isPackaged ? '#' + process.env.STATIC_HASH : ''));
}
app.on('second-instance', () => win && (win.isMinimized() && win.restore(), win.focus()));
app.on('window-all-closed', () => app.quit());
