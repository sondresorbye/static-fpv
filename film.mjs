// The opening film. It never lies in main: it is opening.mp4 on a branch of its own, media/opening, and src/story/opening.json says which one it is.
//   node film.mjs FILE     a new film: checks it, writes opening.json, and says how it gets onto its branch
//   node film.mjs          fetches the one that is named, and puts it beside the page in dist/, to play it here
import { execFileSync, spawnSync } from 'child_process';
import { createHash } from 'crypto';
import fs from 'fs';
const NAME = 'src/story/opening.json',
  BRANCH = 'media/opening',
  file = process.argv[2],
  sum = (b) => createHash('sha256').update(b).digest('hex'),
  stop = (s) => (console.error(s), process.exit(1));
if (file) {
  const b = fs.readFileSync(file),
    at = {}; // where the parts of an mp4 are
  for (let i = 0; i + 8 <= b.length; ) {
    const n = b.readUInt32BE(i),
      size = n === 1 ? Number(b.readBigUInt64BE(i + 8)) : n || b.length - i;
    at[b.toString('latin1', i + 4, i + 8)] ??= i;
    if (size < 8) break;
    i += size;
  }
  if (!at.ftyp && at.ftyp !== 0) stop('This is no mp4');
  if (!(at.moov < at.mdat)) stop('The index lies at the end, so it starts slowly. First: ffmpeg -i in.mp4 -c copy -movflags +faststart out.mp4');
  if (b.length > 95e6) stop('GitHub takes no file over 100 MB');
  const h = b.indexOf('mvhd', at.moov, 'latin1') + 4,
    long = b[h] === 1,
    sec = long ? Number(b.readBigUInt64BE(h + 24)) / b.readUInt32BE(h + 20) : b.readUInt32BE(h + 16) / b.readUInt32BE(h + 12),
    o = { file: 'opening.mp4', branch: BRANCH, size: b.length, sha256: sum(b), sec: +sec.toFixed(2) };
  // how loud it is, so that the game can play it as loud as the rest, see LOUD in src/story/film.js
  const m = [...(spawnSync('ffmpeg', ['-nostats', '-i', file, '-vn', '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1e8 }).stderr || '').matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
  if (!m) stop('No sound was found in it, or there is no ffmpeg here to measure it');
  o.loud = +m[1];
  if (o.loud < -15) console.log(`Quiet: ${o.loud} LUFS. The game around it is about -11, and it cannot be turned up when it plays`);
  fs.writeFileSync(NAME, JSON.stringify(o, null, 2) + '\n');
  console.log(`${NAME} written:`, o);
  console.log(`The film itself, as the only file on ${BRANCH}. Push it BEFORE opening.json reaches main:
  B=$(git hash-object -w '${file}')
  T=$(printf '100644 blob %s\\topening.mp4\\n' $B | git mktree)
  P=$(git ls-remote origin refs/heads/${BRANCH} | cut -f1); [ -z "$P" ] || git fetch origin ${BRANCH}
  git push origin $(git commit-tree $T \${P:+-p $P} -m 'The opening film'):refs/heads/${BRANCH}`);
} else {
  if (!fs.existsSync(NAME)) stop(`No ${NAME}: the opening made in the game is shown`);
  const o = JSON.parse(fs.readFileSync(NAME, 'utf8'));
  execFileSync('git', ['fetch', '--no-tags', '--depth=1', 'origin', BRANCH], { stdio: 'inherit' });
  const b = execFileSync('git', ['cat-file', 'blob', 'FETCH_HEAD:' + o.file], { maxBuffer: 2e8 });
  if (b.length !== o.size || sum(b) !== o.sha256) stop(`The film on ${BRANCH} is not the one in ${NAME}`);
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/' + o.file, b);
  console.log(`dist/${o.file}: ${o.size} bytes`);
}
