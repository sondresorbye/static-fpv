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
  // the finished film came after the opening made in the game: who has seen that one gets the film once, and keeps what he had
  'the old opening seen, before the film': {
    store: k({ camp: { v: 1, done: { tur: { n: 1, t: 192 } }, lost: {}, facts: { intro: 1, over: 3 }, at: null, open: false } }),
    check: () => {
      const F = G.camp.mem.d.facts;
      ui.brief('tur');
      return is({ kept: F.intro === 1 && F.over === 3, 'not seen': !F.film, 'Watch the opening': !document.querySelector('#b-film').hidden, next: G.camp.next.id === 'daggry' });
    },
  },
  // numbers he chose himself stay, and so does the calibration of the radio
  'his own numbers': {
    store: k({ set: { look: 4, feel: 2, cam: 1, thrMid: 40, thrExpo: 30, tiltfive: 41, weather: 'fog' }, 'front.level': 2, course: { v: 1, t: 91.5, sp: [1, 2, 3] } }),
    check: () => is({ throttle: G.set.thrMid === 40 && G.set.thrExpo === 30, tilt: G.set.tiltfive === 41, weather: G.set.weather === 'fog' }),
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
  // the engine is no checkpoint any more: it is one part with the searchlight
  'at the engine in The Train': {
    store: k({ camp: { v: 1, done: { tur: { n: 1, t: 192 } }, lost: {}, facts: {}, at: { id: 'train', beat: 'engine', m: { dead: ['front', 'rear'], freed: 5, s: 3420 } }, open: false } }),
    check: () => {
      document.querySelector('#c-go').click();
      const S = G.story,
        r = is({ flying: G.state === 'fly' && G.mid === 'train', part: S && S.beat.id === 'light', 'before the open fields': S && S.train.s < 3000 });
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
      return is({ drag: d === 1.28 && !('drag' in G.set), vol: G.set.vol === 41, heavy: at === 'heavy' });
    },
  },
  'a mission and a part that are gone': {
    store: k({ camp: { v: 1, done: { tur: { n: 2, t: 180 }, gammel: { n: 1, t: 9 } }, lost: { lo: 'daggry' }, facts: {}, at: { id: 'daggry', beat: 'finnesikke', m: {} } } }),
    check: () => is({ next: G.camp.next.id === 'daggry', at: G.camp.at === null }),
  },
  // Daybreak was rebuilt in 0.7.0. A part that is gone leads to the one it became, and what was not remembered then is filled in
  'inside the old Daybreak': {
    store: k({ camp: { v: 1, done: { tur: { n: 2, t: 180 } }, lost: {}, facts: {}, at: { id: 'daggry', beat: 'stille', m: {} } } }),
    check: () => {
      const at = G.camp.at;
      G.camp.from = at;
      G.start('daggry');
      const r = is({ at: at.beat === 'lettingen', flies: G.state === 'fly' && G.story.beat.id === 'lettingen', line: G.story.m.line === 1 && !!G.story.cp.m.lost });
      G.toMenu();
      return r;
    },
  },
  // Sabine cannot be lost before The Front Line
  'Sabine among the dead': {
    store: k({ camp: { v: 1, done: { tur: { n: 1, t: 180 }, daggry: { n: 1, t: 300 } }, lost: { siv: 'daggry', berg: 'daggry' }, facts: {}, at: { id: 'blokk', beat: 'open', m: { lost: { siv: 1, rim: 1 }, hurt: {}, own: 0, tank: 0 } } } }),
    check: () => {
      const D = G.camp.mem.d;
      return is({ sabine: G.camp.mem.alive('siv', 'tower') && !D.lost.siv, kemp: D.lost.berg === 'daggry', part: !D.at || (!D.at.m.lost.siv && D.at.m.lost.rim === 1) });
    },
  },
  // High Rise came in 0.9.0, between Block 9 and Blind Them. It is the next one, and nothing he had is locked again
  'Blind Them done, before High Rise': {
    store: k({ camp: { v: 1, done: Object.fromEntries(['tur', 'daggry', 'kroner', 'blokk', 'blind'].map((m) => [m, { n: 1, t: 200 }])), lost: {}, facts: { block9: 7 }, at: null, open: false } }),
    check: () => {
      ui.turn('missions');
      const b = (id) => document.querySelector(`#missions [data-id=${id}]`),
        r = is({ next: G.camp.next.id === 'tower', open: ['tower', 'blind', 'bro'].every((id) => !b(id).disabled), done: /Done/.test(b('blind').textContent), locked: b('train').disabled });
      document.querySelector('#c-now').click();
      const f = is({ flying: G.state === 'fly' && G.mid === 'tower' && G.story.beat.id === 'floors' });
      G.toMenu();
      Object.assign(G.camp.mem.d, { at: null, done: { ...G.camp.mem.d.done, tower: { n: 1, t: 200 } } });
      return r !== true ? r : f !== true ? f : is({ then: G.camp.next.id === 'wire', bridge: !!G.camp.mem.d.kept.bro });
    },
  },
  'in the middle of Blind Them, before High Rise': {
    store: k({ camp: { v: 1, done: Object.fromEntries(['tur', 'daggry', 'kroner', 'blokk'].map((m) => [m, { n: 1, t: 200 }])), lost: {}, facts: {}, at: { id: 'blind', beat: 'wing', m: {}, left: 3 }, open: false } }),
    check: () => {
      ui.turn('missions');
      const b = (id) => document.querySelector(`#missions [data-id=${id}]`),
        r = is({ next: G.camp.next.id === 'blind', open: ['tower', 'blind'].every((id) => !b(id).disabled), locked: b('bro').disabled });
      document.querySelector('#c-now').click();
      const f = is({ flying: G.state === 'fly' && G.mid === 'blind' && G.story.beat.id === 'wing' });
      G.toMenu();
      return r !== true ? r : f;
    },
  },
  // The Long Wire came between Blind Them and The Bridge. It is the next one, and whoever had The Bridge open keeps it. Somebody new does not get it for nothing
  'Blind Them done, before The Long Wire': {
    store: k({ camp: { v: 1, done: Object.fromEntries(['tur', 'daggry', 'kroner', 'blokk', 'tower', 'blind'].map((m) => [m, { n: 1, t: 200 }])), lost: {}, facts: {}, at: { id: 'bro', beat: 'banks', m: {} }, open: false, kept: {} } }),
    check: () => {
      const at = G.camp.next.id;
      ui.turn('missions');
      const b = (id) => document.querySelector(`#missions [data-id=${id}]`),
        r = is({ at: at === 'bro', open: ['wire', 'bro'].every((id) => !b(id).disabled), locked: b('train').disabled });
      G.camp.mem.d.at = null;
      if (r !== true) return r;
      const n = G.camp.next.id;
      G.start('wire');
      const f = G.state === 'fly' && G.story.beat.id === 'blind';
      G.toMenu();
      return is({ next: n === 'wire', flying: f });
    },
  },
  'Blind Them done after The Long Wire came': {
    store: k({ camp: { v: 1, news: 1, done: Object.fromEntries(['tur', 'daggry', 'kroner', 'blokk', 'tower', 'blind'].map((m) => [m, { n: 1, t: 200 }])), lost: {}, facts: {}, at: null, open: false, kept: {} } }),
    check: () => {
      ui.turn('missions');
      return is({ next: G.camp.next.id === 'wire', locked: document.querySelector('#missions [data-id=bro]').disabled });
    },
  },
  // Dead Water came between The Bridge and The Train. It is the next one, and The Train stays open
  'The Bridge done, before Dead Water': {
    store: k({ camp: { v: 1, done: Object.fromEntries(['tur', 'daggry', 'kroner', 'blokk', 'tower', 'blind', 'wire', 'bro'].map((m) => [m, { n: 1, t: 200 }])), lost: {}, facts: { over: 9, bridge: 1 }, at: null, open: false } }),
    check: () => {
      ui.turn('missions');
      const b = (id) => document.querySelector(`#missions [data-id=${id}]`),
        r = is({ next: G.camp.next.id === 'ship', open: ['bro', 'ship', 'train'].every((id) => !b(id).disabled), locked: b('lastbus').disabled });
      document.querySelector('#c-now').click();
      const f = is({ flying: G.state === 'fly' && G.mid === 'ship' && G.story.beat.id === 'mast', kept: G.camp.mem.d.facts.over === 9 });
      G.toMenu();
      return r !== true ? r : f;
    },
  },
  // The Train and The Last Bus came in 0.8.0, between The Bridge and The Front Line
  'The Bridge done, before The Train': {
    store: k({ camp: { v: 1, done: Object.fromEntries(['tur', 'daggry', 'kroner', 'blokk', 'tower', 'blind', 'wire', 'bro', 'ship'].map((m) => [m, { n: 1, t: 200 }])), lost: {}, facts: { over: 9, bridge: 1 }, at: null, open: false } }),
    check: () => {
      const go = document.querySelector('#c-go').textContent,
        next = G.camp.next.id;
      document.querySelector('#c-go').click();
      const card = ui.cur === 'brief';
      if (card) document.querySelector('#b-start').click();
      const r = is({ next: next === 'train', button: /The Train/.test(go), flying: G.state === 'fly' && G.mid === 'train' && G.story.beat.id === 'open', kept: G.camp.mem.d.facts.over === 9 });
      G.toMenu();
      Object.assign(G.camp.mem.d, { at: null, done: { ...G.camp.mem.d.done, train: { n: 1, t: 200 } } });
      return r === true ? is({ then: G.camp.next.id === 'lastbus' }) : r;
    },
  },
  // Whiteout came after The Front Line, and Blood Run before it. Who had won The Front Line before has all of them open at once, in order: The Long Wire, which is new too, then Dead Water, Blood Run, The Night Drive, and then The Front Line,
  // which is a new mission now. Who had not won it must do so before Whiteout
  'all done and The Front Line won, before Whiteout': {
    store: k({ service: { xp: 9000, missions: 30, wins: 12, per: { front: { n: 3, w: 1 } } }, camp: { v: 1, done: Object.fromEntries(['tur', 'daggry', 'kroner', 'blokk', 'tower', 'blind', 'bro', 'train', 'lastbus'].map((m) => [m, { n: 1, t: 200 }])), lost: {}, facts: {}, at: null, open: false } }),
    check: () => {
      const open = () => (ui.show('menu'), ui.turn('missions'), !document.querySelector('#camp [data-id="snow"]').disabled),
        first = G.camp.next.id,
        o = open();
      G.camp.mem.d.done.wire = { n: 1, t: 200 };
      const water = G.camp.next.id;
      G.camp.mem.d.done.ship = { n: 1, t: 200 };
      const second = G.camp.next.id;
      G.camp.mem.d.done.blood = { n: 1, t: 200 };
      const third = G.camp.next.id;
      G.camp.mem.d.done.nightdrive = { n: 1, t: 200 };
      const a = G.camp.next.id;
      G.career.r.per.front.w = 0;
      ui.show('menu');
      ui.turn('missions');
      const b = G.camp.next.id,
        l = document.querySelector('#camp [data-id="snow"]').disabled;
      return is({ 'The Long Wire first': first === 'wire', 'then Dead Water': water === 'ship', 'then Blood Run': second === 'blood', 'then The Night Drive': third === 'nightdrive', 'Whiteout open at once': o, 'the new Front Line next': a === 'front', 'The Front Line first': b === 'front', locked: l });
    },
  },
  // The Forest, The Ruins and The Convoy were deleted. What he earned there stays: the level, the parts and the paint
  'the three missions that were deleted': {
    store: k({
      set: { look: 4, feel: 2, cam: 1, launch: { forest: 'base', ruins: 'near', convoy: 'near' } },
      service: { xp: 2600, missions: 24, won: 11, men: 90, hits: 40, sent: 80, inside: 6, longest: 1100, kinds: { truck: 9, ifv: 3 }, per: { forest: { n: 9, w: 5 }, ruins: { n: 8, w: 4 }, convoy: { n: 7, w: 2 } }, builds: { strike: { paint: 'leaf' }, seven: { batt: 'long' } }, seen: ['paint.leaf'], last: { name: 'The Convoy', win: true, rows: [['Vehicles', 4, 200]] } },
      'best.forest': 1500,
      'rapport.ruins': 2100,
      'rapport.convoy': 900,
      alt: 'bomber',
    }),
    check: () => {
      const C = G.career;
      ui.show('missions');
      const cards = document.querySelectorAll('#missions [data-id]').length,
        gone = ['forest', 'ruins', 'convoy'].filter((id) => MISSIONS[id] || document.querySelector(`#missions [data-id=${id}]`));
      ui.show('service');
      const text = document.querySelector('#service').textContent;
      G.start('free', 'strike');
      const r = is({ level: C.level === 11, leaf: C.has('paint.leaf') && C.r.builds.strike.paint === 'leaf', ruin: C.has('paint.ruin'), haze: C.has('paint.haze'), worn: C.has('paint.worn'), missions: C.r.missions === 24, cards: cards > 6, gone: !gone.length, service: text.length > 200 && !/undefined|NaN/.test(text), flying: G.state === 'fly' });
      G.toMenu();
      return r;
    },
  },
  'damaged: not JSON': { store: k({ service: '{"xp":12', set: '{{', camp: '[', course: 'x' }), check: () => is({ level: G.career.level === 1, next: G.camp.next.id === 'tur' }) },
  'damaged: the wrong kinds': {
    store: k({ service: { xp: 'much', men: -4, kinds: 5, per: null, builds: { strike: { motor: 'rakett', paint: 9 }, ufo: {} }, seen: 'x', last: { rows: [1] } }, camp: { v: 1, done: [], lost: 3, facts: null, at: 7 } }),
    check: () => is({ level: G.career.level >= 1, camp: G.camp.next.id === 'tur' }),
  },
  'damaged: the copy is used': { store: k({ service: '{{{', 'service.old': { xp: 700, missions: 4 } }), check: () => is({ xp: G.career.r.xp === 700 }) },
};
