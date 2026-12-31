// The shots of the promo video. The order is in cut.json, how it is put together in cut.py, the music in music.py.
//   node film.mjs scan <shot> [seconds]              flies it without a picture and tells where he is, twice a second, and what happens
//   node film.mjs look <shot> [from] [to] [stills]   stills on one sheet: out/look/<shot>.jpg
//   node film.mjs shot <cut> ...                     the pictures and the sound of a cut in cut.json. FILM=stand for the standing film. What is there already is kept
//       W=960 FPS=15 for a rough one, W=1920 FPS=30 is how it is made in the end
// A shot is flown in the build it says (b): next, ship or front. BUILDS=folder holds <b>/static.html and <b>/ (the source, for the pilots).
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(new URL(import.meta.url).pathname),
  OUT = process.env.OUT || HERE + '/out',
  STAND0 = process.env.FILM === 'stand',
  W = +(process.env.W || (STAND0 ? 1080 : 1920)),
  FPS = +(process.env.FPS || 30),
  STAND = process.env.FILM === 'stand',
  VW = STAND ? 1080 : 1920,
  VH = STAND ? 1920 : 1080,
  rd = (f) => fs.readFileSync(f, 'utf8'),
  B = JSON.parse(rd(HERE + '/builds.json')), // where the source of each build is
  [what, ...A] = process.argv.slice(2);
const plain = (t) => t.replace(/^import .*$/gm, '').replace(/^export (?!\{)/gm, '');
// the pilots of the tests, as they are: only the part that flies
const PILOT = {
  snow: (r) => { const t = rd(r + '/test/snow/pilot.mjs'); return plain(t.slice(t.indexOf('export const SKILL'), t.indexOf('export { step, st }'))) + ';window.xstep=step'; },
  blood: (r) => { const t = rd(r + '/test/blood/pilot.mjs'), p = rd(r + '/src/story/bloodplan.js'); return 'const opt={},A=[];' + plain(p) + plain(t.slice(t.indexOf('export const SKILL'), t.indexOf('export { step, st }'))) + ';window.xstep=step'; },
  wire: (r) => { const t = rd(r + '/test/tower/pilot.mjs'); return plain(t.slice(t.indexOf('export const SKILL'), t.indexOf('// ---- the four parts'))) + rd(r + '/test/wire/hands.js') + rd(r + '/test/wire/whole.js') + ';window.xstep=()=>{G.input.poll();pilotAll();G.fly(1/60)}'; },
  ship: (r) => { const c = (f) => plain(rd(r + '/' + f)); return c('test/ship/hands.mjs') + '\n' + c('src/story/shipplan.js') + '\n' + c('test/ship/pilot.mjs').replace(/if \(typeof process[\s\S]*$/, '') + ';const P=pilot(skill,seed);window.xstep=P.step'; },
  chase: (r) => 'window.chaseAcro=1;' + rd(r + '/test/chasepilot.js') + ';chasePilot(skill,seed);window.xstep=chaseStep',
  tower: (r) => { const t = rd(r + '/test/tower/pilot.mjs'); return plain(t.slice(t.indexOf('export const SKILL'), t.indexOf('export { step, st }'))) + ';window.xstep=step'; },
  night: (r) => 'window.chaseAcro=1;' + rd(r + '/test/chasepilot.js') + rd(r + '/test/nightpilot.js') + ';chasePilot(skill,seed);window.xstep=chaseStep',
  // Block 9 and the others in test/camp.py, in ACRO (test/acro.js). out/camp.json is made by camp.py
  camp: () => { const c = JSON.parse(rd(OUT + '/camp.json')), put = (t) => `{const s=document.createElement('script');s.textContent=${JSON.stringify(t)};document.head.append(s)}`; return 'delete G.input.read;' + put(c.mock) + c.js.map(put).join('') + put(c.skill + ';window.step=()=>{G.input.poll();G.fly(1/60)}') + 'if(s.sk)Object.assign(window.SK,s.sk);window.xstep=()=>go1()'; },
  train: (r) => { const t = rd(r + '/test/train.mjs'), a = t.indexOf('  const cl = (v, a, b)'); return 'delete G.input.read;G.set.mode="angle";const P={axes:[0,0,-1,0,0,0,0,0],buttons:Array(24).fill(0),ts:1};navigator.getGamepads=()=>[{id:"EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)",index:0,connected:true,mapping:"",timestamp:P.ts++,axes:P.axes.slice(),buttons:P.buttons.map((v)=>({pressed:!!v,value:v}))}];' + t.slice(a, t.indexOf('  process.on', a)) + '' + rd(r + '/test/acro.js') + ';window.xstep=()=>{const S=G.story;if(!G.q.dead)G.ops.launch.hold?(P.axes=[0,0,.1,0,0,0,0,0]):fly(S,s.who||"B");G.input.poll();G.fly(1/60)}'; },
  front: (r) => 'delete G.input.read;window.PI={miss:.25,late:.12};' + rd(r + '/test/frontpilot.js') + ';window.xstep=()=>{pilot();G.input.poll();G.fly(1/60)}',
  bus: (r) => 'delete G.input.read;' + rd(r + '/test/buspilot.js') + ';const P=busPilot(skill,seed);navigator.getGamepads=()=>[{id:"EdgeTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)",index:0,connected:true,mapping:"",timestamp:simClock.now,axes:P.P.axes,buttons:[]}];P.fresh();window.xstep=()=>{P.fly(G.story);G.input.poll();G.fly(1/60)}',
};
// no letters of a real language on what belongs to the enemy: such signs are left blank in the film
const AUDIO = `for(const k of ['fillText','strokeText']){const f=CanvasRenderingContext2D.prototype[k];CanvasRenderingContext2D.prototype[k]=function(s,...a){if(!/[\\u0400-\\u04FF]/.test(s))return f.call(this,s,...a)}}window.LEN=40;{const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c}};`;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const shots = rd(HERE + '/shots.js');
async function open(name, w, more = {}) {
  const key = (shots.match(new RegExp(`^    ${name}: \\{.*?b: '(\\w+)'`, 'm')) || [0, 'next'])[1],
    r = B[key],
    g = await (await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: w / VW })).newPage();
  g.setDefaultTimeout(900000);
  g.on('pageerror', (e) => console.log('ERR', e.message, (e.stack || '').slice(0, 400)));
  g.on('console', (m) => /^BOW/.test(m.text()) && console.log(m.text()));
  await g.addInitScript(rd(B.next + '/test/sim/clock.js') + ';simSeed(5);' + AUDIO);
  await g.addInitScript(`localStorage.setItem('frontlinje.set',JSON.stringify({look:4,feel:2,cam:1,quality:'${process.env.QUALITY || 'high'}'}));localStorage.setItem('frontlinje.camp',JSON.stringify({open:true,done:{},facts:{intro:1}}))`);
  await g.goto('file://' + r + '/dist/static.html#test');
  await g.waitForFunction('window.ready');
  await g.evaluate('simWatch(G);0');
  // only what is in the goggles: no page, no messages, no marks
  await g.addStyleTag({ content: 'body > *:not(#gl){visibility:hidden!important} body > * *{visibility:hidden!important}' });
  if (W < 1200) await g.evaluate('G.post.rt.samples=0;G.post.rt.dispose();0');
  await g.evaluate(rd(HERE + '/rig.js') + ';0');
  await g.evaluate(shots + ';0');
  await g.evaluate(([n, m]) => Object.assign(SHOTS[n], m), [name, more]);
  const p = await g.evaluate((n) => SHOTS[n] && { p: SHOTS[n].pilot }, name);
  if (!p) throw new Error('no shot ' + name);
  if (p.p) await g.evaluate(`window.loadPilot=(s)=>{const skill=s.skill||'clean',seed=s.seed||1;${PILOT[p.p](r)};if(s.v&&typeof SKILL!=='undefined')SKILL[skill].v=s.v}; 0`);
  return g;
}
const settle = async (g) => { for (let i = 0; i < 3; i++) await g.screenshot({ type: 'jpeg' }); };
if (what === 'scan') {
  await Promise.all(A.filter((a) => !/^[\d.]+$/.test(a)).map(async (name) => {
    const [n, seed, v] = name.split(':'), g = await open(n, 192, { ...(seed && { seed: +seed }), ...(v && { v: +v }) }), l = [];
    l.push(await g.evaluate((n) => RIG.begin(SHOTS[n]), n));
    const len = +(A.find((a) => /^[\d.]+$/.test(a)) || (await g.evaluate((n) => SHOTS[n].len, n)));
    l.push(...(await g.evaluate(async (k) => { const o = []; let was = ''; for (let i = 1; i <= k * 30; i++) { await RIG.next(false, false); const S = G.story || {}, now = [G.lost && 'LOST', G.obsOn && 'OBSERVER', S.landed && 'LANDED', G.threats.air.lock && 'LOCK', G.threats.air.m && 'MISSILE'].filter(Boolean).join('+'); if (now !== was) o.push('## ' + (i / 30).toFixed(2) + ' ' + ((was = now) || 'free')); if (i % 30 === 0) o.push(RIG.info()); } return o; }, len)));
    console.log('== ' + name + '\n' + l.filter((x) => !process.env.EV || /^##/.test(x)).map((x) => x.replace(/ alt/, '').replace(/ p /, ' ')).join(' / ') + '\n' + (await g.evaluate('G.story&&G.story.log?G.story.log.slice(-14).map(l=>l.join(" ")).join(" | "):""')));
    await g.close();
  }));
} else if (what === 'look') {
  const [nm, from = 0, to = 0, n = 12] = A, [name, seed] = nm.split(':'),
    g = await open(name, STAND ? 360 : 640, seed ? { seed: +seed } : {}),
    D = OUT + '/look/' + name + '/';
  fs.rmSync(D, { recursive: true, force: true });
  fs.mkdirSync(D, { recursive: true });
  await g.evaluate((n) => RIG.begin(SHOTS[n]), name);
  await settle(g);
  const end = +to || (await g.evaluate((n) => SHOTS[n].len, name));
  let f = 0;
  for (let i = 0; i < +n; i++) {
    const k = Math.round((+from + ((end - from) * i) / (n - 1 || 1)) * 30);
    const r = await g.evaluate(async (m) => { for (let i = 0; i < m; i++) await RIG.next(i >= m - 3, false); if (!m) RIG.draw(1 / 60); return RIG.info(); }, k - f);
    f = k;
    await g.screenshot({ path: `${D}${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 90 });
    console.log(i, r);
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', D + '%02d.jpg', '-vf', `scale=${STAND ? 240 : 480}:-2,tile=${STAND ? 8 : 4}x${Math.ceil(n / (STAND ? 8 : 4))}`, '-frames:v', '1', `${OUT}/look/${name}.jpg`]);
} else if (what === 'walk') {
  // a whole part flown by its pilot: a still every so often with the second on it, and what happened. walk <shot>[:seed] [every] [from] [to]
  const [nm, every = 1, from = 0, to = 0] = A, [name, seed] = nm.split(':'), g = await open(name, 320, seed ? { seed: +seed } : {}), tag = name + (seed || ''), D = OUT + '/walk/' + tag + '/';
  fs.rmSync(D, { recursive: true, force: true });
  fs.mkdirSync(D, { recursive: true });
  await g.evaluate((n) => RIG.begin(SHOTS[n]), name);
  await settle(g);
  const end = +to || (await g.evaluate((n) => SHOTS[n].len, name)), step = Math.round(every * 30), say = [];
  let f = 0, i = 0, beat = '';
  for (let k = Math.round(from * 30); k <= end * 30; k += step, i++) {
    const r = await g.evaluate(async (m) => { for (let i = 0; i < m; i++) await RIG.next(i >= m - 3, false); if (!m) RIG.draw(1 / 60); return [RIG.info(), G.story ? G.story.log.splice(0).map((l) => l.join(' ')).join(' | ') : '', G.story && !!G.story.over]; }, k - f);
    f = k;
    await g.screenshot({ path: `${D}${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 85 });
    say.push((k / 30).toFixed(1) + '  ' + r[0] + (r[1] ? '  ## ' + r[1] : ''));
    fs.writeFileSync(`${OUT}/walk/${tag}.txt`, say.join('\n'));
    if (/FAILED/.test(r[0]) || r[2] || (await g.evaluate((n) => SHOTS[n].only && G.story.beat.id !== SHOTS[n].beat, name))) break;
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', D + '%03d.jpg', '-vf', `drawtext=text='%{eif\\:n*${every}+${from}\\:d}':fontsize=26:fontcolor=yellow:x=6:y=h-32:box=1:boxcolor=black@.6,tile=8x${Math.ceil(i / 8) || 1}`, '-frames:v', '1', `${OUT}/walk/${tag}.jpg`]);
  console.log(tag, i, 'stills');
} else if (what === 'shot') {
  const film = JSON.parse(rd(HERE + '/' + (process.env.CUT || 'cut.json')))[STAND ? 'stand' : 'lie'];
  // one page flies a shot once and gives both the pictures and the sound of the cut
  const one = async (id) => {
    const c = film.find((c) => c.id === id);
    if (!c) throw new Error('no cut ' + id);
    const D = `${OUT}/${STAND ? 'stand' : 'lie'}_${W}_${FPS}/${id}/`;
    if (fs.existsSync(D + 'done') && rd(D + 'done') === JSON.stringify(c)) return console.log(id, 'is made');
    fs.rmSync(D, { recursive: true, force: true });
    fs.mkdirSync(D, { recursive: true });
    const T0 = Date.now(), g = await open(c.shot, W, c.set || {}), a = Math.round(c.from * 30), n = Math.round(c.len * 30), ev = 30 / FPS;
    await g.evaluate(([n, l, b, r]) => { RIG.link = l; RIG.burst = b; RIG.raw = r; RIG.begin(SHOTS[n]); }, [c.shot, c.link && c.link.map(([t, q]) => [t + c.from, q]), (c.burst || []).map(([t, l, q]) => [t + c.from, l, q]), c.raw]);
    await settle(g);
    // the sound begins two seconds before, so that motors and echoes are there
    const s0 = Math.max(0, a - 60);
    await g.evaluate(async (n) => { for (let i = 0; i < n; i++) await RIG.next(false, false); RIG.sound(); }, s0);
    for (let i = s0; i < a + n; i++) {
      const k = i - a, need = k >= 0 && k % ev === 0;
      await g.evaluate((d) => RIG.next(d, true), need || (k < 0 && k > -5));
      if (need) await g.screenshot({ path: `${D}${String(k / ev).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 });
    }
    fs.writeFileSync(D + 'sound.f32', Buffer.from(await g.evaluate('RIG.wav()'), 'base64').subarray(Math.round(((a - s0) / 30) * 48000) * 8));
    fs.writeFileSync(D + 'done', JSON.stringify(c));
    console.log(id, c.shot, n / ev, 'pictures', ((Date.now() - T0) / 1000).toFixed(0), 's', await g.evaluate('RIG.info()'));
    await g.close();
  };
  const todo = A.length ? A : film.filter((c) => c.shot).map((c) => c.id);
  await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length) await one(todo.shift()); }));
}
await b.close();
