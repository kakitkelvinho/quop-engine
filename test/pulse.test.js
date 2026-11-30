// @ts-check
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  VITARA, pulseEnergy_J, bandwidth_Hz, transformLimit_fs,
  stretched_fs, peakIntensity_W_cm2, pulseAtSample,
} from "../src/pulse.js";

const close = (/** @type {number} */ a, /** @type {number} */ b, rel = 1e-9) =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} ≉ ${b}`);

describe("pulse", () => {
  test("Vitara: 150 mW at 80 MHz is 1.875 nJ", () => {
    close(pulseEnergy_J(VITARA), 1.875e-9);
  });

  test("Vitara: 50 nm at 795 nm is ≈ 2.37e13 Hz, ≈ 18.6 fs transform limit", () => {
    close(bandwidth_Hz(VITARA), 2.3717e13, 1e-4);
    close(transformLimit_fs(VITARA), 18.606, 1e-3);
  });

  test("no GDD leaves the pulse alone; GDD sign doesn't matter", () => {
    close(stretched_fs(20, 0), 20);
    close(stretched_fs(20, 500), stretched_fs(20, -500));
  });

  test("GDD stretching matches the Gaussian formula", () => {
    // τ0 = 20 fs, GDD = 100 fs²: x = 4 ln2 · 100 / 400 = ln2
    close(stretched_fs(20, 100), 20 * Math.sqrt(1 + Math.LN2 ** 2));
  });

  test("peak intensity: 1 nJ, 100 fs, 1 µm waist ≈ 6.0e11 W/cm²", () => {
    const P = (2 * Math.sqrt(Math.LN2 / Math.PI) * 1e-9) / 100e-15;
    close(peakIntensity_W_cm2(1e-9, 100, 1), (2 * P) / (Math.PI * 1e-8));
  });

  test("pulseAtSample puts it together", () => {
    const p = pulseAtSample({ gdd_fs2: 2000, waist_um: 1 });
    assert.equal(p.laser, "Vitara");
    assert.ok(p.duration_fs > 290 && p.duration_fs < 305, `duration ${p.duration_fs}`);
  });
});
