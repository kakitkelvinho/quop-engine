// @ts-check
// Spontaneous Raman scattering from one layer of a thin-film stack, in
// backscattering (epi) geometry, normal-incidence plane waves.
//
// Model (relative signal, no absolute cross-sections):
//   - The pump drives the layer with local intensity |F_p(z)|², F = E/E_inc.
//   - Each point scatters incoherently, so intensities add along depth.
//   - By reciprocity, the chance that Stokes light made at depth z leaves
//     through the top surface is ∝ |F_s(z)|², the field the Stokes wavelength
//     would have there if shone in from the top.
//   signal(Ω) = Σ_modes S_m L_m(Ω) · ∫₀^d |F_p(z)|² |F_s(z; Ω)|² dz
//
// This is a plane wave, NOT a focused objective: no angular spread, no focal
// volume, no depth resolution. Read results as relative stack factors.
import { fieldInLayer } from "./tmm.js";
import { indexAt } from "./stack.js";

/** @typedef {import("./stack.js").Sample} Sample */

/**
 * A Raman line. Lorentzian lineshape with half-width at half-maximum `hwhm_cm`.
 * @typedef {{ shift_cm: number, hwhm_cm: number, strength: number }} Mode
 */

/**
 * Scattered wavelength for a Raman shift: 1/λ_s = 1/λ_p − Ω. Ω > 0 is Stokes
 * (longer λ), Ω < 0 anti-Stokes. Shift in cm⁻¹, wavelengths in nm.
 * @param {number} lambdaPump_nm
 * @param {number} shift_cm
 * @returns {number}
 */
export function scatteredWavelength(lambdaPump_nm, shift_cm) {
  const inv = 1 / lambdaPump_nm - shift_cm * 1e-7;
  if (!(inv > 0)) throw new RangeError(`scatteredWavelength: shift ${shift_cm} cm⁻¹ is beyond the pump photon energy`);
  return 1 / inv;
}

/**
 * Normalized Lorentzian, ∫ L dΩ = 1.
 * @param {number} shift_cm
 * @param {Mode} mode
 * @returns {number}
 */
export function lorentzian(shift_cm, { shift_cm: c, hwhm_cm: g }) {
  return g / Math.PI / ((shift_cm - c) ** 2 + g ** 2);
}

/**
 * ∫₀^d |F_p(z)|² |F_s(z)|² dz in nm, by composite Simpson. The step is a
 * small fraction of the shortest wavelength in the layer, so standing waves
 * are resolved.
 * @param {Sample} sample
 * @param {number} index
 * @param {number} lambdaPump_nm
 * @param {number} lambdaStokes_nm
 * @returns {number}
 */
export function depthIntegral(sample, index, lambdaPump_nm, lambdaStokes_nm) {
  const layer = sample.layers[index];
  if (!layer) throw new RangeError(`depthIntegral: no layer ${index}`);
  const d = layer.d_nm;
  if (d === 0) return 0;
  const lam = Math.min(lambdaPump_nm, lambdaStokes_nm);
  const nMax = Math.max(
    indexAt(layer.n, lambdaPump_nm)[0],
    indexAt(layer.n, lambdaStokes_nm)[0],
  );
  let m = Math.ceil(d / (lam / nMax / 20));
  m = Math.max(8, m + (m % 2)); // even, ≥ 8 intervals
  const h = d / m;
  const f = (/** @type {number} */ z) => {
    const [pr, pi] = fieldInLayer(sample, index, z, lambdaPump_nm);
    const [sr, si] = fieldInLayer(sample, index, z, lambdaStokes_nm);
    return (pr * pr + pi * pi) * (sr * sr + si * si);
  };
  let sum = f(0) + f(d);
  for (let i = 1; i < m; i++) sum += (i % 2 ? 4 : 2) * f(i * h);
  return (sum * h) / 3;
}

/**
 * Relative Raman spectrum of layer `index` pumped at `lambdaPump_nm`.
 * @param {Sample} sample
 * @param {number} index
 * @param {number} lambdaPump_nm
 * @param {Mode[]} modes
 * @param {number[]} shifts_cm  Raman shifts to evaluate
 * @returns {{ shift_cm: number, lambda_nm: number, signal: number }[]}
 */
export function ramanSpectrum(sample, index, lambdaPump_nm, modes, shifts_cm) {
  for (const m of modes) {
    if (!(m.hwhm_cm > 0 && m.strength >= 0)) {
      throw new RangeError("ramanSpectrum: modes need hwhm_cm > 0 and strength ≥ 0");
    }
  }
  return shifts_cm.map((shift_cm) => {
    const lambda_nm = scatteredWavelength(lambdaPump_nm, shift_cm);
    const line = modes.reduce((a, m) => a + m.strength * lorentzian(shift_cm, m), 0);
    const g = line === 0 ? 0 : depthIntegral(sample, index, lambdaPump_nm, lambda_nm);
    return { shift_cm, lambda_nm, signal: line * g };
  });
}
