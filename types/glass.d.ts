/**
 * @param {string} id
 * @returns {Readonly<Glass> | undefined}
 */
export function findGlass(id: string): Readonly<Glass> | undefined;
/**
 * Refractive index; null for a material stored only as GDD and TOD.
 * @param {Glass | string} material  a `GLASSES` entry or its id
 * @param {number} lambda_um
 * @returns {number | null}
 */
export function refractiveIndex(material: Glass | string, lambda_um: number): number | null;
/**
 * GDD and TOD of 1 mm of the material.
 * @param {Glass | string} material
 * @param {number} lambda_nm
 * @returns {Dispersion}
 */
export function dispersionPerMm(material: Glass | string, lambda_nm: number): Dispersion;
/**
 * Sum of GDD and TOD over the elements a pulse crosses.
 * @param {readonly Element[]} elements
 * @param {number} lambda_nm
 * @returns {Dispersion}
 */
export function totalDispersion(elements: readonly Element[], lambda_nm: number): Dispersion;
export const GLASSES: readonly Readonly<Glass>[];
/**
 * Schott's form, λ in µm: n²(λ) − 1 = Σ Bᵢλ²/(λ² − Cᵢ).
 */
export type SellmeierTerms = {
    kind: "sellmeier";
    B: readonly number[];
    C_um2: readonly number[];
};
/**
 * Ghosh's form for crystals, λ in µm: n²(λ) = A + Bλ²/(λ² − C) + Dλ²/(λ² − E).
 */
export type GhoshTerms = {
    kind: "ghosh";
    A: number;
    B: number;
    C_um2: number;
    D: number;
    E_um2: number;
};
/**
 * A material with no index fit: its GDD and TOD per mm, valid only near
 * `at_nm`. `dispersionPerMm` returns them at any wavelength.
 */
export type FixedTerms = {
    kind: "fixed";
    gddPerMm_fs2: number;
    todPerMm_fs3: number;
    at_nm: number;
};
export type Glass = {
    id: string;
    label: string;
    source: string;
    terms: SellmeierTerms | GhoshTerms | FixedTerms;
};
export type Dispersion = {
    gdd_fs2: number;
    tod_fs3: number;
};
/**
 * One thing in the beam: a thickness of a material from `GLASSES`, or a GDD
 * and TOD given directly (an objective, a prism pair, the laser's own chirp).
 */
export type Element = {
    material: string;
    thickness_mm: number;
} | Dispersion;
