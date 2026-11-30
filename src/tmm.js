// @ts-check
// Transfer-matrix method, normal incidence. YOURS TO WRITE: every function
// below throws until you fill it in; test/tmm.test.js says what each must do.
//
// Conventions (same as your mathjs script):
//   - Characteristic matrix of one layer, phase δ = 2π n d / λ:
//         [[cos δ,       i sin δ / n],
//          [i n sin δ,   cos δ      ]]
//   - [E; H] at a layer's top face = M_layer · [E; H] at its bottom face.
//   - Below the stack, the transmitted wave is [E; H] = [1; n_substrate].
//   - Incident amplitude from the top surface's [E0; H0]:
//         E_inc = (n_in E0 + H0) / (2 n_in)
// Use complex.js and matrix.js from this package, not mathjs.

/** @typedef {import("./complex.js").Complex} Complex */
/** @typedef {import("./matrix.js").Matrix} Matrix */
/** @typedef {import("./stack.js").Layer} Layer */
/** @typedef {import("./stack.js").Sample} Sample */

/**
 * Characteristic matrix of one layer.
 * @param {Complex} n
 * @param {number} d_nm
 * @param {number} lambda_nm  vacuum wavelength
 * @returns {Matrix} 2×2
 */
export function layerMatrix(n, d_nm, lambda_nm) {
  throw new Error("tmm.layerMatrix: not written yet");
}

/**
 * Product of layer matrices, top layer first: M = M₀ · M₁ · … · Mₖ.
 * An empty list gives the identity.
 * @param {Layer[]} layers
 * @param {number} lambda_nm
 * @returns {Matrix} 2×2
 */
export function stackMatrix(layers, lambda_nm) {
  throw new Error("tmm.stackMatrix: not written yet");
}

/**
 * Reflectance |r|² of the whole sample, light arriving from the incident side.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {number}
 */
export function reflectance(sample, lambda_nm) {
  throw new Error("tmm.reflectance: not written yet");
}

/**
 * |E / E_inc|² at the top face of layer `index` (index = layers.length means
 * the substrate's top face). This is your fieldAtFilm().
 * @param {Sample} sample
 * @param {number} index
 * @param {number} lambda_nm
 * @returns {number}
 */
export function fieldAtTop(sample, index, lambda_nm) {
  throw new Error("tmm.fieldAtTop: not written yet");
}
