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
export function scatteredWavelength(lambdaPump_nm: number, shift_cm: number): number;
/**
 * Normalized Lorentzian, ∫ L dΩ = 1.
 * @param {number} shift_cm
 * @param {Mode} mode
 * @returns {number}
 */
export function lorentzian(shift_cm: number, { shift_cm: c, hwhm_cm: g }: Mode): number;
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
export function depthIntegral(sample: Sample, index: number, lambdaPump_nm: number, lambdaStokes_nm: number): number;
/**
 * Relative Raman spectrum of layer `index` pumped at `lambdaPump_nm`.
 * @param {Sample} sample
 * @param {number} index
 * @param {number} lambdaPump_nm
 * @param {Mode[]} modes
 * @param {number[]} shifts_cm  Raman shifts to evaluate
 * @returns {{ shift_cm: number, lambda_nm: number, signal: number }[]}
 */
export function ramanSpectrum(sample: Sample, index: number, lambdaPump_nm: number, modes: Mode[], shifts_cm: number[]): {
    shift_cm: number;
    lambda_nm: number;
    signal: number;
}[];
export type Sample = import("./stack.js").Sample;
/**
 * A Raman line. Lorentzian lineshape with half-width at half-maximum `hwhm_cm`.
 */
export type Mode = {
    shift_cm: number;
    hwhm_cm: number;
    strength: number;
};
