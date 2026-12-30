// The finished opening film in real Chrome: a small one with sound is made here, and the built page is opened from the disk and from a server
// that sends ranges as GitHub Pages does. node test/openingfile.mjs [disk] [server] [missing] [sticks] [field]      all of them without a word
//   disk     seen to its end with the mouse and the keys: it plays, has sound, follows the volume, stands still in the pause, leaves nothing
//   server   10 Mbit/s: nothing of it is fetched before the page is whole, and a mission lets go of it. Then it plays, and is not silent
//   missing  a film is named, but does not lie there: the opening made in the game
//   sticks   nothing but a radio since the page was opened. Chrome then allows no sound: the opening made in the game, left with the sticks
//   field    the picture behind the menus (field.js) is gone while it plays, no shader is built in it, and out of the pause the menu is there at once
// Every case of what may go wrong, with a pretend video: openingcases.mjs
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { serve } from './filmserver.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'),
  ROOT = path.resolve(new URL('..', import.meta.url).pathname),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'opening-')),
  LEN = 5,
  only = process.argv.slice(2);
let bad = 0;
const ok = (n, c, x = '') => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + n, c ? '' : JSON.stringify(x))),
  sleep = (ms) => new Promise((f) => setTimeout(f, ms));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `testsrc2=s=480x202:r=24:d=${LEN}`, '-f', 'lavfi', '-i', `sine=f=440:d=${LEN}`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-b:v', '3M', '-minrate', '3M', '-maxrate', '3M', '-bufsize', '1M', '-c:a', 'aac', '-movflags', '+faststart', tmp + '/opening.mp4']);
const film = fs.readFileSync(tmp + '/opening.mp4');
fs.writeFileSync(tmp + '/opening.json', JSON.stringify({ file: 'opening.mp4', branch: 'media/opening', size: film.length, sha256: createHash('sha256').update(film).digest('hex'), sec: LEN }));
execFileSync('node', ['build.mjs'], { cwd: ROOT, env: { ...process.env, OUT: tmp + '/site', OPENING: tmp + '/opening.json' } });
const page = fs.readdirSync(tmp + '/site').find((f) => f.endsWith('.html'));
fs.mkdirSync(tmp + '/bare');
fs.copyFileSync(tmp + '/site/' + page, tmp + '/bare/index.html');
fs.renameSync(tmp + '/site/' + page, tmp + '/site/index.html');
fs.copyFileSync(tmp + '/opening.mp4', tmp + '/site/opening.mp4');
// without the flag that lets everything sound, as on the player's machine
const open = async (url, init, wait = true) => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    g = await b.newPage({ viewport: { width: 480, height: 300 } });
  g.setDefaultTimeout(100000);
  g.said = [];
  g.on('pageerror', (e) => ok('no errors in the page', false, e.stack));
  g.on('console', (m) => g.said.push(m.text()));
  await g.addInitScript("window.ALL=[];const mk=document.createElement;document.createElement=function(n){const e=mk.apply(this,arguments);if(n==='video')ALL.push(e);return e};window.film=()=>document.querySelector('#h-film video');window.old=()=>!film()&&!!(G.story&&G.story.film&&G.story.film.scenes.length>3)");
  if (init) await g.addInitScript(init);
  await g.goto(url);
  if (wait) await g.waitForFunction('window.ready');
  return g;
};
const now = (g) => g.evaluate("(()=>{const v=film();return{t:v.currentTime,vol:v.volume,muted:v.muted,paused:v.paused,bytes:v.webkitAudioDecodedByteCount,frames:v.getVideoPlaybackQuality().totalVideoFrames,state:G.state}})()"),
  begin = async (g) => (await g.click('#c-go'), await g.click('#b-start'), await g.waitForFunction('G.story&&G.story.film&&G.story.film.s'));
const PARTS = {
  async field() {
    const g = await open('file://' + tmp + '/site/index.html'),
      light = "(()=>{const c=G.r.domElement,k=document.createElement('canvas');k.width=48;k.height=30;const x=k.getContext('2d');x.drawImage(c,0,0,48,30);const d=x.getImageData(0,0,48,30).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i];return s/1440})()";
    await g.waitForFunction('ALL[0]&&ALL[0].readyState===4');
    await g.evaluate(`window.N={field:0,step:0,world:0,late:0};{const f=G.field,d=f.draw.bind(f),q=G.quiet,b=q.step.bind(q),p=G.post,r=p.render.bind(p);f.draw=(...a)=>{film()&&N.field++;d(...a);N.after??=${light}};q.step=u=>{film()&&N.step++;b(u)};p.render=(...a)=>{film()&&film().currentTime>.3&&N.world++;r(...a)}};0`);
    await begin(g);
    await g.waitForFunction('film()&&film().currentTime>0.4');
    const a = await g.evaluate('({n:G.r.info.programs.length,gone:!G.field.scene&&!G.field.A,quiet:G.quiet.done&&!G.quiet.job})');
    await sleep(1500);
    const b = await g.evaluate('({n:G.r.info.programs.length,...N})');
    ok('field: under the film nothing of it is there, nothing is drawn and no shader is built', a.gone && a.quiet && b.n === a.n && !b.field && !b.step && !b.world, [a, b]);
    await g.keyboard.press('Escape');
    await g.waitForFunction("G.state==='pause'");
    await g.evaluate('N.after=undefined;0');
    await g.click('#p-quit');
    await g.waitForFunction('N.after!==undefined');
    const c = await g.evaluate("({light:N.after,state:G.state,film:!!film(),scene:!!G.field.scene})");
    ok('field: out of the film to the menu, and its first picture is whole', c.light > 12 && c.state === 'menu' && !c.film && c.scene, c);
    return g;
  },
  async disk() {
    const g = await open('file://' + tmp + '/site/index.html');
    await g.waitForFunction('ALL[0]&&ALL[0].readyState===4');
    await begin(g);
    await g.waitForFunction('film()&&film().currentTime>0.6');
    const a = await now(g);
    ok('disk: it plays, with sound', a.frames > 5 && a.bytes > 1000 && !a.muted && a.vol > 0.3, a);
    ok('disk: nothing but the way to skip it stands on the screen', (await g.evaluate("document.querySelector('#h-film').innerText.trim()")) === 'Enter: skip');
    await g.keyboard.press('Escape');
    await g.waitForFunction("G.state==='pause'");
    const b = await now(g);
    await sleep(700);
    const c = await now(g);
    ok('disk: Escape holds both', b.paused && c.t === b.t, [b, c]);
    await g.evaluate('G.snd.setVol(G.snd.vol/2);0');
    await g.click('#p-resume');
    await g.waitForFunction(`film()&&film().currentTime>${c.t + 0.3}`);
    const d = await now(g);
    ok('disk: it goes on, and the volume follows the setting', !d.paused && Math.abs(d.vol - a.vol / 2) < 0.01, [a, d]);
    await g.waitForFunction('!film()&&G.story&&!G.story.film');
    const e = await g.evaluate("({s:G.camp.mem.d.facts.film,box:!!document.querySelector('#h-film'),src:ALL.map(v=>v.getAttribute('src')),state:G.state,ride:!!G.ops.launch.ride||G.ops.launch.t<9,view:!!G.story.view,said:G.story.log.filter(l=>l[2]==='picture').length})");
    ok('disk: then the mission, and nothing is left of the film', e.s === 1 && !e.box && e.src.every((s) => !s) && e.state === 'fly', e);
    return g;
  },
  async server() {
    const s = await serve(tmp + '/site', { rate: 10 }),
      g = await open(s.url);
    const whole = await g.evaluate("new Promise(f=>{const l=()=>f(performance.getEntriesByType('navigation')[0].responseEnd);document.readyState==='complete'?l():addEventListener('load',l)})");
    await g.waitForFunction('ALL[0]');
    const asked = await g.evaluate("performance.getEntriesByType('resource').filter(e=>/mp4/.test(e.name)).map(e=>e.startTime)");
    const [html, mp4] = [s.log.find((l) => l.url === '/'), s.log.find((l) => /mp4/.test(l.url))];
    ok('server: the page is whole before anything of the film is asked for', !html.open && (!mp4 || mp4.t - html.t > whole), [whole, asked, s.log]);
    // Free flight lets go of it
    await g.evaluate("G.start('free','five');0");
    ok('server: a mission lets go of it', await g.evaluate("ALL.every(v=>!v.getAttribute('src'))"));
    await sleep(300);
    ok('server: and of the line', s.log.every((l) => !l.open), s.log);
    await g.evaluate('G.toMenu();0');
    await g.waitForFunction('ALL[1]&&ALL[1].readyState===4');
    ok('server: it is sent in ranges', s.log.some((l) => l.status === 206), s.log);
    await begin(g);
    await g.waitForFunction('film()&&film().currentTime>0.3');
    // what comes out of it, without touching where it goes
    const loud = await g.evaluate("(async()=>{const X=new AudioContext(),a=X.createAnalyser(),d=new Float32Array(2048);X.createMediaStreamSource(film().captureStream()).connect(a);let m=0;for(let i=0;i<20;i++){await new Promise(f=>setTimeout(f,60));a.getFloatTimeDomainData(d);for(const v of d)m=Math.max(m,Math.abs(v))}X.close();return m})()");
    ok('server: it is not silent', loud > 0.01, loud);
    await g.keyboard.press('Enter');
    await g.waitForFunction('G.story&&!G.story.film');
    ok('server: a key leaves it', await g.evaluate("!film()&&G.camp.mem.d.facts.film===1&&!!G.story.view"));
    s.server.closeAllConnections();
    s.server.close();
    return g;
  },
  async missing() {
    const s = await serve(tmp + '/bare');
    for (const [n, url] of [['from a server', s.url], ['from the disk', 'file://' + tmp + '/bare/index.html']]) {
      const g = await open(url);
      await g.waitForFunction('ALL[0]&&ALL[0].error');
      await begin(g);
      ok(`missing, ${n}: the opening made in the game`, await g.evaluate('old()'));
      await g.keyboard.press('Enter');
      await g.waitForFunction('G.story&&!G.story.film');
      ok(`missing, ${n}: and the film is still to come`, await g.evaluate('G.camp.mem.d.facts.intro===1&&!G.camp.mem.d.facts.film'));
      await g.context().browser().close();
    }
    s.server.close();
  },
  // Nothing is asked of the page from here: evaluate() counts as a press in Chrome, and then sound is allowed
  async sticks() {
    const g = await open('file://' + tmp + '/site/index.html', `(${() => {
      const axes = [0, 0, -1, 0, 0, 0, 0, 0],
        wait = (f, ms = 60000) => new Promise((yes, no) => { const t = performance.now(), i = setInterval(() => { const v = f(); if (v || performance.now() - t > ms) clearInterval(i), v ? yes(v) : no(new Error('waited for ' + f)); }, 20); }),
        rest = (ms) => new Promise((f) => setTimeout(f, ms)),
        yes = async (f) => { axes[0] = 0; await rest(400); axes[0] = 1; await wait(f); axes[0] = 0; };
      navigator.getGamepads = () => [{ id: 'EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)', index: 0, connected: true, mapping: '', timestamp: performance.now(), axes: axes.slice(), buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 })) }];
      (async () => {
        await wait(() => window.ready && window.ALL[0] && window.ALL[0].readyState === 4);
        await yes(() => window.ui.cur === 'brief');
        await yes(() => window.G.state === 'fly');
        await wait(() => window.G.story.film && window.G.story.film.s);
        await rest(700);
        const o = { active: navigator.userActivation.hasBeenActive, old: window.old(), film: !!window.film() };
        await yes(() => window.G.story && !window.G.story.film);
        console.log('RESULT ' + JSON.stringify({ ...o, left: true, state: window.G.state }));
      })().catch((e) => console.log('RESULT ' + JSON.stringify({ error: e.message })));
    }})()`, false);
    for (let i = 0; i < 1000 && !g.said.some((l) => l.startsWith('RESULT')); i++) await sleep(100);
    const r = JSON.parse((g.said.find((l) => l.startsWith('RESULT')) || 'RESULT {}').slice(7));
    ok('sticks: started, seen and left without a key. No sound is allowed, so it is the opening made in the game', r.left && r.old && !r.film && !r.active && r.state === 'fly', [r, g.said.slice(-5)]);
    return g;
  },
};
try {
  const l = Object.keys(PARTS).filter((k) => !only.length || only.includes(k));
  await Promise.all(l.map(async (k) => {
    try {
      const g = await PARTS[k]();
      if (g) await g.context().browser().close();
    } catch (e) {
      ok(k, false, e.stack);
    }
  }));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(bad ? 1 : 0);
