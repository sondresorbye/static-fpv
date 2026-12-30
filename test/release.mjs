// Everything, once before a release: node test/release.mjs            exit code 1 if anything is wrong
//   node test/release.mjs strike menu      only what has one of these words in its name
//   node test/release.mjs list             the names, without running anything
//   slots=4   how many cores it may use (default: all). fast: one size of window instead of all, as while working
// It builds the game first, so what is tested is what is in src/ now. What each one wrote ends up in test/out/ (not in git).
// A test with parts (simlib.parts) is taken apart here, so that a long one does not keep the others waiting. A new part is in it by itself,
// a new test needs a line in TESTS.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { bundle, ROOT } from './sim/bundle.mjs';
import { run, cores } from './sim/run.mjs';
import { SAVES } from './sim/saves.mjs';
const A = process.argv.slice(2),
  list = A.includes('list'),
  fast = A.includes('fast'),
  slots = +(A.find((a) => a.startsWith('slots=')) || '').slice(6) || cores,
  only = A.filter((a) => a !== 'list' && a !== 'fast' && !a.startsWith('slots=')),
  here = path.join(ROOT, 'test'),
  out = path.join(here, 'out'),
  pack = path.join(out, 'sim.json'),
  node = process.execPath,
  py = process.env.PYTHON || 'python3',
  size = fast ? [] : ['all'],
  half = Math.max(2, Math.floor(slots / 2));
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

// tests in parts, and what each of them gets besides the name of the part
const PARTS = { strike: [], gap: [], feel: size, career: [], camp: [], awake: [], menu: size, screen: size },
  // name, command, cores, seconds it takes about (the long ones go first)
  p = (name, args, cores = 1, sec = 10) => ({ name, cmd: [py, ...args], cores, sec, env: { JOBS: String(cores) } }),
  n = (name, args, sec = 10) => ({ name, cmd: [node, ...args], sec }),
  TESTS = [
    p('english static', ['english.py', 'static'], 1, 1),
    p('english live', ['english.py', 'live'], 2, 65),
    n('physics', ['physics.mjs'], 2),
    n('career numbers', ['career.mjs', 'quick'], 5),
    n('no part won by only being there', ['sim/pass.mjs'], 60),
    n('missions', ['sim/smoke.mjs'], 40),
    ...Object.keys(SAVES).map((s) => n('save: ' + s, ['sim/smoke.mjs', 'saves', s], 6)),
    p('missions flown, cards, reports', ['all.py'], half, 60),
    p('grenade drone', ['bomber.py'], 1, 8),
    p('search drone', ['uav.py'], 1, 6),
    p('jammer', ['jam.py', 'size', 'fly', '6'], half, 50),
    p('ways through the ruins', ['ruins_routes.py'], 1, 5),
    p('dodging, table', ['dodge.py', 'table', '10', '1'], half, 150),
    p('what a picture may cost', ['budget.py', 'jobs=2'], 2, 260),
    n('the cards and words after a hit', ['hits.mjs'], 8),
    n('the picture after a hit shows it', ['hitview.mjs', 'v', 'max=16'], 40),
    n('Last Light to its end, also slowly', ['lastlight.mjs', 'n=10'], 45),
    p('campaign, how hard', ['hard.py', 'tur', 'daggry', 'A', 'n=4'], half, 40),
    p('Block 9, how hard', ['b9_rate.py', 'A', 'n=4'], half, 15),
    p('ways through Block 9', ['b9_routes.py'], 1, 6),
    p('the red light', ['red.py'], 1, 20),
    { name: 'what the missions share', cmd: [node, 'seams.mjs'], sec: 10 },
    { name: 'clips from the observer drone', cmd: [node, 'sim/clips.mjs'], sec: 10 },
    ...[0, 1, 2].map((i) => n(`not won by only being there, part ${i + 1} of 3`, ['sim/pass.mjs', `heap=${i}/3`], 35)),
    ...[['blokk:30', 'front:110', 'train:30', 'front:25'], ['tur:50', 'lastbus:60', 'daggry:45', 'tower:50'], ['kroner:50', 'bro:45', 'blind:45', 'blood:50'], ['blokk:25', 'tur:20', 'kroner:5', 'tur:20']].map((l, i) => ({ name: `recorded flights fly again the same, part ${i + 1} of 4`, cmd: [node, 'rec.mjs', ...l], cores: 2, sec: 60 })),
    n('sticks only: the stories', ['radioonly.mjs', 'words', 'stories'], 22),
    n('sticks only: The Front Line', ['radioonly.mjs', 'front'], 50),
    { name: 'every start, nobody on the sticks', cmd: [node, 'sim/nostick.mjs'], sec: 15 },
    p('marks and the pulse', ['mark.py'], 1, 15),
    p('The Bridge, how hard', ['rate.py', 'bro', 'A', 'B', 'n=4'], half, 40),
    p('voice player', ['voice.py'], 2, 18),
    p('music of the menu', ['music.py'], 2, 60),
    p('the photograph of the nine', ['nine.py'], 2, 60),
    p('sound of the fight', ['sound/check.py'], half, 50),
    p('Node flies as Chrome', ['same.py', 'tur', 'kroner', 'blokk', 'front', 'sec=30', 'every=30'], 2, 100),
    { name: 'recorded in Chrome, flown again', cmd: [node, 'rec_chrome.mjs'], cores: 2, sec: 330, limit: 1200 },
    p('order does not matter', ['order.py'], half, 80),
  ];
for (const [t, more] of Object.entries(PARTS)) {
  const r = spawnSync(py, [t + '.py', '--list'], { cwd: here, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${t}.py --list: ${r.stderr}`);
  const l = JSON.parse(r.stdout);
  for (const a of l.logic) TESTS.push(p(`${t} ${a}`, [t + '.py', a, ...more], 1, 10));
  for (const a of l.pictures) TESTS.push(p(`${t} ${a}`, [t + '.py', a, ...more], 2, 60));
}
const jobs = TESTS.filter((t) => !only.length || only.some((w) => t.name.includes(w))).sort((a, b) => b.sec - a.sec);
if (list) {
  console.log(jobs.map((j) => j.name).join('\n'));
  process.exit(0);
}
if (!jobs.length) {
  console.log('FAIL no test has that name. node test/release.mjs list shows them');
  process.exit(1);
}
const b = spawnSync(node, ['build.mjs'], { cwd: ROOT, encoding: 'utf8' });
if (b.status !== 0) {
  console.log('FAIL the build\n' + b.stdout + b.stderr);
  process.exit(1);
}
fs.writeFileSync(pack, JSON.stringify(await bundle()));
for (const j of jobs) j.env = { ...j.env, SIMPACK: pack };
const r = await run(jobs, { slots, log: out });
console.log('What each one wrote: test/out/');
process.exit(r.bad ? 1 : 0);
