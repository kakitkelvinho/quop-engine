/** @typedef {import("./complex.js").Complex} Complex */
/** @typedef {import("./matrix.js").Matrix} Matrix */
/** @typedef {import("./stack.js").Layer} Layer */
/** @typedef {import("./stack.js").Index} Index */
/** @typedef {import("./stack.js").Sample} Sample */
/**
 * Characteristic matrix of one layer, with complex index N = n + ik
 * (k ≥ 0 absorbs) and complex phase δ = 2π N d / λ. No square roots are
 * taken, so there is no branch cut to choose. For very thick, strongly
 * absorbing layers (Im δ ≳ 300) cosh/sinh overflow.
 * @param {Complex} n  [n, k]
 * @param {number} d_nm
 * @param {number} lambda_nm  vacuum wavelength
 * @returns {Matrix} 2×2
 */
export function layerMatrix(n: Complex, d_nm: number, lambda_nm: number): Matrix;
/**
 * Product of layer matrices, top layer first: M = M₀ · M₁ · … · Mₖ.
 * An empty list gives the identity.
 * @param {Layer[]} layers
 * @param {number} lambda_nm
 * @returns {Matrix} 2×2
 */
export function stackMatrix(layers: Layer[], lambda_nm: number): Matrix;
/**
 * Reflectance |r|² of the whole sample, light arriving from the incident side.
 * r = Eᵣ / Eᵢ.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {number}
 */
export function reflectance(sample: Sample, lambda_nm: number): number;
/**
 * |E / E_inc|² at the top face of layer `index` (index = layers.length means
 * the substrate's top face). This is your fieldAtFilm().
 * @param {Sample} sample
 * @param {number} index
 * @param {number} lambda_nm
 * @returns {number}
 */
export function fieldAtTop(sample: Sample, index: number, lambda_nm: number): number;
/**
 * Complex field E(z) / E_inc inside layer `index`, at depth z_nm below its top
 * face (0 ≤ z ≤ d). z = 0 is fieldAtTop's field. Same e^{−iωt} convention, so
 * |result|² is the local intensity enhancement, and the phase is usable for
 * coherent sums.
 * @param {Sample} sample
 * @param {number} index  layer, 0…layers.length − 1
 * @param {number} z_nm
 * @param {number} lambda_nm
 * @returns {Complex}
 */
export function fieldInLayer(sample: Sample, index: number, z_nm: number, lambda_nm: number): Complex;
/**
 * Transmittance into the substrate, T = (n_sub / n_in) |t|², with t = 1 / E_inc
 * (E_inc = Ei from incidentAndReflected). Incident medium and substrate must
 * be lossless; layers may absorb, in which case R + T < 1.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {number}
 */
export function transmittance(sample: Sample, lambda_nm: number): number;
/**
 * Absorptance A = 1 − R − T: the fraction of power absorbed in the layers.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {number}
 */
export function absorptance(sample: Sample, lambda_nm: number): number;
/**
 * R(λ), T(λ) and A(λ) = 1 − R − T on an evenly spaced grid λmin, λmin + step, … up to and
 * including λmax (watch floating-point rounding on the last point).
 * Throws RangeError unless 0 < λmin ≤ λmax and step > 0.
 * @param {Sample} sample
 * @param {number} lambdaMin_nm
 * @param {number} lambdaMax_nm
 * @param {number} step_nm
 * @returns {{ lambda_nm: number, R: number, T: number, A: number }[]}
 */
export function spectrum(sample: Sample, lambdaMin_nm: number, lambdaMax_nm: number, step_nm: number): {
    lambda_nm: number;
    R: number;
    T: number;
    A: number;
}[];
export type Complex = import("./complex.js").Complex;
export type Matrix = import("./matrix.js").Matrix;
export type Layer = import("./stack.js").Layer;
export type Index = import("./stack.js").Index;
export type Sample = import("./stack.js").Sample;
