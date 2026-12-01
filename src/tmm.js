// @ts-check
// Transfer-matrix method, normal incidence, real n only (k is ignored).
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
import * as complex from "./complex.js";
import * as matrix from "./matrix.js";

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
  const [nr] = n; // only takes the real part
  const delta = (2 * Math.PI * nr * d_nm) / lambda_nm;
  return matrix.fromRows([
    [
      [Math.cos(delta), 0],
      [0, Math.sin(delta) / nr],
    ],
    [
      [0, nr * Math.sin(delta)],
      [Math.cos(delta), 0],
    ],
  ]);
}

/**
 * Product of layer matrices, top layer first: M = M₀ · M₁ · … · Mₖ.
 * An empty list gives the identity.
 * @param {Layer[]} layers
 * @param {number} lambda_nm
 * @returns {Matrix} 2×2
 */
export function stackMatrix(layers, lambda_nm) {
  const matrixFromLayers = layers.map(({ n, d_nm }) =>
    layerMatrix(n, d_nm, lambda_nm),
  );
  return matrixFromLayers.reduce(
    (M, Mj) => matrix.matmul(M, Mj),
    matrix.identity(2),
  );
}

/**
 * Reflectance |r|² of the whole sample, light arriving from the incident side.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {number}
 */
export function reflectance(sample, lambda_nm) {
  const M = stackMatrix(sample.layers, lambda_nm);
  const column = matrix.fromRows([[1], [sample.substrate]]);
  const EH = matrix.matmul(M, column);
  const E0 = matrix.get(EH, 0, 0);
  const H0 = matrix.get(EH, 1, 0);
  const nE0 = complex.mul(sample.incident, E0);
  const top = complex.sub(nE0, H0);
  const bottom = complex.add(nE0, H0);
  const R = complex.abs2(complex.div(top, bottom));
  return R;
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
  if (!Number.isInteger(index) || index < 0 || index > sample.layers.length) {
    throw new RangeError(
      `fieldAtTop: index must be a whole number in 0…${sample.layers.length}, got ${index}.`,
    );
  }
  const Mi = stackMatrix(sample.layers.slice(index), lambda_nm);
  const M = stackMatrix(sample.layers, lambda_nm);
  const column = matrix.fromRows([[1], [sample.substrate]]);
  const EHi = matrix.matmul(Mi, column);
  const EH0 = matrix.matmul(M, column);
  const Ei = matrix.get(EHi, 0, 0);
  const E0 = matrix.get(EH0, 0, 0);
  const H0 = matrix.get(EH0, 1, 0);
  const top = complex.add(complex.mul(sample.incident, E0), H0);
  const bottom = complex.mul([2, 0], sample.incident);

  const Einc = complex.div(top, bottom);
  return complex.abs2(complex.div(Ei, Einc));
}
