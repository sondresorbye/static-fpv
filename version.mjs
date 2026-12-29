// What the title page says about itself: Version 0.2.0 · 28 Dec 2026 · 2fae78c. `node version.mjs` prints what a build would say now.
// The number is in package.json. Date and commit are the commit's own, so the same commit always gives the same page.
import { execFileSync } from 'child_process';
import fs from 'fs';
import { fileURLToPath } from 'url';
const root = fileURLToPath(new URL('.', import.meta.url)),
  git = (...a) => execFileSync('git', ['--no-optional-locks', ...a], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(),
  MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
  MADE_OF = ['src', 'voice', 'build.mjs', 'steady.mjs', 'version.mjs', 'package.json', 'package-lock.json'];
export function version() {
  const number = 'Version ' + JSON.parse(fs.readFileSync(root + 'package.json', 'utf8')).version;
  try {
    if (git('rev-parse', '--show-prefix')) return number; // a copy inside somebody else's repository
    // the whole hash is cut here: how short git makes it depends on how much history there is
    const [hash, day] = git('log', '-1', '--format=%H %cs').split(' '),
      [y, m, d] = day.split('-').map(Number),
      changed = git('status', '--porcelain', '--untracked-files=no', '--', ...MADE_OF);
    return `${number} · ${d} ${MONTHS[m - 1]} ${y} · ${hash.slice(0, 7)}${changed ? ' (changed)' : ''}`;
  } catch {
    return number; // no git, or not a repository
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(version());
