// Starts the program for real, without a screen, and looks at it from outside: node test.mjs [out/Static-linux-x64/Static]
// Without a name it is `electron app`. PICS=1 puts pictures in /tmp. Only for Linux, and needs xvfb-run and Playwright.
// With no network at all: unshare -n sh -c 'ip link set lo up; node test.mjs out/Static-linux-x64/Static'
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const here = fileURLToPath(new URL('.', import.meta.url)),
  { chromium } = createRequire(import.meta.url)('playwright'),
  bin = process.argv[2] && path.resolve(process.argv[2]),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'static-desktop-')),
  data = bin ? dir + '/Static' : dir + '/data', // a finished program keeps to its own folder, inside XDG_CONFIG_HOME
  log = dir + '/net.json',
  root = process.getuid?.() === 0,
  who = root ? ['setpriv', '--reuid', '65534', '--regid', '65534', '--clear-groups'] : [], // Chrome's sandbox does not work for root, and it is to be tested too
  soft = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']; // no graphics card here
fs.mkdirSync(dir + '/Downloads');
for (const d of ['', '/Downloads']) fs.chmodSync(dir + d, 0o777);
const electron = bin || createRequire(import.meta.url)('electron'); // downloads it the first time
let bad = 0;
const ok = (n, c, x = '') => (console.log((c ? 'OK   ' : 'FAIL ') + n, x), c || bad++),
  wait = (ms) => new Promise((f) => setTimeout(f, ms));
if (bin && root) execFileSync('chmod', ['-R', 'a+rX', path.dirname(bin)]);
if (!bin) execFileSync(process.execPath, ['make.mjs'], { cwd: here, stdio: 'inherit' });
let port = 9300;
const all = [];
// not waitForFunction: that one needs eval, which the page does not allow
const until = async (g, js, ms = 120000) => {
  for (const t = Date.now(); Date.now() - t < ms; await wait(200)) if (await g.evaluate(`!!(${js})`).catch(() => false)) return true;
  return false;
};
const up = async (g) => {
  if (!(await until(g, 'window.ready'))) throw new Error('the menu did not come');
};
async function open(...more) {
  port++;
  const cmd = [...who, 'xvfb-run', '-a', '-s', '-screen 0 1280x800x24', electron, ...(bin ? [] : [here + 'app']), ...soft, `--remote-debugging-port=${port}`, ...more],
    p = spawn(cmd[0], cmd.slice(1), {
    cwd: os.tmpdir(),
    detached: true, // a group of its own, so that all of it can be stopped
    env: { ...process.env, STATIC_USERDATA: data, XDG_CONFIG_HOME: dir, HOME: dir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  all.push(p);
  p.gone = new Promise((f) => p.on('exit', (c) => f(c)));
  let b;
  for (let i = 0; i < 60 && !b; i++) b = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => wait(500));
  if (!b) throw new Error('it did not start: ' + out.slice(-1500));
  const g = b.contexts()[0].pages()[0];
  g.setDefaultTimeout(120000);
  await (await b.newBrowserCDPSession()).send('Browser.setDownloadBehavior', { behavior: 'default' }); // Playwright takes them otherwise
  await up(g);
  return { p, g, b, out: () => out };
}
try {
  let a = await open('--log-net-log=' + log);
  const g = a.g;
  ok('it starts, from its own address', (await g.evaluate('location.href')).startsWith('static://game/'), await g.evaluate('navigator.userAgent.match(/Chrome.\\d+/)[0]'));
  const s = await g.evaluate(`(async()=>{const no=async(f)=>{try{await f();return false}catch{return true}};return {
    node: typeof require+typeof process+typeof module, desktop: Object.keys(window.desktop).join(), secure: isSecureContext, hid: !!navigator.hid, pads: !!navigator.getGamepads, gl: !!document.createElement('canvas').getContext('webgl2'),
    web: await no(()=>fetch('https://example.com/')), img: await new Promise(f=>{const i=new Image();i.onload=()=>f(false);i.onerror=()=>f(true);i.src='https://example.com/a.png'}), file: await no(()=>fetch('file:///etc/passwd')),
    pop: window.open('https://example.com/')===null, geo: await new Promise(f=>navigator.geolocation.getCurrentPosition(()=>f(false),e=>f(e.code===1))), cam: await no(()=>navigator.mediaDevices.getUserMedia({audio:true})),
    size: [innerWidth,innerHeight,screen.width,screen.height].join()}})()`);
  ok('no Node in the page, and only two things from the program', s.node === 'undefinedundefinedundefined' && s.desktop === 'quit,full', s.node + ' ' + s.desktop);
  ok('nothing from the network, no files, no windows, no microphone, no place', s.web && s.img && s.file && s.pop && s.geo && s.cam, JSON.stringify(s));
  ok('the radio can be asked for in both ways', s.hid && s.pads && s.secure);
  ok('it fills the screen', s.size.split(',').slice(0, 2).every((v, i) => Math.abs(v - [1280, 800][i]) < 2), s.size);
  await wait(1500);
  ok('the music of the menu plays by itself', await until(g, 'G.tune.on&&G.tune.src', 20000));
  ok('it keeps the screen awake', await g.evaluate("navigator.wakeLock.request('screen').then(l=>(l.release(),true),e=>e.message)") === true);
  if (process.env.PICS) await g.screenshot({ path: '/tmp/desktop-menu.png' });
  // it flies
  await g.evaluate("ui.brief('free');document.querySelector('#b-start').click();0");
  await until(g, "G.state==='fly'");
  await g.keyboard.down('KeyW');
  await until(g, 'G.t>2');
  await g.keyboard.up('KeyW');
  const y = await g.evaluate('[G.state,G.q.p[1]-G.world.height(G.q.p[0],G.q.p[2]),G.t]');
  ok('and flies', y[0] === 'fly' && y[1] > 1 && y[2] > 1, y.join(' '));
  if (process.env.PICS) await g.screenshot({ path: '/tmp/desktop-fly.png' });
  // progress, in the file
  await g.evaluate("G.toMenu();G.camp.mem.d.done.tur={n:1,t:123};G.camp.mem.save();G.career.r.xp=777;G.career.save();0");
  const f = data + '/progress.json',
    saved = () => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).saved : {}),
    since = Date.now();
  while (Date.now() - since < 15000 && !Object.values(saved()).some((v) => /777/.test(v))) await wait(200); // it looks every other second, and this machine is slow
  ok('the progress is in the file', Object.values(saved()).some((v) => /777/.test(v)), `${f.replace(dir, '')} after ${((Date.now() - since) / 1000).toFixed(1)} s`);
  const txt = await g.evaluate('G.career.pack()');
  await g.evaluate("ui.show('service');document.querySelector('#sv-out').click();0");
  await wait(1500);
  // the last change is made right before it quits
  await g.evaluate("G.career.r.xp=888;G.career.save();ui.show('menu');0");
  await g.evaluate("document.querySelector('#m-quit').click();0").catch(() => {});
  const code = await Promise.race([a.p.gone, wait(8000).then(() => 'still there')]);
  ok('Quit in the menu closes it cleanly', code === 0, code);
  ok('with the last change', Object.values(saved()).some((v) => /888/.test(v)));
  const down = fs.readdirSync(dir, { recursive: true }).filter((n) => /service-record.*\.txt$/.test(n));
  ok('"Save to file" is in the downloads folder', down.length === 1 && fs.readFileSync(path.join(dir, down[0]), 'utf8').trim() === txt.trim(), down.join());
  // nothing was looked up or connected to
  const net = fs.readFileSync(log, 'utf8'),
    hosts = [...new Set([...net.matchAll(/"(?:host|url|address)":"([^"]+)"/g)].map((m) => m[1]))].filter((h) => !/^(static|data|blob|file|devtools|chrome)/.test(h) && !/127\.0\.0\.1|localhost|^\[?::1/.test(h));
  ok('no address outside was asked for', !hosts.length, hosts.slice(0, 6).join(' '));

  // a torn file, and an empty browser: the one before is used
  fs.rmSync(data + '/Local Storage', { recursive: true, force: true });
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').slice(0, 200));
  a = await open();
  ok('a torn file: the one before it is used', (await a.g.evaluate('G.career.r.xp')) >= 777, await a.g.evaluate('G.career.r.xp'));
  // a file from the browser version
  await a.g.evaluate(`G.career.wipe();ui.show('service');G.pages.offer(${JSON.stringify(txt)});0`);
  await Promise.all([a.g.waitForEvent('load', { timeout: 60000 }), a.g.evaluate("document.querySelector('#s-yes').click();0")]);
  await up(a.g);
  ok('a service record from the browser is taken in', (await a.g.evaluate('[G.career.r.xp,G.camp.mem.d.done.tur.t].join()')) === '777,123', await a.g.evaluate('[G.career.r.xp,G.camp.mem.d.done.tur?.t].join()'));
  // closed from outside, as with the cross in the corner
  await a.g.evaluate('G.career.r.xp=999;G.career.save();0');
  await a.g.close().catch(() => {});
  const c2 = await Promise.race([a.p.gone, wait(8000).then(() => 'still there')]);
  ok('closing the window ends the program, with the last change', c2 === 0 && Object.values(saved()).some((v) => /999/.test(v)), c2);
} catch (e) {
  ok('no faults on the way', false, e.stack);
} finally {
  for (const p of all)
    try {
      process.kill(-p.pid, 'SIGKILL');
    } catch {}
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(bad ? `FAIL: ${bad}` : 'OK: all');
process.exit(bad ? 1 : 0);
