// @ts-check
// Tests for the part you're writing. They're marked `todo`, so they report
// but don't fail `npm test` (or CI) until src/tmm.js is filled in. Delete the
// TODO option from a test once it passes.
import { test, describe } from "node:test";
import { layerMatrix, stackMatrix, reflectance, fieldAtTop } from "../src/tmm.js";
import { parseSample } from "../src/stack.js";
import { mat, I2, assertMatClose } from "./helpers.js";
import assert from "node:assert/strict";

const TODO = { todo: "write src/tmm.js" };
const close = (/** @type {number} */ a, /** @type {number} */ b, tol = 1e-9) =>
  assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

describe("tmm.layerMatrix", () => {
  test("zero thickness is the identity", TODO, () => {
    assertMatClose(layerMatrix([2, 0], 0, 800), I2());
  });
  test("quarter-wave layer: [[0, i/n], [i n, 0]]", TODO, () => {
    // n = 2, λ = 800 nm → d = λ / 4n = 100 nm, δ = π/2
    assertMatClose(layerMatrix([2, 0], 100, 800), mat([[0, [0, 0.5]], [[0, 2], 0]]), 1e-12);
  });
  test("half-wave layer is minus the identity (an 'absentee' layer)", TODO, () => {
    assertMatClose(layerMatrix([2, 0], 200, 800), mat([[-1, 0], [0, -1]]), 1e-12);
  });
});

describe("tmm.stackMatrix", () => {
  test("empty stack is the identity", TODO, () => {
    assertMatClose(stackMatrix([], 800), I2());
  });
  test("two quarter-waves of the same n make a half-wave", TODO, () => {
    const q = { name: "x", n: /** @type {[number, number]} */ ([2, 0]), d_nm: 100 };
    assertMatClose(stackMatrix([q, q], 800), mat([[-1, 0], [0, -1]]), 1e-12);
  });
});

describe("tmm.reflectance", () => {
  test("bare glass: Fresnel ((1 − 1.46) / 2.46)²", TODO, () => {
    const s = parseSample({ sample: [] });
    close(reflectance(s, 600), ((1 - 1.46) / 2.46) ** 2);
  });
  test("(HL)^6 quarter-wave mirror at its design wavelength", TODO, () => {
    // Analytic: admittance Y = (nH / nL)^(2N) · n_sub, R = ((1 − Y) / (1 + Y))²
    const nH = 2.1, nL = 1.46, lam = 485, N = 6;
    const s = parseSample({
      sample: [{ repeat: N, layers: [[nH, lam / (4 * nH)], [nL, lam / (4 * nL)]] }],
    });
    const Y = (nH / nL) ** (2 * N) * 1.46;
    close(reflectance(s, lam), ((1 - Y) / (1 + Y)) ** 2, 1e-12);
  });
  test("a half-wave layer is invisible at its design wavelength", TODO, () => {
    const bare = parseSample({ sample: [] });
    const coated = parseSample({ sample: [["Ta2O5", 600 / (2 * 2.1)]] });
    close(reflectance(coated, 600), reflectance(bare, 600), 1e-12);
  });
});

describe("tmm.fieldAtTop", () => {
  test("glass surface: |t|² = (2 / 2.46)²", TODO, () => {
    const s = parseSample({ sample: [] });
    close(fieldAtTop(s, 0, 600), (2 / 2.46) ** 2);
  });
  test("no index contrast anywhere: field is 1 everywhere", TODO, () => {
    const s = parseSample({ incident: 1.5, on: 1.5, sample: [[1.5, 40], [1.5, 70]] });
    for (const i of [0, 1, 2]) close(fieldAtTop(s, i, 700), 1);
  });
});
