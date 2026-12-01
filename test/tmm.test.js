// @ts-check
// Transfer-matrix method: each check is an analytic thin-film result.
import { test, describe } from "node:test";
import {
  layerMatrix,
  stackMatrix,
  reflectance,
  transmittance,
  spectrum,
  fieldAtTop,
} from "../src/tmm.js";
import { parseSample } from "../src/stack.js";
import { mat, I2, assertMatClose } from "./helpers.js";
import assert from "node:assert/strict";

const close = (/** @type {number} */ a, /** @type {number} */ b, tol = 1e-9) =>
  assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

describe("tmm.layerMatrix", () => {
  test("zero thickness is the identity", () => {
    assertMatClose(layerMatrix([2, 0], 0, 800), I2());
  });
  test("quarter-wave layer: [[0, i/n], [i n, 0]]", () => {
    // n = 2, λ = 800 nm → d = λ / 4n = 100 nm, δ = π/2
    assertMatClose(
      layerMatrix([2, 0], 100, 800),
      mat([
        [0, [0, 0.5]],
        [[0, 2], 0],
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
