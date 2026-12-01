// @ts-check
// Transfer-matrix method, normal incidence, complex layer indices N = n + ik.
// The incident medium and substrate must be lossless (k = 0) for T and A.
//
// Conventions (Born & Wolf / Hecht, like the Python `tmm` package):
//   - Time dependence e^{−iωt}. Complex index N = n + ik, k > 0 absorbs.
//   - Characteristic matrix of one layer, phase δ = 2π N d / λ:
//         [[cos δ,        −i sin δ / N],
//          [−i N sin δ,   cos δ       ]]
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
 * Characteristic matrix of one layer, with complex index N = n + ik
 * (k ≥ 0 absorbs) and complex phase δ = 2π N d / λ. No square roots are
 * taken, so there is no branch cut to choose. For very thick, strongly
 * absorbing layers (Im δ ≳ 300) cosh/sinh overflow.
 * @param {Complex} n  [n, k]
 * @param {number} d_nm
 * @param {number} lambda_nm  vacuum wavelength
 * @returns {Matrix} 2×2
 */
export function layerMatrix(n, d_nm, lambda_nm) {
  const c = (2 * Math.PI * d_nm) / lambda_nm;
  const delta = /** @type {Complex} */ ([c * n[0], c * n[1]]);
  const cosD = complex.cos(delta);
  const sinD = complex.sin(delta);
  const minusI = /** @type {Complex} */ ([0, -1]);
  return matrix.fromRows([
    [cosD, complex.mul(minusI, complex.div(sinD, n))],
    [complex.mul(minusI, complex.mul(n, sinD)), cosD],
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
 * Steps 1–2: [E, H] at the top face of `layers`, for a unit transmitted wave
 * below them, [E; H] = M · [1; n_sub].
 * @param {Layer[]} layers
 * @param {Complex} substrate
 * @param {number} lambda_nm
 * @returns {[Complex, Complex]} [E, H]
 */
function fieldsAtTop(layers, substrate, lambda_nm) {
  const M = stackMatrix(layers, lambda_nm);
  const column = matrix.fromRows([[1], [substrate]]);
  const EH = matrix.matmul(M, column);
  return [matrix.get(EH, 0, 0), matrix.get(EH, 1, 0)];
}

/**
 * Step 3: split the fields at the sample's top surface into the incident and
 * reflected waves, from E₀ = Eᵢ + Eᵣ and H₀ = n_in (Eᵢ − Eᵣ):
 *     Eᵢ = (n_in E₀ + H₀) / (2 n_in),   Eᵣ = (n_in E₀ − H₀) / (2 n_in)
 * Amplitudes are relative to a unit transmitted wave, so t = 1 / Eᵢ.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {{ Ei: Complex, Er: Complex }}
 */
function incidentAndReflected(sample, lambda_nm) {
  const [E0, H0] = fieldsAtTop(sample.layers, sample.substrate, lambda_nm);
  const nE0 = complex.mul(sample.incident, E0);
  const twoN = complex.mul([2, 0], sample.incident);
  return {
    Ei: complex.div(complex.add(nE0, H0), twoN),
    Er: complex.div(complex.sub(nE0, H0), twoN),
  };
}

/**
 * Reflectance |r|² of the whole sample, light arriving from the incident side.
 * r = Eᵣ / Eᵢ.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {number}
 */
export function reflectance(sample, lambda_nm) {
  const { Ei, Er } = incidentAndReflected(sample, lambda_nm);
  return complex.abs2(complex.div(Er, Ei));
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
  const [E] = fieldsAtTop(
    sample.layers.slice(index),
    sample.substrate,
    lambda_nm,
  );
  const { Ei } = incidentAndReflected(sample, lambda_nm);
  return complex.abs2(complex.div(E, Ei));
}

/**
 * @param {Sample} sample
 * @param {string} who
 */
function requireLosslessEnds(sample, who) {
  if (sample.incident[1] !== 0 || sample.substrate[1] !== 0) {
    throw new RangeError(`${who}: incident medium and substrate must have k = 0`);
  }
}

/**
 * Transmittance into the substrate, T = (n_sub / n_in) |t|², with t = 1 / E_inc
 * (E_inc = Ei from incidentAndReflected). Incident medium and substrate must
 * be lossless; layers may absorb, in which case R + T < 1.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {number}
 */
export function transmittance(sample, lambda_nm) {
  requireLosslessEnds(sample, "transmittance");
  const { Ei } = incidentAndReflected(sample, lambda_nm);
  return (sample.substrate[0] / sample.incident[0]) * (1 / complex.abs2(Ei));
}

/**
 * Absorptance A = 1 − R − T: the fraction of power absorbed in the layers.
 * @param {Sample} sample
 * @param {number} lambda_nm
 * @returns {number}
 */
export function absorptance(sample, lambda_nm) {
  return 1 - reflectance(sample, lambda_nm) - transmittance(sample, lambda_nm);
}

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
export function spectrum(sample, lambdaMin_nm, lambdaMax_nm, step_nm) {
  if (!(lambdaMin_nm > 0 && lambdaMax_nm >= lambdaMin_nm && step_nm > 0)) {
    throw new RangeError(
      "spectrum: please specify the correct bounds for wavelengths!",
    );
  }
  const count = Math.floor((lambdaMax_nm - lambdaMin_nm) / step_nm + 1e-9) + 1;

  const out = [];
  for (let i = 0; i < count; i++) {
    const lambda_nm = lambdaMin_nm + i * step_nm;
    const R = reflectance(sample, lambda_nm);
    const T = transmittance(sample, lambda_nm);
    out.push({ lambda_nm, R, T, A: 1 - R - T });
  }
  return out;
}
