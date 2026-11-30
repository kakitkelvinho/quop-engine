// @ts-check
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { refractiveIndex, expandLayers, parseSample, indexOfLayer } from "../src/stack.js";

describe("stack.refractiveIndex", () => {
  test("reads names, numbers and [n, k] pairs", () => {
    assert.deepEqual(refractiveIndex("SiO2"), [1.46, 0]);
    assert.deepEqual(refractiveIndex(2.5), [2.5, 0]);
    assert.deepEqual(refractiveIndex([0.2, 3.4]), [0.2, 3.4]);
  });
  test("names an unknown material in the error", () => {
    assert.throws(() => refractiveIndex("unobtainium"), /unobtainium/);
  });
  test("rejects n ≤ 0", () => {
    assert.throws(() => refractiveIndex(0), RangeError);
  });
});

describe("stack.expandLayers", () => {
  test("expands repeat blocks in order", () => {
    const layers = expandLayers([
      { repeat: 2, layers: [["Ta2O5", 57.7], ["SiO2", 83]] },
      ["MeLPPP", 35],
    ]);
    assert.deepEqual(layers.map((l) => l.name), ["Ta2O5", "SiO2", "Ta2O5", "SiO2", "MeLPPP"]);
    assert.deepEqual(layers.map((l) => l.d_nm), [57.7, 83, 57.7, 83, 35]);
  });
  test("handles nested repeats", () => {
    const layers = expandLayers([{ repeat: 2, layers: [{ repeat: 3, layers: [["air", 1]] }] }]);
    assert.equal(layers.length, 6);
  });
  test("repeated layers don't share their n array", () => {
    const layers = expandLayers([{ repeat: 2, layers: [["SiO2", 1]] }]);
    assert.notEqual(layers[0].n, layers[1].n);
  });
  test("rejects bad thickness and bad repeat", () => {
    assert.throws(() => expandLayers([["SiO2", -1]]), RangeError);
    assert.throws(() => expandLayers([{ repeat: 1.5, layers: [] }]), RangeError);
    assert.throws(() => expandLayers([{ repeat: 0, layers: [] }]), RangeError);
  });
});

describe("stack.parseSample", () => {
  test("defaults to air on glass", () => {
    const s = parseSample({ sample: [["MeLPPP", 35]] });
    assert.deepEqual(s.incident, [1, 0]);
    assert.deepEqual(s.substrate, [1.46, 0]);
    assert.equal(s.layers.length, 1);
  });
  test("indexOfLayer finds the one film and refuses ambiguity", () => {
    const s = parseSample({ sample: [["SiO2", 50], ["MeLPPP", 35], ["SiO2", 50]] });
    assert.equal(indexOfLayer(s, "MeLPPP"), 1);
    assert.throws(() => indexOfLayer(s, "SiO2"), /found 2/);
    assert.throws(() => indexOfLayer(s, "Ta2O5"), /found 0/);
  });
});
