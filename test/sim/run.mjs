// Runs commands side by side and says how each one went. For quick.mjs and release.mjs.
// job: { name, cmd: [program, ...args], cwd, env, cores (how many it needs, 1), limit (seconds) }
// It failed if its exit code is not 0, or if it wrote a line that starts with FAIL, FEIL, ERR or a Python error: several older tests only print.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ROOT } from './bundle.mjs';
export const cores = +process.env.CORES || os.cpus().length; // CORES=3: when somebody else uses the machine too
const BAD = /^\s*(FAIL|FEIL|ERR)\b|^Traceback|^\w*Error:/m;
export async function run(jobs, { slots = cores, log = null, quiet = true } = {}) {
  const t0 = Date.now(),
    left = jobs.slice(),
    out = [];
  let used = 0,
    wake = null;
  const start = (j) => {
    const need = Math.min(j.cores || 1, slots),
      a = Date.now();
    used += need;
    let text = '';
    const c = spawn(j.cmd[0], j.cmd.slice(1), { cwd: j.cwd || path.join(ROOT, 'test'), env: { ...process.env, PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1', ...j.env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true }),
      stop = setTimeout(() => {
        text += `\nFAIL stopped after ${j.limit || 900} s\n`;
        try {
          process.kill(-c.pid, 'SIGKILL'); // with everything it started
        } catch {}
      }, (j.limit || 900) * 1000);
    c.stdout.on('data', (d) => (text += d));
    c.stderr.on('data', (d) => (text += d));
    const done = (code) => {
      if (!stop.done) stop.done = 1;
      else return;
      clearTimeout(stop);
      used -= need;
      const bad = code !== 0 || BAD.test(text),
        r = { name: j.name, sec: (Date.now() - a) / 1000, code, bad, checks: (text.match(/^\s*OK\b/gm) || []).length, text };
      out.push(r);
      if (log) fs.writeFileSync(path.join(log, j.name.replace(/[^\w.-]+/g, '_') + '.txt'), text);
      console.log(`${bad ? 'FAIL' : 'OK  '} ${j.name.padEnd(34)} ${r.sec.toFixed(1).padStart(6)} s${r.checks ? `  ${r.checks} checks` : ''}`);
      if (bad) {
        const l = text.split('\n').filter((x) => x.trim()),
          f = l.filter((x) => BAD.test(x));
        console.log((f.length ? f : l.slice(-12)).slice(0, 15).map((x) => '       ' + x.slice(0, 400)).join('\n'));
      }
      wake && wake();
    };
    c.on('error', (e) => {
      text += 'Error: ' + e.message;
      done(1);
    });
    c.on('close', done);
  };
  while (left.length || used) {
    // the first one that fits
    for (let i = 0; i < left.length; i++)
      if (used + Math.min(left[i].cores || 1, slots) <= slots) start(left.splice(i--, 1)[0]);
    if (used) await new Promise((r) => (wake = r));
  }
  const bad = out.filter((r) => r.bad),
    sec = (Date.now() - t0) / 1000;
  console.log(`\n${bad.length ? 'FAIL' : 'OK'}: ${out.length - bad.length} of ${out.length} in ${sec.toFixed(0)} s${bad.length ? ', wrong: ' + bad.map((r) => r.name).join(', ') : ''}`);
  return { bad: bad.length, sec, out };
}
