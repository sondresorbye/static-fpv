// The functions that JavaScript leaves to each engine (sin, pow, exp ...), written with + - * / and sqrt only, which are exact everywhere.
// Node and Chrome have different versions of V8, and theirs differ in the last bit. That is enough to send two flights apart after some
// seconds. Only same.py uses this, in both, so that what it compares is the game. Good to about 1e-15. Slower than the real ones.
{
  const f = new Float64Array(1),
    u = new Uint32Array(f.buffer),
    L1 = 6.93147180369123816490e-1,
    L2 = 1.90821492927058770002e-10,
    P1 = 1.57079632673412561417,
    P2 = 6.07710050650619224932e-11,
    PI = Math.PI,
    { floor, abs, sqrt, round } = Math,
    two = (k) => {
      // 2 to the power k
      if (k > 1023) return two(k - 1023) * two(1023);
      if (k < -1022) return k < -1080 ? 0 : two(k + 1000) * two(-1000);
      u[0] = 0;
      u[1] = (k + 1023) << 20;
      return f[0];
    },
    exp = (x) => {
      if (x !== x) return x;
      if (x > 709.782712893384) return Infinity;
      if (x < -745.2) return 0;
      const k = round(x * 1.4426950408889634),
        r = x - k * L1 - k * L2;
      let s = 1;
      for (let i = 14; i > 0; i--) s = 1 + (r * s) / i;
      return s * two(k);
    },
    log = (x) => {
      if (x !== x || x < 0) return NaN;
      if (x === 0) return -Infinity;
      if (x === Infinity) return x;
      let k = 0;
      if (x < 2.3e-308) {
        x *= 18014398509481984;
        k = -54;
      }
      f[0] = x;
      k += ((u[1] >>> 20) & 2047) - 1023;
      u[1] = (u[1] & 0xfffff) | 0x3ff00000;
      let m = f[0];
      if (m > 1.4142135623730951) {
        m *= 0.5;
        k++;
      }
      const t = (m - 1) / (m + 1),
        z = t * t;
      let s = 0;
      for (let i = 23; i > 0; i -= 2) s = s * z + 1 / i;
      return k * L1 + (2 * t * s + k * L2);
    },
    ksin = (x) => {
      const z = x * x;
      let s = 1;
      for (let i = 18; i > 0; i -= 2) s = 1 - (z * s) / (i * (i + 1));
      return x * s;
    },
    kcos = (x) => {
      const z = x * x;
      let s = 1;
      for (let i = 19; i > 0; i -= 2) s = 1 - (z * s) / (i * (i + 1));
      return s;
    },
    trig = (x, q) => {
      if (!(abs(x) < 1e15)) return NaN;
      const n = round(x / (PI / 2)),
        r = x - n * P1 - n * P2,
        k = (((n % 4) + 4) % 4 + q) % 4;
      return k === 0 ? ksin(r) : k === 1 ? kcos(r) : k === 2 ? -ksin(r) : -kcos(r);
    },
    atan = (x) => {
      if (x !== x || x === 0) return x;
      if (x < 0) return -atan(-x);
      if (x > 1) return PI / 2 - atan(1 / x);
      // halved twice, then a short series
      let k = 1;
      for (let i = 0; i < 2; i++) {
        x = x / (1 + sqrt(1 + x * x));
        k *= 2;
      }
      const z = x * x;
      let s = 0;
      for (let i = 27; i > 0; i -= 2) s = 1 / i - z * s;
      return k * x * s;
    },
    atan2 = (y, x) => {
      if (x !== x || y !== y) return NaN;
      if (y === 0) return x > 0 || Object.is(x, 0) ? y : Object.is(y, -0) ? -PI : PI;
      if (x === 0) return y > 0 ? PI / 2 : -PI / 2;
      if (abs(x) === Infinity) return abs(y) === Infinity ? (y > 0 ? 1 : -1) * (x > 0 ? PI / 4 : (3 * PI) / 4) : x > 0 ? 0 * y : y > 0 ? PI : -PI;
      const a = atan(abs(y / x));
      return (y < 0 ? -1 : 1) * (x < 0 ? PI - a : a);
    },
    pow = (x, y) => {
      if (y === 0) return 1;
      if (x !== x || y !== y) return NaN;
      if (y === 0.5 && x >= 0) return sqrt(x);
      const whole = floor(y) === y;
      if (whole && abs(y) <= 64) {
        let r = 1,
          b = x;
        for (let n = abs(y); n; n = floor(n / 2)) {
          if (n % 2) r *= b;
          b *= b;
        }
        return y < 0 ? 1 / r : r;
      }
      if (x === 0) return y > 0 ? 0 : Infinity;
      if (x < 0) return whole ? (y % 2 ? -1 : 1) * exp(y * log(-x)) : NaN;
      return exp(y * log(x));
    };
  Object.assign(Math, {
    exp,
    log,
    pow,
    atan,
    atan2,
    sin: (x) => (x === 0 ? x : trig(x, 0)),
    cos: (x) => trig(x, 1),
    tan: (x) => (x === 0 ? x : trig(x, 0) / trig(x, 1)),
    asin: (x) => (x === 0 ? x : abs(x) > 1 ? NaN : atan2(x, sqrt((1 - x) * (1 + x)))),
    acos: (x) => (abs(x) > 1 ? NaN : atan2(sqrt((1 - x) * (1 + x)), x)),
    log2: (x) => log(x) / 0.6931471805599453,
    log10: (x) => log(x) / 2.302585092994046,
    log1p: (x) => (abs(x) < 1e-5 ? x - (x * x) / 2 + (x * x * x) / 3 : log(1 + x)),
    expm1: (x) => (abs(x) < 1e-5 ? x + (x * x) / 2 + (x * x * x) / 6 : exp(x) - 1),
    sinh: (x) => (abs(x) < 1e-5 ? x : (exp(x) - exp(-x)) / 2),
    cosh: (x) => (exp(x) + exp(-x)) / 2,
    tanh: (x) => (x > 20 ? 1 : x < -20 ? -1 : abs(x) < 1e-5 ? x : (exp(x) - exp(-x)) / (exp(x) + exp(-x))),
    cbrt: (x) => (x === 0 ? x : x < 0 ? -exp(log(-x) / 3) : exp(log(x) / 3)),
  });
}
