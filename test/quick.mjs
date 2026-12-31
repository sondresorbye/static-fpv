// The quick check, for use while working: node test/quick.mjs     under a minute, no Chrome, no built page needed, nothing is drawn.
// Language, physics, build, every mission starts and flies, a drone lost and the next one, MISSION FAILED and back to the checkpoint,
// the report, the menu, and old saves. Exit code 1 if anything is wrong. node test/quick.mjs tur blokk: only these missions.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { bundle, ROOT } from './sim/bundle.mjs';
import { run } from './sim/run.mjs';
import { SAVES } from './sim/saves.mjs';
const only = process.argv.slice(2),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'quick-')),
  pack = tmp + '/sim.json',
  node = process.execPath;
let bad = 1;
try {
  const code = await bundle();
  fs.writeFileSync(pack, JSON.stringify(code));
  const jobs = [],
    sim = (name, ...a) => ({ name, cmd: [node, 'sim/smoke.mjs', ...a], env: { SIMPACK: pack } }),
    N = Math.min(4, only.length || 4);
  if (!only.length)
    jobs.push(
      { name: 'language', cmd: ['python3', 'english.py', 'static'] },
      { name: 'physics', cmd: [node, 'physics.mjs'] },
      { name: 'numbers in the shaders', cmd: [node, 'glsl.mjs'] },
      { name: 'the order of the page', cmd: [node, 'blocks.mjs'] },
      { name: 'no method is written over by a field', cmd: [node, 'names.mjs'] },
      { name: 'build', cmd: [node, 'build.mjs'], cwd: ROOT, env: { OUT: tmp } },
    );
  if (!only.length) jobs.push({ name: 'recorded flights fly again the same', cmd: [node, 'rec.mjs'], cores: 2, env: { SIMPACK: pack } }); // the longest, so it starts first
  // the missions in four heaps, each heap one start of the game. smoke.mjs takes them from the game itself, so a new one is here at once
  for (let i = 0; i < N; i++) jobs.push(sim(only.length ? only.filter((m, j) => j % N === i).join(' ') : `missions, part ${i + 1} of ${N}`, ...only, `heap=${i}/${N}`));
  if (!only.length) jobs.push({ name: 'clips from the observer drone', cmd: [node, 'sim/clips.mjs'], env: { SIMPACK: pack } });
  if (!only.length)
    for (const [name, ...k] of [['sticks only: the stories', 'words', 'stories'], ['sticks only: on the ground and in the air', 'air']]) jobs.push({ name, cmd: [node, 'radioonly.mjs', ...k], env: { SIMPACK: pack } });
  // no part is won by flying through a gap and arriving: see sim/pass.mjs, also for the missions that are left out for now
  if (!only.length) for (let i = 0; i < 3; i++) jobs.push({ name: `not won by only being there, part ${i + 1} of 3`, cmd: [node, 'sim/pass.mjs', `heap=${i}/3`], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'a checkpoint says what was done, an opening says nothing', cmd: [node, 'deeds.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'the cards and words after a hit', cmd: [node, 'hitwords.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'the picture after a hit shows it', cmd: [node, 'hitview.mjs', 'v', 'max=12'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'Last Light to its end, also slowly', cmd: [node, 'lastlight.mjs', 'n=4'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'nothing stands in anything on The Front Line', cmd: [node, 'frontroom.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'the first drone of Last Light leaves the board', cmd: [node, 'firstdrone.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'the camera angle, the menu, and the next mission', cmd: [node, 'onward.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'the opening film, and all that can go wrong with it', cmd: [node, 'openingcases.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'publishing, with the film and without', cmd: [node, 'publish.mjs'] });
  if (!only.length) jobs.push({ name: 'what the missions share', cmd: [node, 'seams.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'what a drone hits on a vehicle', cmd: [node, 'hits.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'best times and medals', cmd: [node, 'medals.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push({ name: 'controllers', cmd: [node, 'controllers.mjs'], env: { SIMPACK: pack } });
  if (!only.length) jobs.push(...Object.keys(SAVES).map((s) => sim('save: ' + s, 'saves', s)));
  bad = (await run(jobs)).bad;
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(bad ? 1 : 0);
