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
    n('numbers in the shaders', ['glsl.mjs'], 1),
    n('the order of the page', ['blocks.mjs'], 1),
    n('no method is written over by a field', ['names.mjs'], 1),
    n('the fiber alone', ['fibre.mjs'], 1),
    n('what the nine carry', ['ninethings.mjs'], 1),
    n('the enemy aircraft, how they fly', ['airmodel.mjs'], 1),
    n('the grenade drone, how it flies', ['bomber.mjs'], 3),
    n('best times and medals', ['medals.mjs'], 8),
    n('controllers', ['controllers.mjs'], 5),
    n('what a drone hits on a vehicle', ['hits.mjs'], 13),
    // it waits for the page with a clock, and has failed beside others on a full machine. So it has all the cores, and comes when the rest is done
    { name: 'how fast the page opens', cmd: [node, 'load.mjs'], cores: slots, sec: 180 },
    n('career numbers', ['career.mjs', 'quick'], 5),
    n('no part won by only being there', ['sim/pass.mjs'], 60),
    n('a checkpoint says what was done, an opening says nothing', ['deeds.mjs'], 8),
    n('missions', ['sim/smoke.mjs'], 40),
    ...Object.keys(SAVES).map((s) => n('save: ' + s, ['sim/smoke.mjs', 'saves', s], 6)),
    p('missions flown, cards, reports', ['all.py'], half, 60),
    p('grenade drone', ['bomber.py'], 1, 8),
    p('search drone', ['uav.py'], 1, 6),
    p('jammer', ['jam.py', 'size', 'fly', '6'], half, 50),
    p('ways through the ruins', ['ruins_routes.py'], 1, 5),
    p('dodging, table', ['dodge.py', 'table', '10', '1'], half, 150),
    p('what a picture may cost', ['budget.py', 'jobs=2'], 2, 260),
    n('the cards and words after a hit', ['hitwords.mjs'], 8),
    n('the picture after a hit shows it', ['hitview.mjs', 'v', 'max=12'], 40),
    n('Last Light to its end, also slowly', ['lastlight.mjs', 'n=10'], 45),
    n('nothing stands in anything on The Front Line', ['frontroom.mjs'], 12),
    n('the camera angle, the menu, and the next mission', ['onward.mjs'], 13),
    n('the first drone of Last Light leaves the board', ['firstdrone.mjs'], 27),
    n('the opening film, and all that can go wrong with it', ['openingcases.mjs'], 32),
    n('publishing, with the film and without', ['publish.mjs'], 6),
    { name: 'the opening film in Chrome', cmd: [node, 'openingfile.mjs'], cores: 2, sec: 90 },
    p('campaign, how hard', ['hard.py', 'tur', 'daggry', 'A', 'n=4'], half, 40),
    p('Block 9, how hard', ['b9_rate.py', 'A', 'n=4'], half, 15),
    p('ways through Block 9', ['b9_routes.py'], 1, 6),
    p('the red light', ['red.py'], 1, 20),
    { name: 'what the missions share', cmd: [node, 'seams.mjs'], sec: 10 },
    { name: 'clips from the observer drone', cmd: [node, 'sim/clips.mjs'], sec: 10 },
    ...[0, 1, 2].map((i) => n(`not won by only being there, part ${i + 1} of 3`, ['sim/pass.mjs', `heap=${i}/3`], 35)),
    // the first without names: rec.mjs then takes its own list, and checks what analyse.mjs says about the flights too
    ...[[], ['tur:50', 'lastbus:60', 'daggry:45', 'tower:50'], ['kroner:50', 'bro:45', 'blind:45', 'blood:50'], ['blokk:25', 'tur:20', 'kroner:5', 'tur:20'], ['wire:50', 'ship:50', 'nightdrive:50', 'snow:50']].map((l, i) => ({ name: `recorded flights fly again the same, part ${i + 1} of 5`, cmd: [node, 'rec.mjs', ...l], cores: 2, sec: 60 })),
    n('sticks only: the stories', ['radioonly.mjs', 'words', 'stories'], 22),
    n('sticks only: on the ground and in the air', ['radioonly.mjs', 'air'], 7),
    n('The Long Wire: odd ways through the gates, and every touch takes the red drone', ['wire/odd.mjs', 'n=30'], 30),
    n('The Long Wire flown, nobody but Bram on a dead radio', ['wire/whole.mjs', 'knows', 'n=4'], 13),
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
// what quick.mjs runs must be here too. Its scripts are read from its text. build.mjs is run further down
const ran = new Set(['build.mjs', ...TESTS.flatMap((t) => t.cmd)]),
  quick = [...fs.readFileSync(path.join(here, 'quick.mjs'), 'utf8').matchAll(/'(\w[\w/-]*\.(?:mjs|py))'/g)].map((m) => m[1]),
  missing = [...new Set(quick)].filter((f) => !ran.has(f));
if (missing.length || !quick.length) {
  console.log(quick.length ? 'FAIL in quick.mjs but not in release.mjs: ' + missing.join(', ') : 'FAIL no tests found in quick.mjs');
  process.exit(1);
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
