// A stand-in for api.elevenlabs.io on this machine, for test.mjs. It costs nothing and knows nothing: the "voices" are tones, one pitch
// for each line, so a test can hear whether a recording was cut in the right place.
// By hand: node voice/tool/mock.mjs 8123, then ELEVENLABS_MOCK=http://127.0.0.1:8123 VOICE_WORK=/tmp/voicework node voice/tool/generate.mjs check
import http from 'node:http';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ffmpeg } from './audio.mjs';
const SR = 44100;
export const pitch = (say) => 400 + ([...say].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 60) * 40;
// text: lines with an empty line between them. Tags are not spoken. Returns the samples and the time of each letter
export function speak(text, { gap = 0.35, level = 0.3, stop = 0.12 } = {}) {
  const say = text.replace(/\[[^\]]*\]\s*/g, (m) => '\0'.repeat(m.length)),
    x = [],
    from = [],
    to = [];
  const sound = (s, f) => {
    for (let i = 0, n = Math.round(s * SR), a = x.length; i < n; i++) x.push(f ? level * Math.min(1, i / 200, (n - i) / 200) * Math.sin((2 * Math.PI * f * (a + i)) / SR) : 0);
  };
  sound(0.12);
  for (const line of say.split('\n\n')) {
    const f = pitch(line.replaceAll('\0', ''));
    if (from.length) for (let i = 0; i < 2; i++) from.push(x.length / SR), sound(gap / 2), to.push(x.length / SR);
    for (const c of line) {
      from.push(x.length / SR);
      if (c === ' ') sound(0.045);
      else if (c === '.' || c === ',') sound(stop); // a pause inside a line, shorter than between lines
      else if (c !== '\0') sound(0.068, f);
      to.push(x.length / SR);
    }
  }
  sound(0.15);
  return { x: Float32Array.from(x), alignment: { characters: [...text], character_start_times_seconds: from, character_end_times_seconds: to } };
}
export const mp3 = (x) => spawnSync(ffmpeg(), ['-v', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', '-'], { input: Buffer.from(x.buffer), maxBuffer: 1 << 28 }).stdout;
const cast = JSON.parse(fs.readFileSync(new URL('./cast.json', import.meta.url), 'utf8'));
// next: what to do with the coming voice requests, one for each. A function (req, res, text) that answers, or an object that changes
// the usual answer: {audio, alignment, gap, stop, level, cost}. late: the number of used characters on the account does not move
export async function mock(port = 0) {
  const M = { tier: 'free', used: 0, late: false, limit: 10000, seen: [], made: [], next: [], always: null, library: new Set(), shared: new Map(), mine: new Set(Object.values(cast.speakers).map((s) => s.default.id)), tiers: {} };
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    const u = new URL(req.url, 'http://x'),
      send = (o, head = {}, code = 200) => (res.writeHead(code, { 'content-type': 'application/json', ...head }), res.end(JSON.stringify(o)));
    M.seen.push({ method: req.method, url: req.url, headers: req.headers, body });
    const fail = (code, status, message) => send({ detail: { status, message } }, {}, code);
    if (M.reply?.(u, fail, send)) return;
    if (u.pathname === '/v1/user/subscription') return send({ tier: M.tier, status: M.tier === 'free' ? 'free' : 'active', character_count: M.used, character_limit: M.limit, next_character_count_reset_unix: 1801094400 });
    if (u.pathname === '/v2/voices') {
      const all = [...M.mine].map((id) => ({ voice_id: id, name: 'v' + id.slice(0, 3), category: 'premade', labels: {}, available_for_tiers: M.tiers[id] || [] })),
        n = +(u.searchParams.get('next_page_token') || 0),
        size = M.page || 100;
      return send({ voices: all.slice(n, n + size), has_more: n + size < all.length, total_count: all.length, next_page_token: n + size < all.length ? String(n + size) : null });
    }
    // the library. The voices there are not known by /v1/voices/<id>
    if (u.pathname === '/v1/shared-voices') return send({ voices: [...M.shared].filter(([id, v]) => (id + v.name).includes(u.searchParams.get('search'))).map(([voice_id, v]) => ({ voice_id, rate: 1, ...v })), has_more: false });
    if (u.pathname.startsWith('/v1/voices/')) return M.library.has(u.pathname.slice(11)) ? send({ voice_id: u.pathname.slice(11) }) : fail(404, 'voice_not_found', 'A voice with that id was not found.');
    const v = /^\/v1\/text-to-speech\/(\w+)\/with-timestamps$/.exec(u.pathname);
    if (!v || req.method !== 'POST') return fail(404, 'not_found', 'Not found');
    const { text } = JSON.parse(body),
      how = M.next.shift() ?? M.always ?? {};
    if (typeof how === 'function') return how({ req, res, text, fail, send });
    const s = speak(text, how),
      cost = how.cost ?? text.length;
    if (!M.late) M.used += cost;
    M.made.push(text);
    send({ audio_base64: (how.audio ?? mp3(s.x)).toString('base64'), alignment: how.alignment === undefined ? s.alignment : how.alignment, normalized_alignment: null }, how.silent ? {} : { 'character-cost': String(cost) });
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  M.url = `http://127.0.0.1:${server.address().port}`;
  M.close = () => (server.closeAllConnections(), server.close());
  return M;
}
if (process.argv[1]?.endsWith('mock.mjs')) mock(+process.argv[2] || 8123).then((m) => console.log(m.url));
