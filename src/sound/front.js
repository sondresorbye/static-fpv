// The war that is not here: guns behind the horizon, a machine gun two valleys away, thunder when there is a storm. Quiet, uneven, and never
// the same twice: nothing is looped, every thing that is heard is drawn when it is time for it, and how busy it is drifts over minutes.
import { rnd, rr } from './dice.js';
import { TASTE } from './taste.js';

// How busy it is behind the horizon. fog: the treble does not get through. storm: thunder too. Without a line: 0.6
const WHERE = {
  tur: { busy: 0.6 },
  daggry: { busy: 0.75, fog: 1 },
  kroner: { busy: 0.35 }, // he listens for engines there
  blokk: { busy: 0.9 },
  tower: { busy: 0.9 },
  blind: { busy: 1.1 }, // their artillery is what it is about
  bro: { busy: 0.45, storm: 1 },
  train: { busy: 0.6 },
  lastbus: { busy: 1.1 },
  front: { busy: 0.9 },
  free: { busy: 0.35 },
  course: { busy: 0.2 },
};
export class Front {
  constructor(combat) {
    this.c = combat;
    this.reset();
  }
  reset() {
    this.t = rr(4, 14);
    this.bolt = rr(20, 60);
    this.mood = rnd() * 6.28;
    this.age = 0;
    this.log = [];
  }
  frame(dt) {
    const G = this.c.G;
    if (G.state !== 'fly') return;
    if (this.mid !== G.mid) (this.mid = G.mid), this.reset();
    const W = WHERE[G.mid] || { busy: 0.6 };
    this.age += dt;
    // slow swells with two lengths that do not fit each other. It can be still for a minute
    const busy = TASTE.frontOften * W.busy * Math.max(0.12, 0.65 + 0.5 * Math.sin(this.age / 37 + this.mood) + 0.35 * Math.sin(this.age / 91 + this.mood * 3)),
      S = G.story && G.story.snd,
      hush = (S && (S.want === 'hush' || G.story.mute) ? 0.3 : 1) * TASTE.front; // where the story wants it still
    this.t -= dt * busy;
    if (this.t < 0) {
      this.t = 3.5 - 9 * Math.log(1 - rnd() * 0.97);
      this.fire((0.05 + 0.05 * rnd()) * hush, W.fog);
    }
    if (W.storm && (this.bolt -= dt) < 0) {
      this.bolt = rr(35, 90);
      this.c.play('thunder', { v: 0.14 * hush * rr(0.6, 1), rate: rr(0.8, 1.15), pan: rr(-0.7, 0.7), cut: 500, rank: 0.4 });
      this.log.push(['thunder', this.age]);
    }
  }
  // a direction on the map, so that it stays where it is when he turns
  pan(a) {
    const e = this.c.G.cam.matrixWorld.elements;
    return (Math.sin(a) * e[0] - Math.cos(a) * e[2]) * 0.75;
  }
  fire(v, fog) {
    const kind = rnd(),
      a = rnd() < 0.75 ? rr(-1, 1) : rr(2.3, 4), // most of it north, where they are, some of it ours
      pan = this.pan(a),
      cut = (fog ? 0.55 : 1) * rr(230, 420);
    this.log.push([kind < 0.24 ? 'knock' : 'guns', this.age]);
    if (kind < 0.24) {
      for (let i = 0, t = 0.05, n = 1 + ((rnd() * 3) | 0); i < n; i++, t += rr(1.1, 3.4)) this.c.play('knock', { t, v: v * 0.6 * rr(0.6, 1), rate: rr(0.85, 1.1), pan, cut: fog ? 380 : 750, rank: 0.4 });
      return;
    }
    // a battery: a few guns, not together, and now and then what they sent comes down, much further off
    const n = 1 + ((rnd() ** 1.8 * 6) | 0);
    let t = 0.05;
    for (let i = 0; i < n; i++, t += rr(0.18, 1.3)) this.c.play('thump', { t, v: v * rr(0.5, 1), rate: rr(0.8, 1.15), pan: pan + rr(-0.1, 0.1), cut, rank: 0.4 });
    if (rnd() < 0.35) {
      const b = this.pan(a + rr(1.5, 3.5));
      for (let i = 0, u = t + rr(5, 11); i < Math.min(n, 3); i++, u += rr(0.2, 1.4)) this.c.play('thump', { t: u, v: v * rr(0.3, 0.6), rate: rr(0.65, 0.85), pan: b, cut: cut * 0.7, rank: 0.3 });
    }
  }
}
