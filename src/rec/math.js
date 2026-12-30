// The functions that JavaScript leaves to each engine (sin, pow, exp ...), written with + - * / and sqrt only, which are exact everywhere.
// Node and Chrome have different versions of V8, and theirs differ in the last bit. That is enough to send two flights apart after some
// seconds. Used in developer mode, so that a recorded flight can be flown again in another program (steady.js), and by test/same.py.
// Good to about 1e-15. Slower than the real ones.
{
  const f = new Float64Array(1),
    u = new Uint32Array(f.buffer),
    L1 = 6.93147180369123816490e-1,
    L2 = 1.90821492927058770002e-10,
    P1 = 1.57079632673412561417,
    P2 = 6.07710050650619224932e-11,
    PI = Math.PI,
    A = [3, 5, 7, 9, 11, 13, 15, 17, 19, 21].map((n, i) => (i % 2 ? 1 : -1) / n),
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
        hi = x - k * L1,
        lo = k * L2,
        r = hi - lo,
        t = r * r,
        c = r - t * (1.66666666666666019037e-1 + t * (-2.77777777770155933842e-3 + t * (6.61375632143793436117e-5 + t * (-1.6533902205465251539e-6 + t * 4.13813679705723846039e-8))));
      return (1 - (lo - (r * c) / (2 - c) - hi)) * two(k);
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
        z = t * t,
        s = z * (6.66666666666673513e-1 + z * (3.999999999940941908e-1 + z * (2.857142874366239149e-1 + z * (2.222219843214978396e-1 + z * (1.818357216161805012e-1 + z * (1.531383769920937332e-1 + z * 1.479819860511658591e-1))))));
      return k * L1 + (2 * t + t * s + k * L2);
    },
    trig = (x, q) => {
      if (!(abs(x) < 1e15)) return NaN;
      let k = q,
        r = x;
      if (x > 0.7853981633974483 || x < -0.7853981633974483) {
        const n = round(x * 0.6366197723675814);
        r = x - n * P1 - n * P2;
        k += n < 1e9 && n > -1e9 ? n & 3 : ((n % 4) + 4) % 4;
      }
      const z = r * r,
        v =
          k & 1
            ? 1 - z * (0.5 - z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.0875723212981748279e-9 - z * 1.13596475577881948265e-11))))))
            : r + r * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
      return k & 2 ? -v : v;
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
      return k * x * (1 + z * (A[0] + z * (A[1] + z * (A[2] + z * (A[3] + z * (A[4] + z * (A[5] + z * (A[6] + z * (A[7] + z * (A[8] + z * A[9]))))))))));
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
      if (y === 2) return x * x;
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
