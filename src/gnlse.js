// @ts-check
// The generalized nonlinear Schrödinger equation for a pulse in a fibre,
// solved in the frequency domain by fourth-order Runge–Kutta in the
// interaction picture (Hult, J. Lightwave Technol. 25, 3770, 2007), with the
// step size set by photon-number conservation (Heidt, J. Lightwave Technol.
// 27, 3984, 2009). The equation and the Raman response follow Dudley, Genty
// and Coen, Rev. Mod. Phys. 78, 1135 (2006), Eq. 2.
//
// Units: time in fs, angular frequency in rad/fs, length in m, power in W,
// the envelope A in √W. The field is Σ Ã(Ω) e^{i(β(ω)z − ωt)} (time
// dependence e^{−iωt}, as in tmm.js), so ordinary glass adds the spectral
// phase +GDD·Ω²/2, opposite in sign to the fibre's β₂L.
//
// Grid: tₙ = n·Δt, wrapped, with the pulse at n = 0. A = forward(Ã) and
// Ã = inverse(A), which with this grid is exactly A(t) = Σₖ Ãₖ e^{−iΩₖt}.
import { planFft } from "./fft.js";
import { beta2_fs2PerM } from "./fibre.js";

/** @typedef {import("./fibre.js").Fibre} Fibre */
/** @typedef {import("./fft.js").Fft} Fft */

export const C_NM_PER_FS = 299.792458;

/** The frequency window is then 1,024 THz: down to 337 nm with a 795 nm centre. */
export const TIME_STEP_FS = 1000 / 1024;

/**
 * The pump's spectrum. "measured" is power per unit wavelength, any scale,
 * on ascending wavelengths; it is 0 outside them.
 * @typedef {{ kind: "gaussian", fwhm_nm: number }
 *   | { kind: "measured", lambda_nm: readonly number[], values: readonly number[] }} InputSpectrum
 */

/**
 * @typedef {{
 *   lambda0_nm: number,
 *   spectrum: InputSpectrum,
 *   gdd_fs2?: number,
 *   tod_fs3?: number,
 *   power_W: number,
 *   repRate_Hz: number,
 *   fibre: Fibre,
 *   points?: number,
 *   tolerance?: number,
 *   raman?: boolean,
 *   selfSteepening?: boolean,
 *   snapshots?: number,
 *   absorbBelow_nm?: number,
 *   absorbAbove_nm?: number,
 * }} SimulationInput
 * `power_W` is the power coupled into the fibre. `points` is a power of two
 * (default 8,192); the time window is points × TIME_STEP_FS. `tolerance` is
 * the relative photon-number error allowed per step (default 1e-6).
 * `snapshots` spectra are kept along the fibre, evenly spaced in z, input and
 * output included (default 2). Light outside absorbBelow_nm–absorbAbove_nm
 * (default 470–1,900 nm, which suit a ~800 nm pump) is absorbed before it
 * wraps round the periodic frequency grid.
 */

/**
 * Bins between 350 and 2,400 nm, ascending in wavelength.
 * @typedef {{ lambda_nm: Float64Array, binWidth_nm: Float64Array, binPower_W: Float64Array }} Spectrum
 */

/**
 * @typedef {{
 *   input: Spectrum,
 *   output: Spectrum,
 *   snapshots: { z_m: number, binPower_W: Float64Array }[],
 *   inputFwhm_fs: number,
 *   inputPeakPower_W: number,
 *   outputFwhm_fs: number,
 *   outputPeakPower_W: number,
 *   steps: number,
 *   rejectedSteps: number,
 *   absorbedFraction: number,
 * }} SimulationResult
 * Snapshot bin powers lie on the output's bins. `absorbedFraction` is the
 * share of photons taken out by the absorbing edges of the grid.
 */

// Silica's Raman response as a damped oscillator (Blow and Wood 1989).
const RAMAN_FRACTION = 0.18;
const RAMAN_TAU1_FS = 12.2;
const RAMAN_TAU2_FS = 32;

const ABSORB_PER_M = 200;
const KEEP_NM = Object.freeze({ min: 350, max: 2400 });

/**
 * Propagate a pulse through a fibre.
 * @param {SimulationInput} input
 * @param {(fractionDone: number) => void} [onProgress]
 * @returns {SimulationResult}
 */
export function simulate(input, onProgress) {
  const {
    lambda0_nm, spectrum, gdd_fs2 = 0, tod_fs3 = 0, power_W, repRate_Hz, fibre,
    points: n = 8192, tolerance = 1e-6, raman = true, selfSteepening = true,
    snapshots: snapshotCount = 2, absorbBelow_nm = 470, absorbAbove_nm = 1900,
  } = input;
  if (!(lambda0_nm > 0)) throw new RangeError(`simulate: lambda0_nm must be > 0, got ${lambda0_nm}`);
  if (!(repRate_Hz > 0)) throw new RangeError(`simulate: repRate_Hz must be > 0, got ${repRate_Hz}`);
  if (!(fibre.length_m > 0)) throw new RangeError(`simulate: fibre length must be > 0, got ${fibre.length_m}`);
  if (!(tolerance > 0)) throw new RangeError(`simulate: tolerance must be > 0, got ${tolerance}`);
  const fft = planFft(n);
  const dt = TIME_STEP_FS;
  const omega0 = (2 * Math.PI * C_NM_PER_FS) / lambda0_nm;
  const length_m = fibre.length_m;
  const gamma_perWm = fibre.gamma_perWkm / 1000;

  // Ω in FFT order; ω = ω₀ + Ω
  const detuning = new Float64Array(n);
  for (let k = 0; k < n; k++) detuning[k] = ((2 * Math.PI) / (n * dt)) * (k < n / 2 ? k : k - n);
  const omega = detuning.map((d) => omega0 + d);
  const lambda_nm = omega.map((w) => (w > 0 ? (2 * Math.PI * C_NM_PER_FS) / w : Infinity));

  const linearPhase_perM = dispersionOperator(fibre, detuning, lambda_nm);
  const loss_perM = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    if (!(lambda_nm[k] > absorbBelow_nm && lambda_nm[k] < absorbAbove_nm)) loss_perM[k] = ABSORB_PER_M;
  }
  const steepening = omega.map((w) => (selfSteepening ? w / omega0 : 1));

  // Raman kernel, causal on the wrapped grid, normalised to sum to 1 so the
  // (τ₁² + τ₂²)/(τ₁τ₂²) prefactor drops out
  const ramanRe = new Float64Array(n);
  const ramanIm = new Float64Array(n);
  if (raman) {
    let sum = 0;
    for (let i = 0; i < n / 2; i++) {
      const t = i * dt;
      ramanRe[i] = Math.exp(-t / RAMAN_TAU2_FS) * Math.sin(t / RAMAN_TAU1_FS);
      sum += ramanRe[i];
    }
    for (let i = 0; i < n; i++) ramanRe[i] /= sum;
    fft.forward(ramanRe, ramanIm);
  }

  // input spectrum, chirped by the glass, scaled to the pulse energy
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const intensity = inputSpectralIntensity(lambda0_nm, spectrum, omega, lambda_nm);
  for (let k = 0; k < n; k++) {
    const amplitude = Math.sqrt(intensity[k]);
    const d = detuning[k];
    const phase = (gdd_fs2 / 2) * d * d + (tod_fs3 / 6) * d * d * d;
    re[k] = amplitude * Math.cos(phase);
    im[k] = amplitude * Math.sin(phase);
  }
  // Parseval with this normalisation: E = N Δt Σ|Ãₖ|², Δt in s for joules
  const energy_J = power_W / repRate_Hz;
  const binEnergy_J = (/** @type {number} */ r, /** @type {number} */ i) => n * dt * 1e-15 * (r * r + i * i);
  let total_J = 0;
  for (let k = 0; k < n; k++) total_J += binEnergy_J(re[k], im[k]);
  const scale = total_J > 0 ? Math.sqrt(energy_J / total_J) : 0;
  for (let k = 0; k < n; k++) {
    re[k] *= scale;
    im[k] *= scale;
  }

  /** @type {number[]} */
  const kept = [];
  for (let k = 0; k < n; k++) if (lambda_nm[k] >= KEEP_NM.min && lambda_nm[k] <= KEEP_NM.max) kept.push(k);
  kept.sort((a, b) => lambda_nm[a] - lambda_nm[b]);
  const keptLambda_nm = new Float64Array(kept.map((k) => lambda_nm[k]));
  const binWidth_nm = new Float64Array(kept.map((k) => lambda_nm[k] ** 2 / (C_NM_PER_FS * n * dt)));
  const binPowers = (/** @type {Float64Array} */ r, /** @type {Float64Array} */ i) =>
    new Float64Array(kept.map((k) => binEnergy_J(r[k], i[k]) * repRate_Hz));

  const inputPulse = timeProfile(re, im, fft);

  // N̂(Ã) = iγ(ω/ω₀) F{A ∫R(T′)|A(T − T′)|² dT′}, times the step h.
  // Four FFTs per evaluation.
  const tr = new Float64Array(n);
  const ti = new Float64Array(n);
  const ir = new Float64Array(n);
  const ii = new Float64Array(n);
  const kerr = new Float64Array(n);
  /**
   * @param {Float64Array} srcRe
   * @param {Float64Array} srcIm
   * @param {Float64Array} outRe
   * @param {Float64Array} outIm
   * @param {number} h_m
   */
  function nonlinear(srcRe, srcIm, outRe, outIm, h_m) {
    tr.set(srcRe);
    ti.set(srcIm);
    fft.forward(tr, ti);
    for (let i = 0; i < n; i++) {
      ir[i] = tr[i] * tr[i] + ti[i] * ti[i];
      ii[i] = 0;
    }
    if (raman) {
      kerr.set(ir);
      fft.forward(ir, ii);
      for (let i = 0; i < n; i++) {
        const a = ir[i] * ramanRe[i] - ii[i] * ramanIm[i];
        const b = ir[i] * ramanIm[i] + ii[i] * ramanRe[i];
        ir[i] = a;
        ii[i] = b;
      }
      fft.inverse(ir, ii);
      for (let i = 0; i < n; i++) ir[i] = (1 - RAMAN_FRACTION) * kerr[i] + RAMAN_FRACTION * ir[i];
    }
    for (let i = 0; i < n; i++) {
      tr[i] *= ir[i];
      ti[i] *= ir[i];
    }
    fft.inverse(tr, ti);
    for (let k = 0; k < n; k++) {
      // h·iγs·(x + iy) = h·γs·(−y + ix)
      const f = h_m * gamma_perWm * steepening[k];
      outRe[k] = -f * ti[k];
      outIm[k] = f * tr[k];
    }
  }

  const photons = (/** @type {Float64Array} */ r, /** @type {Float64Array} */ i) => {
    let sum = 0;
    for (let k = 0; k < n; k++) if (omega[k] > 0) sum += (r[k] * r[k] + i[k] * i[k]) / omega[k];
    return sum;
  };

  const halfRe = new Float64Array(n);
  const halfIm = new Float64Array(n);
  const aiRe = new Float64Array(n);
  const aiIm = new Float64Array(n);
  const k1r = new Float64Array(n);
  const k1i = new Float64Array(n);
  const k2r = new Float64Array(n);
  const k2i = new Float64Array(n);
  const k3r = new Float64Array(n);
  const k3i = new Float64Array(n);
  const k4r = new Float64Array(n);
  const k4i = new Float64Array(n);
  const sr = new Float64Array(n);
  const si = new Float64Array(n);
  const nextRe = new Float64Array(n);
  const nextIm = new Float64Array(n);

  /** e^{L̂h/2}, L̂ = iD − α/2. @param {number} h_m */
  function setHalfStep(h_m) {
    for (let k = 0; k < n; k++) {
      const decay = Math.exp((-loss_perM[k] * h_m) / 4);
      const phase = (linearPhase_perM[k] * h_m) / 2;
      halfRe[k] = decay * Math.cos(phase);
      halfIm[k] = decay * Math.sin(phase);
    }
  }
  /**
   * @param {Float64Array} r
   * @param {Float64Array} i
   * @param {Float64Array} outR
   * @param {Float64Array} outI
   */
  function applyHalf(r, i, outR, outI) {
    for (let k = 0; k < n; k++) {
      const a = r[k] * halfRe[k] - i[k] * halfIm[k];
      const b = r[k] * halfIm[k] + i[k] * halfRe[k];
      outR[k] = a;
      outI[k] = b;
    }
  }

  /** One RK4IP step of (re, im) into (nextRe, nextIm). @param {number} h_m */
  function rk4ip(h_m) {
    setHalfStep(h_m);
    applyHalf(re, im, aiRe, aiIm);
    nonlinear(re, im, k1r, k1i, h_m);
    applyHalf(k1r, k1i, k1r, k1i);
    for (let k = 0; k < n; k++) {
      sr[k] = aiRe[k] + k1r[k] / 2;
      si[k] = aiIm[k] + k1i[k] / 2;
    }
    nonlinear(sr, si, k2r, k2i, h_m);
    for (let k = 0; k < n; k++) {
      sr[k] = aiRe[k] + k2r[k] / 2;
      si[k] = aiIm[k] + k2i[k] / 2;
    }
    nonlinear(sr, si, k3r, k3i, h_m);
    for (let k = 0; k < n; k++) {
      sr[k] = aiRe[k] + k3r[k];
      si[k] = aiIm[k] + k3i[k];
    }
    applyHalf(sr, si, sr, si);
    nonlinear(sr, si, k4r, k4i, h_m);
    for (let k = 0; k < n; k++) {
      sr[k] = aiRe[k] + k1r[k] / 6 + k2r[k] / 3 + k3r[k] / 3;
      si[k] = aiIm[k] + k1i[k] / 6 + k2i[k] / 3 + k3i[k] / 3;
    }
    applyHalf(sr, si, nextRe, nextIm);
    for (let k = 0; k < n; k++) {
      nextRe[k] += k4r[k] / 6;
      nextIm[k] += k4i[k] / 6;
    }
  }

  const inputSpectrum = { lambda_nm: keptLambda_nm, binWidth_nm, binPower_W: binPowers(re, im) };
  const snapshotsKept = Math.max(2, snapshotCount);
  const snapshotAt_m = Array.from({ length: snapshotsKept }, (_, i) => (i * length_m) / (snapshotsKept - 1));
  const snapshots = [{ z_m: 0, binPower_W: inputSpectrum.binPower_W }];
  let nextSnapshot = 1;

  const startPhotons = photons(re, im);
  let absorbedPhotons = 0;
  let z_m = 0;
  let h_m = 10e-6;
  const maxStep_m = length_m / 200;
  let steps = 0;
  let rejectedSteps = 0;
  while (z_m < length_m - 1e-12) {
    const target_m = snapshotAt_m[nextSnapshot] ?? length_m;
    const step_m = Math.min(h_m, maxStep_m, target_m - z_m);
    const before = photons(re, im);
    let expectedLoss = 0;
    for (let k = 0; k < n; k++) {
      if (loss_perM[k] > 0 && omega[k] > 0) {
        expectedLoss += ((re[k] ** 2 + im[k] ** 2) * (1 - Math.exp(-loss_perM[k] * step_m))) / omega[k];
      }
    }
    rk4ip(step_m);
    const after = photons(nextRe, nextIm);
    const error = before > 0 ? Math.abs((after - before + expectedLoss) / before) : 0;
    if (error > 2 * tolerance && step_m > 1e-9) {
      h_m = step_m / 2;
      rejectedSteps++;
      continue;
    }
    re.set(nextRe);
    im.set(nextIm);
    absorbedPhotons += expectedLoss;
    z_m += step_m;
    steps++;
    if (error < tolerance / 2) h_m = step_m * 2 ** 0.2;
    if (Math.abs(z_m - target_m) < 1e-12 && nextSnapshot < snapshotAt_m.length) {
      snapshots.push({ z_m, binPower_W: binPowers(re, im) });
      nextSnapshot++;
    }
    onProgress?.(z_m / length_m);
  }

  const outputPulse = timeProfile(re, im, fft);
  return {
    input: inputSpectrum,
    output: { lambda_nm: keptLambda_nm, binWidth_nm, binPower_W: binPowers(re, im) },
    snapshots,
    inputFwhm_fs: inputPulse.fwhm_fs,
    inputPeakPower_W: inputPulse.peak_W,
    outputFwhm_fs: outputPulse.fwhm_fs,
    outputPeakPower_W: outputPulse.peak_W,
    steps,
    rejectedSteps,
    absorbedFraction: startPhotons > 0 ? absorbedPhotons / startPhotons : 0,
  };
}

/**
 * β(ω) − β₀ − β₁Ω in 1/m, in FFT order: β₂ integrated twice outward from ω₀
 * by the trapezoid rule.
 * @param {Fibre} fibre
 * @param {Float64Array} detuning
 * @param {Float64Array} lambda_nm
 * @returns {Float64Array}
 */
function dispersionOperator(fibre, detuning, lambda_nm) {
  const n = detuning.length;
  // ascending Ω is FFT order shifted by half
  const order = Array.from({ length: n }, (_, i) => (i + n / 2) % n);
  const beta2 = order.map((k) => beta2_fs2PerM(fibre, lambda_nm[k]));
  const dOmega = detuning[1];
  const slope = new Float64Array(n);
  const value = new Float64Array(n);
  const centre = n / 2;
  for (let i = centre + 1; i < n; i++) {
    slope[i] = slope[i - 1] + ((beta2[i] + beta2[i - 1]) / 2) * dOmega;
    value[i] = value[i - 1] + ((slope[i] + slope[i - 1]) / 2) * dOmega;
  }
  for (let i = centre - 1; i >= 0; i--) {
    slope[i] = slope[i + 1] - ((beta2[i] + beta2[i + 1]) / 2) * dOmega;
    value[i] = value[i + 1] - ((slope[i] + slope[i + 1]) / 2) * dOmega;
  }
  const out = new Float64Array(n);
  order.forEach((k, i) => (out[k] = value[i]));
  return out;
}

/**
 * Power per unit angular frequency, any scale. λ² is the Jacobian from
 * per-wavelength data to per-frequency.
 * @param {number} lambda0_nm
 * @param {InputSpectrum} spectrum
 * @param {Float64Array} omega
 * @param {Float64Array} lambda_nm
 * @returns {Float64Array}
 */
function inputSpectralIntensity(lambda0_nm, spectrum, omega, lambda_nm) {
  if (spectrum.kind === "gaussian") {
    const omega0 = (2 * Math.PI * C_NM_PER_FS) / lambda0_nm;
    const width = (2 * Math.PI * C_NM_PER_FS * spectrum.fwhm_nm) / lambda0_nm ** 2;
    return omega.map((w) => Math.exp((-4 * Math.LN2 * (w - omega0) ** 2) / width ** 2));
  }
  const xs = spectrum.lambda_nm;
  const ys = spectrum.values;
  if (xs.length < 2 || xs.length !== ys.length) {
    throw new RangeError(`simulate: a measured spectrum needs ≥ 2 points and as many values, got ${xs.length} and ${ys.length}`);
  }
  for (let i = 1; i < xs.length; i++) {
    if (!(xs[i] > xs[i - 1])) throw new RangeError("simulate: measured wavelengths must be strictly ascending");
  }
  return lambda_nm.map((l) => {
    if (!(l >= xs[0] && l <= xs[xs.length - 1])) return 0;
    let hi = 1;
    while (xs[hi] < l) hi++;
    const lo = hi - 1;
    const t = (l - xs[lo]) / (xs[hi] - xs[lo]);
    return Math.max(0, ys[lo] + t * (ys[hi] - ys[lo])) * l * l;
  });
}

/**
 * Intensity FWHM and peak power of the pulse whose spectrum is (re, im),
 * from |A(t)|² with linear interpolation at the half-maximum crossings.
 * @param {Float64Array} re
 * @param {Float64Array} im
 * @param {Fft} fft
 */
function timeProfile(re, im, fft) {
  const n = re.length;
  const tr = re.slice();
  const ti = im.slice();
  fft.forward(tr, ti);
  const power = tr.map((r, i) => r * r + ti[i] * ti[i]);
  let peak = 0;
  for (let i = 1; i < n; i++) if (power[i] > power[peak]) peak = i;
  const half = power[peak] / 2;
  const edge = (/** @type {1 | -1} */ direction) => {
    for (let s = 1; s < n / 2; s++) {
      const a = power[(peak + direction * (s - 1) + n) % n];
      const b = power[(peak + direction * s + n) % n];
      if (b < half) return (s - 1 + (a - half) / (a - b)) * TIME_STEP_FS;
    }
    return (n / 2) * TIME_STEP_FS;
  };
  return { fwhm_fs: edge(1) + edge(-1), peak_W: power[peak] };
}

/**
 * Average power between two wavelengths: the sum of the bins whose centres
 * lie in [from_nm, to_nm). No smoothing.
 * @param {{ lambda_nm: Float64Array, binPower_W: Float64Array }} spectrum
 * @param {number} from_nm
 * @param {number} to_nm
 * @returns {number} W
 */
export function bandPower_W(spectrum, from_nm, to_nm) {
  let sum = 0;
  for (let i = 0; i < spectrum.lambda_nm.length; i++) {
    const l = spectrum.lambda_nm[i];
    if (l >= from_nm && l < to_nm) sum += spectrum.binPower_W[i];
  }
  return sum;
}

/**
 * Power per unit wavelength, optionally smoothed with a Gaussian of this FWHM
 * (0: none). The smoothing is weighted by bin width, so ∫ S dλ is kept.
 * For a snapshot, pass `{ ...result.output, binPower_W: snapshot.binPower_W }`.
 * @param {Spectrum} spectrum
 * @param {number} [smoothFwhm_nm]
 * @returns {Float64Array} mW/nm
 */
export function density_mWnm(spectrum, smoothFwhm_nm = 0) {
  const raw = spectrum.binPower_W.map((p, i) => (p * 1000) / spectrum.binWidth_nm[i]);
  if (!(smoothFwhm_nm > 0)) return raw;
  const sigma = smoothFwhm_nm / (2 * Math.sqrt(2 * Math.LN2));
  const x = spectrum.lambda_nm;
  const out = new Float64Array(raw.length);
  let lo = 0;
  for (let i = 0; i < raw.length; i++) {
    while (x[lo] < x[i] - 4 * sigma) lo++;
    let weight = 0;
    let sum = 0;
    for (let j = lo; j < raw.length && x[j] <= x[i] + 4 * sigma; j++) {
      const w = Math.exp(-((x[j] - x[i]) ** 2) / (2 * sigma * sigma)) * spectrum.binWidth_nm[j];
      weight += w;
      sum += w * raw[j];
    }
    out[i] = weight > 0 ? sum / weight : 0;
  }
  return out;
}
