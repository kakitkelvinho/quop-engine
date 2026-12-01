// @ts-check
// Transfer-matrix method: each check is an analytic thin-film result.
import { test, describe } from "node:test";
import {
  layerMatrix,
  stackMatrix,
  reflectance,
  transmittance,
  absorptance,
  spectrum,
  fieldAtTop,
} from "../src/tmm.js";
import { parseSample } from "../src/stack.js";
import { mat, I2, assertMatClose } from "./helpers.js";
import * as complex from "../src/complex.js";
import * as matrix from "../src/matrix.js";
import assert from "node:assert/strict";

const close = (/** @type {number} */ a, /** @type {number} */ b, tol = 1e-9) =>
  assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

describe("tmm.layerMatrix", () => {
  test("zero thickness is the identity", () => {
    assertMatClose(layerMatrix([2, 0], 0, 800), I2());
  });
  test("quarter-wave layer: [[0, −i/n], [−i n, 0]]", () => {
    // n = 2, λ = 800 nm → d = λ / 4n = 100 nm, δ = π/2
    assertMatClose(
      layerMatrix([2, 0], 100, 800),
      mat([
        [0, [0, -0.5]],
        [[0, -2], 0],
      ]),
      1e-12,
    );
  });
  test("half-wave layer is minus the identity (an 'absentee' layer)", () => {
    assertMatClose(
      layerMatrix([2, 0], 200, 800),
      mat([
        [-1, 0],
        [0, -1],
      ]),
      1e-12,
    );
  });
});

describe("tmm.stackMatrix", () => {
  test("empty stack is the identity", () => {
    assertMatClose(stackMatrix([], 800), I2());
  });
  test("two quarter-waves of the same n make a half-wave", () => {
    const q = {
      name: "x",
      n: /** @type {[number, number]} */ ([2, 0]),
      d_nm: 100,
    };
    assertMatClose(
      stackMatrix([q, q], 800),
      mat([
        [-1, 0],
        [0, -1],
      ]),
      1e-12,
    );
  });
});

describe("tmm.reflectance", () => {
  test("bare glass: Fresnel ((1 − 1.46) / 2.46)²", () => {
    const s = parseSample({ sample: [] });
    close(reflectance(s, 600), ((1 - 1.46) / 2.46) ** 2);
  });
  test("(HL)^6 quarter-wave mirror at its design wavelength", () => {
    // Analytic: admittance Y = (nH / nL)^(2N) · n_sub, R = ((1 − Y) / (1 + Y))²
    const nH = 2.1,
      nL = 1.46,
      lam = 485,
      N = 6;
    const s = parseSample({
      sample: [
        {
          repeat: N,
          layers: [
            [nH, lam / (4 * nH)],
            [nL, lam / (4 * nL)],
          ],
        },
      ],
    });
    const Y = (nH / nL) ** (2 * N) * 1.46;
    close(reflectance(s, lam), ((1 - Y) / (1 + Y)) ** 2, 1e-12);
  });
  test("a half-wave layer is invisible at its design wavelength", () => {
    const bare = parseSample({ sample: [] });
    const coated = parseSample({ sample: [["Ta2O5", 600 / (2 * 2.1)]] });
    close(reflectance(coated, 600), reflectance(bare, 600), 1e-12);
  });
});

describe("tmm.fieldAtTop", () => {
  test("glass surface: |t|² = (2 / 2.46)²", () => {
    const s = parseSample({ sample: [] });
    close(fieldAtTop(s, 0, 600), (2 / 2.46) ** 2);
  });
  test("no index contrast anywhere: field is 1 everywhere", () => {
    const s = parseSample({
      incident: 1.5,
      on: 1.5,
      sample: [
        [1.5, 40],
        [1.5, 70],
      ],
    });
    for (const i of [0, 1, 2]) close(fieldAtTop(s, i, 700), 1);
  });
  test("index outside 0…layers.length throws RangeError", () => {
    const s = parseSample({ sample: [[1.5, 40]] });
    for (const i of [2, -1, 0.5]) {
      assert.throws(
        () => fieldAtTop(s, i, 700),
        { name: "RangeError" },
        `index ${i}`,
      );
    }
  });
});

describe("tmm.transmittance", () => {
  test("bare glass: 4 n_in n_sub / (n_in + n_sub)²", () => {
    const s = parseSample({ sample: [] });
    close(transmittance(s, 600), (4 * 1.46) / 2.46 ** 2);
  });
  test("R + T = 1 for a lossless stack at any wavelength", () => {
    const s = parseSample({
      sample: [
        {
          repeat: 4,
          layers: [
            ["Ta2O5", 57.7],
            ["SiO2", 83.0],
          ],
        },
        ["MeLPPP", 35],
      ],
    });
    for (const lam of [400, 485, 600, 795, 1000]) {
      close(reflectance(s, lam) + transmittance(s, lam), 1, 1e-12);
    }
  });
});

describe("tmm.spectrum", () => {
  test("grid includes both ends and matches pointwise R, T", () => {
    const s = parseSample({ sample: [["Ta2O5", 57.7]] });
    const sp = spectrum(s, 400, 800, 100);
    assert.deepEqual(
      sp.map((p) => p.lambda_nm),
      [400, 500, 600, 700, 800],
    );
    for (const p of sp) {
      close(p.R, reflectance(s, p.lambda_nm));
      close(p.T, transmittance(s, p.lambda_nm));
    }
  });
  test("non-integer step does not drop the last point to rounding", () => {
    const s = parseSample({ sample: [] });
    assert.equal(spectrum(s, 400, 400.7, 0.1).length, 8);
  });
  test("bad ranges throw RangeError", () => {
    const s = parseSample({ sample: [] });
    for (const args of [
      [400, 800, 0],
      [800, 400, 1],
      [0, 400, 1],
    ]) {
      assert.throws(() => spectrum(s, args[0], args[1], args[2]), {
        name: "RangeError",
      });
    }
  });
});

/** Sample from raw [n, k] values, bypassing parseSample's k ≥ 0 check. */
const raw = (/** @type {[number, number][]} */ ns, /** @type {number[]} */ ds) => ({
  incident: /** @type {[number, number]} */ ([1, 0]),
  substrate: /** @type {[number, number]} */ ([1.46, 0]),
  layers: ns.map((n, i) => ({ name: "x", n, d_nm: ds[i] })),
});

describe("absorption (complex n = [n, k])", () => {
  test("k = 0 gives A = 0 for a lossless stack", () => {
    const s = parseSample({ sample: [["Ta2O5", 57.7], ["SiO2", 83]] });
    close(absorptance(s, 500), 0, 1e-12);
  });
  test("det M = 1 with k > 0", () => {
    const M = layerMatrix([2.1, 0.4], 123, 560);
    const det = complex.sub(
      complex.mul(matrix.get(M, 0, 0), matrix.get(M, 1, 1)),
      complex.mul(matrix.get(M, 0, 1), matrix.get(M, 1, 0)),
    );
    assert.ok(Math.abs(det[0] - 1) < 1e-12 && Math.abs(det[1]) < 1e-12);
  });
  test("thick absorbing slab: R → Fresnel |(n_in − N)/(n_in + N)|², T → 0", () => {
    const s = parseSample({ sample: [[[2, 1], 2000]] });
    const N = /** @type {[number, number]} */ ([2, 1]);
    const r = complex.div(complex.sub([1, 0], N), complex.add([1, 0], N));
    close(reflectance(s, 600), complex.abs2(r), 1e-9);
    close(transmittance(s, 600), 0, 1e-9);
  });
  test("thin absorbing film: A > 0, grows with k, → 0 as k → 0", () => {
    const A = (/** @type {number} */ k) =>
      absorptance(parseSample({ sample: [[[1.7, k], 50]] }), 460);
    assert.ok(A(0.01) > 0);
    assert.ok(A(0.1) > A(0.01));
    close(A(0), 0, 1e-12);
    assert.ok(A(1e-6) < 1e-4);
  });
  test("A ≥ 0 for pseudo-random stacks with k ≥ 0", () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let t = 0; t < 50; t++) {
      const m = 1 + Math.floor(rnd() * 5);
      const ns = Array.from({ length: m }, () => /** @type {[number, number]} */ ([1.2 + 1.5 * rnd(), rnd()]));
      const ds = Array.from({ length: m }, () => 200 * rnd());
      const lam = 350 + 650 * rnd();
      const s = raw(ns, ds);
      const R = reflectance(s, lam), T = transmittance(s, lam);
      assert.ok(R >= 0 && T >= 0 && 1 - R - T >= -1e-12, `trial ${t}`);
    }
  });
  test("field decays through a thick absorber", () => {
    const s = parseSample({ sample: [[[2, 0.3], 1000]] });
    assert.ok(fieldAtTop(s, 1, 600) < fieldAtTop(s, 0, 600));
  });
  test("Beer–Lambert: index-matched weak absorber, T ≈ exp(−4π k d / λ)", () => {
    const s = {
      incident: /** @type {[number, number]} */ ([1.5, 0]),
      substrate: /** @type {[number, number]} */ ([1.5, 0]),
      layers: [{ name: "x", n: /** @type {[number, number]} */ ([1.5, 0.001]), d_nm: 1000 }],
    };
    close(transmittance(s, 600), Math.exp((-4 * Math.PI * 0.001 * 1000) / 600), 1e-5);
  });
  test("negative k (gain) gives A < 0", () => {
    assert.ok(absorptance(raw([[2, -0.1]], [100]), 600) < 0);
  });
  test("parseSample rejects k < 0; transmittance rejects lossy substrate", () => {
    assert.throws(() => parseSample({ sample: [[[2, -0.1], 50]] }), { name: "RangeError" });
    const s = parseSample({ on: [1.5, 0.1], sample: [] });
    assert.throws(() => transmittance(s, 600), { name: "RangeError" });
  });
});
