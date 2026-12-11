// @ts-check
// Public entry point. Re-exports only, with no logic here.
//
// Low-level modules are exported as namespaces so names can repeat across
// them without prefixes:  complex.add(a, b)  vs  matrix.add(A, B).
// The quantum layer, when it comes, will be exported flat, QuTiP-style.

export * as complex from "./complex.js";
export * as matrix from "./matrix.js";
export * as stack from "./stack.js";
export * as pulse from "./pulse.js";
export * as tmm from "./tmm.js";
export * as raman from "./raman.js";
export * as fft from "./fft.js";
export * as glass from "./glass.js";
export * as fibre from "./fibre.js";
export * as gnlse from "./gnlse.js";
