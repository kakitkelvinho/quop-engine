// @ts-check
// A solid-core fibre: its length, Kerr nonlinearity γ and dispersion.
//
// Dispersion comes in three forms:
//   - "cubic": D(λ) = a (λ − λ₁)(λ − λ₂)(1 + b(λ − λ_r)) through the two
//     zero-dispersion wavelengths, scaled so D(λ_r) = D_r.
//   - "table": D(λ) tabulated, interpolated linearly (a digitized data sheet).
//   - "taylor": β₂(ω) = Σₘ βₘ Ωᵐ⁻²/(m − 2)!, Ω = ω − ω₀ (textbook tests).
// β₂ = −λ²D/(2πc), β₃ = dβ₂/dω. D in ps/(nm km) is 10⁻⁶ s/m².

const C_m_s = 299_792_458;
const C_nm_fs = 299.792458;

/**
 * @typedef {{
 *   kind: "cubic", zdw1_nm: number, zdw2_nm: number,
 *   ref_nm: number, dAtRef_psnmkm: number, shape_perNm: number
 * }} CubicDispersion
 */
/**
 * `lambda_nm` ascending. Outside the table D is held at its end values.
 * @typedef {{ kind: "table", lambda_nm: readonly number[], d_psnmkm: readonly number[] }} TableDispersion
 */
/**
 * `betas[0]` is β₂ in fs²/m, `betas[1]` β₃ in fs³/m, and so on, at `lambda0_nm`.
 * @typedef {{ kind: "taylor", lambda0_nm: number, betas: readonly number[] }} TaylorDispersion
 */
/**
 * @typedef {{
 *   length_m: number, gamma_perWkm: number,
 *   dispersion: CubicDispersion | TableDispersion | TaylorDispersion
 * }} Fibre
 */

/** Beyond this range the cubic is extrapolation with no data behind it, so it is held flat. */
export const CUBIC_RANGE_NM = Object.freeze({ min: 450, max: 2000 });

/**
 * NKT's SCG-800 (femtoWHITE 800). D at 795 nm and both ZDWs are read off
 * its data sheet; the shape term b makes β₃(795) = +68,000 fs³/m, the value
 * of the lab write-up's fit to that curve.
 */
export const SCG_800 = /** @type {Readonly<Fibre>} */ (Object.freeze({
  length_m: 0.12,
  gamma_perWkm: 95,
  dispersion: Object.freeze(/** @type {CubicDispersion} */ ({
    kind: "cubic",
    zdw1_nm: 754,
    zdw2_nm: 1260,
    ref_nm: 795,
    dAtRef_psnmkm: 25.3,
    shape_perNm: -8.8e-4,
  })),
}));

/**
 * @param {readonly number[]} xs  ascending
 * @param {readonly number[]} ys
 * @param {number} x
 */
function interpolateClamped(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  const last = xs.length - 1;
  if (x >= xs[last]) return ys[last];
  let hi = 1;
  while (xs[hi] < x) hi++;
  const lo = hi - 1;
  const t = (x - xs[lo]) / (xs[hi] - xs[lo]);
  return ys[lo] + t * (ys[hi] - ys[lo]);
}

/**
 * The wavelength a dispersion form is evaluated at: clipped to where it has
 * support. Taylor has no clip.
 * @param {Fibre} fibre
 * @param {number} lambda_nm
 */
function supported_nm(fibre, lambda_nm) {
  const d = fibre.dispersion;
  if (d.kind === "cubic") return Math.min(CUBIC_RANGE_NM.max, Math.max(CUBIC_RANGE_NM.min, lambda_nm));
  if (d.kind === "table") return Math.min(d.lambda_nm[d.lambda_nm.length - 1], Math.max(d.lambda_nm[0], lambda_nm));
  return lambda_nm;
}

/**
 * @param {TaylorDispersion} d
 * @param {number} lambda_nm
 * @returns {number} fs²/m
 */
function taylorBeta2(d, lambda_nm) {
  const omega = lambda_nm > 0 && Number.isFinite(lambda_nm) ? (2 * Math.PI * C_nm_fs) / lambda_nm : 0;
  const detuning = omega - (2 * Math.PI * C_nm_fs) / d.lambda0_nm;
  let sum = 0;
  let term = 1;
  for (let m = 0; m < d.betas.length; m++) {
    sum += d.betas[m] * term;
    term *= detuning / (m + 1);
  }
  return sum;
}

/**
 * Dispersion parameter D.
 * @param {Fibre} fibre
 * @param {number} lambda_nm
 * @returns {number} ps/(nm km)
 */
export function dispersion_psnmkm(fibre, lambda_nm) {
  const d = fibre.dispersion;
  const l = supported_nm(fibre, lambda_nm);
  if (d.kind === "cubic") {
    const a = d.dAtRef_psnmkm / ((d.ref_nm - d.zdw1_nm) * (d.ref_nm - d.zdw2_nm));
    return a * (l - d.zdw1_nm) * (l - d.zdw2_nm) * (1 + d.shape_perNm * (l - d.ref_nm));
  }
  if (d.kind === "table") return interpolateClamped(d.lambda_nm, d.d_psnmkm, l);
  // D = −2πc β₂/λ², with β₂ in s²/m and λ in m, then s/m² to ps/(nm km)
  const l_m = l * 1e-9;
  return ((-2 * Math.PI * C_m_s * taylorBeta2(d, l) * 1e-30) / (l_m * l_m)) * 1e6;
}

/**
 * Group-velocity dispersion β₂ = −λ²D/(2πc).
 * @param {Fibre} fibre
 * @param {number} lambda_nm
 * @returns {number} fs²/m
 */
export function beta2_fs2PerM(fibre, lambda_nm) {
  const d = fibre.dispersion;
  if (d.kind === "taylor") return taylorBeta2(d, lambda_nm);
  const l_m = supported_nm(fibre, lambda_nm) * 1e-9;
  return ((-l_m * l_m * dispersion_psnmkm(fibre, lambda_nm) * 1e-6) / (2 * Math.PI * C_m_s)) * 1e30;
}

/**
 * Third-order dispersion β₃ = dβ₂/dω = −λ²/(2πc) dβ₂/dλ, by a central
 * difference in λ.
 * @param {Fibre} fibre
 * @param {number} lambda_nm
 * @returns {number} fs³/m
 */
export function beta3_fs3PerM(fibre, lambda_nm) {
  const h_nm = 0.05;
  const slope_fs2PerM2 =
    (beta2_fs2PerM(fibre, lambda_nm + h_nm) - beta2_fs2PerM(fibre, lambda_nm - h_nm)) / (2 * h_nm * 1e-9);
  const l_m = lambda_nm * 1e-9;
  // dλ/dω = −λ²/(2πc) is in m·s; × 1e15 to m·fs
  return slope_fs2PerM2 * (-(l_m * l_m) / (2 * Math.PI * C_m_s)) * 1e15;
}
