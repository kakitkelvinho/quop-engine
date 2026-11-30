// @ts-check
// The laser, as a fixed preset, and what a pulse looks like at the sample.
// Gaussian pulses throughout. Units are in the names: _nm, _fs, _W, ...

/**
 * @typedef {{
 *   name: string, lambda0_nm: number, fwhm_nm: number,
 *   power_W: number, repRate_Hz: number
 * }} Laser
 */

/** Measured in the lab, Nov 2026. Not tunable. */
export const VITARA = /** @type {Readonly<Laser>} */ (Object.freeze({
  name: "Vitara",
  lambda0_nm: 795,
  fwhm_nm: 50,
  power_W: 0.150,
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
