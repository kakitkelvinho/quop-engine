// @ts-check
/**
 * Complex scalars.
 *
 * A complex number is a plain 2-element array `[re, im]`.
 * Every function is pure: it never mutates its arguments and always returns
 * a new array.
 *
 * These are convenience functions for scalar code. Matrix kernels in
 * matrix.js should NOT call them per element: each call allocates a new
 * array, which is slow in hot loops. Kernels index Float64Array data directly.
 *
 * @module complex
 */

/**
 * A complex number `re + i·im`.
 * @typedef {[number, number]} Complex
 */

/**
 * Sum of two complex numbers.
 * @param {Complex} a
 * @param {Complex} b
 * @returns {Complex} a + b
 */
export function add([re1, im1], [re2, im2]) {
  return [re1 + re2, im1 + im2];
}

/**
 * Subtraction of two complex numbers.
 * @param {Complex} a
 * @param {Complex} b
 * @returns {Complex} a - b
 */
export function sub([re1, im1], [re2, im2]) {
  return [re1 - re2, im1 - im2];
}

/**
 * Product of two complex numbers.
 * (a + ib)(c + id) = (ac − bd) + i(ad + bc)
 * @param {Complex} a
 * @param {Complex} b
 * @returns {Complex} a · b
 */
export function mul([re1, im1], [re2, im2]) {
  return [re1 * re2 - im1 * im2, re1 * im2 + im1 * re2];
}

/**
 * Division of two complex numbers.
 * (a + ib)/(c + id) = (1/(c^2 + d^2)) * ((ac+bd)+ i(bc-ad))
 * @param {Complex} a
 * @param {Complex} b
 * @returns {Complex} a / b
 */
export function div([re1, im1], [re2, im2]) {
  const d = re2 * re2 + im2 * im2;
  if (d === 0) throw new RangeError("div: division by zero");
  return [(re1 * re2 + im1 * im2) / d, (im1 * re2 - re1 * im2) / d];
}

/**
 * Complex conjugate.
 * @param {Complex} a
 * @returns {Complex} a*
 */
export function conj([re, im]) {
  return [re, -im];
}

/**
 * Squared modulus |a|² = re² + im².
 * Squared on purpose: it avoids a sqrt and is what Born-rule
 * probabilities need.
 * @param {Complex} a
 * @returns {number} |a|²
 */
export function abs2([re, im]) {
  return re * re + im * im;
}

/**
 * Unit phasor e^{iθ} = cos θ + i sin θ.
 * @param {number} theta  phase in radians
 * @returns {Complex} e^{iθ}
 */
export function expi(theta) {
  return [Math.cos(theta), Math.sin(theta)];
}

/**
 * Complex cosine: cos(a + ib) = cos a cosh b − i sin a sinh b.
 * @param {Complex} z
 * @returns {Complex} cos z
 */
export function cos([a, b]) {
  return [Math.cos(a) * Math.cosh(b), -Math.sin(a) * Math.sinh(b)];
}

/**
 * Complex sine: sin(a + ib) = sin a cosh b + i cos a sinh b.
 * @param {Complex} z
 * @returns {Complex} sin z
 */
export function sin([a, b]) {
  return [Math.sin(a) * Math.cosh(b), Math.cos(a) * Math.sinh(b)];
}
