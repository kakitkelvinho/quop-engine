// @ts-check
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { SCG_800, dispersion_psnmkm, beta2_fs2PerM, beta3_fs3PerM } from "../src/fibre.js";

const close = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ rel, what = "") =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${what} ${a} is not within ${rel * 100}% of ${b}`);

describe("fibre", () => {
  test("7: SCG-800 — D = 0 at both ZDWs; β₂, β₃ at 795 nm; sign of β₂", () => {
    assert.ok(Math.abs(dispersion_psnmkm(SCG_800, 754)) < 1e-9);
    assert.ok(Math.abs(dispersion_psnmkm(SCG_800, 1260)) < 1e-9);
    close(beta2_fs2PerM(SCG_800, 795), -8500, 0.01, "β₂");
    close(beta3_fs3PerM(SCG_800, 795), 68000, 0.01, "β₃");
    assert.ok(beta2_fs2PerM(SCG_800, 1000) < 0, "anomalous at 1,000 nm");
    assert.ok(beta2_fs2PerM(SCG_800, 700) > 0, "normal at 700 nm");
  });

  test("the cubic is held flat outside 450–2,000 nm", () => {
    assert.equal(dispersion_psnmkm(SCG_800, 300), dispersion_psnmkm(SCG_800, 450));
    assert.equal(beta2_fs2PerM(SCG_800, Infinity), beta2_fs2PerM(SCG_800, 2000));
  });

  test("a table sampled from the cubic gives the cubic's β₂ back", () => {
    const lambda_nm = Array.from({ length: 1551 }, (_, i) => 450 + i);
    const table = { ...SCG_800, dispersion: {
      kind: /** @type {const} */ ("table"),
      lambda_nm,
      d_psnmkm: lambda_nm.map((l) => dispersion_psnmkm(SCG_800, l)),
    } };
    for (const l of [700, 795, 1000.5, 1500]) close(beta2_fs2PerM(table, l), beta2_fs2PerM(SCG_800, l), 1e-3, `${l} nm`);
    assert.equal(dispersion_psnmkm(table, 3000), dispersion_psnmkm(table, 2000));
  });

  test("Taylor coefficients: β₂ and β₃ at λ₀, and D consistent with β₂", () => {
    const taylor = { length_m: 1, gamma_perWkm: 0, dispersion: {
      kind: /** @type {const} */ ("taylor"), lambda0_nm: 800, betas: [-10000, 50000],
    } };
    close(beta2_fs2PerM(taylor, 800), -10000, 1e-12);
    close(beta3_fs3PerM(taylor, 800), 50000, 1e-4);
    // D = −2πcβ₂/λ²: −2π · 2.998e8 · (−1e-26) / (8e-7)² s/m² = 29.43 ps/(nm km)
    close(dispersion_psnmkm(taylor, 800), (2 * Math.PI * 299_792_458 * 1e-26) / 6.4e-13 * 1e6, 1e-12);
  });
});
