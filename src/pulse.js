// @ts-check
// The laser, as a fixed preset, and what a pulse looks like at the sample.
// Gaussian pulses throughout, except the soliton estimates in `regime`, which
// take the compressed pulse as sech². Units are in the names: _nm, _fs, _W, ...
import { beta2_fs2PerM } from "./fibre.js";

/** @typedef {import("./fibre.js").Fibre} Fibre */

/**
 * @typedef {{
 *   name: string, lambda0_nm: number, fwhm_nm: number,
 *   power_W: number, repRate_Hz: number
 * }} Laser
 */

/**
 * Measured in the lab, Nov 2026, as in the supercontinuum write-up: FWHM
 * 54–56 nm, 320 mW. Not tunable.
 */
export const VITARA = /** @type {Readonly<Laser>} */ (Object.freeze({
  name: "Vitara",
  lambda0_nm: 795,
  fwhm_nm: 55,
  power_W: 0.320,
  repRate_Hz: 80e6,
}));

const C_m_s = 299_792_458;

/** Time–bandwidth product of a transform-limited Gaussian, 2 ln2 / π ≈ 0.441. */
export const GAUSSIAN_TBP = (2 * Math.LN2) / Math.PI;

/** Peak power = this × energy / FWHM, for a Gaussian pulse (≈ 0.939). */
const GAUSSIAN_PEAK = 2 * Math.sqrt(Math.LN2 / Math.PI);

/**
 * @param {Laser} laser
 * @returns {number} energy per pulse in joules
 */
export function pulseEnergy_J(laser) {
  return laser.power_W / laser.repRate_Hz;
}

/**
 * Spectral FWHM converted from wavelength to frequency: Δν = c Δλ / λ².
 * @param {Laser} laser
 * @returns {number} Hz
 */
export function bandwidth_Hz(laser) {
  const lam = laser.lambda0_nm * 1e-9;
  return (C_m_s * laser.fwhm_nm * 1e-9) / (lam * lam);
}

/**
 * Shortest pulse the spectrum allows (no chirp).
 * @param {Laser} laser
 * @returns {number} intensity FWHM in fs
 */
export function transformLimit_fs(laser) {
  return (GAUSSIAN_TBP / bandwidth_Hz(laser)) * 1e15;
}

/**
 * FWHM of a transform-limited Gaussian after group-delay dispersion.
 * τ = τ₀ √(1 + (4 ln2 · GDD / τ₀²)²)
 * @param {number} tau0_fs  transform-limited FWHM
 * @param {number} gdd_fs2  total GDD (glass, objective, ...); sign doesn't matter
 * @returns {number} fs
 */
export function stretched_fs(tau0_fs, gdd_fs2) {
  if (!(tau0_fs > 0)) throw new RangeError(`stretched_fs: τ₀ must be > 0, got ${tau0_fs}`);
  const x = (4 * Math.LN2 * gdd_fs2) / (tau0_fs * tau0_fs);
  return tau0_fs * Math.sqrt(1 + x * x);
}

/**
 * Peak intensity at the centre of a Gaussian focus.
 * @param {number} energy_J
 * @param {number} fwhm_fs
 * @param {number} waist_um  1/e² intensity radius of the focus
 * @returns {number} W/cm²
 */
export function peakIntensity_W_cm2(energy_J, fwhm_fs, waist_um) {
  if (!(waist_um > 0)) throw new RangeError(`peakIntensity_W_cm2: waist must be > 0, got ${waist_um}`);
  const peakPower_W = (GAUSSIAN_PEAK * energy_J) / (fwhm_fs * 1e-15);
  const w_cm = waist_um * 1e-4;
  return (2 * peakPower_W) / (Math.PI * w_cm * w_cm);
}

/**
 * Everything about the pulse as it reaches the sample (before the stack).
 * @param {{ laser?: Laser, gdd_fs2?: number, waist_um?: number }} opts
 */
export function pulseAtSample({ laser = VITARA, gdd_fs2 = 0, waist_um = 1 } = {}) {
  const energy_J = pulseEnergy_J(laser);
  const transformLimit = transformLimit_fs(laser);
  const duration_fs = stretched_fs(transformLimit, gdd_fs2);
  return {
    laser: laser.name,
    lambda0_nm: laser.lambda0_nm,
    energy_J,
    transformLimit_fs: transformLimit,
    duration_fs,
    peakIntensity_W_cm2: peakIntensity_W_cm2(energy_J, duration_fs, waist_um),
  };
}

/** Peak power = this × energy / FWHM, for a sech² pulse (≈ 0.881). */
const SECH_PEAK = 0.8814;

/** FWHM of a sech² pulse over its T₀, 2 ln(1 + √2) ≈ 1.763. */
const SECH_FWHM = 2 * Math.log(1 + Math.SQRT2);

const C_nm_fs = 299.792458;

/**
 * Closed-form estimates of a pulse entering a fibre: which regime a setting
 * is in, not the spectrum it makes. The soliton numbers are for the pulse once
 * compressed to its transform limit, taken as sech². Dudley, Genty and Coen,
 * Rev. Mod. Phys. 78, 1135 (2006), Secs. V.B and VI.D.
 * @param {{
 *   lambda0_nm: number, fwhm_nm: number, gdd_fs2: number,
 *   power_W: number, repRate_Hz: number, fibre: Fibre
 * }} input  `power_W` is the power coupled into the fibre
 */
export function regime({ lambda0_nm, fwhm_nm, gdd_fs2, power_W, repRate_Hz, fibre }) {
  const energy_J = power_W / repRate_Hz;
  const transformLimit = (GAUSSIAN_TBP * lambda0_nm ** 2) / (C_nm_fs * fwhm_nm);
  const duration_fs = stretched_fs(transformLimit, gdd_fs2);
  const peakPower_W = (GAUSSIAN_PEAK * energy_J) / (duration_fs * 1e-15);
  const beta2 = beta2_fs2PerM(fibre, lambda0_nm);
  const gamma_perWm = fibre.gamma_perWkm / 1000;

  const t0_fs = transformLimit / SECH_FWHM;
  const compressedPeak_W = (SECH_PEAK * energy_J) / (transformLimit * 1e-15);
  const dispersionLength_m = (t0_fs * t0_fs) / Math.abs(beta2);
  const nonlinearLength_m = 1 / (gamma_perWm * compressedPeak_W);
  const solitonOrder = Math.sqrt(dispersionLength_m / nonlinearLength_m);

  return {
    energy_J,
    transformLimit_fs: transformLimit,
    /** the Gaussian stretched by `gdd_fs2` alone */
    duration_fs,
    peakPower_W,
    beta2_fs2PerM: beta2,
    /** −β₂L: the GDD the fibre's dispersion undoes on its own */
    fibreUndoes_fs2: -beta2 * fibre.length_m,
    /** GDD left at the output with no nonlinearity */
    outputGdd_fs2: gdd_fs2 + beta2 * fibre.length_m,
    nonlinearPhase_rad: gamma_perWm * peakPower_W * fibre.length_m,
    solitonOrder,
    dispersionLength_m,
    nonlinearLength_m,
    fissionLength_m: dispersionLength_m / solitonOrder,
    /** below N ≈ 16 fission comes first and the continuum stays coherent */
    modulationInstabilityLength_m: 16 * nonlinearLength_m,
  };
}

/**
 * Pulse energy that gives soliton order N to a sech² pulse of this FWHM:
 * E_N = 1.763² |β₂| N² / (0.881 γ T). The boundary on a regime chart.
 * @param {number} order  N
 * @param {number} fwhm_fs  T
 * @param {number} beta2_fs2PerM
 * @param {number} gamma_perWkm
 * @returns {number} J
 */
export function solitonEnergy_J(order, fwhm_fs, beta2_fs2PerM, gamma_perWkm) {
  const beta2_s2PerM = Math.abs(beta2_fs2PerM) * 1e-30;
  return (SECH_FWHM ** 2 * beta2_s2PerM * order * order) / (SECH_PEAK * (gamma_perWkm / 1000) * fwhm_fs * 1e-15);
}
