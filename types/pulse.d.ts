/**
 * @param {Laser} laser
 * @returns {number} energy per pulse in joules
 */
export function pulseEnergy_J(laser: Laser): number;
/**
 * Spectral FWHM converted from wavelength to frequency: Δν = c Δλ / λ².
 * @param {Laser} laser
 * @returns {number} Hz
 */
export function bandwidth_Hz(laser: Laser): number;
/**
 * Shortest pulse the spectrum allows (no chirp).
 * @param {Laser} laser
 * @returns {number} intensity FWHM in fs
 */
export function transformLimit_fs(laser: Laser): number;
/**
 * FWHM of a transform-limited Gaussian after group-delay dispersion.
 * τ = τ₀ √(1 + (4 ln2 · GDD / τ₀²)²)
 * @param {number} tau0_fs  transform-limited FWHM
 * @param {number} gdd_fs2  total GDD (glass, objective, ...); sign doesn't matter
 * @returns {number} fs
 */
export function stretched_fs(tau0_fs: number, gdd_fs2: number): number;
/**
 * Peak intensity at the centre of a Gaussian focus.
 * @param {number} energy_J
 * @param {number} fwhm_fs
 * @param {number} waist_um  1/e² intensity radius of the focus
 * @returns {number} W/cm²
 */
export function peakIntensity_W_cm2(energy_J: number, fwhm_fs: number, waist_um: number): number;
/**
 * Everything about the pulse as it reaches the sample (before the stack).
 * @param {{ laser?: Laser, gdd_fs2?: number, waist_um?: number }} opts
 */
export function pulseAtSample({ laser, gdd_fs2, waist_um }?: {
    laser?: Laser;
    gdd_fs2?: number;
    waist_um?: number;
}): {
    laser: string;
    lambda0_nm: number;
    energy_J: number;
    transformLimit_fs: number;
    duration_fs: number;
    peakIntensity_W_cm2: number;
};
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
export function regime({ lambda0_nm, fwhm_nm, gdd_fs2, power_W, repRate_Hz, fibre }: {
    lambda0_nm: number;
    fwhm_nm: number;
    gdd_fs2: number;
    power_W: number;
    repRate_Hz: number;
    fibre: Fibre;
}): {
    energy_J: number;
    transformLimit_fs: number;
    /** the Gaussian stretched by `gdd_fs2` alone */
    duration_fs: number;
    peakPower_W: number;
    beta2_fs2PerM: number;
    /** −β₂L: the GDD the fibre's dispersion undoes on its own */
    fibreUndoes_fs2: number;
    /** GDD left at the output with no nonlinearity */
    outputGdd_fs2: number;
    nonlinearPhase_rad: number;
    solitonOrder: number;
    dispersionLength_m: number;
    nonlinearLength_m: number;
    fissionLength_m: number;
    /** below N ≈ 16 fission comes first and the continuum stays coherent */
    modulationInstabilityLength_m: number;
};
/**
 * Pulse energy that gives soliton order N to a sech² pulse of this FWHM:
 * E_N = 1.763² |β₂| N² / (0.881 γ T). The boundary on a regime chart.
 * @param {number} order  N
 * @param {number} fwhm_fs  T
 * @param {number} beta2_fs2PerM
 * @param {number} gamma_perWkm
 * @returns {number} J
 */
export function solitonEnergy_J(order: number, fwhm_fs: number, beta2_fs2PerM: number, gamma_perWkm: number): number;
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
export const VITARA: Readonly<Laser>;
/** Time–bandwidth product of a transform-limited Gaussian, 2 ln2 / π ≈ 0.441. */
export const GAUSSIAN_TBP: number;
export type Fibre = import("./fibre.js").Fibre;
export type Laser = {
    name: string;
    lambda0_nm: number;
    fwhm_nm: number;
    power_W: number;
    repRate_Hz: number;
};
