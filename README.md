# QUOP Engine

Pure JavaScript library to run quantum optics calculations.

## Installation

`"quop-engine": "github:kakitkelvinho/quop-engine#v0.2.1"`

## Definitions

- Complex numbers are defined as arrays: `[re, im]`
- Matrices are objects: `{rows, cols, data}`
  - Stored in interleaved, row-major convention
  - `data` is a `Float64Array` of length `2*rows*cols`
- Pure functions: all functions return new data

## Thin-film optics

- `stack.parseSample(json)`: layers as `[material, thickness_nm]`, with `{ repeat, layers }` blocks
- `tmm.reflectance`, `tmm.transmittance`, `tmm.absorptance` (A = 1 − R − T), `tmm.spectrum(sample, λmin, λmax, step)` → R(λ), T(λ), A(λ)
- `tmm.fieldAtTop(sample, i, λ)`: |E/E_inc|² at the top of layer `i`
- `tmm.fieldInLayer(sample, i, z, λ)`: complex E/E_inc at depth z inside layer `i`
- `raman.ramanSpectrum(sample, i, λ_pump, modes, shifts)`: relative spontaneous Raman signal of layer `i` in backscattering (incoherent depth integral of |F_pump|²·|F_Stokes|², Lorentzian modes `{shift_cm, hwhm_cm, strength}`)
- `pulse.pulseAtSample`: Vitara pulse energy, duration after GDD, peak intensity

Conventions: e^{−iωt}, complex index N = n + ik, k ≥ 0 absorbs. Layers may be `[n, k]`; the incident medium and substrate must be lossless.

Materials may be functions of the vacuum wavelength (`λ_nm => [n, k]`) for dispersion.

Limits: light is a normal-incidence **plane wave, not a focused objective**: there is no angular spread, focal volume or depth resolution, so Raman results are relative stack factors, not absolute counts; constant (non-dispersive) indices; linear optics.

Try it: `node examples/spectrum.js` (R(λ) of the MeLPPP microcavity).

## License

MIT
