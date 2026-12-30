// An error in the page makes the test fail, whatever it was looking at: every page opened in Chrome goes through watch(). In Python: watch() in simlib.py.
let n = 0;
process.on('exit', () => {
  if (!n) return;
  console.log(`FAIL ${n} errors in the page`);
  process.exitCode = 1;
});
// bad: a list that gets them too. say: other lines from the console are printed as well
export function watch(g, { bad = [], say = false } = {}) {
  // the finished opening film does not lie beside the page here, and has a test of its own, openingfile.mjs
  g.addInitScript("Object.defineProperty(window,'OPENING',{value:0});");
  g.on('pageerror', (e) => (n++, bad.push(e.message), console.log('ERR', (e.stack || e.message).slice(0, 600))));
  g.on('console', (m) => {
    const t = m.text();
    if (/GPU stall|GL Driver/.test(t)) return;
    if (m.type() === 'error') n++, bad.push(t), console.log('ERR in the console:', t.slice(0, 500));
    else if (say) console.log('CON', m.type(), t.slice(0, 500));
  });
  return g;
}
