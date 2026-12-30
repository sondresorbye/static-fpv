// The game in Node for a Python test (test/lib.py). One line of JSON in, one line out. Not run by hand.
import fs from 'fs';
import readline from 'readline';
import { boot, evaluate, timers, real } from './sim.mjs';
// A pipe takes 64 kB at a time: writeSync() may write only a part, or say EAGAIN until the other end has read
const send = (o) => {
    const b = Buffer.from(JSON.stringify(o) + '\n');
    for (let i = 0; i < b.length; )
      try {
        i += fs.writeSync(1, b, i);
      } catch (e) {
        if (e.code !== 'EAGAIN') throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2);
      }
  },
  text = (a) => a.map((x) => (typeof x === 'string' ? x : x instanceof Error ? x.stack : JSON.stringify(x))).join(' ');
for (const k of ['log', 'info', 'warn', 'error']) console[k] = (...a) => send({ con: k, text: text(a) });
process.on('uncaughtException', (e) => send({ err: e.message, stack: e.stack }));
process.on('unhandledRejection', (e) => send({ err: String((e && e.message) || e), stack: e && e.stack }));
const fail = (e) => ({ error: String((e && e.stack) || e) }),
  find = (s) => {
    const e = document.querySelector(s);
    if (!e) throw new Error('nothing here is ' + s);
    if (!e._shown) throw new Error('not shown: ' + s);
    return e;
  },
  code = { ' ': 'Space', Control: 'ControlLeft', Shift: 'ShiftLeft' },
  key = (type, k) => {
    const c = code[k] || (/^[a-z]$/i.test(k) ? 'Key' + k.toUpperCase() : /^\d$/.test(k) ? 'Digit' + k : k),
      at = document.activeElement,
      go = at.dispatchEvent(new Event(type, { key: k, code: c, bubbles: true, cancelable: true, repeat: false }));
    if (type === 'keydown' && go && (k === 'Enter' || k === ' ') && at.tagName === 'BUTTON') at.click();
  },
  DO = {
    boot: async (m) => void (await boot({ ...m, init: m.init })),
    eval: (m) => evaluate(m.code, m.arg),
    // a little at a time, so that promises get their turn in between
    wait: async (m) => {
      for (let t = m.ms; t > 0; t -= 20) {
        timers.wait(Math.min(20, t));
        await new Promise((r) => real.setImmediate(r));
      }
    },
    click: (m) => {
      const e = find(m.sel);
      e.dispatchEvent(new Event('mousedown', { bubbles: true, button: 0 }));
      e.focus();
      e.click();
    },
    key: (m) => {
      if (m.type !== 'keyup') key('keydown', m.key);
      if (m.type !== 'keydown') key('keyup', m.key);
    },
    size: (m) => {
      innerWidth = m.w;
      innerHeight = m.h;
      dispatchEvent(new Event('resize'));
    },
    store: () => Object.fromEntries(localStorage.m),
  };
for await (const line of readline.createInterface({ input: process.stdin })) {
  const m = JSON.parse(line);
  try {
    const v = await DO[m.do](m);
    timers.run();
    send({ ok: v === undefined ? null : v });
  } catch (e) {
    send(fail(e));
  }
}
process.exit(0);
