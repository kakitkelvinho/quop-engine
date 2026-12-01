// @ts-check
// Spontaneous Raman: each check is an analytic or conservation result.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  scatteredWavelength,
  lorentzian,
  depthIntegral,
  ramanSpectrum,
} from "../src/raman.js";
import { fieldInLayer, fieldAtTop, absorptance } from "../src/tmm.js";
import { parseSample, indexAt } from "../src/stack.js";
import * as complex from "../src/complex.js";

const close = (/** @type {number} */ a, /** @type {number} */ b, tol = 1e-9) =>
  assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

/** A film index-matched to its surroundings: the field is exactly 1. */
const matched = (/** @type {import("../src/stack.js").Index} */ n, d = 100) =>
  parseSample({ incident: 1.5, on: 1.5, sample: [[n, d]] });

describe("dispersive indices", () => {
  test("a function of λ is evaluated at each wavelength", () => {
    const n = (/** @type {number} */ l) => /** @type {[number, number]} */ ([1.5 + l * 1e-4, 0]);
    const s = parseSample({ sample: [[n, 100]] });
    assert.deepEqual(indexAt(s.layers[0].n, 500), [1.55, 0]);
  });
  test("a function returning k < 0 is rejected when evaluated", () => {
    const s = parseSample({ sample: [[() => [2, -1], 100]] });
    assert.throws(() => indexAt(s.layers[0].n, 500), { name: "RangeError" });
  });
});

describe("tmm.fieldInLayer", () => {
  test("z = 0 matches fieldAtTop", () => {
    const s = parseSample({ sample: [["Ta2O5", 57.7], ["SiO2", 83], ["MeLPPP", 35]] });
    for (const i of [0, 1, 2]) {
      close(complex.abs2(fieldInLayer(s, i, 0, 600)), fieldAtTop(s, i, 600), 1e-12);
    }
  });
  test("continuous across an interface: bottom of layer i = top of layer i+1", () => {
    const s = parseSample({ sample: [["Ta2O5", 57.7], ["SiO2", 83]] });
    const a = fieldInLayer(s, 0, 57.7, 600);
    const b = fieldInLayer(s, 1, 0, 600);
    close(a[0], b[0], 1e-10);
    close(a[1], b[1], 1e-10);
  });
  test("z outside the layer throws", () => {
    const s = parseSample({ sample: [["SiO2", 83]] });
    assert.throws(() => fieldInLayer(s, 0, 84, 600), { name: "RangeError" });
    assert.throws(() => fieldInLayer(s, 1, 0, 600), { name: "RangeError" });
  });
  test("absorbed power from the field equals 1 − R − T", () => {
    // A = (4π n k / λ n_in) ∫|F|² dz for a single absorbing layer
    const n = 1.8, k = 0.2, d = 150, lam = 520;
    const s = parseSample({ sample: [[[n, k], d]] });
    const m = 2000, h = d / m;
    let sum = 0;
    for (let i = 0; i <= m; i++) {
      const w = i === 0 || i === m ? 1 : i % 2 ? 4 : 2;
      sum += w * complex.abs2(fieldInLayer(s, 0, i * h, lam));
    }
    const integral = (sum * h) / 3;
    close((4 * Math.PI * n * k * integral) / (lam * 1), absorptance(s, lam), 1e-8);
  });
});

describe("raman helpers", () => {
  test("scatteredWavelength: 1000 cm⁻¹ Stokes of 800 nm is 869.6 nm", () => {
    close(scatteredWavelength(800, 1000), 1 / (1 / 800 - 1e-4), 1e-12);
    close(scatteredWavelength(800, 0), 800, 1e-12);
    assert.ok(scatteredWavelength(800, -1000) < 800);
  });
  test("lorentzian integrates to 1 and peaks at the line centre", () => {
    const mode = { shift_cm: 1000, hwhm_cm: 3, strength: 1 };
    let s = 0;
    for (let x = 0; x <= 2000; x += 0.01) s += lorentzian(x, mode) * 0.01;
    close(s, 1, 2e-3);
    assert.ok(lorentzian(1000, mode) > lorentzian(1003, mode));
    close(lorentzian(1003, mode), lorentzian(1000, mode) / 2, 1e-12);
  });
});

describe("raman.depthIntegral", () => {
  test("no index contrast: |F| = 1, so the integral is the thickness", () => {
    close(depthIntegral(matched([1.5, 0], 137), 0, 800, 870), 137, 1e-9);
  });
  test("scales linearly with thickness when there is no interface", () => {
    const a = depthIntegral(matched([1.5, 0], 50), 0, 800, 870);
    const b = depthIntegral(matched([1.5, 0], 200), 0, 800, 870);
    close(b / a, 4, 1e-9);
  });
  test("a bare film at a glass surface: standing wave averages to a known value", () => {
    // Film index = glass, in air. Field is the glass-surface transmission,
    // |F|² = (2/(1+1.5))² everywhere in the film (no reflection inside).
    const s = parseSample({ incident: 1, on: 1.5, sample: [[1.5, 90]] });
    close(depthIntegral(s, 0, 800, 870), 90 * ((2 / 2.5) ** 2) ** 2, 1e-9);
  });
  test("absorption lowers the signal from the far side of a thick film", () => {
    const lossless = parseSample({ incident: 1.5, on: 1.5, sample: [[[1.5, 0], 400]] });
    const lossy = parseSample({ incident: 1.5, on: 1.5, sample: [[[1.5, 0.05], 400]] });
    assert.ok(depthIntegral(lossy, 0, 800, 870) < depthIntegral(lossless, 0, 800, 870));
  });
});

describe("raman.ramanSpectrum", () => {
  const s = matched([1.5, 0], 100);
  const mode = { shift_cm: 1000, hwhm_cm: 4, strength: 2 };
  test("index-matched film gives strength × Lorentzian × d", () => {
    const [p] = ramanSpectrum(s, 0, 800, [mode], [1002]);
    close(p.signal, 2 * lorentzian(1002, mode) * 100, 1e-9);
    close(p.lambda_nm, scatteredWavelength(800, 1002), 1e-12);
  });
  test("peak sits at the mode centre; two modes add", () => {
    const shifts = Array.from({ length: 81 }, (_, i) => 960 + i);
    const sp = ramanSpectrum(s, 0, 800, [mode], shifts);
    const top = sp.reduce((a, b) => (b.signal > a.signal ? b : a));
    assert.equal(top.shift_cm, 1000);
    const m2 = { shift_cm: 1300, hwhm_cm: 6, strength: 1 };
    const [one] = ramanSpectrum(s, 0, 800, [mode], [1000]);
    const [two] = ramanSpectrum(s, 0, 800, [mode, m2], [1000]);
    assert.ok(two.signal > one.signal);
  });
  test("zero-strength mode gives zero; bad modes throw", () => {
    assert.equal(ramanSpectrum(s, 0, 800, [{ ...mode, strength: 0 }], [1000])[0].signal, 0);
    assert.throws(() => ramanSpectrum(s, 0, 800, [{ ...mode, hwhm_cm: 0 }], [1000]), { name: "RangeError" });
  });
  test("microcavity: pump and Stokes both on the cavity mode give a huge boost, off-mode suppresses", () => {
    const d = 485 / (2 * 1.7); // MeLPPP half-wave layer, index 12
    const cav = parseSample({
      sample: [
        { repeat: 6, layers: [["Ta2O5", 485 / 8.4], ["SiO2", 485 / 5.84]] },
        ["MeLPPP", d],
        { repeat: 6, layers: [["SiO2", 485 / 5.84], ["Ta2O5", 485 / 8.4]] },
      ],
    });
    // Compared with the same film in free space (|F| = 1, integral = d).
    assert.ok(depthIntegral(cav, 12, 485, 485) > 100 * d, "on the mode");
    assert.ok(depthIntegral(cav, 12, 520, 520) < d, "in the stop band, off the mode");
  });
});
