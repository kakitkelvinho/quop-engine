// @ts-check
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  VITARA, pulseEnergy_J, bandwidth_Hz, transformLimit_fs,
  stretched_fs, peakIntensity_W_cm2, pulseAtSample, regime, solitonEnergy_J,
} from "../src/pulse.js";
import { SCG_800, beta2_fs2PerM } from "../src/fibre.js";

const close = (/** @type {number} */ a, /** @type {number} */ b, rel = 1e-9) =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} ≉ ${b}`);

describe("pulse", () => {
  test("Vitara: 320 mW at 80 MHz is 4 nJ", () => {
    close(pulseEnergy_J(VITARA), 4e-9);
  });

  test("Vitara: 55 nm at 795 nm is ≈ 2.61e13 Hz, ≈ 16.9 fs transform limit", () => {
    close(bandwidth_Hz(VITARA), 2.6089e13, 1e-4);
    close(transformLimit_fs(VITARA), 16.914, 1e-3);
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
    assert.ok(p.duration_fs > 320 && p.duration_fs < 335, `duration ${p.duration_fs}`);
  });

  test("8: regime at 20 mW, 55 nm, 1,920 fs² into the SCG-800", () => {
    const r = regime({ lambda0_nm: 795, fwhm_nm: 55, gdd_fs2: 1920, power_W: 0.02, repRate_Hz: 80e6, fibre: SCG_800 });
    close(r.energy_J, 0.25e-9);
    close(r.transformLimit_fs, 16.9, 0.02);
    assert.ok(r.duration_fs > 300 && r.duration_fs < 330, `T ${r.duration_fs}`);
    assert.ok(r.fibreUndoes_fs2 > 1000 && r.fibreUndoes_fs2 < 1050, `−β₂L ${r.fibreUndoes_fs2}`);
    assert.ok(r.solitonOrder > 3 && r.solitonOrder < 5, `N ${r.solitonOrder}`);
    close(r.outputGdd_fs2, 1920 - r.fibreUndoes_fs2);
    close(r.fissionLength_m, r.dispersionLength_m / r.solitonOrder);
    close(r.modulationInstabilityLength_m, 16 * r.nonlinearLength_m);
  });

  test("solitonEnergy_J gives back the soliton order regime finds", () => {
    const r = regime({ lambda0_nm: 795, fwhm_nm: 55, gdd_fs2: 0, power_W: 0.02, repRate_Hz: 80e6, fibre: SCG_800 });
    const e = solitonEnergy_J(r.solitonOrder, r.transformLimit_fs, beta2_fs2PerM(SCG_800, 795), SCG_800.gamma_perWkm);
    close(e, r.energy_J, 1e-9);
  });
});
