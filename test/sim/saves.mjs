// Saves from older versions, and damaged ones. They must load, keep what they had, and never stop the game. Used by quick.mjs.
// store: what localStorage holds. check: true when it is right, or what is wrong. A new kind of save gets a new line here.
const k = (o) => Object.fromEntries(Object.entries(o).map(([n, v]) => ['frontlinje.' + n, typeof v === 'string' ? v : JSON.stringify(v)])),
  is = (o) => {
    const l = Object.entries(o).filter(([, v]) => !v);
    return l.length ? 'wrong: ' + l.map((e) => e[0]).join(', ') : true;
  };
export const SAVES = {
  'nothing saved': { store: {}, check: () => is({ level: G.career.level === 1, first: G.camp.next.id === 'tur' }) },
  // before the summer look, the new throttle, 30 degrees and the campaign
  'version 7': {
    store: k({
      set: { quality: 'low', weather: 'gray', season: 'autumn', thrMid: 12, thrExpo: 25, tiltfive: 28, tiltseven: 22, vol: 35, danger: 2 },
      service: { xp: 900, missions: 7, wins: 4, sec: 2000, men: 30, hits: 12, sent: 20, kinds: { truck: 3 }, per: { storm: { n: 3, w: 1 }, convoy: { n: 2, w: 1 } }, builds: { strike: { paint: 'olive' } } },
      'best.convoy': 1200,
    }),
    check: () => is({ xp: G.career.r.xp === 900, missions: G.career.r.missions === 7, look: G.set.weather === 'summer', throttle: G.set.thrMid === 25 && G.set.thrExpo === 0, tilt: G.set.tiltfive === 30 && G.set.tiltseven === 30, 'his own': G.set.vol === 35 && G.set.danger === 2 && G.set.quality === 'low', marks: G.set.cam === 1 && G.set.feel === 2 }),
  },
  // numbers he chose himself stay, and so does the calibration of the radio
  'his own numbers': {
    store: k({ set: { look: 4, feel: 2, cam: 1, thrMid: 40, thrExpo: 30, tiltfive: 41, weather: 'fog' }, 'front.level': 2, course: { v: 1, t: 91.5, sp: [1, 2, 3] } }),
    check: () => is({ throttle: G.set.thrMid === 40 && G.set.thrExpo === 30, tilt: G.set.tiltfive === 41, weather: G.set.weather === 'fog', level: MISSIONS.front.level === 2 }),
  },
  'mission 1 done, at a checkpoint in mission 2': {
    store: k({ camp: { v: 1, done: { tur: { n: 1, t: 192 } }, lost: {}, facts: {}, at: { id: 'daggry', beat: 'royken', m: { line: 1, lost: {} } }, open: false } }),
    check: () => {
      const go = document.querySelector('#c-go').textContent;
      document.querySelector('#c-go').click();
      const r = is({ button: go.startsWith('Continue: Daybreak'), flying: G.state === 'fly' && G.mid === 'daggry', part: G.story && G.story.beat.id === 'royken' });
      G.toMenu();
      return r;
    },
  },
  // air resistance was a setting, and the hill in Last Light had another name
  'version 0.2: air resistance, the old hill': {
    store: k({ set: { look: 4, feel: 2, cam: 1, drag: 0.7, vol: 41 }, camp: { v: 1, done: {}, lost: {}, facts: {}, at: { id: 'tur', beat: 'bakken', m: {} } }, 'front.cp': { v: 1, part: 3 } }),
    check: () => {
      const at = G.camp.at && G.camp.at.beat;
      G.start('free', 'five');
      const d = G.q.drag;
      G.toMenu();
      return is({ drag: d === 1.28 && !('drag' in G.set), vol: G.set.vol === 41, hill: at === 'hill', front: !MISSIONS.front.checkpoint() });
    },
  },
  'a mission and a part that are gone': {
    store: k({ camp: { v: 1, done: { tur: { n: 2, t: 180 }, gammel: { n: 1, t: 9 } }, lost: { lo: 'daggry' }, facts: {}, at: { id: 'daggry', beat: 'finnesikke', m: {} } } }),
    check: () => is({ next: G.camp.next.id === 'daggry', at: G.camp.at === null }),
  },
  'damaged: not JSON': { store: k({ service: '{"xp":12', set: '{{', camp: '[', course: 'x' }), check: () => is({ level: G.career.level === 1, next: G.camp.next.id === 'tur' }) },
  'damaged: the wrong kinds': {
    store: k({ service: { xp: 'much', men: -4, kinds: 5, per: null, builds: { strike: { motor: 'rakett', paint: 9 }, ufo: {} }, seen: 'x', last: { rows: [1] } }, camp: { v: 1, done: [], lost: 3, facts: null, at: 7 } }),
    check: () => is({ level: G.career.level >= 1, camp: G.camp.next.id === 'tur' }),
  },
  'damaged: the copy is used': { store: k({ service: '{{{', 'service.old': { xp: 700, missions: 4 } }), check: () => is({ xp: G.career.r.xp === 700 }) },
};
