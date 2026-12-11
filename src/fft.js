// @ts-check
// In-place radix-2 FFT on split real and imaginary arrays. A propagation
// makes tens of thousands of transforms of one size, so the bit-reversal
// table and twiddles are planned once per size.
//
//   forward:  X_k = Σ x_n e^{−2πikn/N}
//   inverse:  x_n = (1/N) Σ X_k e^{+2πikn/N},  so inverse(forward(x)) = x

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
export function planFft(size) {
  if (!(Number.isInteger(size) && size >= 2 && (size & (size - 1)) === 0)) {
    throw new RangeError(`planFft: size must be a power of two ≥ 2, got ${size}`);
  }
  const bits = Math.log2(size);
  const reversed = new Uint32Array(size);
  for (let i = 0; i < size; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    reversed[i] = r;
  }
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let i = 0; i < size / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / size);
    sin[i] = Math.sin((2 * Math.PI * i) / size);
  }

  /**
   * @param {Float64Array} re
   * @param {Float64Array} im
   * @param {1 | -1} sign  +1 for the forward kernel e^{−iθ}, −1 for e^{+iθ}
   */
  function transform(re, im, sign) {
    if (re.length !== size || im.length !== size) {
      throw new RangeError(`fft: arrays must have length ${size}, got ${re.length} and ${im.length}`);
    }
    for (let i = 0; i < size; i++) {
      const j = reversed[i];
      if (j > i) {
        let t = re[i];
        re[i] = re[j];
        re[j] = t;
        t = im[i];
        im[i] = im[j];
        im[j] = t;
      }
    }
    for (let half = 1; half < size; half <<= 1) {
      const stride = size / (2 * half);
      for (let start = 0; start < size; start += 2 * half) {
        for (let k = 0; k < half; k++) {
          const wr = cos[k * stride];
          const wi = sign * sin[k * stride];
          const a = start + k;
          const b = a + half;
          const tr = re[b] * wr + im[b] * wi;
          const ti = im[b] * wr - re[b] * wi;
          re[b] = re[a] - tr;
          im[b] = im[a] - ti;
          re[a] += tr;
          im[a] += ti;
        }
      }
    }
  }

  return {
    size,
    forward: (re, im) => transform(re, im, 1),
    inverse(re, im) {
      transform(re, im, -1);
      for (let i = 0; i < size; i++) {
        re[i] /= size;
        im[i] /= size;
      }
    },
  };
}
