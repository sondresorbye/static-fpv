// The progress of the player, in one file he can copy: progress.json in the folder of the program. A half-written file cannot happen: it is written
// beside the old one and then put in its place, and the one before is kept as progress.old.json.
const fs = require('fs');
const path = require('path');
const LIMIT = 4e6,
  good = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.entries(o).every(([k, v]) => k.startsWith('frontlinje.') && typeof v === 'string');
class Progress {
  constructor(dir) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'progress.json');
    this.old = path.join(dir, 'progress.old.json');
  }
  // {key: text}, or null when there is nothing yet
  read() {
    for (const f of [this.file, this.old])
      try {
        const o = JSON.parse(fs.readFileSync(f, 'utf8')).saved;
        if (good(o)) return o;
      } catch {}
    return null;
  }
  write(o) {
    if (!good(o)) return false;
    const s = JSON.stringify({ game: 'Static', saved: o }, null, 1);
    if (s.length > LIMIT) return false;
    try {
      const t = this.file + '.new',
        h = fs.openSync(t, 'w');
      fs.writeSync(h, s);
      fs.fsyncSync(h);
      fs.closeSync(h);
      // only a whole file is worth keeping as the one before
      try {
        if (good(JSON.parse(fs.readFileSync(this.file, 'utf8')).saved)) fs.copyFileSync(this.file, this.old);
      } catch {}
      fs.renameSync(t, this.file);
      return true;
    } catch (e) {
      console.error('progress: ' + e.message);
      return false;
    }
  }
}
module.exports = { Progress };
