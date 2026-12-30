// The publishing, run here: every shell step of docs/publish-workflow.txt in a fresh copy of the repo, with a small film on a branch of a pretend
// GitHub. Without a film, with one, and everything that must stop it. node test/publish.mjs [workflow file]
// The file is what the owner pastes into .github/workflows: a session may not push there. NODE steps like npm ci are left out: what they do is here already
import { execFileSync, spawnSync } from 'child_process';
import { createHash } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
const ROOT = path.resolve(new URL('..', import.meta.url).pathname),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-')),
  repo = tmp + '/repo',
  pub = tmp + '/github/me/game',
  text = fs.readFileSync(process.argv[2] || ROOT + '/docs/publish-workflow.txt', 'utf8'),
  steps = {};
for (const m of text.matchAll(/^ {6}- name: (.*)\n {8}run: \|\n((?: {10}.*\n|\s*\n)+)/gm)) steps[m[1]] = m[2].replace(/^ {10}/gm, '');
const git = (at, ...a) => execFileSync('git', ['-C', at, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(),
  // as GitHub runs a step: shell: bash
  run = (name, env = {}) => {
    const f = tmp + '/step.sh';
    fs.writeFileSync(f, steps[name]);
    const r = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', f], { cwd: repo, encoding: 'utf8', env: { ...process.env, GITHUB_SERVER_URL: 'file://' + tmp + '/github', GITHUB_REPOSITORY: 'me/game', RETRY: '0', ...env } });
    return { code: r.status, out: (r.stdout + r.stderr).trim() };
  };
let bad = 0,
  nr = 0;
const ok = (name, c, x) => (c || bad++, console.log((c ? 'OK   ' : 'FAIL ') + name, c ? '' : x));
try {
  git(ROOT, 'clone', '-q', '--no-hardlinks', ROOT, repo);
  fs.rmSync(repo + '/src/story/opening.json', { force: true });
  fs.symlinkSync(ROOT + '/node_modules', repo + '/node_modules');
  const film = Buffer.alloc(3e5, 'a film '),
    named = repo + '/src/story/opening.json',
    o = { file: 'opening.mp4', branch: 'media/opening', size: film.length, sha256: createHash('sha256').update(film).digest('hex'), sec: 60 },
    ALL = ['Collect the page', 'Fetch the opening film', 'Check the page', 'Stop if there is a secret'],
    site = () => fs.readdirSync(repo + '/_site').sort().join();
  ok('the steps are found', ALL.every((n) => steps[n]) && Object.keys(steps).length === ALL.length, Object.keys(steps));
  fs.mkdirSync(pub, { recursive: true });
  git(pub, 'init', '-q', '-b', 'main');
  git(pub, 'commit', '-q', '--allow-empty', '-m', 'game');
  // the film alone on its branch, with no history in common with main
  const put = (name, b, branch) => {
    git(pub, 'checkout', '-q', '--orphan', 'new' + nr++);
    fs.writeFileSync(pub + '/' + name, b);
    git(pub, 'add', '-A');
    git(pub, 'commit', '-q', '-m', 'film');
    git(pub, 'branch', '-f', branch);
    git(pub, 'rm', '-qrf', '.');
  };
  put('opening.mp4', film, 'media/opening');
  put('other.txt', 'x', 'media/empty');
  const all = (json) => {
    json ? fs.writeFileSync(named, typeof json === 'string' ? json : JSON.stringify(json)) : fs.rmSync(named, { force: true });
    execFileSync('rm', ['-rf', repo + '/_site']);
    for (const n of ALL) {
      const r = run(n);
      if (r.code) return { stop: n, ...r };
    }
    return { site: site() };
  };
  const build = (env = {}) => spawnSync('node', ['build.mjs'], { cwd: repo, encoding: 'utf8', env: { ...process.env, ...env } });
  let r = build();
  ok('it builds without a film', !r.status && /self\.FILM=0</.test(fs.readFileSync(repo + '/dist/static.html', 'utf8')), r.stderr);
  r = all(null);
  ok('no film named: the page alone, as before', r.site === '.nojekyll,index.html', r);
  fs.writeFileSync(named, JSON.stringify(o));
  r = build();
  ok('it builds with a film named', !r.status && fs.readFileSync(repo + '/dist/static.html', 'utf8').includes(o.sha256), r.stderr);
  r = all(o);
  ok('a film named: it lies beside the page, the same byte for byte', r.site === '.nojekyll,index.html,opening.mp4' && fs.readFileSync(repo + '/_site/opening.mp4').equals(film), r);
  const extra = (f) => (fs.writeFileSync(repo + '/_site/' + f, 'x'), run('Stop if there is a secret'));
  r = extra('more.txt');
  ok('anything else beside them stops it', r.code === 1 && /more than the page/.test(r.out), r);
  const stops = (name, json, say) => {
    const r = all(json);
    ok(name + ' stops it', r.stop === 'Fetch the opening film' && r.code === 1 && r.out.includes('::error::') && say.test(r.out), r);
    console.log('       ' + (r.out || '').split('\n').find((l) => l.includes('::error::')));
  };
  stops('another film than the one named', { ...o, sha256: 'b'.repeat(64) }, /not the one/);
  stops('a wrong size', { ...o, size: 5 }, /bytes/);
  stops('no such branch', { ...o, branch: 'media/nothing' }, /could not be fetched/);
  stops('a branch without the film', { ...o, branch: 'media/empty' }, /no opening.mp4/);
  stops('another file name', { ...o, file: '../index.html' }, /not right/);
  stops('a branch that is none', { ...o, branch: '--upload-pack=x' }, /not right/);
  stops('a named file that cannot be read', '{', /not right/);
  all(null);
  r = extra('opening.mp4');
  ok('a film that nobody has named stops it', r.code === 1, r);
  // a later film: only opening.json and the branch change
  const later = Buffer.alloc(4e5, 'the next film ');
  put('opening.mp4', later, 'media/opening');
  r = all({ ...o, size: later.length, sha256: createHash('sha256').update(later).digest('hex') });
  ok('a later film needs no change here', r.site === '.nojekyll,index.html,opening.mp4', r);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(bad ? 1 : 0);
