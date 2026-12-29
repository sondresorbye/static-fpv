// Keeps the frame rate by trading resolution: gently, and never for a single hitch. add() gets how long each picture took and answers
// true when the scale is a new one.
const SLOW = 19.5, // ms on average: under 60 pictures a second
  FINE = 17.4,
  LOOK = 1200, // ms between two decisions
  LEAST = 0.5,
  RAISE = 1.06;
export class Pace {
  constructor() {
    this.scale = 1;
    this.mean = 16;
    this.t = 0;
    this.good = 0; // decisions in a row where all was well
    this.wait = 12; // that many before it tries a sharper picture
    this.rose = false;
    this.from = 0; // the mean when it began to lower
    this.rest = 0; // decisions it keeps its hands off
    this.idle = 50; // how many the next time
  }
  add(ms) {
    // a hitch is one long picture. It says nothing about how much there is to draw, so it does not weigh more than a slow one
    this.mean += (Math.min(ms, 40) - this.mean) * 0.03;
    this.t += ms;
    if (this.t < LOOK) return false;
    this.t = 0;
    if (this.rest > 0) return this.rest--, false;
    const was = this.scale;
    if (this.mean > SLOW && was > LEAST) {
      this.good = 0;
      if (!this.from) this.from = this.mean;
      // a try at a sharper picture that did not hold: back to where it was, and the next try waits longer. Otherwise it would go up
      // and down all the time.
      if (this.rose) {
        this.wait = Math.min(100, this.wait * 2);
        this.scale = was / RAISE;
      } else this.scale = Math.max(LEAST, was * (this.mean > 24 ? 0.88 : 0.94));
      this.rose = false;
      // As far down as it goes, and no quicker for it: then it is not the drawing that holds it back (a screen or a battery saver at
      // 50 or 30 pictures a second), and a soft picture is for nothing.
      if (this.scale <= LEAST && this.mean > this.from * 0.95) {
        this.scale = 1;
        this.from = 0;
        this.rest = this.idle;
        this.idle = Math.min(1600, this.idle * 4);
      }
    } else if (this.mean <= SLOW) {
      this.good++;
      if (this.good > 4) this.rose = false;
      if (this.mean < FINE) this.from = 0;
      if (this.mean < FINE && this.good > this.wait && was < 1) {
        this.scale = Math.min(1, was * RAISE);
        this.good = 0;
        this.rose = true;
      }
    }
    return this.scale !== was;
  }
}
