// No method of a class is overwritten by a field with the same name: node test/names.mjs [folder with the source]
// `this.own = this.m` over a method own() is silent until somebody calls it, and then the game stops. Text only: every class in src against what
// is written on `this` inside it, and the game itself also against everybody else who writes on it (G.name = ..., Object.assign(G, { name })).
import fs from 'fs';
import path from 'path';
const SRC = path.resolve(process.argv[2] || new URL('../src', import.meta.url).pathname),
  files = fs.readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => [f, fs.readFileSync(path.join(SRC, f), 'utf8')]),
  SET = '\\s*(?:=(?![=>])|(?:\\*\\*|\\|\\||&&|\\?\\?|>>>?|<<|[-+*/%|&^])=|\\+\\+|--)',
  line = (s, i) => s.slice(0, i).split('\n').length;
let bad = 0,
  classes = 0,
  game = null;
const fail = (what, f, s, i) => (bad++, console.log(`FAIL ${what} is a method, and src/${f}:${line(s, i)} writes over it: ${s.slice(i).split('\n')[0].slice(0, 80)}`));
// who: what the object is called there
const look = (who, M, name, f, s, from = 0, to = s.length) => {
  const part = s.slice(from, to),
    all = (r, g) => { for (const m of part.matchAll(new RegExp(r, 'g'))) g(m); },
    hit = (k, m) => M.has(k) && fail(`${name}.${k}`, f, s, from + m.index);
  all(`(?<![\\w$.])${who}\\.([\\w$]+)${SET}`, (m) => hit(m[1], m));
  all(`(?:\\+\\+|--)${who}\\.([\\w$]+)`, (m) => hit(m[1], m));
  all(`Object\\.assign\\(${who}, \\{([^}]*)\\}`, (m) => { for (const k of m[1].matchAll(/(?:^|,)\s*([\w$]+)\s*(?=[:,]|$)/g)) hit(k[1], m); });
};
for (const [f, s] of files)
  for (const c of s.matchAll(/^(?:export )?(?:default )?class ([\w$]+)[^\n]*\{\n([\s\S]*?)^\}/gm)) {
    const M = new Set([...c[2].matchAll(/^ {2}(?:async )?\*?([\w$]+)\([^\n]*\{/gm)].map((m) => m[1]));
    for (const m of c[2].matchAll(/^ {2}get ([\w$]+)\(\)/gm)) if (!c[2].includes(`\n  set ${m[1]}(`)) M.add(m[1]); // the same trap, but it stops at once
    classes++;
    if (f === 'main.js' && c[1] === 'Game') game = M;
    look('this', M, c[1], f, s, c.index, c.index + c[0].length);
  }
if (!game || game.size < 25 || !game.has('start') || !game.has('toMenu')) bad++, console.log('FAIL the class Game was not found in src/main.js', game && game.size);
// src/rec plays a recorded flight, and puts its own functions over those of the game on purpose
else for (const [f, s] of files) if (!/^rec[\\/]/.test(f)) look('(?:this\\.|S\\.|this\\.S\\.)?G', game, 'Game', f, s);
if (!bad) console.log(`OK   no method is written over by a field: ${classes} classes, ${game.size} methods of the game`);
process.exit(bad ? 1 : 0);
