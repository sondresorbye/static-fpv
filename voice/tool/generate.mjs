#!/usr/bin/env node
// Makes the radio voices once, with ElevenLabs, so that they can be shipped as sound files. See ../README.md.
// Without --go nothing is made and nothing is spent.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decode, finish, frames, pauses, quietest, speech, ffmpeg } from './audio.mjs';
import { scene } from './radio.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)),
  at = (...p) => path.join(here, ...p),
  CAP = 40000, // characters, all runs together
  RUN = 5000, // characters in one run, unless --max says something else
  USD = 0.08; // for 1000 characters with v3, elevenlabs.io/pricing/api, December 2026
const HELP = `node voice/tool/generate.mjs            what is missing, how many characters, what it costs. Sends nothing
node voice/tool/generate.mjs --go       makes what is missing or changed. This spends credits
node voice/tool/generate.mjs check      plan, characters left, licence, and which voices work (free)
node voice/tool/generate.mjs sample     the sample scene: what is said and what it costs. Sends nothing
node voice/tool/generate.mjs sample --go    makes the clips that are missing and mixes the scene to one mp3
  --only Odell,ll.picture,db.*    speakers, ids or patterns
  --takes 3                       three versions of each line, in takes/. Then: --pick ll.picture=2
  --pick ll.picture=2             use version 2 from now on, and cut its clip (free)
  --voice Odell=ID                try another voice on that speaker's lines, result in auditions/. If it is chosen, it is not paid for again
  --set default|infinity          which column of voices in cast.json
  --max 8000                      let this run use so many characters. Without it: ${RUN}. All runs together: ${CAP}
  --post                          cut and level again from the recordings already paid for (free)
  --no-group                      one request for each line, also the short ones
  --again                         pay again for lines that were sent, but where no good recording came back
  --at-once 2                     requests at the same time, 1 to 4
  --lines FILE  --out DIR         default: voice/lines.csv, and voice/, where build.mjs looks for the clips`;

// ---- what was asked for. Anything unknown or incomplete stops the run: a slip here costs money ----
const VALUE = ['only', 'takes', 'pick', 'voice', 'set', 'max', 'at-once', 'lines', 'out'],
  SWITCH = ['go', 'post', 'no-group', 'again', 'help'],
  opt = {};
let command = '';
const stopArgs = (s) => {
  console.error(s + '\nNothing was sent. See --help');
  process.exit(1);
};
for (let a = process.argv.slice(2), i = 0; i < a.length; i++) {
  const [, k, v] = /^--([^=]+)(?:=([\s\S]*))?$/.exec(a[i] === '-h' ? '--help' : a[i]) || [];
  if (!k) {
    if (i > 0 || !['check', 'sample'].includes(a[i])) stopArgs(`Do not understand "${clean(a[i])}"`);
    command = a[i];
  } else if (k in opt) stopArgs(`--${k} is there twice`);
  else if (SWITCH.includes(k) && v === undefined) opt[k] = true;
  else if (VALUE.includes(k)) {
    opt[k] = v ?? a[++i];
    if (!opt[k] || opt[k].startsWith('--')) stopArgs(`--${k} needs a value`);
  } else stopArgs(`There is no option ${clean(a[i])}`);
}
if (opt.help) {
  console.log(HELP);
  process.exit(0);
}
const whole = (k, d, lo, hi) => {
  if (opt[k] === undefined) return d;
  if (!/^\d+$/.test(opt[k]) || +opt[k] < lo || +opt[k] > hi) stopArgs(`--${k} must be a whole number from ${lo} to ${hi}`);
  return +opt[k];
};
const TAKES = whole('takes', 1, 1, 5),
  MAX = whole('max', RUN, 1, CAP),
  AT_ONCE = whole('at-once', 2, 1, 4);
if (command === 'check' && Object.keys(opt).some((k) => k !== 'set')) stopArgs('check takes only --set');
if (command === 'sample' && Object.keys(opt).some((k) => !['go', 'set', 'max', 'again', 'at-once', 'lines'].includes(k))) stopArgs('sample takes only --go, --set, --max, --again, --at-once and --lines');
if (opt.go && opt.post) stopArgs('--post is free and --go is not: use one of them');
if (opt.pick && (opt.takes || opt.voice)) stopArgs('--pick cannot be used together with --takes or --voice');

// ---- the key: read when it is needed, sent to one place only, never printed ----
const MOCK = process.env.ELEVENLABS_MOCK; // http://127.0.0.1:port, for the test. Never gets the real key
if (MOCK && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(MOCK)) stopArgs('ELEVENLABS_MOCK must be on this machine');
if (MOCK && !process.env.VOICE_WORK) stopArgs('ELEVENLABS_MOCK needs VOICE_WORK, a folder of its own. Otherwise pretend recordings end up among the real ones');
const BASE = MOCK || 'https://api.elevenlabs.io';
if (command === 'check' || opt.go)
  if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
    // Node's fetch only uses a proxy if it is told to when it starts
    const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NO_PROXY: [process.env.NO_PROXY, 'localhost,127.0.0.1'].filter(Boolean).join() } });
    process.exit(r.status ?? 1);
  }
var key; // var: clean() is used before this line
function clean(s) {
  s = String(s);
  if (key) s = s.replaceAll(key, '***');
  return s.replace(/\bsk_[A-Za-z0-9]{6,}/g, '***');
}
const die = (s) => {
  console.error(clean(s));
  process.exit(1);
};
const inFile = (f) => (/^\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*["']?([^"'\s]+)/m.exec(fs.readFileSync(f, 'utf8')) || [])[1];
function getKey() {
  if (key) return key;
  if (MOCK) return (key = 'mock-key');
  const named = process.env.ELEVENLABS_ENV,
    dot = at('../../.env');
  let k = process.env.ELEVENLABS_API_KEY,
    from = 'the variable ELEVENLABS_API_KEY';
  if (!k && named) {
    if (!fs.existsSync(named)) die('ELEVENLABS_ENV names a file that is not there');
    k = inFile(named);
    from = 'the file named by ELEVENLABS_ENV';
    if (!k) die('The file named by ELEVENLABS_ENV has no line ELEVENLABS_API_KEY=...');
  }
  if (!k && fs.existsSync(dot)) (k = inFile(dot)), (from = '.env');
  if (!k) die('No key. Put ELEVENLABS_API_KEY=... in the file .env in the top folder of the project. Git ignores that file');
  // a key with a line break or rich text in it would be quoted in full by the error from fetch
  if (!/^[A-Za-z0-9_-]{16,200}$/.test(k)) die(`The key in ${from} looks damaged: it has characters that a key never has. Is it a plain text file?`);
  return (key = k);
}

// ---- requests ----
const PACE = MOCK ? 0.01 : 1, // the test does not wait for real
  LIMIT = MOCK ? +process.env.VOICE_TIMEOUT || 120000 : 120000,
  wait = (s) => new Promise((r) => setTimeout(r, s * 1000 * PACE));
// kind: quota, key, voice, request, network, busy, broken, split. unsure: it may have been made and paid for
class Refused extends Error {
  constructor(kind, msg, unsure = false) {
    super(clean(msg));
    this.kind = kind;
    this.unsure = unsure;
  }
}
function explain(status, body) {
  let d = body;
  try {
    d = JSON.parse(body);
    d = d.detail ?? d;
  } catch {}
  const code = [d?.code, d?.status, d?.type].filter((x) => typeof x === 'string').join(' '),
    msg = Array.isArray(d) ? d.map((e) => `${(e.loc || []).join('.')}: ${e.msg}`).join('; ') : typeof d?.message === 'string' ? d.message : String(body).slice(0, 200),
    all = code + ' ' + msg,
    quota = /quota|insufficient.{0,5}credit|not enough credit/i.test(all),
    voice = /voice/i.test(all);
  const [kind, say] = quota
    ? ['quota', 'the credits are used up']
    : status === 401
      ? ['key', /permission/i.test(all) ? 'the key lacks a permission' : 'the key is not accepted']
      : status === 402
        ? [voice ? 'voice' : 'quota', 'this needs a paid plan, or more credits']
        : status === 403 || status === 404
          ? [voice ? 'voice' : 'request', status === 403 ? 'not allowed for this key or plan' : 'no such voice or address']
          : status === 409 && /already_running/.test(all)
            ? ['busy', 'the service is still getting this voice ready'] // the first time a library voice is used, and two requests at once
            : status === 429
              ? ['busy', 'too many requests at once']
              : status >= 500
                ? ['busy', 'the service has a problem']
                : ['request', 'the request is not valid'];
  // a gateway that gave up does not know whether the voice was made
  return new Refused(kind, `HTTP ${status}, ${say}: ${msg}${code && !msg.includes(code) ? ` (${code})` : ''}`, status === 408 || status === 502 || status === 504 || status >= 520);
}
const NOT_SENT = /ENOTFOUND|ECONNREFUSED|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|CONNECT_TIMEOUT/;
async function call(url, body) {
  const headers = { 'xi-api-key': getKey(), ...(body && { 'content-type': 'application/json' }) };
  for (let n = 1; ; n++) {
    let r, why;
    try {
      r = await fetch(BASE + url, { method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(LIMIT), headers, body: body && JSON.stringify(body) });
      if (r.ok) return { data: await r.json(), head: r.headers };
      why = explain(r.status, await r.text());
    } catch (e) {
      let c = '';
      for (let x = e; x; x = x.cause) c += ` ${x.name} ${x.code || ''} ${x.message}`;
      if (/tunnel|proxy response/i.test(c)) throw new Refused('network', `${new URL(BASE).host} cannot be reached from here: the proxy says no`);
      // no whole answer. If it was sent, it may have been made and paid for all the same
      why = NOT_SENT.test(c) ? new Refused('network', `${new URL(BASE).host} cannot be reached (${NOT_SENT.exec(c)[0]})`) : new Refused('network', `no whole answer (${/timeout/i.test(c) ? 'timeout' : /ECONN\w+|EPIPE|UND_ERR_\w+|SyntaxError/.exec(c)?.[0] || 'broken off'})`, true);
    }
    if (!body && why.kind === 'network') why.unsure = false; // asking again is free
    if (n >= 5 || (body && why.unsure) || !['busy', 'network'].includes(why.kind)) throw why;
    const s = Math.min(60, +(r?.headers.get('retry-after') || 0) || 2 ** n + Math.random());
    console.log(`  ${why.message}. Tries again in ${s.toFixed(0)} s`);
    await wait(s);
  }
}

// ---- files. log/ and raw/ are what is paid for: without them the same lines are paid for again ----
const load = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d),
  put = (f, b) => {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f + '.part', b);
    fs.renameSync(f + '.part', f);
  },
  store = (f, o) => put(f, JSON.stringify(o, null, 1));
const WORK = process.env.VOICE_WORK ? path.resolve(process.env.VOICE_WORK) : here, // the test keeps its own recordings and accounts
  work = (...p) => path.join(WORK, ...p),
  cast = load(at('cast.json')),
  set = opt.set || cast.set,
  MAN = work('log', 'manifest.json'),
  man = { takes: {}, pick: {}, done: {}, ...load(MAN, {}) };
if (!Object.values(cast.speakers).every((w) => w[set])) die(`cast.json has no whole set of voices called "${set}"`);
function csv(s) {
  const rows = [[]];
  let q = false,
    f = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) c === '"' ? (s[i + 1] === '"' ? ((f += c), i++) : (q = false)) : (f += c);
    else if (c === '"') q = true;
    else if (c === ',' || c === '\n') {
      rows.at(-1).push(f.replace(/\r$/, ''));
      f = '';
      if (c === '\n') rows.push([]);
    } else f += c;
  }
  if (f || rows.at(-1).length) rows.at(-1).push(f);
  const [h, ...r] = rows.filter((x) => x.length > 1);
  return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]])));
}

// ---- what is said, by whom and how ----
// The directions are written for people. The model gets the few words of them that it can act on.
const HINT = [
  [/whisper|hushed|breath held/, 'whispers'],
  [/short of breath|out of breath|no breath left/, 'out of breath'],
  [/\bshout|\bloud\b|over noise|calls for help/, 'shouting over noise'],
  [/desperate/, 'desperate'],
  [/in pain|through his teeth/, 'in pain'],
  [/\bfast\b|quick|brisk|urgent|\bpressed\b/, 'quickly'],
  [/tired|worn out|empty/, 'tired'],
  [/deadpan/, 'deadpan'],
  [/\bdry\b/, 'dry'],
  [/cold/, 'cold'],
  [/sharp|short order/, 'sharp'],
  [/nervous|afraid|uneasy|scared/, 'nervous'],
  [/relief|lets go of a breath/, 'relieved'],
  [/gentle|kind|soft/, 'gently'],
  [/sour|irritated/, 'annoyed'],
  [/weak/, 'weak'],
  [/quiet|\blow\b/, 'quietly'],
  [/flat|level|counts|calm|surveyor|reads/, 'calm'],
];
const glob = (p) => new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
// "not shouting" is no shout, and neither is "out loud", which only means that he does not whisper
const words = (s) => s.toLowerCase().replace(/\b(not|never|instead of) \w+/g, '').replace(/\bout loud\b/g, '');
const over = Object.entries(cast.lines).map(([p, o]) => [glob(p), o]);
const tryVoice = opt.voice && opt.voice.split('=');
if (tryVoice && (tryVoice.length !== 2 || !cast.speakers[tryVoice[0]] || !/^[A-Za-z0-9]{8,40}$/.test(tryVoice[1]))) die('--voice wants speaker=voice id, for example Odell=pFZP5JQG7iQjIQuC4Bku');
function plan(row, take) {
  const who = cast.speakers[row.speaker];
  if (!who) die(`${row.speaker} is not in cast.json`);
  const o = Object.assign({}, ...over.filter(([r]) => r.test(row.id)).map((x) => x[1])),
    own = /^((?:\[[^\]]*\]\s*)*)/.exec(row.spoken_with_tags)[1].trim(),
    hint = (HINT.find(([r]) => r.test(words(row.direction))) || [])[1] ?? who.otherwise,
    tag = o.tag !== undefined ? o.tag && `[${o.tag}]` : own || (hint ? `[${hint}]` : ''),
    say = Object.entries(cast.say).reduce((s, [a, b]) => s.replaceAll(a, b), o.say ?? row.spoken),
    voice = tryVoice && tryVoice[0] === row.speaker ? tryVoice[1] : who[set]?.id,
    settings = { ...cast.settings, ...who.settings, ...o.settings },
    model = o.model || who.model || cast.model;
  if (!voice) die(`${row.speaker} has no voice in the set "${set}"`);
  const k = crypto.createHash('sha256').update(JSON.stringify([say, tag, voice, model, settings, cast.language, take])).digest('hex').slice(0, 20);
  return { id: row.id, by: row.speaker, say, tag, voice, settings, model, take, k, solo: !!o.solo };
}
const seedOf = (k) => parseInt(k.slice(0, 8), 16);
// several short lines in one go: a word on its own often comes out strange, and the voice stays the same
const tagOf = (l, i) => (l.tag && (i === 0 || l.tag === '[whispers]') ? l.tag + ' ' : ''),
  textFor = (g) => g.map((l, i) => tagOf(l, i) + l.say).join('\n\n'),
  cost = (g) => textFor(g).length;
function groups(list, alone) {
  const G = cast.group,
    out = [],
    short = (x) => !x.solo && x.say.length < G.under && !alone.has(x.k),
    like = (x) => JSON.stringify([x.by, x.tag, x.take, x.voice, x.model, x.settings]);
  for (const l of list) {
    const g = out.at(-1);
    if (g && !opt['no-group'] && short(l) && short(g[0]) && like(g[0]) === like(l) && g.length < G.lines && cost([...g, l]) <= G.chars) g.push(l);
    else out.push([l]);
  }
  return out;
}

// ---- the account book: one row before each request and one after ----
// sent: what we think it costs. billed: what it did cost. unsure: no whole answer, counted as paid for.
// bad: paid for, but no use. released: asked for again with --again. No row after: the tool was stopped in between.
const BOOK = work('log', 'ledger.jsonl');
function book(o) {
  fs.mkdirSync(work('log'), { recursive: true });
  const fd = fs.openSync(BOOK, 'a');
  fs.writeSync(fd, clean(JSON.stringify({ t: new Date().toISOString(), ...o })) + '\n');
  fs.fsyncSync(fd);
  fs.closeSync(fd);
}
function account() {
  const req = new Map();
  let used = 0;
  if (fs.existsSync(BOOK)) {
    const s = fs.readFileSync(BOOK, 'utf8');
    if (s && !s.endsWith('\n')) fs.appendFileSync(BOOK, '\n'); // stopped in the middle of a row
    s.split('\n').forEach((l, i, all) => {
      if (!l) return;
      let o;
      try {
        o = JSON.parse(l);
      } catch {
        return i < all.length - 2 ? console.log(`log/ledger.jsonl, row ${i + 1} cannot be read. It is left out`) : 0;
      }
      if (o.sent) req.set(o.r, { r: o.r, k: o.k, ids: o.ids, sent: o.sent, free: new Set() });
      const q = req.get(o.r);
      if (!q) return;
      if (o.billed !== undefined) q.billed = o.billed;
      if (o.unsure) q.why = o.unsure;
      if (o.bad) q.why = o.bad;
      if (o.split) q.split = true;
      for (const k of o.released || []) q.free.add(k);
    });
  }
  const held = new Map(), // lines that were sent and perhaps paid for, without a recording to show for it
    alone = new Set();
  for (const q of req.values()) {
    used += q.billed ?? q.sent;
    if (q.billed === 0 && !q.why) continue; // refused, free
    // paid for and saved, but the tool was stopped before it was written down
    if (!q.why && q.k.some((k) => !man.takes[k]) && fs.existsSync(work('raw', q.r + '.json'))) {
      const bad = keep(q.r);
      if (bad) (q.why = bad.message), (q.split = bad.kind === 'split');
    }
    for (const k of q.k) {
      if (q.split) alone.add(k);
      if (!q.free.has(k)) held.set(k, { r: q.r, why: q.why || (q.billed === undefined ? 'the tool was stopped before the answer came' : 'the recording is missing from raw/') });
    }
  }
  for (const k of [...held.keys()]) if (has(k)) held.delete(k);
  return { used, held, alone };
}
// is there something to listen to: the recording, or at least the finished clip
const has = (k) => {
  const t = man.takes[k];
  return !!t && (fs.existsSync(work('raw', t.raw)) || Object.entries(man.done).some(([f, d]) => d.k === k && fs.existsSync(work(f))));
};

// ---- one request, one or more lines ----
async function make(g) {
  const l = g[0],
    text = textFor(g),
    r = crypto.randomUUID().slice(0, 8);
  book({ r, sent: text.length, ids: g.map((x) => x.id), k: g.map((x) => x.k), take: l.take, voice: l.voice, model: l.model });
  let res;
  try {
    res = await call(`/v1/text-to-speech/${encodeURIComponent(l.voice)}/with-timestamps?output_format=${cast.output_format}`, { text, model_id: l.model, language_code: cast.language, voice_settings: l.settings, seed: seedOf(l.k) });
  } catch (e) {
    e.spent = e.unsure || !(e instanceof Refused) ? text.length : 0;
    book(e.spent ? { r, unsure: e.message } : { r, billed: 0, failed: e.message });
    throw e;
  }
  const said = Number(res.head.get('character-cost') ?? res.head.get('x-character-count') ?? NaN),
    billed = said > 0 ? said : text.length,
    audio = Buffer.from(String(res.data?.audio_base64 || ''), 'base64');
  // the recording first, then the book, then the manifest: wherever it stops, nothing paid for is lost
  put(work('raw', r + '.mp3'), audio);
  store(work('raw', r + '.json'), { r, text, billed, lines: g.map((x, i) => ({ k: x.k, id: x.id, take: x.take, voice: x.voice, say: x.say, tag: tagOf(x, i) })), alignment: res.data?.alignment, normalized_alignment: res.data?.normalized_alignment });
  book({ r, billed });
  const bad = keep(r);
  if (bad) {
    book({ r, bad: bad.message, ...(bad.kind === 'split' && { split: 1 }) });
    throw Object.assign(bad, { spent: billed });
  }
  return billed;
}
// Checks a recording in raw/, finds where each line is, and writes it in the manifest. Returns what is wrong, or nothing
function keep(r) {
  const { lines, billed, text, alignment, normalized_alignment } = load(work('raw', r + '.json')),
    raw = r + '.mp3';
  let x;
  try {
    x = decode(work('raw', raw));
  } catch {}
  if (!x?.length || !speech(x).to) return new Refused('broken', `the recording is ${x?.length ? 'silent' : 'broken'} (raw/${raw})`);
  const parts = lines.length === 1 ? [[0, null]] : split(x, lines, text, alignment) || split(x, lines, text, normalized_alignment) || split(x, lines);
  if (!parts) return new Refused('split', `could not tell ${lines.length} lines apart (raw/${raw}). With --again they are made one by one`);
  lines.forEach((l, i) => (man.takes[l.k] = { id: l.id, take: l.take, voice: l.voice, raw, from: parts[i][0], to: parts[i][1], chars: Math.round(billed / lines.length) }));
  store(MAN, man);
}
// Where to cut between lines: from the times of the letters, or else from the longest pauses
function split(x, lines, text, al) {
  const end = x.length / 48000,
    f = frames(x),
    top = speech(x).top;
  let cuts = null;
  if (text) {
    const c = al?.characters,
      a = al?.character_start_times_seconds,
      b = al?.character_end_times_seconds;
    if (!c?.length || a?.length !== c.length || b?.length !== c.length) return null;
    // letters can be more than one unit long, so the place in the text is counted, not assumed
    const s = c.join(''),
      where = c.flatMap((ch, i) => Array(ch.length).fill(i));
    let p = 0;
    const span = lines.map((l) => {
      const tag = l.tag && s.startsWith(l.tag, s.slice(p).search(/\S/) + p) ? s.indexOf(l.tag, p) + l.tag.length : p,
        i = s.indexOf(l.say, tag);
      if (i < 0) return null;
      p = i + l.say.length;
      return [a[where[i]], b[where[p - 1]]];
    });
    if (!span.every((v) => v && v[1] > v[0] && v[1] <= end + 0.5)) return null;
    cuts = span.slice(1).map((n, i) => quietest(f, Math.min(span[i][1], n[0]) - 0.05, Math.max(span[i][1], n[0]) + 0.02));
  } else cuts = pauses(x, lines.length - 1);
  if (!cuts || cuts.some((c, i) => c <= (cuts[i - 1] ?? 0))) return null;
  // a cut in the middle of a word is worse than none: it must be quiet there, and there must be a voice on both sides
  if (cuts.some((c) => (f[Math.floor(c * 100)] ?? 0) > top - 20)) return null;
  const parts = lines.map((_, i) => [cuts[i - 1] ?? 0, cuts[i] ?? end]);
  return parts.every(([a, b]) => {
    const s = speech(x.slice(Math.round(a * 48000), Math.round(b * 48000)));
    return s.to > 0 && s.top > top - 25;
  })
    ? parts
    : null;
}

// ---- the account at ElevenLabs. Only questions, all free ----
const num = (n) => Math.round(n).toLocaleString('en-US'),
  FREE = 'The free plan: treat everything made with it as NOT for commercial use. Their pages say personal use, with "elevenlabs.io" named. Voices from the library do not work through the API.';
async function status() {
  const s = (await call('/v1/user/subscription')).data;
  if (!Number.isFinite(s?.character_limit) || !Number.isFinite(s?.character_count)) throw new Refused('request', 'the answer about the plan has no numbers in it');
  const left = s.character_limit - s.character_count,
    reset = s.next_character_count_reset_unix;
  console.log(`Plan: ${s.tier} (${s.status}). ${num(s.character_count)} of ${num(s.character_limit)} characters used, ${num(left)} left.${reset ? ` New characters ${new Date(reset * 1000).toISOString().slice(0, 10)}.` : ''}`);
  if (['past_due', 'incomplete', 'free_disabled'].includes(s.status)) console.log('Something is wrong with the payment or the account. Look at it on elevenlabs.io first.');
  return { left, tier: s.tier, count: s.character_count };
}
async function listed() {
  const all = new Map();
  for (let next = '', n = 0; n < 50; n++) {
    const d = (await call('/v2/voices?page_size=100' + (next && '&next_page_token=' + encodeURIComponent(next)))).data;
    for (const v of d.voices || []) all.set(v.voice_id, v);
    if (!d.has_more || !d.next_page_token) break;
    next = d.next_page_token;
  }
  return all;
}
// The voice library. A voice there works on a paid plan without being added to the account, but /v1/voices/<id> says 404 for it.
// The search takes an id as well as words
const shared = async (id) => (await call('/v1/shared-voices?page_size=100&search=' + encodeURIComponent(id))).data.voices?.find((v) => v.voice_id === id);
async function usable(id, tier, mine) {
  const v = mine.get(id);
  if (v) return v.available_for_tiers?.length && !v.available_for_tiers.includes(tier) ? { ok: 'no', say: `on the account, but not for the plan "${tier}"` } : { ok: 'yes', say: 'on the account' };
  let s = await shared(id);
  if (!s)
    try {
      await call('/v1/voices/' + encodeURIComponent(id));
      s = {};
    } catch (e) {
      if (['key', 'network', 'busy'].includes(e.kind)) throw e;
      return { ok: 'no', say: 'NOT FOUND, not in the library either' };
    }
  if (tier === 'free') return { ok: 'no', say: 'only in the library, not for the free plan' };
  return { ok: 'yes', lib: true, say: 'in the library, works on a paid plan' + (s.rate > 1 ? `. COSTS ${s.rate} TIMES AS MUCH` : '') };
}
const ends = (s) => cast.ends?.[s] && `The voices in the set "${s}" are reported to stop working after ${cast.ends[s]}. No more lines can be made with them then.`;
async function check() {
  const { tier } = await status(),
    mine = await listed(),
    sets = [...new Set([set, ...Object.keys(Object.values(cast.speakers)[0]).filter((k) => Object.values(cast.speakers)[0][k]?.id)])],
    n = {};
  console.log(tier === 'free' ? FREE : 'Commercial licence: the API does not say. Their price page lists it from Starter up, but not for services marked as beta. See voice/README.md.');
  console.log(`\n${mine.size} voices on the account.\n\n${'speaker'.padEnd(10)}${sets.map((s) => s.padEnd(52)).join('')}`.trimEnd());
  for (const [who, w] of Object.entries(cast.speakers)) {
    const row = [];
    for (const s of sets) {
      const u = w[s]?.id ? await usable(w[s].id, tier, mine) : { ok: 'no', say: 'no voice chosen' };
      (n[s] ||= { yes: 0, no: 0, lib: 0 })[u.ok]++;
      if (u.lib) n[s].lib++;
      row.push(`${w[s]?.name || '-'}: ${u.say}`.padEnd(52));
    }
    console.log((who.padEnd(10) + row.join('')).trimEnd());
  }
  const total = Object.keys(cast.speakers).length;
  console.log('');
  for (const s of sets) {
    console.log(`Set "${s}": ${n[s].no ? `${n[s].yes} of ${total} voices can be used, ${n[s].no} cannot` : `all ${total} voices are ready to use`}${n[s].lib ? `, ${n[s].lib} of them from the library` : ''}.${s === cast.set ? ' (chosen in cast.json)' : ` (use it with --set ${s})`}`);
    if (ends(s)) console.log('  ' + ends(s));
  }
  store(work('log', 'voices.json'), [...mine.values()].map((v) => ({ id: v.voice_id, name: v.name, category: v.category, labels: v.labels, description: v.description })));
  console.log('Everything on the account: ' + path.relative(process.cwd(), work('log', 'voices.json')));
  if (n[set].no) process.exitCode = 2;
}

// ---- making and cutting ----
function lock() {
  const f = work('log', 'lock');
  fs.mkdirSync(work('log'), { recursive: true });
  for (let n = 0; ; n++)
    try {
      fs.writeFileSync(f, String(process.pid), { flag: 'wx' });
      break;
    } catch (e) {
      if (e.code !== 'EEXIST' || n) throw e;
      const pid = +fs.readFileSync(f, 'utf8');
      try {
        if (pid) process.kill(pid, 0);
        if (pid) die(`Another run is making lines (process ${pid}). Two at once would pay twice.`);
      } catch (x) {
        if (x.code === 'EPERM') die('Another run is making lines.');
      }
      fs.rmSync(f, { force: true }); // left behind by a run that was stopped
    }
  process.on('exit', () => fs.rmSync(f, { force: true }));
}
// What is missing of these lines, in requests, with the count printed
function count(all, alone = false) {
  const book_ = account(),
    seen = new Set(),
    lack = all.filter((l) => !has(l.k) && !seen.has(l.k) && seen.add(l.k)),
    held = lack.filter((l) => book_.held.has(l.k)),
    miss = opt.again ? lack : lack.filter((l) => !book_.held.has(l.k)),
    jobs = alone ? miss.map((l) => [l]) : groups(miss, book_.alone);
  return { ...book_, held: opt.again ? [] : held, again: opt.again ? held.map((l) => [l.k, book_.held.get(l.k).r]) : [], why: book_.held, miss, jobs, need: jobs.reduce((s, g) => s + cost(g), 0) };
}
function tell(c) {
  console.log(`\nTo make: ${c.miss.length} lines in ${c.jobs.length} requests, ${num(c.need)} characters, about $${((c.need / 1000) * USD).toFixed(2)} (or that many characters of the plan).`);
  console.log(`Used before: ${num(c.used)} of ${num(CAP)}. This run may use ${num(MAX)}.`);
  if (c.held.length) console.log(`Held back, ${c.held.length} lines that were sent before and are perhaps paid for:\n${c.held.map((l) => `  ${l.id}: ${c.why.get(l.k).why}`).join('\n')}\nLook in the history on elevenlabs.io. Add --again to pay for them once more.`);
}
async function spend(c) {
  const limit = Math.min(MAX, CAP - c.used);
  if (c.need > limit) die(`\nStopped: ${num(c.need)} characters is over the limit of ${num(limit)}. Use --only, or a higher --max (never over ${num(CAP)} in all). Nothing was sent.`);
  ffmpeg(); // no use in paying for sound that cannot be cut
  lock();
  console.log('');
  const { left, tier, count: before } = await status();
  if (tier === 'free') console.log(FREE);
  if (c.need > left) die(`\nStopped: this needs ${num(c.need)} characters and the plan has ${num(left)} left. Nothing was made.`);
  const mine = await listed(),
    no = [];
  for (const [voice, by] of new Map(c.miss.map((l) => [l.voice, l.by]))) {
    const u = await usable(voice, tier, mine);
    if (u.ok === 'no') no.push(`  ${by}: ${Object.values(cast.speakers[by]).find((v) => v?.id === voice)?.name || voice}, ${u.say}`);
  }
  if (no.length) die(`\nStopped: these voices cannot be used by this account.\n${no.join('\n')}\nRun check to see which set works, and choose it with --set. Nothing was made.`);
  if (ends(set)) console.log(ends(set));
  for (const [k, r] of c.again) {
    book({ r, released: [k] });
    delete man.takes[k];
  }
  const failed = await runAll(c.jobs, limit);
  try {
    const now = (await call('/v1/user/subscription')).data,
      a = now.character_count - before,
      b = account().used - c.used;
    // the account is updated late: after the first real run it still said 0. So too little means nothing, and an earlier run can turn up in this one
    console.log(`This run used ${num(b)} characters by our own count, which is the one the limits go by.`);
    if (a > b * 1.1 + 20) console.log(`THE ACCOUNT SAYS MORE: ${num(a)}. If another run ended a few minutes before this one, some of it can be from that run, since the account is updated late. If not, find out why before the next run.`);
    else if (a < b * 0.9) console.log(`The account shows ${num(a)} of them so far. That is normal: it is updated some time after a run. Nothing is lost and nothing needs to be done. To see it later: check.`);
    else console.log(`The account says the same: ${num(a)}.`);
  } catch {}
  return failed;
}
async function runAll(jobs, limit) {
  const failed = [],
    off = new Set(), // voices that this account cannot use
    n = { unsure: 0, broken: 0, split: 0 },
    q = [...jobs];
  let stop = '',
    done = 0,
    spent = 0,
    out = 0; // characters in requests that are not answered yet
  const worker = async () => {
    for (let g; !stop && (g = q.shift()); ) {
      const c = cost(g);
      if (off.has(g[0].voice)) {
        failed.push(...g.map((l) => l.id));
        continue;
      }
      if (spent + out + c > limit) {
        stop = `the limit of ${num(limit)} characters: lines cost more than we counted`;
        q.unshift(g);
        break;
      }
      out += c;
      try {
        spent += await make(g);
        console.log(`  ${++done}/${jobs.length}  ${g[0].by}: ${g.map((l) => l.id).join(' ')}`);
      } catch (e) {
        if (!(e instanceof Refused)) throw e;
        spent += e.spent || 0;
        failed.push(...g.map((l) => l.id));
        console.log(`  ${g[0].by}, ${g[0].id}: ${e.message}`);
        if (e.unsure) {
          if (++n.unsure >= 2) stop ||= 'two requests without a whole answer. They may have been paid for';
        } else if (e.kind === 'voice') off.add(g[0].voice);
        else if (e.kind === 'broken' || e.kind === 'split') {
          if (++n[e.kind] >= 2) stop ||= `two recordings that cannot be used. Listen to them in raw/ before more is paid for`;
        } else stop ||= e.message; // the same will happen to all the others
      } finally {
        out -= c;
      }
    }
  };
  const w = await Promise.allSettled(Array.from({ length: AT_ONCE }, worker));
  if (stop) {
    console.log(`Stopped: ${clean(stop)}`);
    failed.push(...q.flat().map((l) => l.id));
  }
  for (const r of w) if (r.status === 'rejected') throw r.reason;
  return failed;
}
// Cuts, levels and checks. nameOf: where the clip goes. Returns the lines with their files
function finishAll(all, nameOf) {
  const report = [],
    made = [];
  let sec = 0,
    kb = 0,
    n = 0;
  for (const l of all) {
    const t = man.takes[l.k];
    if (!t || !has(l.k)) continue;
    const name = nameOf(l),
      id = path.relative(WORK, name),
      sig = JSON.stringify([l.k, cast.clip, t.raw, t.from]),
      raw = work('raw', t.raw);
    let q = man.done[id];
    if (fs.existsSync(raw) && (!q || q.sig !== sig || !fs.existsSync(name) || opt.post)) {
      fs.mkdirSync(path.dirname(name), { recursive: true });
      try {
        q = { sig, k: l.k, ...finish(raw, name, { from: t.from, to: t.to ?? Infinity, text: l.say, ...cast.clip }) };
      } catch (e) {
        q = { sig, k: l.k, sec: 0, bad: ['cannot be cut: ' + e.message] };
      }
      man.done[id] = q;
      if (++n % 25 === 0) store(MAN, man);
    }
    if (!q || q.sig !== sig || !fs.existsSync(name)) {
      report.push(`  ${l.id}: ${q?.bad?.join(', ') || 'the recording is missing from raw/'}`);
      continue;
    }
    made.push({ ...l, file: name, sec: q.sec });
    sec += q.sec;
    kb += q.kb || 0;
    if (q.bad.length) report.push(`  ${l.id}${l.take > 1 ? ' take ' + l.take : ''}: ${q.bad.join(', ')}`);
  }
  if (made.length) store(MAN, man);
  console.log(`\nFinished clips: ${n} new, ${made.length} in all, ${sec.toFixed(0)} s, ${num(kb)} kB. Characters used in all runs: ${num(account().used)}.`);
  if (report.length) console.log(`Listen to these ${report.length}:\n${report.join('\n')}`);
  return made;
}
const notMade = (failed) => {
  if (!failed.length) return;
  console.log(`Not made: ${failed.join(' ')}\nRun the same command again: what is made is kept and not paid for again.`);
  process.exitCode = 2;
};

// ---- commands ----
function lines() {
  const f = opt.lines || at('..', 'lines.csv');
  if (!fs.existsSync(f)) die('Cannot find the list of lines: ' + f);
  const rows = csv(fs.readFileSync(f, 'utf8'));
  if (!rows.length || !rows[0].id || rows[0].spoken === undefined) die(f + ' is not a list of lines');
  return { f, rows };
}
async function sample() {
  const S = load(at('sample.json')),
    { rows } = lines(),
    all = S.scene.map(([gap, id]) => {
      const row = rows.find((r) => r.id === id) || die(`sample.json: there is no line called ${id}`);
      return { ...plan(row, man.pick[id] || 1), gap };
    }),
    c = count(all, true);
  console.log(`${S.title}. Voices: "${set}"\n`);
  for (const l of all) console.log(`${l.by.padEnd(9)} ${cast.speakers[l.by][set].name.padEnd(9)} ${String(cost([l])).padStart(4)}${has(l.k) ? ' made' : '     '}  ${l.tag ? l.tag + ' ' : ''}${l.say}`);
  console.log(`\n${all.length} lines, ${new Set(all.map((l) => l.by)).size} voices, ${num(all.reduce((s, l) => s + cost([l]), 0))} characters in all.`);
  tell(c);
  if (c.miss.length && !opt.go) return console.log('\nThis was only a count. Add --go to make the clips and the scene.');
  const failed = c.miss.length ? await spend(c) : [];
  const made = finishAll(all, (l) => work('sample', `${l.id}.${set}.mp3`));
  notMade(failed);
  if (made.length < all.length) return console.log('The scene is not mixed: some lines are missing.'), void (process.exitCode = 2);
  const out = work('sample', `sample-${set}.mp3`),
    m = scene(made, out, S.title);
  console.log(`\nThe scene: ${path.relative(process.cwd(), out)}, ${m.sec.toFixed(1)} s, ${m.lufs.toFixed(1)} LUFS.${m.sec < 45 || m.sec > 60 ? ' It was meant to be 45 to 60 s: change the pauses in sample.json.' : ''}`);
}
async function main() {
  if (command === 'check') return check();
  if (command === 'sample') return sample();
  const { f, rows } = lines();
  let only = opt.only && opt.only.split(',').map((p) => [p, glob(p)]);
  for (const [p, g] of only || []) if (!rows.some((r) => g.test(r.id) || g.test(r.speaker))) die(`No line matches ${p} in --only`);
  if (opt.pick) {
    const ids = [];
    for (const p of opt.pick.split(',')) {
      const [, id, n] = /^(.+)=([1-5])$/.exec(p) || [],
        row = rows.find((r) => r.id === id);
      if (!row) die('--pick wants id=number, for example ll.picture=2');
      if (!has(plan(row, +n).k)) die(`Version ${n} of ${id} is not made yet. Make it with --takes ${Math.max(2, n)} --only ${id}`);
      man.pick[id] = +n;
      ids.push([id, glob(id)]);
    }
    store(MAN, man);
    only ||= ids; // the new clip is cut now, whatever else is missing
  }
  const want = rows.filter((r) => (!only || only.some(([, g]) => g.test(r.id) || g.test(r.speaker))) && (!tryVoice || r.speaker === tryVoice[0]));
  if (!want.length) die('No line is left to make with these options');
  const all = [];
  for (let t = 1; t <= TAKES; t++) for (const r of want) all.push(plan(r, TAKES > 1 ? t : man.pick[r.id] || 1));
  const c = count(all),
    todo = new Set(c.miss.map((l) => l.k)),
    by = {};
  for (const l of all) {
    const b = (by[l.by] ||= [0, 0, 0, 0]);
    b[0]++;
    b[1] += l.say.length;
    if (todo.has(l.k)) b[2]++;
  }
  for (const g of c.jobs) by[g[0].by][3] += cost(g);
  console.log(`${path.relative(process.cwd(), f)}\nmodel ${cast.model}, voices "${set}"\n\n${'speaker'.padEnd(10)}${'voice'.padEnd(12)} lines  letters  to make  characters`);
  for (const [n, b] of Object.entries(by)) console.log(n.padEnd(10) + (tryVoice ? tryVoice[1].slice(0, 10) : cast.speakers[n][set].name).padEnd(12) + String(b[0]).padStart(6) + num(b[1]).padStart(9) + String(b[2]).padStart(9) + num(b[3]).padStart(12));
  tell(c);
  if (!opt.go && !opt.post && !opt.pick && c.miss.length) return console.log('\nThis was only a count. Add --go to make them.');
  const failed = opt.go && c.miss.length ? await spend(c) : [];
  const dir = opt.out ? path.resolve(opt.out) : MOCK ? work('out') : at('..'),
    ver = (l) => (TAKES > 1 ? `.t${l.take}` : '');
  finishAll(all, (l) => (tryVoice ? work('auditions', `${l.id}__${l.voice}${ver(l)}.mp3`) : TAKES > 1 ? work('takes', `${l.id}${ver(l)}.mp3`) : path.join(dir, l.id + '.mp3')));
  const ids = new Set(rows.map((r) => r.id)),
    old = TAKES > 1 || tryVoice || !fs.existsSync(dir) ? [] : fs.readdirSync(dir).filter((x) => x.endsWith('.mp3') && !x.endsWith('.part.mp3') && !ids.has(x.slice(0, -4)));
  if (old.length) console.log(`No longer in the script, can be deleted: ${old.join(' ')}`);
  notMade(failed);
}
main().catch((e) => die(e instanceof Refused ? e.message : e.stack || e));
