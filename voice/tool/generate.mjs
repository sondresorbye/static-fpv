#!/usr/bin/env node
// Makes the radio voices once, with ElevenLabs, so that they can be shipped as sound files. See README.md.
// Without --go nothing is sent and nothing is spent.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decode, finish, frames, pauses, quietest, ffmpeg } from './audio.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)),
  at = (...p) => path.join(here, ...p);
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  // Node's fetch only uses a proxy if it is told to when it starts
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NO_PROXY: [process.env.NO_PROXY, 'localhost,127.0.0.1'].filter(Boolean).join() } });
  process.exit(r.status ?? 1);
}
const HELP = `node generate.mjs                 what is missing, how many characters, what it costs. Sends nothing
node generate.mjs --go            makes what is missing or changed
node generate.mjs status          plan and credits left (free)
node generate.mjs voices          are the voices in cast.json there for this account (free)
  --only Odell,ll.picture,db.*    speakers, ids or patterns
  --takes 3                       three versions of each line, in takes/. Then: --pick ll.picture=2
  --voice Odell=ID                try another voice, result in auditions/. If it is chosen, it is not paid for again
  --set default|infinity          which column of voices in cast.json
  --max 5000                      stop this run after so many characters. All runs together: ${60000}
  --post                          cut and level again from the recordings already paid for (free)
  --no-group                      one request for each line, also the short ones
  --lines FILE  --out DIR         default: the game's voice/lines.csv, and out/`;
const A = process.argv.slice(2),
  has = (k) => A.includes(k),
  val = (k, d) => (has(k) ? A[A.indexOf(k) + 1] : d),
  die = (s) => {
    console.error(clean(s));
    process.exit(1);
  };
const CAP = 60000; // characters, all runs together
const USD = 0.08; // for 1000 characters with v3 and v4, elevenlabs.io/pricing/api, December 2026

// ---- the key: read when the script runs, sent to one place only, never printed ----
const MOCK = process.env.ELEVENLABS_MOCK; // http://127.0.0.1:port, for the test. Never gets the real key
if (MOCK && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(MOCK)) throw new Error('ELEVENLABS_MOCK must be on this machine');
const BASE = MOCK || 'https://api.elevenlabs.io';
let key = '';
const clean = (s) => {
  s = String(s);
  if (key) s = s.replaceAll(key, '***');
  return s.replace(/\bsk_[A-Za-z0-9]{8,}/g, '***');
};
function getKey() {
  if (key) return key;
  if (MOCK) return (key = 'mock-key');
  key = process.env.ELEVENLABS_API_KEY || '';
  const f = process.env.ELEVENLABS_ENV || '/home/claude/.secrets/elevenlabs.env';
  if (!key && fs.existsSync(f)) key = (/^\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*["']?([^"'\s]+)/m.exec(fs.readFileSync(f, 'utf8')) || [])[1] || '';
  if (!key) die('No key. Set it for this window first:  read -s ELEVENLABS_API_KEY && export ELEVENLABS_API_KEY');
  return key;
}

// ---- requests ----
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Refused extends Error {
  constructor(status, code, msg) {
    super(msg);
    this.status = status;
    this.code = code;
  }
}
function explain(status, body) {
  let d = body;
  try {
    d = JSON.parse(body).detail ?? JSON.parse(body);
  } catch {}
  const code = d?.code || d?.status || d?.type || '',
    msg = Array.isArray(d) ? d.map((e) => `${(e.loc || []).join('.')}: ${e.msg}`).join('; ') : d?.message || String(body).slice(0, 200);
  const say = {
    401: /quota/i.test(code + msg) ? 'the credits are used up' : /permission/i.test(code + msg) ? 'the key lacks a permission' : 'the key is not accepted',
    402: 'this needs a paid plan, or more credits',
    403: 'not allowed for this key or plan',
    404: 'no such voice or address',
    422: 'the request is not valid',
    429: 'too many requests at once',
  }[status];
  return new Refused(status, code, clean(`HTTP ${status}${say ? ', ' + say : ''}: ${msg}${code && !msg.includes(code) ? ` (${code})` : ''}`));
}
async function call(url, body, unsure = () => {}) {
  for (let n = 1; ; n++) {
    let r, why;
    try {
      r = await fetch(BASE + url, { method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(120000), headers: { 'xi-api-key': getKey(), ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
      if (r.ok) return { data: await r.json(), head: r.headers };
      why = explain(r.status, await r.text());
      if (r.status !== 429 && r.status < 500) throw why;
      if (/quota/i.test(why.code)) throw why;
    } catch (e) {
      if (e instanceof Refused) {
        if (e.status !== 429 && e.status < 500) throw e;
      }
      why = e;
      // no answer: it may have been made and paid for all the same
      if (!(e instanceof Refused)) {
        const c = e.cause?.code || e.cause?.message || e.message;
        if (/ENOTFOUND|ECONNREFUSED|EAI_AGAIN|403|tunnel|CONNECT/i.test(c)) throw new Refused(0, 'network', `${new URL(BASE).host} cannot be reached from here (${clean(c).split('\n')[0]})`);
        unsure();
        why = new Refused(0, 'network', 'no answer: ' + clean(c));
      }
    }
    if (n >= 5) throw why;
    const s = Math.min(60, +(r?.headers.get('retry-after') || 0) || 2 ** n + Math.random());
    console.log(`  ${why.message}. Tries again in ${s.toFixed(0)} s`);
    await wait(s * 1000);
  }
}

// ---- files ----
const load = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d),
  store = (f, o) => {
    fs.writeFileSync(f + '.part', JSON.stringify(o, null, 1));
    fs.renameSync(f + '.part', f);
  };
const WORK = process.env.VOICE_WORK || here, // the test keeps its own recordings and accounts
  work = (...p) => path.join(WORK, ...p);
for (const d of ['raw', 'out', 'takes', 'auditions']) fs.mkdirSync(work(d), { recursive: true });
const cast = load(at('cast.json')),
  set = val('--set', cast.set),
  MAN = work('manifest.json'),
  man = load(MAN, { takes: {}, pick: {} });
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
const listFile = [val('--lines'), at('lines.csv'), at('../w-eng/voice/lines.csv'), at('../lines.csv')].find((f) => f && fs.existsSync(f));

// ---- what is said, by whom and how ----
// The directions are written for people. The model gets the few words of them that it can act on.
const HINT = [
  [/whisper|hushed|breath held/, 'whispers'],
  [/short of breath|out of breath|no breath left/, 'out of breath'],
  [/shout|loud|over noise|calls for help/, 'shouting over noise'],
  [/desperate/, 'desperate'],
  [/in pain|through his teeth/, 'in pain'],
  [/\bfast\b|quick|brisk|urgent|pressed/, 'quickly'],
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
const over = Object.entries(cast.lines).map(([p, o]) => [glob(p), o]);
const tryVoice = val('--voice') && val('--voice').split('=');
function plan(row, take) {
  const who = cast.speakers[row.speaker];
  if (!who) die(`${row.speaker} is not in cast.json`);
  const o = Object.assign({}, ...over.filter(([r]) => r.test(row.id)).map((x) => x[1])),
    own = /^((?:\[[^\]]*\]\s*)*)/.exec(row.spoken_with_tags)[1].trim(),
    hint = o.tag ?? who.tag ?? (HINT.find(([r]) => r.test(row.direction.toLowerCase())) || [])[1],
    tag = own || (hint ? `[${hint}]` : ''),
    say = Object.entries(cast.say).reduce((s, [a, b]) => s.replaceAll(a, b), o.say ?? row.spoken),
    voice = tryVoice && tryVoice[0] === row.speaker ? tryVoice[1] : who[set]?.id,
    settings = { ...cast.settings, ...who.settings, ...o.settings },
    model = o.model || who.model || cast.model;
  if (!voice) die(`${row.speaker} has no voice in the set "${set}"`);
  const k = crypto.createHash('sha256').update(JSON.stringify([say, tag, voice, model, settings, cast.language, take])).digest('hex').slice(0, 20);
  return { id: row.id, by: row.speaker, say, tag, voice, settings, model, take, k, solo: !!o.solo };
}
const seedOf = (k) => parseInt(k.slice(0, 8), 16);
const cost = (g) => textFor(g).length;
// several short lines in one go: a word on its own often comes out strange, and the voice stays the same
const textFor = (g) => g.map((l, i) => (l.tag && (i === 0 || l.tag === '[whispers]') ? l.tag + ' ' : '') + l.say).join('\n\n');
function groups(list) {
  const G = cast.group,
    out = [];
  for (const l of list) {
    const g = out.at(-1),
      short = (x) => !x.solo && x.say.length < G.under && !has('--no-group') && !man.solo?.[x.k];
    if (g && short(l) && short(g[0]) && g[0].by === l.by && g[0].tag === l.tag && g[0].take === l.take && g[0].voice === l.voice && g[0].model === l.model && JSON.stringify(g[0].settings) === JSON.stringify(l.settings) && g.length < G.lines && cost([...g, l]) <= G.chars) g.push(l);
    else out.push([l]);
  }
  return out;
}

// ---- the account book: one row for each request, before and after ----
const BOOK = work('ledger.jsonl');
const book = (o) => fs.appendFileSync(BOOK, JSON.stringify({ t: new Date().toISOString(), ...o }) + '\n');
function used() {
  if (!fs.existsSync(BOOK)) return 0;
  const n = {};
  for (const l of fs.readFileSync(BOOK, 'utf8').split('\n').filter(Boolean)) {
    const o = JSON.parse(l);
    if (o.sent) n[o.r] = (n[o.r] || 0) + o.sent;
    else if (o.billed !== undefined) n[o.r] += o.billed - o.was; // was: what we thought it would be
  }
  return Object.values(n).reduce((a, b) => a + b, 0);
}

// ---- one request, one or more lines ----
async function make(g) {
  const l = g[0],
    text = textFor(g),
    r = crypto.randomUUID().slice(0, 8);
  book({ r, sent: text.length, ids: g.map((x) => x.id), take: l.take, voice: l.voice, model: l.model });
  let res;
  try {
    res = await call(
      `/v1/text-to-speech/${encodeURIComponent(l.voice)}/with-timestamps?output_format=${cast.output_format}`,
      { text, model_id: l.model, language_code: cast.language, voice_settings: l.settings, seed: seedOf(l.k) },
      () => book({ r, sent: text.length, retry: 1 }),
    );
  } catch (e) {
    book({ r, billed: 0, was: text.length, failed: e.message });
    throw e;
  }
  const billed = +(res.head.get('character-cost') ?? res.head.get('x-character-count') ?? text.length);
  book({ r, billed, was: text.length });
  const raw = `${r}.mp3`,
    al = res.data.alignment || res.data.normalized_alignment;
  fs.writeFileSync(work('raw', raw), Buffer.from(res.data.audio_base64, 'base64'));
  fs.writeFileSync(work('raw', r + '.json'), JSON.stringify({ text, ids: g.map((x) => x.id), alignment: al }));
  const parts = g.length === 1 ? [[0, null]] : split(work('raw', raw), g, al);
  if (!parts) {
    man.solo ||= {};
    for (const x of g) man.solo[x.k] = 1;
    store(MAN, man);
    throw new Refused(0, 'split', `could not tell ${g.length} lines apart (${raw}). They are made one by one next time`);
  }
  g.forEach((x, i) => (man.takes[x.k] = { id: x.id, take: x.take, voice: x.voice, raw, from: parts[i][0], to: parts[i][1], chars: Math.round(billed / g.length) }));
  store(MAN, man);
  return billed;
}
function split(file, g, al) {
  const x = decode(file),
    end = x.length / 48000;
  let cuts = null;
  if (al?.characters?.length) {
    const s = al.characters.map((c) => c[0] ?? ' ').join(''),
      f = frames(x);
    let p = 0;
    const span = g.map((l) => {
      const a = s.indexOf(l.say, p);
      if (a < 0) return null;
      p = a + l.say.length;
      return [al.character_start_times_seconds[a], al.character_end_times_seconds[p - 1]];
    });
    if (span.every(Boolean)) cuts = span.slice(1).map((b, i) => quietest(f, Math.min(span[i][1], b[0]) - 0.05, Math.max(span[i][1], b[0]) + 0.02));
  }
  cuts ||= pauses(x, g.length - 1);
  if (!cuts || cuts.some((c, i) => c <= (cuts[i - 1] ?? 0))) return null;
  return g.map((_, i) => [cuts[i - 1] ?? 0, cuts[i] ?? end]);
}

// ---- commands ----
const num = (n) => Math.round(n).toLocaleString('en-US');
async function status() {
  const s = (await call('/v1/user/subscription')).data;
  const left = s.character_limit - s.character_count;
  console.log(`Plan: ${s.tier} (${s.status}). Used ${num(s.character_count)} of ${num(s.character_limit)}, ${num(left)} left.` + (s.next_character_count_reset_unix ? ` New credits ${new Date(s.next_character_count_reset_unix * 1000).toISOString().slice(0, 10)}.` : ''));
  if (s.tier === 'free') console.log('The free plan: not for commercial use, "elevenlabs.io" must be named, and no voices from the library through the API.');
  return { left, tier: s.tier };
}
async function voices() {
  const mine = (await call('/v1/voices?show_legacy=true')).data.voices,
    ok = new Map(mine.map((v) => [v.voice_id, v]));
  console.log(`${mine.length} voices on the account.`);
  for (const [n, w] of Object.entries(cast.speakers)) {
    const row = [];
    for (const s of ['infinity', 'default']) {
      if (!w[s]) continue;
      let v = ok.get(w[s].id);
      if (!v)
        try {
          v = (await call('/v1/voices/' + w[s].id)).data;
        } catch (e) {
          if (e.status === 401 || e.code === 'network') throw e;
        }
      row.push(`${s}: ${w[s].name} ${v ? (ok.has(w[s].id) ? 'on the account' : 'in the library') : 'NOT AVAILABLE'}`);
    }
    console.log(n.padEnd(10) + row.join('   '));
  }
  fs.writeFileSync(work('voices.json'), JSON.stringify(mine.map((v) => ({ id: v.voice_id, name: v.name, category: v.category, labels: v.labels, description: v.description, preview: v.preview_url })), null, 1));
  console.log('Everything on the account: voices.json');
}
async function main() {
  if (has('-h') || has('--help')) return console.log(HELP);
  if (A[0] === 'status') return void (await status());
  if (A[0] === 'voices') return void (await voices());
  if (A[0] && !A[0].startsWith('--')) die(`No command called ${A[0]}\n\n${HELP}`);
  if (!listFile) die('Cannot find lines.csv. Give it with --lines');
  ffmpeg();
  const rows = csv(fs.readFileSync(listFile, 'utf8')),
    only = val('--only') && val('--only').split(',').map(glob),
    takes = +val('--takes', 1),
    want = rows.filter((r) => !only || only.some((g) => g.test(r.id) || g.test(r.speaker)));
  if (!want.length) die('No line matches --only ' + val('--only'));
  if (!(takes >= 1 && takes <= 5)) die('--takes must be from 1 to 5');
  if (has('--pick')) {
    for (const p of val('--pick').split(',')) {
      const [id, n] = p.split('=');
      if (!rows.some((r) => r.id === id) || !(+n >= 1)) die('--pick wants id=number, for example ll.picture=2');
      man.pick[id] = +n;
    }
    store(MAN, man);
  }
  const all = [];
  for (let t = 1; t <= takes; t++) for (const r of want) all.push(plan(r, takes > 1 ? t : man.pick[r.id] || 1));
  const seen = new Set(),
    miss = all.filter((l) => !man.takes[l.k] && !seen.has(l.k) && seen.add(l.k)),
    jobs = groups(miss),
    need = jobs.reduce((s, g) => s + cost(g), 0),
    spent = used(),
    limit = Math.min(+val('--max', CAP), CAP - spent);
  const by = {};
  for (const l of all) {
    const b = (by[l.by] ||= [0, 0, 0, 0]);
    b[0]++;
    b[1] += l.say.length;
    if (seen.has(l.k)) b[2]++;
  }
  for (const g of jobs) by[g[0].by][3] += cost(g);
  console.log(`${listFile}\nmodel ${cast.model}, voices "${set}"\n\n${'speaker'.padEnd(10)}${'voice'.padEnd(12)} lines  letters  to make  characters`);
  for (const [n, b] of Object.entries(by)) console.log(n.padEnd(10) + (tryVoice?.[0] === n ? tryVoice[1].slice(0, 10) : cast.speakers[n][set].name).padEnd(12) + String(b[0]).padStart(6) + num(b[1]).padStart(9) + String(b[2]).padStart(9) + num(b[3]).padStart(12));
  console.log(`\nTo make: ${miss.length} lines in ${jobs.length} requests, ${num(need)} characters, about $${((need / 1000) * USD).toFixed(2)} (or that many credits of the plan).`);
  console.log(`Used before: ${num(spent)} of ${num(CAP)}.`);
  let failed = [];
  if (!has('--go') && !has('--post') && miss.length) return console.log('\nThis was only a count. Add --go to make them.');
  if (has('--go') && miss.length) {
    if (need > limit) die(`\nStopped: ${num(need)} characters is over the limit of ${num(limit)}. Use --only, or a higher --max (never over ${num(CAP)} in all).`);
    const { left } = await status();
    if (need > left) die(`\nStopped: this needs ${num(need)} characters and the plan has ${num(left)} left. Use --only for a part of it.`);
    failed = await runAll(jobs);
  }
  // cut, level, check
  const report = [],
    dir = tryVoice ? 'auditions' : null;
  let sec = 0,
    kb = 0,
    n = 0;
  const outDir = val('--out', work('out'));
  fs.mkdirSync(outDir, { recursive: true });
  for (const l of all) {
    const t = man.takes[l.k];
    if (!t) continue;
    const name = dir && l.by === tryVoice[0] ? work('auditions', `${l.id}__${l.voice}.mp3`) : dir ? null : takes > 1 ? work('takes', `${l.id}.t${l.take}.mp3`) : path.join(outDir, l.id + '.mp3');
    if (!name) continue;
    const sig = JSON.stringify([l.k, cast.clip, t.raw, t.from]);
    man.done ||= {};
    let q = man.done[name];
    if (!q || q.sig !== sig || !fs.existsSync(name) || has('--post')) {
      q = { sig, ...finish(work('raw', t.raw), name, { from: t.from, to: t.to ?? Infinity, text: l.say, ...cast.clip }) };
      man.done[name] = q;
      if (++n % 25 === 0) store(MAN, man);
    }
    sec += q.sec;
    kb += q.kb || 0;
    if (q.bad.length) report.push(`  ${l.id}${takes > 1 ? ' take ' + l.take : ''}: ${q.bad.join(', ')}`);
  }
  store(MAN, man);
  const ids = new Set(rows.map((r) => r.id)),
    old = takes > 1 || dir ? [] : fs.readdirSync(outDir).filter((f) => f.endsWith('.mp3') && !ids.has(f.slice(0, -4)));
  console.log(`\nFinished clips: ${n} new, ${sec.toFixed(0)} s, ${num(kb)} kB in all. Characters used in all runs: ${num(used())}.`);
  if (report.length) console.log(`Listen to these ${report.length}:\n${report.join('\n')}`);
  if (old.length) console.log(`No longer in the script, can be deleted: ${old.join(' ')}`);
  if (failed.length) {
    console.log(`Not made: ${failed.join(' ')}\nRun the same command again: what is made is kept.`);
    process.exitCode = 2;
  }
}
async function runAll(jobs) {
  const failed = [],
    off = new Set(); // voices that this account cannot use
  let stop = '',
    same = 0,
    last = '',
    done = 0;
  const q = [...jobs];
  const worker = async () => {
    for (let g; !stop && (g = q.shift()); ) {
      if (off.has(g[0].voice)) {
        failed.push(...g.map((l) => l.id));
        continue;
      }
      try {
        await make(g);
        done++;
        same = 0;
        console.log(`  ${done}/${jobs.length}  ${g[0].by}: ${g.map((l) => l.id).join(' ')}`);
      } catch (e) {
        failed.push(...g.map((l) => l.id));
        console.log(`  ${g[0].by}, ${g[0].id}: ${clean(e.message)}`);
        same = e.message === last ? same + 1 : 1;
        last = e.message;
        if (e.status === 401 || e.code === 'network' || /quota|credits/i.test(e.code)) stop = e.message;
        else if (e.status === 402 || e.status === 403 || e.status === 404) off.add(g[0].voice);
        else if (same >= 3) stop = 'the same error three times';
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, +val('--at-once', 2))) }, worker));
  if (stop) {
    console.log(`Stopped: ${clean(stop)}`);
    failed.push(...q.flat().map((l) => l.id));
  }
  return failed;
}
main().catch((e) => die(e instanceof Refused ? e.message : e.stack || e));
