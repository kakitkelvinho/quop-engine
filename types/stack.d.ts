/**
 * Resolve a material to an Index: a checked constant [n, k], or the function
 * itself (checked each time it is evaluated, see indexAt).
 * @param {MaterialSpec} spec
 * @param {Readonly<Record<string, Index>>} [materials]
 * @returns {Index}
 */
export function refractiveIndex(spec: MaterialSpec, materials?: Readonly<Record<string, Index>>): Index;
/**
 * The complex index [n, k] at a vacuum wavelength. Constants pass through;
 * a function is evaluated and checked (n > 0, k ≥ 0).
 * @param {Index} index
 * @param {number} lambda_nm
 * @returns {Complex}
 */
export function indexAt(index: Index, lambda_nm: number): Complex;
/**
 * Flatten a layer list, expanding repeat blocks (which may nest).
 * @param {LayerSpec[]} specs
 * @param {Readonly<Record<string, Index>>} [materials]
 * @returns {Layer[]}
 */
export function expandLayers(specs: LayerSpec[], materials?: Readonly<Record<string, Index>>): Layer[];
/**
 * Read a whole sample description.
 * @param {{ incident?: MaterialSpec, on?: MaterialSpec, sample: LayerSpec[] }} spec
 * @param {Readonly<Record<string, Index>>} [materials]
 * @returns {Sample}
 */
export function parseSample(spec: {
    incident?: MaterialSpec;
    on?: MaterialSpec;
    sample: LayerSpec[];
}, materials?: Readonly<Record<string, Index>>): Sample;
/**
 * Index of the one layer made of `name`, e.g. the active film.
 * @param {Sample} sample
 * @param {string} name
 * @returns {number}
 */
export function indexOfLayer(sample: Sample, name: string): number;
/** @typedef {import("./complex.js").Complex} Complex */
/**
 * A refractive index: constant [n, k], or a function of the vacuum wavelength
 * in nm returning [n, k] (dispersion). Resolve with indexAt().
 * @typedef {Complex | ((lambda_nm: number) => Complex)} Index
 *
 * @typedef {string | number | Index} MaterialSpec
 * @typedef {[MaterialSpec, number]} LayerTuple
 * @typedef {{ repeat: number, layers: LayerSpec[] }} RepeatBlock
 * @typedef {LayerTuple | RepeatBlock} LayerSpec
 */
/**
 * One homogeneous layer, ready for the transfer matrix.
 * @typedef {{ name: string, n: Index, d_nm: number }} Layer
 */
/**
 * @typedef {{ incident: Index, substrate: Index, layers: Layer[] }} Sample
 */
/**
 * Built-in refractive indices, constant [n, k] unless a function of λ is given.
 * MeLPPP is a guess, real-only: it ignores the absorption band near 460 nm.
 * @type {Readonly<Record<string, Index>>}
 */
export const MATERIALS: Readonly<Record<string, Index>>;
export type Complex = import("./complex.js").Complex;
/**
 * A refractive index: constant [n, k], or a function of the vacuum wavelength
 * in nm returning [n, k] (dispersion). Resolve with indexAt().
 */
export type Index = Complex | ((lambda_nm: number) => Complex);
/**
 * A refractive index: constant [n, k], or a function of the vacuum wavelength
 * in nm returning [n, k] (dispersion). Resolve with indexAt().
 */
export type MaterialSpec = string | number | Index;
/**
 * A refractive index: constant [n, k], or a function of the vacuum wavelength
 * in nm returning [n, k] (dispersion). Resolve with indexAt().
 */
export type LayerTuple = [MaterialSpec, number];
/**
 * A refractive index: constant [n, k], or a function of the vacuum wavelength
 * in nm returning [n, k] (dispersion). Resolve with indexAt().
 */
export type RepeatBlock = {
    repeat: number;
    layers: LayerSpec[];
};
/**
 * A refractive index: constant [n, k], or a function of the vacuum wavelength
 * in nm returning [n, k] (dispersion). Resolve with indexAt().
 */
export type LayerSpec = LayerTuple | RepeatBlock;
/**
 * One homogeneous layer, ready for the transfer matrix.
 */
export type Layer = {
    name: string;
    n: Index;
    d_nm: number;
};
export type Sample = {
    incident: Index;
    substrate: Index;
    layers: Layer[];
};
