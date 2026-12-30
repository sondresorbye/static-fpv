#!/usr/bin/env python3
"""STATIC opening film, sketch B3: sketch B2 without any struck iron.
Usage: python3 b3.py out.wav [stems_dir]      (needs b2.py, music.py and samples/ beside it)

Gone: brake drums, anvil, bright pings, and the slap on two and four. Instead a dark
dry thud, like a door slammed in concrete, in uneven places so it never ticks like a
clock. Gong and crash only at the drop and at the return. Everything else is B2.
"""
import os, sys
import numpy as np
import b2
import music as M
from b2 import concrete, decay, eq, put2, sat, smp
from music import SR, TAU, bell, hp, lp, n_

SMALL = concrete((5, 3.6, 2.6), .28, 77, 3000)

# bar, step, level: distances of 14, 10, 11, 8, 21, 3, 10, 13 and 8 steps
THUDS = [(0, 12, .8), (1, 10, .95), (2, 4, .75), (2, 15, .85), (3, 7, .9), (4, 12, .85), (4, 15, .6), (5, 9, 1.0), (6, 6, .85), (6, 14, 1.0)]


def thud(i, size=1.0):
    """Low wood slap, big drum and dirty noise in a small concrete room, shut by a gate. No ring."""
    rng = np.random.default_rng(300 + i); ln = .15 + .11 * size + .02 * rng.random(); n = n_(ln + .02); t = np.arange(n) / SR; x = np.zeros((2, n))
    put2(x, 0, decay(eq(smp(('slap2', 'slap3', 'slap1')[i % 3], .42 * rng.uniform(.94, 1.06)), hp(120, 2), lp(1500, 2)), .05), 1.1)
    put2(x, 0, decay(eq(smp(('bd1', 'bd2')[i % 2], .74 * rng.uniform(.95, 1.05)), hp(62, 2), lp(900, 1)), .11), 1.2)
    z = np.array([rng.standard_normal(n) for _ in range(2)]); z = .75 * z.mean(0) * 1.4 + .5 * z
    put2(x, .001, sat(eq(z, hp(150, 1), lp(1300 + 500 * rng.random(), 1)) * np.exp(-t / .05), 2.2), .42)
    wet = np.array([M.conv(c, h) for c, h in zip(x, SMALL)])
    x = sat(.8 * x + .75 * wet, 1.9); x = eq(x, hp(70, 2), bell(190, 3, .6), bell(480, -2, .4), lp(2600, 2))
    x *= np.clip((ln - t) / .018, 0, 1)                                    # the gate shuts
    return x / np.abs(x).max()


def metal():
    out, send, far = (np.zeros((2, b2.N)) for _ in range(3)); T = b2.T
    for i, (b, s, v) in enumerate(THUDS):
        x = thud(i, .8 + .4 * v); t = T(b, s) + (.004 if s % 4 == 0 else 0); put2(out, t, x, .62 * v); put2(send, t, x, .10 * v)
    for t, v in ((T(0), .95), (T(4), .85)):                                # the drop and the return
        put2(out, t, thud(20, 1.8), .8 * v)
        put2(out, t, decay(eq(smp('crash', .86), hp(2600, 1), lp(9500, 1), bell(3600, -4, .5)), .55), .34 * v); put2(out, t, decay(eq(smp('clash2', .8), hp(250, 1), bell(1500, -4, .8)), .35), .3 * v)
        put2(out, t, decay(eq(smp('gong', .69), hp(90, 2), bell(1200, -4, 1)), .8), .42 * v); put2(far, t, eq(smp('gong', .69), hp(200, 2)), .4 * v)
    for t, d, nme, p, v in ((4.86, 1.5, 'gong', .8, .34), (4.86, .8, 'crash', .9, .28), (T(4) - .03, .55, 'clash2', .9, .4)):
        x = decay(smp(nme, p, d), d / 3.2)[:, ::-1]; x = eq(x, hp(300, 1), lp(8000, 1), bell(1500, -3, .8)); put2(out, t - x.shape[1] / SR, x, v); put2(send, t - x.shape[1] / SR, x, v * .3)
    return out, send, far


if __name__ == '__main__':
    b2.metal = metal; b2.CLAPS = False
    S = b2.build(sys.argv[2] if len(sys.argv) > 2 else None)
    M.write(sys.argv[1], b2.master(S))
