// Where the flights lie: IndexedDB in the browser, on this machine only. Written in small pieces while he flies, so that everything up to the last
// few seconds is there even if the page is closed in the middle. Nothing is ever sent anywhere.
import { pack, file, json } from './pack.js';
const LIMIT = 100e6; // bytes. The oldest flights go first, those with a star last
const wait = (r) => new Promise((ok, no) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => no(r.error))));
export class Store {
  constructor(name = 'static-flights') {
    this.live = new Map(); // meta of flights that are being written, by id
    this.last = Promise.resolve();
    this.onchange = () => {};
    this.bad = '';
    this.ready = new Promise((ok, no) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('flights', { keyPath: 'key' });
        r.result.createObjectStore('parts', { keyPath: ['key', 'n'] });
      };
      r.onsuccess = () => ok((this.db = r.result));
      r.onerror = () => no(r.error);
    });
    this.ready.catch((e) => (this.bad = String(e.message || e)));
  }
  tx(mode = 'readwrite') {
    const t = this.db.transaction(['flights', 'parts'], mode);
    return [t.objectStore('flights'), t.objectStore('parts'), t];
  }
  // one thing after another, and a fault in one does not stop the next
  then(f) {
    return (this.last = this.last.then(async () => {
      try {
        await this.ready;
        await f();
      } catch (e) {
        this.bad = String(e.message || e);
        console.warn('recorder: ' + this.bad);
      }
    }));
  }
  // The recorder's side. The key is the time, so the list is in order
  open(meta, start) {
    const f = { key: Math.max(Date.now(), (this.key || 0) + 1), n: 0, bytes: 0, star: 0, meta };
    this.key = f.key;
    this.live.set(f.key, f);
    this.put(f, json(start));
    return f.key;
  }
  add(id, b, meta, now) {
    const f = this.live.get(id);
    f.meta = meta;
    this.put(f, b, now);
  }
  close(id, meta) {
    const f = this.live.get(id);
    f.meta = { ...meta, done: 1 };
    this.then(async () => {
      await this.save(f);
      this.live.delete(id);
      await this.trim();
      this.onchange();
    });
  }
  put(f, b, now) {
    const n = f.n++;
    if (now && this.db) {
      // the page is closing: no time to pack it
      f.bytes += b.length;
      const [F, P] = this.tx();
      P.put({ key: f.key, n, b, raw: 1 });
      F.put(this.row(f));
      return;
    }
    this.then(async () => {
      const z = await pack(b);
      f.bytes += z.length;
      const [F, P, t] = this.tx();
      P.put({ key: f.key, n, b: z });
      F.put(this.row(f));
      await new Promise((ok, no) => ((t.oncomplete = ok), (t.onabort = t.onerror = () => no(t.error))));
    });
  }
  row = (f) => ({ key: f.key, bytes: f.bytes, star: f.star, meta: f.meta });
  async save(f) {
    const [F] = this.tx();
    await wait(F.put(this.row(f)));
  }
  // The list's side
  async list() {
    await this.ready;
    const [F] = this.tx('readonly');
    return (await wait(F.getAll())).reverse();
  }
  star(key, on) {
    const f = this.live.get(key);
    if (f) f.star = on;
    return this.then(async () => {
      const [F] = this.tx(),
        r = await wait(F.get(key));
      if (r) await wait(F.put({ ...r, star: on }));
    });
  }
  drop(key) {
    return this.then(async () => {
      const [F, P, t] = this.tx();
      F.delete(key);
      P.delete(IDBKeyRange.bound([key, 0], [key, 1e9]));
      await new Promise((ok, no) => ((t.oncomplete = ok), (t.onabort = no)));
    });
  }
  async trim() {
    const l = (await this.list()).filter((f) => !this.live.has(f.key)).reverse();
    let n = l.reduce((a, f) => a + f.bytes, 0);
    for (const f of [...l.filter((f) => !f.star), ...l.filter((f) => f.star)]) {
      if (n <= LIMIT) break;
      n -= f.bytes;
      const [F, P] = this.tx();
      F.delete(f.key);
      await wait(P.delete(IDBKeyRange.bound([f.key, 0], [f.key, 1e9])));
    }
  }
  // everything in these flights, as one file
  async blob(keys) {
    await this.last;
    const out = [];
    for (const key of keys) {
      const [F, P] = this.tx('readonly'),
        [r, l] = await Promise.all([wait(F.get(key)), wait(P.getAll(IDBKeyRange.bound([key, 0], [key, 1e9])))]);
      if (!r || !l.length) continue;
      out.push({ meta: { ...r.meta, star: r.star }, parts: await Promise.all(l.map((p) => (p.raw ? pack(p.b) : p.b))) });
    }
    return new Blob(file(out), { type: 'application/octet-stream' });
  }
}
