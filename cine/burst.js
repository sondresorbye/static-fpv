// What blows up. n clouds from number a: the first three are earth thrown low and wide, the rest climb. oil 0..1: how much burns on (a tank burns, a field does not). up: how high
// It is white for two pictures, then it burns only in the cracks, and the smoke round it is black
export function burst(blob, binf, noise, a, n, x, y, z, s, u, oil, up) {
  for (let i = 0; i < n; i++) {
    const cold = i > 3 && i % 2 === 0, h = noise(i * 3.7 + x, 2), g = noise(i * 5.1, 9 + z), an = i * 2.4 + x, low = i < 3, e = 1 - Math.exp(-u * (low ? 5.5 : 4.2 - 0.25 * i)), j = i - 3;
    if (low) { blob[a + i].set(x + s * Math.cos(an) * e * (1.5 + 1.8 * h), y * 0.4 + s * e * (0.35 + 0.5 * g), z + s * Math.sin(an) * e * (1.5 + 1.8 * g), s * (0.35 + e * (1.1 + 0.6 * h)) + u * 0.5); binf[a + i].set(4.5 * Math.exp(-u * 1.1), 20 * Math.exp(-u * 11), i * 0.137, Math.min(0.82, 0.2 + u * 7)); continue; }
    blob[a + i].set(x + s * Math.cos(an) * e * (0.35 + 0.9 * h) + u * (0.35 + 0.12 * j), y + s * up * e * (0.6 + j * 0.95 + 0.5 * g) + u * (0.5 + 0.25 * j), z + s * Math.sin(an) * e * (0.35 + 0.9 * g), s * (0.4 + e * (1.0 + 0.8 * h) * (1.45 - 0.45 * oil)) + u * (0.9 - 0.45 * oil));
    binf[a + i].set((0.7 + 2.1 * oil + (0.5 + 3.7 * oil) * Math.min(1, u * 4)) * Math.exp(-u * (0.4 + 0.9 * (1 - oil))), (cold ? 0 : 24) * Math.exp(-u * (j < 2 ? 6 - 3 * oil : 7 - 2.5 * oil + 2 * g)), i * 0.137, Math.min(0.4 + 0.57 * oil, 0.15 + u * 6));
  }
}
