// A small server that sends a folder as GitHub Pages does: ranges, and the page packed. rate: Mbit/s for everything together, 0 is no limit.
// It keeps a list of what was asked for: log = [{ url, t, range, sent, status, open }]
import fs from 'fs';
import http from 'http';
import path from 'path';
import zlib from 'zlib';
export async function serve(dir, o = {}) {
  const s = { rate: 0, cut: 1, ...o, log: [], t0: performance.now() },
    zip = {},
    sleep = (ms) => new Promise((f) => setTimeout(f, ms));
  let free = 0; // when the line is free again
  s.server = http.createServer(async (q, r) => {
    const url = q.url.split(/[?#]/)[0],
      f = path.join(dir, url === '/' ? 'index.html' : path.basename(url)),
      e = { url: q.url, t: performance.now() - s.t0, range: q.headers.range, sent: 0, status: 200, open: true };
    s.log.push(e);
    r.on('close', () => (e.open = false));
    if (!fs.existsSync(f)) return r.writeHead((e.status = 404)).end();
    let b, from = 0, to;
    const head = { 'cache-control': 'max-age=600' };
    if (f.endsWith('.html')) {
      b = zip[f] ||= zlib.gzipSync(fs.readFileSync(f));
      Object.assign(head, { 'content-type': 'text/html; charset=utf-8', 'content-encoding': 'gzip' });
      to = b.length;
    } else {
      b = fs.readFileSync(f);
      to = b.length;
      Object.assign(head, { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', etag: '"' + b.length + '"' });
      const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
      if (m) {
        from = +m[1];
        to = m[2] ? Math.min(b.length, +m[2] + 1) : b.length;
        e.status = 206;
        head['content-range'] = `bytes ${from}-${to - 1}/${b.length}`;
      }
    }
    r.writeHead(e.status, { ...head, 'content-length': to - from });
    for (let i = from; i < to && !r.destroyed; ) {
      if (/mp4$/.test(f) && i >= b.length * s.cut) return; // the line says no more, but does not break
      const n = Math.min(to - i, s.rate ? 16384 : 1 << 20);
      if (s.rate) {
        const now = performance.now();
        free = Math.max(free, now) + n / (s.rate * 125);
        await sleep(free - now);
      }
      if (r.destroyed) break;
      const ok = r.write(b.subarray(i, i + n));
      i += n;
      e.sent += n;
      if (!ok) await new Promise((f) => (r.once('drain', f), setTimeout(() => (r.off('drain', f), f()), 200)));
    }
    r.end();
  });
  await new Promise((f) => s.server.listen(0, '127.0.0.1', f));
  s.url = `http://127.0.0.1:${s.server.address().port}/`;
  return s;
}
