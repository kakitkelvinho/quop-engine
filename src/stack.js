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
 * @typedef {string | number | Complex} MaterialSpec
 * @typedef {[MaterialSpec, number]} LayerTuple
 * @typedef {{ repeat: number, layers: LayerSpec[] }} RepeatBlock
 * @typedef {LayerTuple | RepeatBlock} LayerSpec
 */

/**
 * One homogeneous layer, ready for the transfer matrix.
 * @typedef {{ name: string, n: Complex, d_nm: number }} Layer
 */

/**
 * @typedef {{ incident: Complex, substrate: Complex, layers: Layer[] }} Sample
 */

/**
 * Constant (non-dispersive) refractive indices, as [n, k].
 * MeLPPP is a guess, real-only: it ignores the absorption band near 460 nm.
 * @type {Readonly<Record<string, Complex>>}
 */
export const MATERIALS = Object.freeze({
  air: [1, 0],
  glass: [1.46, 0],
  SiO2: [1.46, 0],
  Ta2O5: [2.10, 0],
  MeLPPP: [1.7, 0],
});

/**
 * Resolve a material to a complex refractive index [n, k].
 * @param {MaterialSpec} spec
 * @param {Readonly<Record<string, Complex>>} [materials]
 * @returns {Complex}
 */
export function refractiveIndex(spec, materials = MATERIALS) {
  if (typeof spec === "number") {
    if (!(spec > 0)) throw new RangeError(`refractiveIndex: n must be > 0, got ${spec}`);
    return [spec, 0];
  }
  if (Array.isArray(spec) && spec.length === 2 && spec.every(Number.isFinite)) {
    if (!(spec[0] > 0)) throw new RangeError(`refractiveIndex: n must be > 0, got ${spec[0]}`);
    if (spec[1] < 0) throw new RangeError(`refractiveIndex: k must be ≥ 0 (absorbing), got ${spec[1]}`);
    return [spec[0], spec[1]];
  }
  if (typeof spec === "string") {
    if (!Object.hasOwn(materials, spec)) {
      const known = Object.keys(materials).join(", ");
      throw new RangeError(`refractiveIndex: unknown material "${spec}" (known: ${known})`);
    }
    const [n, k] = materials[spec];
    return [n, k];
  }
  throw new TypeError(`refractiveIndex: can't read material ${JSON.stringify(spec)}`);
}

/**
 * Flatten a layer list, expanding repeat blocks (which may nest).
 * @param {LayerSpec[]} specs
 * @param {Readonly<Record<string, Complex>>} [materials]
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
      for (let i = 0; i < repeat; i++) out.push(...block.map((l) => ({ ...l, n: /** @type {Complex} */ ([...l.n]) })));
    } else {
      throw new TypeError(`expandLayers: can't read layer ${JSON.stringify(spec)}`);
    }
  }
  return /** @type {Layer[]} */ (out);
}

/**
 * Read a whole sample description.
 * @param {{ incident?: MaterialSpec, on?: MaterialSpec, sample: LayerSpec[] }} spec
 * @param {Readonly<Record<string, Complex>>} [materials]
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
