// @ts-check
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { planFft } from "../src/fft.js";

/** Seeded uniform generator on [−1, 1) (mulberry32), so failures repeat. */
function random(/** @type {number} */ seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

describe("fft", () => {
  test("1: inverse(forward(x)) = x for random x, N = 64", () => {
    const fft = planFft(64);
    for (let seed = 1; seed <= 100; seed++) {
      const next = random(seed);
      const re = Float64Array.from({ length: 64 }, () => 1e3 * next());
      const im = Float64Array.from({ length: 64 }, () => 1e3 * next());
      const [r0, i0] = [re.slice(), im.slice()];
      fft.forward(re, im);
      fft.inverse(re, im);
      for (let i = 0; i < 64; i++) {
        assert.ok(Math.abs(re[i] - r0[i]) < 1e-9 && Math.abs(im[i] - i0[i]) < 1e-9, `seed ${seed}, i ${i}`);
      }
    }
  });

  test("2: forward matches the direct sum X_k = Σ x_n e^{−2πikn/N}, N = 16", () => {
    const n = 16;
    const fft = planFft(n);
    const re = Float64Array.from({ length: n }, (_, i) => Math.sin(i) + i / 3);
    const im = Float64Array.from({ length: n }, (_, i) => Math.cos(2 * i));
    const [r0, i0] = [re.slice(), im.slice()];
    fft.forward(re, im);
    for (let k = 0; k < n; k++) {
      let sr = 0;
      let si = 0;
      for (let j = 0; j < n; j++) {
        const angle = (-2 * Math.PI * k * j) / n;
        sr += r0[j] * Math.cos(angle) - i0[j] * Math.sin(angle);
        si += r0[j] * Math.sin(angle) + i0[j] * Math.cos(angle);
      }
      assert.ok(Math.abs(re[k] - sr) < 1e-9 && Math.abs(im[k] - si) < 1e-9, `k ${k}`);
    }
  });

  test("rejects sizes that are not powers of two, and arrays of the wrong length", () => {
    assert.throws(() => planFft(12), RangeError);
    assert.throws(() => planFft(1), RangeError);
    assert.throws(() => planFft(8).forward(new Float64Array(4), new Float64Array(4)), RangeError);
  });
});
