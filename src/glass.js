// @ts-check
// Refractive index, GDD and TOD of the glass a pulse crosses before it
// reaches a fibre or sample, from published index fits.
//
// GDD = λ³L/(2πc²) n″,  TOD = −λ⁴L/(4π²c³) (3n″ + λn‴), with n″ and n‴ from
// five-point finite differences of n(λ).

const C_m_s = 299_792_458;

/**
 * Schott's form, λ in µm: n²(λ) − 1 = Σ Bᵢλ²/(λ² − Cᵢ).
 * @typedef {{ kind: "sellmeier", B: readonly number[], C_um2: readonly number[] }} SellmeierTerms
 */
/**
 * Ghosh's form for crystals, λ in µm: n²(λ) = A + Bλ²/(λ² − C) + Dλ²/(λ² − E).
 * @typedef {{ kind: "ghosh", A: number, B: number, C_um2: number, D: number, E_um2: number }} GhoshTerms
 */
/**
 * A material with no index fit: its GDD and TOD per mm, valid only near
 * `at_nm`. `dispersionPerMm` returns them at any wavelength.
 * @typedef {{ kind: "fixed", gddPerMm_fs2: number, todPerMm_fs3: number, at_nm: number }} FixedTerms
 */
/**
 * @typedef {{
 *   id: string, label: string, source: string,
 *   terms: SellmeierTerms | GhoshTerms | FixedTerms
 * }} Glass
 */
/** @typedef {{ gdd_fs2: number, tod_fs3: number }} Dispersion */
/**
 * One thing in the beam: a thickness of a material from `GLASSES`, or a GDD
 * and TOD given directly (an objective, a prism pair, the laser's own chirp).
 * @typedef {{ material: string, thickness_mm: number } | Dispersion} Element
 */

/** @param {Glass} g */
const freeze = (g) => /** @type {Readonly<Glass>} */ (Object.freeze({ ...g, terms: Object.freeze(g.terms) }));

export const GLASSES = /** @type {readonly Readonly<Glass>[]} */ (Object.freeze([
  {
    id: "N-BK7",
    label: "N-BK7",
    source: "Schott catalogue",
    terms: { kind: "sellmeier", B: [1.03961212, 0.231792344, 1.01046945], C_um2: [0.00600069867, 0.0200179144, 103.560653] },
  },
  {
    id: "fused-silica",
    label: "Fused silica",
    source: "I. H. Malitson, J. Opt. Soc. Am. 55, 1205 (1965)",
    terms: { kind: "sellmeier", B: [0.6961663, 0.4079426, 0.8974794], C_um2: [0.0684043 ** 2, 0.1162414 ** 2, 9.896161 ** 2] },
  },
  {
    id: "N-SF1",
    label: "N-SF1",
    source: "Schott catalogue",
    terms: { kind: "sellmeier", B: [1.60865158, 0.237725916, 1.51530653], C_um2: [0.0119654879, 0.0590589722, 135.521676] },
  },
  {
    id: "N-SF10",
    label: "N-SF10",
    source: "Schott catalogue",
    terms: { kind: "sellmeier", B: [1.62153902, 0.256287842, 1.64447552], C_um2: [0.0122241457, 0.0595736775, 147.468793] },
  },
  {
    id: "MgF2-o",
    label: "MgF₂ (ordinary)",
    source: "M. J. Dodge, Appl. Opt. 23, 1980 (1984)",
    terms: { kind: "sellmeier", B: [0.48755108, 0.39875031, 2.3120353], C_um2: [0.04338408 ** 2, 0.09461442 ** 2, 23.793604 ** 2] },
  },
  {
    id: "quartz-o",
    label: "Crystal quartz (ordinary)",
    source: "G. Ghosh, Opt. Commun. 163, 95 (1999)",
    terms: { kind: "ghosh", A: 1.28604141, B: 1.07044083, C_um2: 1.00585997e-2, D: 1.10202242, E_um2: 100 },
  },
  {
    id: "calcite-e",
    label: "Calcite (extraordinary)",
    source: "G. Ghosh, Opt. Commun. 163, 95 (1999)",
    terms: { kind: "ghosh", A: 1.35859695, B: 0.8242783, C_um2: 1.06689543e-2, D: 0.14429128, E_um2: 120 },
  },
  {
    id: "D-ZLAF52LA",
    label: "D-ZLAF52LA",
    source: "CDGM Zemax catalogue 2022-06, via refractiveindex.info (specs/cdgm/optical/D-ZLAF52LA); valid 0.365–2.325 µm",
    terms: { kind: "sellmeier", B: [1.88205933, 0.302908859, 1.2538738], C_um2: [0.00984915169, 0.0406191391, 95.893604] },
  },
  {
    // refractiveindex.info has only tabulated TGG data (Franta et al. 2025,
    // Schlarb and Sugg 1994), no Sellmeier fit. The single-term fit in the
    // literature misses these values by 5% in GDD and 8% in TOD, so TGG stays
    // fixed at 795 nm until a fit that matches is published.
    id: "TGG",
    label: "TGG",
    source: "From D. Franta et al., Opt. Laser Technol. 181, 111916 (2025), via refractiveindex.info; per mm at 795 nm only",
    terms: { kind: "fixed", gddPerMm_fs2: 170, todPerMm_fs3: 94, at_nm: 795 },
  },
].map((g) => freeze(/** @type {Glass} */ (g)))));

/**
 * @param {string} id
 * @returns {Readonly<Glass> | undefined}
 */
export function findGlass(id) {
  return GLASSES.find((g) => g.id === id);
}

/**
 * @param {Glass | string} material
 * @returns {Glass}
 */
function resolve(material) {
  if (typeof material !== "string") return material;
  const g = findGlass(material);
  if (!g) throw new RangeError(`glass: unknown material "${material}"`);
  return g;
}

/**
 * Refractive index; null for a material stored only as GDD and TOD.
 * @param {Glass | string} material  a `GLASSES` entry or its id
 * @param {number} lambda_um
 * @returns {number | null}
 */
export function refractiveIndex(material, lambda_um) {
  const t = resolve(material).terms;
  const l2 = lambda_um * lambda_um;
  if (t.kind === "sellmeier") {
    let n2 = 1;
    for (let i = 0; i < t.B.length; i++) n2 += (t.B[i] * l2) / (l2 - t.C_um2[i]);
    return Math.sqrt(n2);
  }
  if (t.kind === "ghosh") return Math.sqrt(t.A + (t.B * l2) / (l2 - t.C_um2) + (t.D * l2) / (l2 - t.E_um2));
  return null;
}

/**
 * GDD and TOD of 1 mm of the material.
 * @param {Glass | string} material
 * @param {number} lambda_nm
 * @returns {Dispersion}
 */
export function dispersionPerMm(material, lambda_nm) {
  const glass = resolve(material);
  const t = glass.terms;
  if (t.kind === "fixed") return { gdd_fs2: t.gddPerMm_fs2, tod_fs3: t.todPerMm_fs3 };
  const l_um = lambda_nm / 1000;
  const h_um = 0.004;
  const n = (/** @type {number} */ x) => /** @type {number} */ (refractiveIndex(glass, x));
  const [m2, m1, p0, p1, p2] = [n(l_um - 2 * h_um), n(l_um - h_um), n(l_um), n(l_um + h_um), n(l_um + 2 * h_um)];
  const n2_perUm2 = (-m2 + 16 * m1 - 30 * p0 + 16 * p1 - p2) / (12 * h_um * h_um);
  const n3_perUm3 = (p2 - 2 * p1 + 2 * m1 - m2) / (2 * h_um ** 3);
  const l_m = l_um * 1e-6;
  const n2_perM2 = n2_perUm2 * 1e12;
  const n3_perM3 = n3_perUm3 * 1e18;
  const length_m = 1e-3;
  const gdd_s2 = ((l_m ** 3 * length_m) / (2 * Math.PI * C_m_s ** 2)) * n2_perM2;
  const tod_s3 = -((l_m ** 4 * length_m) / (4 * Math.PI ** 2 * C_m_s ** 3)) * (3 * n2_perM2 + l_m * n3_perM3);
  return { gdd_fs2: gdd_s2 * 1e30, tod_fs3: tod_s3 * 1e45 };
}

/**
 * Sum of GDD and TOD over the elements a pulse crosses.
 * @param {readonly Element[]} elements
 * @param {number} lambda_nm
 * @returns {Dispersion}
 */
export function totalDispersion(elements, lambda_nm) {
  let gdd_fs2 = 0;
  let tod_fs3 = 0;
  for (const e of elements) {
    if ("material" in e) {
      const perMm = dispersionPerMm(e.material, lambda_nm);
      gdd_fs2 += perMm.gdd_fs2 * e.thickness_mm;
      tod_fs3 += perMm.tod_fs3 * e.thickness_mm;
    } else {
      gdd_fs2 += e.gdd_fs2;
      tod_fs3 += e.tod_fs3;
    }
  }
  return { gdd_fs2, tod_fs3 };
}
