// @ts-check
// Sample description (plain JSON) → flat list of layers. Plumbing only: no
// optics happens here, that's tmm.js.
//
// A sample is written top-down, in the order the light meets the layers:
//   {
//     "incident": "air",            // optional, default "air"
//     "on": "glass",                // substrate, optional, default "glass"
//     "sample": [
//       { "repeat": 6, "layers": [["Ta2O5", 57.7], ["SiO2", 83]] },
//       ["MeLPPP", 35]
//     ]
//   }
// Each layer is [material, thickness in nm]. A material is a name from
// MATERIALS, a real number (n) or a complex [n, k] pair (N = n + ik, k ≥ 0
// absorbs).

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
export const MATERIALS = Object.freeze({
  air: [1, 0],
  glass: [1.46, 0],
  SiO2: [1.46, 0],
  Ta2O5: [2.10, 0],
  MeLPPP: [1.7, 0],
});

/**
 * Check an [n, k] pair: n > 0, k ≥ 0 (absorbing).
 * @param {Complex} nk
 * @returns {Complex}
 */
function checkedIndex(nk) {
  if (!(Array.isArray(nk) && nk.length === 2 && nk.every(Number.isFinite))) {
    throw new TypeError(`refractiveIndex: can't read index ${JSON.stringify(nk)}`);
  }
  if (!(nk[0] > 0)) throw new RangeError(`refractiveIndex: n must be > 0, got ${nk[0]}`);
  if (nk[1] < 0) throw new RangeError(`refractiveIndex: k must be ≥ 0 (absorbing), got ${nk[1]}`);
  return [nk[0], nk[1]];
}

/**
 * Resolve a material to an Index: a checked constant [n, k], or the function
 * itself (checked each time it is evaluated, see indexAt).
 * @param {MaterialSpec} spec
 * @param {Readonly<Record<string, Index>>} [materials]
 * @returns {Index}
 */
export function refractiveIndex(spec, materials = MATERIALS) {
  if (typeof spec === "function") return spec;
  if (typeof spec === "number") {
    if (!(spec > 0)) throw new RangeError(`refractiveIndex: n must be > 0, got ${spec}`);
    return [spec, 0];
  }
  if (Array.isArray(spec)) return checkedIndex(spec);
  if (typeof spec === "string") {
    if (!Object.hasOwn(materials, spec)) {
      const known = Object.keys(materials).join(", ");
      throw new RangeError(`refractiveIndex: unknown material "${spec}" (known: ${known})`);
    }
    const m = materials[spec];
    return typeof m === "function" ? m : [m[0], m[1]];
  }
  throw new TypeError(`refractiveIndex: can't read material ${JSON.stringify(spec)}`);
}

/**
 * The complex index [n, k] at a vacuum wavelength. Constants pass through;
 * a function is evaluated and checked (n > 0, k ≥ 0).
 * @param {Index} index
 * @param {number} lambda_nm
 * @returns {Complex}
 */
export function indexAt(index, lambda_nm) {
  return typeof index === "function" ? checkedIndex(index(lambda_nm)) : index;
}

/**
 * Flatten a layer list, expanding repeat blocks (which may nest).
 * @param {LayerSpec[]} specs
 * @param {Readonly<Record<string, Index>>} [materials]
 * @returns {Layer[]}
 */
export function expandLayers(specs, materials = MATERIALS) {
  if (!Array.isArray(specs)) throw new TypeError("expandLayers: expected an array of layers");
  /** @type {Layer[]} */
  const out = [];
  for (const spec of specs) {
    if (Array.isArray(spec)) {
      const [mat, d] = spec;
      if (!Number.isFinite(d) || d < 0) {
        throw new RangeError(`expandLayers: thickness must be ≥ 0 nm, got ${d}`);
      }
      out.push({ name: String(mat), n: refractiveIndex(mat, materials), d_nm: d });
    } else if (spec && typeof spec === "object" && "repeat" in spec) {
      const { repeat, layers } = spec;
      if (!Number.isInteger(repeat) || repeat < 1) {
        throw new RangeError(`expandLayers: repeat must be a whole number ≥ 1, got ${repeat}`);
      }
      const block = expandLayers(layers, materials);
      for (let i = 0; i < repeat; i++) out.push(...block.map((l) => ({ ...l, n: typeof l.n === "function" ? l.n : /** @type {Complex} */ ([...l.n]) })));
    } else {
      throw new TypeError(`expandLayers: can't read layer ${JSON.stringify(spec)}`);
    }
  }
  return /** @type {Layer[]} */ (out);
}

/**
 * Read a whole sample description.
 * @param {{ incident?: MaterialSpec, on?: MaterialSpec, sample: LayerSpec[] }} spec
 * @param {Readonly<Record<string, Index>>} [materials]
 * @returns {Sample}
 */
export function parseSample(spec, materials = MATERIALS) {
  return {
    incident: refractiveIndex(spec.incident ?? "air", materials),
    substrate: refractiveIndex(spec.on ?? "glass", materials),
    layers: expandLayers(spec.sample, materials),
  };
}

/**
 * Index of the one layer made of `name`, e.g. the active film.
 * @param {Sample} sample
 * @param {string} name
 * @returns {number}
 */
export function indexOfLayer(sample, name) {
  const hits = sample.layers.flatMap((l, i) => (l.name === name ? [i] : []));
  if (hits.length !== 1) {
    throw new RangeError(`indexOfLayer: expected exactly one "${name}" layer, found ${hits.length}`);
  }
  return hits[0];
}
