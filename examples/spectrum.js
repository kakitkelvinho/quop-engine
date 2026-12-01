// @ts-check
// Where are the stop band and the cavity mode?
//   node examples/spectrum.js                                  # microcavity.json, 350–1000 nm
//   node examples/spectrum.js path/to/sample.json [λmin λmax step]
//   node examples/spectrum.js sample.json 350 1000 1 --csv     # lambda_nm,R,T,A,field
import { readFileSync } from "node:fs";
import { parseSample, indexOfLayer } from "../src/stack.js";
import { VITARA } from "../src/pulse.js";
import { spectrum, reflectance, transmittance, fieldAtTop } from "../src/tmm.js";

const args = process.argv.slice(2);
const csv = args.includes("--csv");
const pos = args.filter((a) => a !== "--csv");
const path = pos[0] ?? new URL("./microcavity.json", import.meta.url);
const [lmin, lmax, step] = [pos[1] ?? 350, pos[2] ?? 1000, pos[3] ?? 1].map(Number);

const spec = JSON.parse(readFileSync(path, "utf8"));
const sample = parseSample(spec);
const film = spec.film ? indexOfLayer(sample, spec.film) : null;
const laser = VITARA.lambda0_nm;

const sp = spectrum(sample, lmin, lmax, step).map((p) => ({
  ...p,
  field: film === null ? NaN : fieldAtTop(sample, film, p.lambda_nm),
}));

if (csv) {
  console.log("lambda_nm,R,T,A,field");
  for (const p of sp) console.log(`${p.lambda_nm},${p.R},${p.T},${p.A},${p.field}`);
  process.exit(0);
}

// ASCII plot: one row per wavelength bin, bar length ∝ R.
const rows = 40, width = 50;
const bin = Math.max(1, Math.ceil(sp.length / rows));
console.log(`R(λ), ${sample.layers.length} layers, ${lmin}–${lmax} nm  (█ = R, ▲ = laser ${laser} nm)`);
for (let i = 0; i < sp.length; i += bin) {
  const chunk = sp.slice(i, i + bin);
  const R = Math.max(...chunk.map((p) => p.R)); // max keeps narrow stop bands visible
  const hasLaser = chunk.some((p) => Math.abs(p.lambda_nm - laser) <= step / 2) ||
    (chunk[0].lambda_nm <= laser && laser < chunk[chunk.length - 1].lambda_nm + step);
  const bar = "█".repeat(Math.round(R * width)).padEnd(width);
  console.log(`${chunk[0].lambda_nm.toFixed(0).padStart(5)} |${bar}| ${R.toFixed(2)}${hasLaser ? "  ▲" : ""}`);
}

// High-R bands: every contiguous run with R > 0.9.
/** @type {[number, number][]} */
const bands = [];
sp.forEach((p, i) => {
  if (p.R <= 0.9) return;
  const last = bands[bands.length - 1];
  if (last && last[1] === i - 1) last[1] = i;
  else bands.push([i, i]);
});

// Cavity-mode candidates: local minima of R that sit between two points with R > 0.8.
const dips = [];
for (let i = 1; i < sp.length - 1; i++) {
  if (sp[i].R < sp[i - 1].R && sp[i].R <= sp[i + 1].R) {
    const left = sp.slice(0, i).some((p) => p.R > 0.8 && sp[i].lambda_nm - p.lambda_nm < 60);
    const right = sp.slice(i + 1).some((p) => p.R > 0.8 && p.lambda_nm - sp[i].lambda_nm < 60);
    if (left && right) dips.push(sp[i]);
  }
}

console.log();
if (bands.length) {
  const list = bands.map(([i, j]) => `${sp[i].lambda_nm}–${sp[j].lambda_nm}`).join(", ");
  console.log(`High-R bands (R > 0.9): ${list} nm`);
} else {
  console.log("No region with R > 0.9 in this range.");
}
if (dips.length) {
  console.log("Dips inside high-R regions (cavity-mode candidates):");
  for (const d of dips) {
    const f = Number.isNaN(d.field) ? "" : `, film |E/E_inc|² = ${d.field.toFixed(2)}`;
    console.log(`  ${d.lambda_nm} nm: R = ${d.R.toFixed(3)}, T = ${d.T.toFixed(3)}${f}`);
  }
} else {
  console.log("No dips inside high-R regions (no cavity mode resolved at this step).");
}
const fl = film === null ? "" : `, film |E/E_inc|² = ${fieldAtTop(sample, film, laser).toFixed(2)}`;
console.log(`At the laser (${laser} nm): R = ${reflectance(sample, laser).toFixed(3)}, T = ${transmittance(sample, laser).toFixed(3)}${fl}`);
