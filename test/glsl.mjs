// The shader code in src/: pow, sqrt, log, log2 and inversesqrt are undefined for a negative number. Some graphics cards then give NaN,
// and one such dot can upset the light of the whole picture. So the first argument must be shown to be at least 0.
// node test/glsl.mjs [another src folder]     reads text only, no Chrome, well under a second
// It works out from what to what each number can go: max(0.,x), abs(x), clamp(x,0.,1.), x*x, dot(a,a), constants, and names in the same shader
// that were given such a value. A varying is never trusted: at the edge of a triangle it goes past its ends. What it cannot show fails.
// The cure is max(0.,x). OK_ANYWAY is only for what is certain for a reason this test cannot see.
import fs from 'fs';
import path from 'path';
const SRC = path.resolve(process.argv[2] || new URL('../src', import.meta.url).pathname);
// file, the argument as it is written, why it is never below 0
const OK_ANYWAY = [
  ['post.js', '1.-zu', 'only worked out while zu is between 0 and 1, the line asks first'],
  ['story/fail.js', '1.-zu', 'the same'],
  ['story/sky.js', 'k', 'k=1.-r, and what has r over 1 is thrown away just before'],
];
// smoothstep with the edges the wrong way round is undefined too, but works on every card we know of. No more of them than there are, file by file
const TURNED = {
  'armor.js': 13,
  'contact.js': 7,
  'look.js': 3,
  'post.js': 6,
  'ruins.js': 2,
  'soldier.js': 20,
  'story/bloodrun.js': 1,
  'story/canopy.js': 1,
  'story/hands.js': 1,
  'story/sky.js': 1,
  'story/storm.js': 2,
  'story/towerfall.js': 3,
  'story/town.js': 2,
  'threatfx.js': 1,
};
const RISKY = new Set(['pow', 'sqrt', 'log', 'log2', 'inversesqrt']);

// ---- the texts in a JavaScript file ----
// Gives [{ s, at }]: s the text with \0 for each ${...}, at[i] where letter i is in the file. Texts joined by + are one, with \0 for a name between
function texts(js) {
  const out = [];
  let i = 0;
  const put = (o, c, at) => {
    o.s += c;
    o.at.push(at);
  };
  function text(q) {
    const o = { s: '', at: [], from: i, to: 0 };
    i++;
    while (i < js.length && js[i] !== q) {
      if (js[i] === '\\') {
        put(o, js[i + 1] === 'n' ? '\n' : js[i + 1] === 't' ? ' ' : js[i + 1], i);
        i += 2;
      } else if (q === '`' && js[i] === '$' && js[i + 1] === '{') {
        put(o, '\0', i);
        i += 2;
        code('}');
        i++;
      } else put(o, js[i], i++);
    }
    o.to = ++i;
    out.push(o);
  }
  function code(end) {
    let last = '',
      deep = 0;
    while (i < js.length) {
      const c = js[i];
      if (end && c === end && !deep) return;
      if (c === '{') deep++;
      if (c === '}') deep--;
      if (c === '/' && js[i + 1] === '/') while (i < js.length && js[i] !== '\n') i++;
      else if (c === '/' && js[i + 1] === '*') i = js.indexOf('*/', i + 2) + 2;
      else if (c === "'" || c === '"' || c === '`') {
        text(c);
        last = 'x';
      } else if (c === '/' && (/[(,=:[!&|?{};+*%<>~^-]/.test(last) || !last || /\b(return|typeof|case)\s*$/.test(js.slice(Math.max(0, i - 12), i)))) {
        // a search pattern
        for (let set = false, k = ++i; k < js.length; k++, i = k)
          if (js[k] === '\\') k++;
          else if (js[k] === '[') set = true;
          else if (js[k] === ']') set = false;
          else if (js[k] === '/' && !set) break;
        i++;
        last = 'x';
      } else {
        if (!/\s/.test(c)) last = c;
        i++;
      }
    }
  }
  code('');
  out.sort((a, b) => a.from - b.from);
  const joined = [];
  for (const o of out) {
    const p = joined[joined.length - 1],
      m = p && o.from >= p.to && js.slice(p.to, o.from).match(/^\s*\+\s*(?:([\w.]+)\s*\+\s*)?$/);
    if (!m) joined.push(o);
    else {
      if (m[1]) (p.s += '\0'), p.at.push(p.to);
      p.s += o.s;
      p.at.push(...o.at);
      p.to = o.to;
    }
  }
  return joined;
}

// ---- from what to what ----
const ANY = [-Infinity, Infinity],
  join = (...l) => [Math.min(...l.map((a) => a[0])), Math.max(...l.map((a) => a[1]))],
  sane = (a) => (a.some(Number.isNaN) ? ANY : a),
  mul = (a, b) => {
    const p = [a[0] * b[0], a[0] * b[1], a[1] * b[0], a[1] * b[1]].map((v) => (Number.isNaN(v) ? 0 : v)); // 0 * endless is 0 here
    return [Math.min(...p), Math.max(...p)];
  },
  bare = (s) => s.replace(/\s+/g, '');
const WORD = /\0|[A-Za-z_]\w*|\d+\.?\d*(?:[eE][-+]?\d+)?[uUfF]?|\.\d+(?:[eE][-+]?\d+)?[fF]?|[<>=!]=|&&|\|\||\+\+|--|[-+*/%<>?:(),.[\]!&|^~]/y;
// Works out one expression. look(name) says what a name can be. Throws nothing: what it does not know is ANY
function range(src, look) {
  const t = [];
  WORD.lastIndex = 0;
  for (let i = 0; i < src.length; ) {
    if (/\s/.test(src[i])) {
      i++;
      continue;
    }
    WORD.lastIndex = i;
    const m = WORD.exec(src);
    if (!m) return ANY;
    t.push({ w: m[0], a: i, b: (i += m[0].length) });
  }
  let k = 0;
  const is = (w) => t[k] && t[k].w === w,
    eat = (w) => is(w) && (k++, true),
    said = (a) => bare(src.slice(t[a] ? t[a].a : src.length, k ? t[Math.min(k, t.length) - 1].b : 0));
  function args() {
    const l = [];
    if (eat(')')) return l;
    do {
      const a = k,
        r = choice();
      l.push({ r, s: said(a) });
    } while (eat(','));
    if (!eat(')')) k = 1e9;
    return l;
  }
  function call(f, l) {
    const r = l.map((q) => q.r),
      [a = ANY, b = ANY, c = ANY] = r;
    if (/^(float|int|uint|[iu]?vec[234])$/.test(f)) return r.length ? join(...r) : ANY;
    switch (f) {
      case 'max':
        return [Math.max(a[0], b[0]), Math.max(a[1], b[1])];
      case 'min':
        return [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
      case 'clamp':
        return [Math.min(Math.max(a[0], b[0]), c[0]), Math.min(Math.max(a[1], b[1]), c[1])];
      case 'abs':
        return a[0] >= 0 ? a : [0, Math.max(-a[0], a[1])];
      case 'fract':
      case 'smoothstep':
      case 'step':
        return [0, 1];
      case 'sin':
      case 'cos':
      case 'sign':
        return [-1, 1];
      case 'exp':
        return [Math.exp(a[0]), Math.exp(a[1])];
      case 'exp2':
        return [2 ** a[0], 2 ** a[1]];
      case 'sqrt':
        return [0, a[1] >= 0 ? Math.sqrt(a[1]) : Infinity];
      case 'pow':
        return a[0] >= 0 && a[1] <= 1 && b[0] >= 0 ? [0, 1] : [0, Infinity]; // its own argument is looked at by itself
      case 'length':
      case 'distance':
      case 'inversesqrt':
        return [0, Infinity];
      case 'dot':
        return l.length === 2 && l[0].s === l[1].s && l[0].s !== '\0' ? [0, Infinity] : ANY;
      case 'floor':
        return [Math.floor(a[0]), Math.floor(a[1])];
      case 'mix':
        return c[0] >= 0 && c[1] <= 1 ? join(a, b) : ANY;
      default:
        return ANY;
    }
  }
  function one() {
    let r = ANY;
    const x = t[k++];
    if (!x) return ANY;
    if (x.w === '-') {
      const a = one();
      return [-a[1], -a[0]];
    }
    if (x.w === '+') return one();
    if (x.w === '!') return one(), [0, 1];
    if (x.w === '(') {
      r = choice();
      if (!eat(')')) return (k = 1e9), ANY;
    } else if (/^[\d.]/.test(x.w)) {
      const v = parseFloat(x.w);
      r = [v, v];
    } else if (/^\w/.test(x.w)) r = eat('(') ? call(x.w, args()) : look(x.w);
    else if (x.w !== '\0') return (k = 1e9), ANY;
    for (;;)
      if (eat('.')) k++; // .xyz: the range is that of all its parts
      else if (eat('[')) {
        choice();
        if (!eat(']')) return (k = 1e9), ANY;
        r = ANY;
      } else return r;
  }
  function times() {
    let a = k,
      r = one(),
      s = said(a);
    while (is('*') || is('/') || is('%')) {
      const o = t[k++].w,
        n = k,
        q = one(),
        s2 = said(n);
      if (o === '*') r = s === s2 && s && !s.includes('\0') ? [0, Math.max(r[0] * r[0], r[1] * r[1])] : mul(r, q);
      else if (o === '/') r = q[0] > 0 ? mul(r, [1 / q[1], 1 / q[0]]) : r[0] >= 0 && q[0] >= 0 ? [0, Infinity] : ANY;
      else r = ANY;
      s = said(a);
    }
    return sane(r);
  }
  function plus() {
    let r = times();
    while (is('+') || is('-')) {
      const o = t[k++].w,
        q = times();
      r = sane(o === '+' ? [r[0] + q[0], r[1] + q[1]] : [r[0] - q[1], r[1] - q[0]]);
    }
    return r;
  }
  function choice() {
    let r = plus();
    while (t[k] && /^([<>=!]=|[<>]|&&|\|\||\^)$/.test(t[k].w)) k++, plus(), (r = [0, 1]);
    if (eat('?')) {
      const a = choice();
      if (!eat(':')) return (k = 1e9), ANY;
      r = join(a, choice());
    }
    return r;
  }
  const r = choice();
  return k === t.length ? sane(r) : ANY;
}

// ---- one shader ----
// the end of what begins at i: the , ; ) that is not inside a bracket
function end(s, i, stop) {
  for (let d = 0; i < s.length; i++) {
    if ('([{'.includes(s[i])) d++;
    else if (')]}'.includes(s[i])) {
      if (!d) return i;
      d--;
    } else if (!d && stop.includes(s[i])) return i;
  }
  return i;
}
// the blocks { } that hold letter i, from the outside in
function blocks(s, i) {
  const l = [];
  for (let k = 0; k < i; k++)
    if (s[k] === '{') l.push(k);
    else if (s[k] === '}') l.pop();
  return l;
}
// What a name can be at letter `at`: from the last value it certainly got, and every one it may have got since
function known(s, name, at, deep) {
  if (deep > 12) return ANY;
  const here = blocks(s, at),
    loop = here.filter((b) => /\b(for|while)\s*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\s*$/.test(s.slice(0, b)))[0], // in a loop, what comes later in it counts too
    until = loop === undefined ? at : end(s, loop + 1, ''),
    re = new RegExp(`(?<![\\w.])${name}(\\.\\w+)?\\s*(\\+\\+|--|[-+*/]?=(?!=))`, 'g'),
    l = [];
  for (let m; (m = re.exec(s)) && m.index < until; ) {
    const a = m.index + m[0].length,
      b = end(s, a, ',;');
    if (a <= at && b >= at) continue; // it is being given its value right here
    l.push({ m, a, b });
  }
  let r = null;
  for (const { m, a, b } of l.reverse()) {
    const o = m[2],
      v = o.length === 2 && o[0] === o[1] ? [1, 1] : range(s.slice(a, b), (n) => known(s, n, m.index, deep + 1)),
      own = blocks(s, m.index);
    if (o === '=') r = r ? join(r, v) : v;
    else if ((o === '+=' || o === '*=' || o === '++') && v[0] >= 0) r = r ? join(r, [0, Infinity]) : [0, Infinity]; // stays at least 0 if it was
    else return ANY;
    // certain: a whole value, in a block we are still in, and not after an if, else or for without brackets
    const from = Math.max(s.lastIndexOf(';', m.index), s.lastIndexOf('{', m.index), s.lastIndexOf('}', m.index)) + 1,
      sure = o === '=' && !m[1] && m.index < at && own.every((x, i) => here[i] === x) && !/\b(if|else|for|while)\b/.test(s.slice(from, m.index));
    if (sure) return r;
  }
  return ANY; // an attribute, a varying, a uniform or what a function was given
}
function shader(s) {
  // remarks and lines with # away, the letters stay where they are
  s = s.replace(/\/\/[^\n]*|\/\*[^]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/^[ \t]*#[^\n]*/gm, (m) => ' '.repeat(m.length - 1) + ';');
  const bad = [],
    turned = [];
  let n = 0;
  for (const m of s.matchAll(/(?<![\w.])(\w+)\s*\(/g)) {
    const f = m[1];
    if (!RISKY.has(f) && f !== 'smoothstep') continue;
    const a = m.index + m[0].length,
      b = end(s, a, ','),
      look = (x) => known(s, x, m.index, 0),
      r = range(s.slice(a, b), look);
    if (f === 'smoothstep') {
      const q = range(s.slice(b + 1, end(s, b + 1, ',')), look);
      if (r[0] >= q[1] && Number.isFinite(r[0]) && Number.isFinite(q[1])) turned.push(m.index);
    } else {
      n++;
      if (!(r[0] >= 0)) bad.push({ i: m.index, f, arg: bare(s.slice(a, b)).replace(/\0/g, '${}') });
    }
  }
  return { bad, turned, n };
}

// ---- all of them ----
const files = fs
  .readdirSync(SRC, { recursive: true })
  .filter((f) => f.endsWith('.js'))
  .map((f) => f.split(path.sep).join('/'))
  .sort();
let n = 0,
  wrong = 0,
  total = 0;
const used = new Set(),
  count = {};
for (const f of files) {
  const js = fs.readFileSync(path.join(SRC, f), 'utf8');
  if (!/\b(pow|sqrt|log|log2|inversesqrt|smoothstep)\s*\(/.test(js)) continue;
  const line = (i) => js.slice(0, i).split('\n').length;
  for (const o of texts(js)) {
    if (!/\b(pow|sqrt|log|log2|inversesqrt|smoothstep)\s*\(/.test(o.s)) continue;
    const r = shader(o.s);
    n += r.n;
    for (const i of r.turned) (count[f] ||= []).push(line(o.at[i]));
    for (const b of r.bad) {
      const e = OK_ANYWAY.find((e) => e[0] === f && bare(e[1]) === b.arg);
      if (e) used.add(e);
      else wrong++, console.log(`FAIL src/${f}:${line(o.at[b.i])}  ${b.f}(${b.arg}${b.f === 'pow' ? ', ...' : ''}) may get a number below 0: use max(0.,...)`);
    }
  }
}
if (!process.argv[2]) for (const e of OK_ANYWAY) if (!used.has(e)) wrong++, console.log(`FAIL test/glsl.mjs: the exception ${e[0]} ${e[1]} is not needed any more, take it out`);
for (const [f, l] of Object.entries(count)) {
  total += l.length;
  if (l.length > (TURNED[f] || 0)) wrong++, console.log(`FAIL src/${f}: ${l.length} smoothstep with the edges the wrong way round, there were ${TURNED[f] || 0}. Write 1.-smoothstep(low,high,x). Lines ${[...new Set(l)].join(' ')}`);
}
if (process.env.COUNT) console.log(JSON.stringify(Object.fromEntries(Object.entries(count).map(([f, l]) => [f, l.length]))));
if (n < 40) wrong++, console.log(`FAIL only ${n} places found: the test no longer reads the shaders`);
if (!wrong) console.log(`OK   ${n} places with pow, sqrt or log in the shaders, none can go below 0\nOK   ${total} smoothstep the wrong way round, no more than before`);
process.exit(wrong ? 1 : 0);
