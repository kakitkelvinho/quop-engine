/**
 * Dispersion parameter D.
 * @param {Fibre} fibre
 * @param {number} lambda_nm
 * @returns {number} ps/(nm km)
 */
export function dispersion_psnmkm(fibre: Fibre, lambda_nm: number): number;
/**
 * Group-velocity dispersion β₂ = −λ²D/(2πc).
 * @param {Fibre} fibre
 * @param {number} lambda_nm
 * @returns {number} fs²/m
 */
export function beta2_fs2PerM(fibre: Fibre, lambda_nm: number): number;
/**
 * Third-order dispersion β₃ = dβ₂/dω = −λ²/(2πc) dβ₂/dλ, by a central
 * difference in λ.
 * @param {Fibre} fibre
 * @param {number} lambda_nm
 * @returns {number} fs³/m
 */
export function beta3_fs3PerM(fibre: Fibre, lambda_nm: number): number;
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
export const CUBIC_RANGE_NM: Readonly<{
    min: 450;
    max: 2000;
}>;
/**
 * NKT's SCG-800 (femtoWHITE 800). D at 795 nm and both ZDWs are read off
 * its data sheet; the shape term b makes β₃(795) = +68,000 fs³/m, the value
 * of the lab write-up's fit to that curve.
 */
export const SCG_800: Readonly<Fibre>;
export type CubicDispersion = {
    kind: "cubic";
    zdw1_nm: number;
    zdw2_nm: number;
    ref_nm: number;
    dAtRef_psnmkm: number;
    shape_perNm: number;
};
/**
 * `lambda_nm` ascending. Outside the table D is held at its end values.
 */
export type TableDispersion = {
    kind: "table";
    lambda_nm: readonly number[];
    d_psnmkm: readonly number[];
};
/**
 * `betas[0]` is β₂ in fs²/m, `betas[1]` β₃ in fs³/m, and so on, at `lambda0_nm`.
 */
export type TaylorDispersion = {
    kind: "taylor";
    lambda0_nm: number;
    betas: readonly number[];
};
export type Fibre = {
    length_m: number;
    gamma_perWkm: number;
    dispersion: CubicDispersion | TableDispersion | TaylorDispersion;
};
