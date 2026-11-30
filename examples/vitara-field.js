// @ts-check
// What light does the film actually see?
//   node examples/vitara-field.js                      # uses microcavity.json
//   node examples/vitara-field.js path/to/sample.json
import { readFileSync } from "node:fs";
import { parseSample, indexOfLayer } from "../src/stack.js";
import { VITARA, pulseAtSample } from "../src/pulse.js";
import { fieldAtTop } from "../src/tmm.js";

const path = process.argv[2] ?? new URL("./microcavity.json", import.meta.url);
const spec = JSON.parse(readFileSync(path, "utf8"));
if (spec.laser && spec.laser !== "Vitara") throw new Error(`only the Vitara preset exists, got "${spec.laser}"`);

const pulse = pulseAtSample({ laser: VITARA, gdd_fs2: spec.gdd_fs2 ?? 0, waist_um: spec.waist_um ?? 1 });
const sample = parseSample(spec);
const film = indexOfLayer(sample, spec.film ?? "MeLPPP");

console.log(`Pulse at the sample (${pulse.laser}, ${pulse.lambda0_nm} nm)`);
console.log(`  energy           ${(pulse.energy_J * 1e9).toFixed(2)} nJ`);
console.log(`  transform limit  ${pulse.transformLimit_fs.toFixed(1)} fs`);
console.log(`  after ${spec.gdd_fs2 ?? 0} fs² GDD  ${pulse.duration_fs.toFixed(0)} fs`);
console.log(`  peak intensity   ${pulse.peakIntensity_W_cm2.toExponential(2)} W/cm² (waist ${spec.waist_um ?? 1} µm, full power)`);
console.log(`Sample: ${sample.layers.length} layers, film "${spec.film ?? "MeLPPP"}" is layer ${film}`);

try {
  const f = fieldAtTop(sample, film, VITARA.lambda0_nm);
  console.log(`  |E/E_inc|² at the film's top face, ${VITARA.lambda0_nm} nm: ${f.toFixed(3)}`);
} catch (e) {
  console.log(`  field at the film: ${/** @type {Error} */ (e).message}`);
}
