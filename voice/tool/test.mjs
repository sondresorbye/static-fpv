// node voice/tool/test.mjs      Tests the voice tool against mock.mjs. Never contacts ElevenLabs, never reads a real key, costs nothing.
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mock, pitch } from './mock.mjs';
import { decode, speech } from './audio.mjs';
const TOOL = fileURLToPath(new URL('./generate.mjs', import.meta.url)),
  ROOT = path.resolve(path.dirname(TOOL), '../..'),
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'voicetest-')),
  FAKE = 'sk_' + 'fa4e'.repeat(12); // looks like a key, is not one
let bad = 0,
  n = 0,
  M;
const ok = (name, c, x = '') => {
  n++;
  if (!c) bad++;
  console.log((c ? 'OK    ' : 'FAIL  ') + name + (c ? '' : '\n' + x));
};
const outputs = [];
function run(args, env = {}, kill) {
  return new Promise((done) => {
    const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy|ELEVENLABS|VOICE_/i.test(k))),
      p = spawn(process.execPath, [TOOL, ...args], { cwd: ROOT, env: { ...clean, ELEVENLABS_API_KEY: FAKE, ...(M && { ELEVENLABS_MOCK: M.url }), VOICE_WORK: dir, VOICE_TIMEOUT: '1500', ...env } });
    let out = '';
    const add = (d) => ((out += d), kill?.(out, p));
    p.stdout.on('data', add);
    p.stderr.on('data', add);
    p.on('close', (code) => (outputs.push(out), done({ code, out })));
  });
}
let dir, i = 0;
const fresh = async (o = {}) => {
  M?.close();
  M = Object.assign(await mock(), { tier: 'starter', limit: 30000 }, o);
  dir = path.join(TMP, 'w' + ++i);
};
const D = ['--set', 'default'],
  book = () => fs.readFileSync(path.join(dir, 'log/ledger.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)),
  files = (d) => (fs.existsSync(path.join(dir, d)) ? fs.readdirSync(path.join(dir, d)).sort() : []),
  posts = () => M.seen.filter((s) => s.method === 'POST').length;
// is this clip only the tone of this line, and all of it?
function pure(file, say) {
  const x = decode(file),
    s = speech(x),
    y = x.slice(Math.round(s.from * 48000), Math.round(s.to * 48000));
  // 40 ms at a time, the loudest of the 60 pitches must be the right one
  let wrong = 0, all = 0;
  const want = pitch(say);
  for (let a = 0; a + 1920 < y.length; a += 1920) {
    const z = y.subarray(a, a + 1920), E = z.reduce((t, v) => t + v * v, 0) / z.length;
    if (E < 0.0004) continue;
    const Q = (f) => { let c = 0, d = 0; for (let k = 0; k < z.length; k++) (c += z[k] * Math.cos((2 * Math.PI * f * k) / 48000)), (d += z[k] * Math.sin((2 * Math.PI * f * k) / 48000)); return c * c + d * d; };
    let best = 0, bf = 0;
    for (let j = 0; j < 60; j++) { const q = Q(400 + j * 40); if (q > best) (best = q), (bf = 400 + j * 40); }
    all++;
    if (Math.abs(bf - want) > 40) wrong++;
  }
  const letters = say.replace(/[ .,]/g, '').length * 0.068;
  return all > 1 && wrong === 0 && Math.abs(s.to - s.from - (letters + (say.slice(0, -1).match(/ /g) || []).length * 0.045 + (say.slice(0, -1).match(/[.,]/g) || []).length * 0.12)) < 0.12;
}
const COUNT = { 'down.n2': 'Two down.', 'down.n3': 'Three down.', 'down.n4': 'Four down.', 'down.n5': 'Five down.', 'down.n6': 'Six down.', 'down.n7': 'Seven down.', 'down.n8': 'Eight down.' },
  allPure = () => Object.entries(COUNT).filter(([id, s]) => !fs.existsSync(path.join(dir, 'out', id + '.mp3')) || !pure(path.join(dir, 'out', id + '.mp3'), s)).map((x) => x[0]);

// ---- options ----
await fresh();
let r = await run([]);
ok('without --go nothing is sent', r.code === 0 && !M.seen.length && /To make: \d{3,4} lines/.test(r.out), r.out);
for (const a of [['--go', '--max'], ['--go', '--max', 'abc'], ['--go', '--max=-1'], ['--go', '--max', '99999999'], ['--go', '--max', '1e4'], ['--go', '--max', '--post'], ['--go', '--onyl', 'Odell'], ['--go', '--only'], ['--go', '--only='], ['--Go'], ['--go=yes'], ['go'], ['--go', 'sample'], ['--go', '--only', 'Odel'], ['--go', '--only', 'Kemp,ll.pictur'], ['--go', '--takes', '9'], ['--go', '--at-once', '0'], ['--go', '--voice', 'Odell'], ['--go', '--voice', 'Odel=abcdefghijk'], ['--go', '--set', 'nope'], ['--go', '--go'], ['--go', '--post'], ['check', '--go'], ['sample', '--go', '--only', 'Odell'], ['--pick', 'll.picture=2'], ['--pick', 'll.picture']]) {
  r = await run(a);
  ok('stops: ' + a.join(' '), r.code === 1 && !M.seen.length && !/ at .*\.mjs:\d/.test(r.out), r.out);
}
r = await run([...D, '--go', '--max=100', '--only', 'Odell']);
ok('--max=100 is a limit', r.code === 1 && /over the limit of 100/.test(r.out) && !M.seen.length, r.out);
r = await run([...D, '--go']);
ok('everything at once is over the usual limit for one run', r.code === 1 && /over the limit of 5,000/.test(r.out) && !M.seen.length, r.out);

// ---- groups cut apart ----
await fresh();
r = await run([...D, '--go', '--only', 'down.n*']);
ok('seven short lines in one request', r.code === 0 && posts() === 1 && files('out').length === 7, r.out);
ok('each clip has its own line and no other', !allPure().length, allPure().join());
const q = M.seen.find((s) => s.method === 'POST'),
  b = JSON.parse(q.body);
ok('the request', q.url.endsWith('?output_format=mp3_44100_128') && b.model_id === 'eleven_v4' && b.text.startsWith('[calm] Two down.\n\nThree') && Object.keys(b.voice_settings).join() === 'stability,similarity_boost' && b.seed >= 0 && b.seed < 2 ** 32, q.url + q.body);
let L = book();
ok('the book has a row before and a row after', L.length === 2 && L[0].sent === b.text.length && L[1].billed === b.text.length && L[0].r === L[1].r, JSON.stringify(L));
r = await run([...D, '--go', '--only', 'down.n*']);
ok('a second run pays for nothing', r.code === 0 && posts() === 1, r.out);
fs.rmSync(path.join(dir, 'out'), { recursive: true });
r = await run([...D, '--post', '--only', 'down.n*']);
ok('--post makes the clips again for free', posts() === 1 && !allPure().length, r.out);
fs.rmSync(path.join(dir, 'log/manifest.json'));
r = await run([...D, '--go', '--only', 'down.n*']);
ok('a lost manifest is rebuilt from raw/', posts() === 1 && !allPure().length, r.out);
fs.rmSync(path.join(dir, 'raw'), { recursive: true });
r = await run([...D, '--go', '--only', 'down.n*']);
ok('raw/ is lost: the finished clips count', r.code === 0 && posts() === 1, r.out);
fs.rmSync(path.join(dir, 'out'), { recursive: true });
r = await run([...D, '--go', '--only', 'down.n*']);
ok('raw/ and the clips are lost: held back, not paid for again', posts() === 1 && /Held back, 7/.test(r.out), r.out);

await fresh({ next: [{ alignment: null }] });
r = await run([...D, '--go', '--only', 'down.n*']);
ok('no times from the service: cut at the pauses', r.code === 0 && !allPure().length, r.out + allPure());
await fresh({ next: [{ alignment: { characters: [...'nonsense'], character_start_times_seconds: Array(8).fill(0), character_end_times_seconds: Array(8).fill(0) } }] });
r = await run([...D, '--go', '--only', 'down.n*']);
ok('nonsense times: cut at the pauses', r.code === 0 && !allPure().length, r.out + allPure());
await fresh({ always: { alignment: null, gap: 0.045, stop: 0.045 } });
r = await run([...D, '--go', '--only', 'down.n*']);
ok('cannot be cut: paid once, held back, not made again by itself', r.code === 2 && posts() === 1 && !files('out').length, r.out);
r = await run([...D, '--go', '--only', 'down.n*']);
ok('and still not the next time', posts() === 1 && /could not tell 7 lines apart/.test(r.out), r.out);
M.always = null;
r = await run([...D, '--go', '--again', '--only', 'down.n*']);
ok('--again makes them one by one', r.code === 0 && posts() === 8 && !allPure().length, r.out);
r = await run([...D, '--go', '--again', '--only', 'down.n*']);
ok('--again does not touch what is good', posts() === 8, r.out);
await fresh({ always: { alignment: null, gap: 0.045, stop: 0.045 } });
r = await run([...D, '--go', '--at-once', '1', '--only', 'down.*,hit.*,miss.*,off.*']);
ok('two groups that cannot be cut stop the run', posts() === 2 && /Stopped: two recordings/.test(r.out), r.out);

// ---- our count and the account ----
await fresh();
r = await run([...D, '--go', '--only', 'll.picture']);
ok('the account agrees', r.code === 0 && /The account says the same/.test(r.out), r.out);
await fresh({ late: true });
r = await run([...D, '--go', '--only', 'll.picture']);
ok('the account is late: said calmly', r.code === 0 && /The account shows 0 of them so far\. That is normal/.test(r.out) && !/THE ACCOUNT/.test(r.out), r.out);
await fresh({ always: { cost: 400 } });
r = await run([...D, '--go', '--only', 'll.picture']);
ok('the account agrees with what the answer said it cost', /used 400 characters/.test(r.out) && /The account says the same: 400/.test(r.out), r.out);
await fresh({ always: { cost: 400, silent: true } });
r = await run([...D, '--go', '--only', 'll.picture']);
ok('the account took more than we count: a warning', /THE ACCOUNT SAYS MORE: 400/.test(r.out), r.out);

// ---- voices, takes, picks ----
await fresh();
const other = 'nPczCjzI2devNBz1zQrb';
r = await run([...D, '--voice', 'Kemp=' + other]);
const kemp = +(r.out.match(/^Kemp +\S+ +(\d+)/m) || [])[1]; // he gets more lines as missions come
ok('--voice is only for that speaker', kemp >= 2 && new RegExp(`To make: ${kemp} lines`).test(r.out) && !/^Odell /m.test(r.out), r.out);
r = await run([...D, '--go', '--voice', 'Kemp=' + other, '--takes', '3']);
ok('--voice with --takes gives three files a line', r.code === 0 && files('auditions').length === kemp * 3 && posts() === kemp * 3, r.out + files('auditions'));
r = await run([...D, '--go', '--takes', '2', '--only', 'll.picture']);
ok('--takes', files('takes').length === 2 && posts() === kemp * 3 + 2, r.out);
r = await run([...D, '--pick', 'll.picture=2']);
ok('--pick alone cuts the clip, for free', r.code === 0 && files('out').join() === 'll.picture.mp3' && posts() === kemp * 3 + 2, r.out);

// ---- the service says no ----
const no = (code, status, message, head) => ({ res }) => (res.writeHead(code, { 'content-type': 'application/json', ...head }), res.end(JSON.stringify({ detail: { status, message } })));
const refused = async (name, what, test, args = ['--only', 'off.*,ll.p*,ll.t*']) => {
  await fresh(what);
  const r = await run([...D, '--go', '--at-once', '1', ...args]);
  ok(name, test(r), `posts ${posts()} code ${r.code}\n` + r.out);
  return r;
};
await refused('401 at the start: nothing is sent', { reply: (u, fail) => (fail(401, 'invalid_api_key', 'Invalid API key ' + FAKE), true) }, (r) => r.code === 1 && !posts() && M.seen.length === 1 && /key is not accepted/.test(r.out));
await refused('401 quota: stops at once, nothing counted', { always: no(401, 'quota_exceeded', 'This request exceeds your quota') }, (r) => posts() === 1 && /Stopped/.test(r.out) && /all runs: 0/.test(r.out));
await refused('402: stops at once', { always: no(402, 'payment_required', 'Pay first') }, (r) => posts() === 1 && /Stopped/.test(r.out));
await refused('429 with the quota used up: not asked again', { always: no(429, 'quota_exceeded', 'Quota is used up') }, (r) => posts() === 1 && /Stopped/.test(r.out));
await refused('422: stops at once', { always: ({ res }) => (res.writeHead(422), res.end('{"detail":[{"loc":["body","voice_settings"],"msg":"bad stability"}]}')) }, (r) => posts() === 1 && /bad stability/.test(r.out));
await refused('429, 429, then fine', { next: [no(429, 'too_many_concurrent_requests', 'Slow', { 'retry-after': '3' }), no(429, 'system_busy', 'Busy')] }, (r) => r.code === 0 && posts() === 3 && /again in 3 s/.test(r.out) && book().length === 2, ['--only', 'll.picture']);
const twice = 'Multiple voice additions/deletions for the same voice were called at the same time. Please retry shortly.';
await refused('409 already_running, a voice that is new to the account: waits and asks again', { next: [no(409, 'already_running', twice), no(409, 'already_running', twice)] }, (r) => r.code === 0 && posts() === 3 && /still getting this voice ready/.test(r.out) && !/Stopped/.test(r.out) && book().length === 2 && files('out').length === 1, ['--only', 'll.picture']);
await refused('any other 409 stops at once', { always: no(409, 'conflict', 'Something else') }, (r) => posts() === 1 && /Stopped/.test(r.out));
await refused('500 all the time: five tries, free, stops', { always: no(500, 'x', 'Oops') }, (r) => posts() === 5 && r.code === 2 && /all runs: 0/.test(r.out));
await refused('404 for one voice: the others go on', { next: [no(404, 'voice_not_found', 'Voice not found')] }, (r) => posts() === 2 && files('out').join() === 'll.pickup.mp3', ['--only', 'll.picture,ll.pickup']);
await refused('the plan has too little left', { used: 29990 }, (r) => r.code === 1 && !posts() && /has 10 left/.test(r.out));
await refused('lines cost more than counted: stops at the limit', { always: { cost: 400 } }, (r) => posts() === 2 && /cost more than we counted/.test(r.out), ['--no-group', '--max', '700', '--only', 'off.*']);

// ---- no whole answer: perhaps paid for ----
await refused('timeout: not sent again, counted as paid', { always: () => {} }, (r) => posts() === 1 && /timeout/.test(r.out) && book()[1].unsure && !/all runs: 0/.test(r.out), ['--only', 'll.picture']);
r = await run([...D, '--go', '--only', 'll.picture']);
ok('and the next run holds it back', posts() === 1 && /Held back, 1/.test(r.out), r.out);
M.always = null;
r = await run([...D, '--go', '--again', '--only', 'll.picture']);
ok('until --again', r.code === 0 && posts() === 2 && files('out').length === 1, r.out);
await refused('the line is cut in the middle of the answer', { always: ({ res }) => (res.writeHead(200, { 'content-length': '9999' }), res.write('{"audio'), setTimeout(() => res.destroy(), 30)) }, (r) => posts() === 1 && book()[1].unsure, ['--only', 'll.picture']);
await refused('an answer that is not JSON', { always: ({ res }) => res.end('<html>') }, (r) => posts() === 1 && book()[1].unsure, ['--only', 'll.picture']);
await refused('504: perhaps paid for', { always: no(504, 'x', 'Gateway') }, (r) => posts() === 1 && book()[1].unsure, ['--only', 'll.picture']);
await refused('two without an answer stop the run', { always: no(504, 'x', 'Gateway') }, (r) => posts() === 2 && /Stopped/.test(r.out), ['--no-group', '--only', 'off.*']);
await refused('broken sound: paid, held, no crash', { always: { audio: Buffer.from('this is not sound') } }, (r) => posts() === 1 && r.code === 2 && /is broken/.test(r.out) && book()[2].bad, ['--only', 'll.picture']);
await refused('no sound at all in the answer', { always: { audio: Buffer.alloc(0) } }, (r) => posts() === 1 && r.code === 2 && /is broken/.test(r.out), ['--only', 'll.picture']);
await refused('silence', { always: { level: 0 } }, (r) => posts() === 1 && /is silent/.test(r.out), ['--only', 'll.picture']);
await fresh({ always: () => {} });
r = await run([...D, '--go', '--only', 'll.picture'], { VOICE_TIMEOUT: '20000' }, (o, p) => {
  if (!p.w) p.w = setInterval(() => posts() && (clearInterval(p.w), p.kill('SIGKILL')), 20);
});
ok('killed while it waits: the row before is there', book().length === 1 && book()[0].sent > 0);
fs.appendFileSync(path.join(dir, 'log/ledger.jsonl'), '{"t":"torn');
M.always = null;
r = await run([...D, '--go', '--only', 'll.picture,ll.around']);
ok('after that: held back, the other line is made, the old lock and the torn row do no harm', posts() === 2 && /stopped before the answer/.test(r.out) && files('out').join() === 'll.around.mp3', r.out);
await fresh();
fs.mkdirSync(path.join(dir, 'log'), { recursive: true });
fs.writeFileSync(path.join(dir, 'log/lock'), String(process.pid));
r = await run([...D, '--go', '--only', 'll.picture']);
ok('two runs at once are refused', r.code === 1 && !posts() && /pay twice/.test(r.out), r.out);
fs.writeFileSync(path.join(dir, 'log/ledger.jsonl'), JSON.stringify({ r: 'old', sent: 39990, k: [], ids: [] }) + '\n');
r = await run([...D, '--go', '--only', 'll.picture']);
ok('the limit for all runs together', r.code === 1 && !posts() && /over the limit of 10/.test(r.out), r.out);
await fresh();
const url = M.url;
M.close();
r = await run([...D, '--go', '--only', 'll.picture'], { ELEVENLABS_MOCK: url });
ok('nobody answers: tries again, then says so', r.code === 1 && (r.out.match(/Tries again/g) || []).length === 4 && /cannot be reached/.test(r.out), r.out);

// ---- check ----
await fresh({ tier: 'free', limit: 10000, used: 0, page: 7 });
r = await run(['check']);
ok('check, free plan', r.code === 2 && !posts() && /Plan: free .*10,000 left.*2027-01-28/.test(r.out) && /NOT for commercial use/.test(r.out) && /Set "default": all 17 voices are ready to use/.test(r.out) && /Set "infinity": 0 of 17/.test(r.out) && /after 2026-12-31/.test(r.out), r.out);
console.log(r.out.replace(/^/gm, '      | '));
r = await run(['check', ...D]);
ok('check --set default is content', r.code === 0, r.out);
const infinity = Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, 'voice/tool/cast.json'), 'utf8')).speakers).map((s) => s.infinity),
  library = (without) => new Map(infinity.filter((v) => v.name !== without).map((v) => [v.id, { name: v.name + ' - Somebody' }]));
await fresh({ shared: library() });
r = await run(['check']);
ok('check, paid plan, voices only in the library', r.code === 0 && !posts() && /lists it from Starter up/.test(r.out) && /Florence: in the library, works on a paid plan/.test(r.out) && /Set "infinity": all 17 voices are ready to use, 17 of them from the library/.test(r.out), r.out);
await fresh({ shared: library(), tier: 'free' });
r = await run(['check']);
ok('the library is not for the free plan', r.code === 2 && /Florence: only in the library, not for the free plan/.test(r.out), r.out);
const last = infinity[Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'voice/tool/cast.json'), 'utf8')).speakers).indexOf('East')].name,
  west = ['--set', 'infinity', '--go', '--no-group', '--only'];
await fresh({ shared: library(last) });
r = await run(['check', '--set', 'infinity']);
ok('one voice is gone: check says which', r.code === 2 && new RegExp(`East +${last}: NOT FOUND, not in the library either`).test(r.out) && /16 of 17 voices can be used, 1 cannot/.test(r.out), r.out);
r = await run([...west, 'll.picture']);
ok('it does not stop a run that does not need it', r.code === 0 && posts() === 1, r.out);
r = await run([...west, 'll.picture,East', '--max', '9000']);
ok('but one that does', r.code === 1 && posts() === 1 && new RegExp(`East: ${last}, NOT FOUND`).test(r.out), r.out);
await fresh({ shared: new Map([[infinity[0].id, { name: infinity[0].name, rate: 2 }]]) });
r = await run(['check']);
ok('a voice that costs extra is pointed out', /COSTS 2 TIMES AS MUCH/.test(r.out), r.out);
ok('nothing is ever added to the account', M.seen.every((s) => s.method === 'GET'));

// ---- the sample scene ----
await fresh({ tier: 'free', limit: 10000 });
r = await run(['sample', ...D]);
const lines = +/(\d+) lines, 9/.exec(r.out)?.[1],
  chars = +/, (\d+) characters in all/.exec(r.out)?.[1];
ok('sample without --go only lists', r.code === 0 && !M.seen.length && chars < 1200 && /9 voices/.test(r.out), r.out);
r = await run(['sample', '--go', '--set', 'infinity']);
ok('sample stops when the voices are not there', r.code === 1 && !posts() && /these voices cannot be used/.test(r.out) && /Tully: Lawrence/.test(r.out), r.out);
r = await run(['sample', '--go', ...D]);
const sec = +/, ([\d.]+) s, /.exec(r.out.split('The scene:')[1])?.[1];
ok('sample --go makes and mixes', r.code === 0 && posts() === lines && M.used === chars && sec >= 45 && sec <= 60, r.out);
r = await run(['sample', '--go', ...D]);
ok('again: mixed anew, nothing paid', r.code === 0 && posts() === lines && /The scene:/.test(r.out), r.out);
r = await run([...D, '--go', '--only', 'll.fog,db.good']);
ok('the real run uses the lines from the sample', r.code === 0 && posts() === lines && files('out').length === 2, r.out);

// ---- the key ----
ok('the pretend service never got the key', !JSON.stringify(M.seen).includes(FAKE) && M.seen.every((s) => s.headers['xi-api-key'] === 'mock-key'));
r = await run(['check'], { ELEVENLABS_MOCK: 'http://example.com:80' });
ok('ELEVENLABS_MOCK must be on this machine', r.code === 1, r.out);
r = await run(['check'], { VOICE_WORK: '' });
ok('ELEVENLABS_MOCK needs a folder of its own', r.code === 1 && /VOICE_WORK/.test(r.out), r.out);
M.close();
M = null;
// the real address, but through a proxy that lets nothing out: it writes down where the tool wants to go
const wanted = [];
let raw = '';
const proxy = net.createServer((s) => {
  s.on('error', () => {});
  s.on('data', (d) => {
    raw += d;
    wanted.push(String(d).split('\r\n')[0]);
    s.end('HTTP/1.1 403 Forbidden\r\n\r\n');
  });
});
await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
const via = { HTTPS_PROXY: `http://127.0.0.1:${proxy.address().port}` };
r = await run(['check'], via);
ok('the key goes to https://api.elevenlabs.io only', r.code === 1 && wanted.length > 0 && wanted.every((w) => /^CONNECT api\.elevenlabs\.io:443 /.test(w)) && !raw.includes(FAKE), wanted.join() + r.out);
const f = path.join(TMP, 'k.env');
const none = { ELEVENLABS_API_KEY: '', ...via };
// a copy of the tool, so that .env in the top folder can be tried without touching the real one
const copy = path.join(TMP, 'copy');
fs.mkdirSync(path.join(copy, 'voice/tool'), { recursive: true });
for (const x of fs.readdirSync(path.dirname(TOOL)).filter((x) => /\.(mjs|json)$/.test(x))) fs.copyFileSync(path.join(path.dirname(TOOL), x), path.join(copy, 'voice/tool', x));
// the radio takes its settings from the game
fs.mkdirSync(path.join(copy, 'src'));
for (const x of ['voice', 'hitsound', 'lines', 'frontpos', 'util']) fs.copyFileSync(path.join(ROOT, 'src', x + '.js'), path.join(copy, 'src', x + '.js'));
const inCopy = (env) => new Promise((done) => {
  const p = spawn(process.execPath, [path.join(copy, 'voice/tool/generate.mjs'), 'check'], { env: { PATH: process.env.PATH, VOICE_WORK: dir, ...via, ...env } });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => (outputs.push(out), done({ code, out })));
});
r = await inCopy({});
ok('no key anywhere: says where to put it', r.code === 1 && /file \.env in the top folder/.test(r.out), r.out);
fs.writeFileSync(path.join(copy, '.env'), `OTHER=1\nexport ELEVENLABS_API_KEY="${FAKE}"\r\n`);
r = await inCopy({});
ok('.env in the top folder is found', /the proxy says no/.test(r.out), r.out);
fs.writeFileSync(f, 'NOTHING=1\n');
r = await inCopy({ ELEVENLABS_ENV: f });
ok('ELEVENLABS_ENV goes before .env', /ELEVENLABS_ENV has no line/.test(r.out), r.out);
r = await inCopy({ ELEVENLABS_ENV: f, ELEVENLABS_API_KEY: FAKE });
ok('the variable goes first', /the proxy says no/.test(r.out), r.out);
fs.writeFileSync(f, `ELEVENLABS_API_KEY=${FAKE}\\par}\n`);
r = await inCopy({ ELEVENLABS_ENV: f });
ok('a key in rich text is refused without being shown', r.code === 1 && /looks damaged/.test(r.out), r.out);
proxy.close();
ok('the key is not in anything that was printed', !outputs.some((o) => o.includes(FAKE) || o.includes(FAKE.slice(3))));
const leak = [];
for (const e of fs.readdirSync(TMP, { recursive: true, withFileTypes: true })) {
  const p = path.join(e.parentPath, e.name);
  if (e.isFile() && p !== f && !p.endsWith('/.env') && fs.readFileSync(p).includes(FAKE.slice(3))) leak.push(p);
}
ok('the key is not in any file', !leak.length, leak.join());

// ---- git ----
const T = 'voice/tool/',
  out = execFileSync('git', ['check-ignore', '--no-index', '.env', 'fpv.env', '.env.local', 'fpv.env.rtf', T + 'raw/a.mp3', T + 'out/a.mp3', T + 'takes/a.mp3', T + 'auditions/a.mp3', T + 'log/ledger.jsonl', T + 'sample/sample-default.mp3'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
ok('git ignores the key, the recordings and the accounts', out.length === 10, out.join());
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${n - bad} of ${n} passed`);
process.exit(bad ? 1 : 0);
