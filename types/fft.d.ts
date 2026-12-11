/**
 * @typedef {{
 *   size: number,
 *   forward: (re: Float64Array, im: Float64Array) => void,
 *   inverse: (re: Float64Array, im: Float64Array) => void,
 * }} Fft
 */
/**
 * @param {number} size  a power of two, ≥ 2
 * @returns {Fft}
 */
export function planFft(size: number): Fft;
export type Fft = {
    size: number;
    forward: (re: Float64Array, im: Float64Array) => void;
    inverse: (re: Float64Array, im: Float64Array) => void;
};
