// @ts-check
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { simulate, bandPower_W, density_mWnm, C_NM_PER_FS } from "../src/gnlse.js";
import { SCG_800 } from "../src/fibre.js";
import { regime, GAUSSIAN_TBP } from "../src/pulse.js";

/** @typedef {import("../src/gnlse.js").SimulationInput} SimulationInput */
/** @typedef {import("../src/gnlse.js").SimulationResult} SimulationResult */

const close = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ rel, what = "") =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${what} ${a} is not within ${rel * 100}% of ${b}`);
const sum = (/** @type {Float64Array} */ xs) => xs.reduce((a, b) => a + b, 0);

/** Case 13: the coupling kit's glass (GDD 1,848 fs², TOD 0.7 × GDD), 20 mW, 55 nm Gaussian. */
const kitRun = (/** @type {Partial<SimulationInput>} */ overrides = {}) => /** @type {SimulationInput} */ ({
  lambda0_nm: 795,
  spectrum: { kind: "gaussian", fwhm_nm: 55 },
  gdd_fs2: 1848,
  tod_fs3: 0.7 * 1848,
  power_W: 0.02,
  repRate_Hz: 80e6,
  fibre: SCG_800,
  points: 4096,
  tolerance: 1e-6,
  raman: true,
  selfSteepening: true,
  snapshots: 5,
  ...overrides,
});

const shortFibre = (/** @type {number} */ length_m) => ({ ...SCG_800, length_m });

/** @type {SimulationResult | undefined} */
let case13;
const runCase13 = () => (case13 ??= simulate(kitRun()));

describe("gnlse", () => {
  test("9: γ = 0 leaves every bin unchanged", () => {
    const r = simulate(kitRun({ fibre: { ...SCG_800, gamma_perWkm: 0 }, points: 2048 }));
    const total = sum(r.input.binPower_W);
    for (let i = 0; i < r.input.binPower_W.length; i++) {
      assert.ok(Math.abs(r.output.binPower_W[i] - r.input.binPower_W[i]) < 1e-9 * total, `bin ${i}`);
    }
  });

  test("10: GDD alone stretches the input as T = T_TL √(1 + (4 ln2 GDD/T_TL²)²), within 2%", () => {
    const r = simulate(kitRun({ gdd_fs2: 1000, tod_fs3: 0, points: 2048, fibre: shortFibre(1e-6) }));
    const expected = regime({ lambda0_nm: 795, fwhm_nm: 55, gdd_fs2: 1000, power_W: 0.02, repRate_Hz: 80e6, fibre: SCG_800 });
    // a Gaussian in frequency is a little off one in wavelength
    close(r.inputFwhm_fs, expected.duration_fs, 0.02, "FWHM");
    close(sum(r.input.binPower_W), 0.02, 1e-6, "power");
  });

  test("11: a fundamental soliton keeps its shape over 5 L_D", () => {
    // constant β₂, N = 1: P₀ = |β₂|/(γT₀²), A = √P₀ sech(t/T₀), whose power
    // spectrum is sech²(πT₀Ω/2). Passed as per-wavelength values S(ω)/λ².
    const beta2_fs2PerM = -10000;
    const gamma_perWkm = 95;
    const t0_fs = 50;
    const peak_W = Math.abs(beta2_fs2PerM) / ((gamma_perWkm / 1000) * t0_fs * t0_fs);
    const energy_J = 2 * peak_W * t0_fs * 1e-15;
    const lengthD_m = (t0_fs * t0_fs) / Math.abs(beta2_fs2PerM);
    const omega0 = (2 * Math.PI * C_NM_PER_FS) / 795;
    const lambda_nm = Array.from({ length: 4001 }, (_, i) => 700 + 0.05 * i);
    const values = lambda_nm.map((l) => {
      const detuning = (2 * Math.PI * C_NM_PER_FS) / l - omega0;
      return 1 / Math.cosh((Math.PI * t0_fs * detuning) / 2) ** 2 / (l * l);
    });
    const r = simulate({
      lambda0_nm: 795,
      spectrum: { kind: "measured", lambda_nm, values },
      power_W: energy_J * 80e6,
      repRate_Hz: 80e6,
      fibre: { length_m: 5 * lengthD_m, gamma_perWkm, dispersion: { kind: "taylor", lambda0_nm: 795, betas: [beta2_fs2PerM] } },
      points: 4096,
      raman: false,
      selfSteepening: false,
    });
    close(r.inputPeakPower_W, peak_W, 0.01, "input peak");
    close(r.outputPeakPower_W, r.inputPeakPower_W, 0.01, "output peak");
    close(r.outputFwhm_fs, r.inputFwhm_fs, 0.01, "FWHM");
  });

  test("12: photon number is kept, absorption counted, within 10³ τ", () => {
    const r = runCase13();
    // photons ∝ Σ Pₖ/ωₖ ∝ Σ Pₖ λₖ
    const photons = (/** @type {Float64Array} */ p) => p.reduce((s, x, i) => s + x * r.output.lambda_nm[i], 0);
    const drift = photons(r.output.binPower_W) / photons(r.input.binPower_W) + r.absorbedFraction - 1;
    assert.ok(Math.abs(drift) < 1e3 * 1e-6, `drift ${drift}`);
  });

  test("13: coupling kit at 20 mW puts 5–7 mW into 881–930 nm", () => {
    const r = runCase13();
    const stokes_mW = bandPower_W(r.output, 881, 930) * 1000;
    assert.ok(stokes_mW > 5 && stokes_mW < 7, `881–930 nm: ${stokes_mW} mW`);
    assert.ok(r.absorbedFraction < 1e-3);
    assert.equal(r.snapshots.length, 5);
    assert.equal(r.snapshots.at(-1)?.z_m, SCG_800.length_m);
  });

  test("14: 6,000 fs² of glass leaves 881–930 nm under 0.5 mW", () => {
    const r = simulate(kitRun({ gdd_fs2: 6000, tod_fs3: 4200 }));
    assert.ok(bandPower_W(r.output, 881, 930) * 1000 < 0.5);
  });

  test("15: case 13 converges in grid size and tolerance, band powers within 1%", () => {
    /** @param {SimulationResult} r */
    const bands = (r) => [bandPower_W(r.output, 881, 930), bandPower_W(r.output, 930, 980)];
    const base = bands(simulate(kitRun({ points: 8192 })));
    const finerGrid = bands(simulate(kitRun({ points: 16384 })));
    const tighter = bands(simulate(kitRun({ points: 8192, tolerance: 1e-7 })));
    for (let b = 0; b < 2; b++) {
      close(finerGrid[b], base[b], 0.01, `band ${b}, 16,384 points`);
      close(tighter[b], base[b], 0.01, `band ${b}, τ = 1e-7`);
    }
  });

  test("16: the smoothed density keeps the integral, within 1%", () => {
    const r = simulate(kitRun({ points: 2048, fibre: shortFibre(0.01) }));
    const integral = (/** @type {Float64Array} */ d) => d.reduce((s, x, i) => s + x * r.output.binWidth_nm[i], 0);
    close(integral(density_mWnm(r.output, 5)), integral(density_mWnm(r.output)), 0.01);
    close(integral(density_mWnm(r.output)), sum(r.output.binPower_W) * 1000, 1e-12);
  });

  test("17: write-up's check, 100 fs transform-limited pump at 25 mW (recorded, not asserted)", (t) => {
    const fwhm_nm = (GAUSSIAN_TBP * 795 ** 2) / (C_NM_PER_FS * 100);
    const r = simulate(kitRun({ spectrum: { kind: "gaussian", fwhm_nm }, gdd_fs2: 0, tod_fs3: 0, power_W: 0.025, points: 8192 }));
    close(r.inputFwhm_fs, 100, 0.01, "input FWHM");
    const stokes_mW = bandPower_W(r.output, 881, 930) * 1000;
    t.diagnostic(`881–930 nm: ${stokes_mW.toFixed(2)} mW (write-up: ≈ 3.3 mW)`);
    assert.ok(Number.isFinite(stokes_mW) && stokes_mW > 0);
  });

  test("18: a measured spectrum shaped like the 55 nm Gaussian gives the same input FWHM, within 1%", () => {
    const lambda_nm = Array.from({ length: 401 }, (_, i) => 600 + i);
    // Gaussian in frequency, as power per unit wavelength (÷ λ²)
    const nuWidth = 55 / 795 ** 2;
    const values = lambda_nm.map((l) => Math.exp((-4 * Math.LN2 * (1 / l - 1 / 795) ** 2) / nuWidth ** 2) / (l * l));
    const measured = simulate(kitRun({ points: 2048, fibre: shortFibre(1e-6), spectrum: { kind: "measured", lambda_nm, values } }));
    const gaussian = simulate(kitRun({ points: 2048, fibre: shortFibre(1e-6) }));
    close(measured.inputFwhm_fs, gaussian.inputFwhm_fs, 0.01);
  });

  test("19: a spectrum with shoulders runs, and puts less into 930–980 nm than the plain Gaussian", () => {
    // A made-up fixture, not lab data: a main peak and two weaker shoulders.
    const lambda_nm = Array.from({ length: 501 }, (_, i) => 550 + i);
    const g = (/** @type {number} */ l, /** @type {number} */ centre, /** @type {number} */ fwhm) =>
      Math.exp((-4 * Math.LN2 * (l - centre) ** 2) / fwhm ** 2);
    const values = lambda_nm.map((l) => g(l, 795, 40) + 0.4 * g(l, 760, 20) + 0.4 * g(l, 835, 20));
    const shoulders = simulate(kitRun({ spectrum: { kind: "measured", lambda_nm, values } }));
    const above = (/** @type {SimulationResult} */ r) => bandPower_W(r.output, 930, 980);
    assert.ok(shoulders.steps > 0);
    assert.ok(above(shoulders) < above(runCase13()), `${above(shoulders)} W vs ${above(runCase13())} W`);
  });

  test("onProgress reaches 1; bad input throws", () => {
    let last = 0;
    simulate(kitRun({ points: 1024, fibre: shortFibre(1e-3) }), (f) => (last = f));
    close(last, 1, 1e-9);
    assert.throws(() => simulate(kitRun({ points: 1000 })), RangeError);
    assert.throws(() => simulate(kitRun({ spectrum: { kind: "measured", lambda_nm: [800, 790], values: [1, 1] } })), RangeError);
  });
});
