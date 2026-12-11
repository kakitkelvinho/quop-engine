# QUOP Engine

Pure JavaScript library to run quantum optics calculations.

## Installation

`"quop-engine": "github:kakitkelvinho/quop-engine#v0.3.0"`

Types ship with the package (`types/`, generated from the JSDoc), so TypeScript consumers need no hand-written declarations.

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

## Pulses and supercontinuum

- `pulse.regime({ lambda0_nm, fwhm_nm, gdd_fs2, power_W, repRate_Hz, fibre })`: pulse energy, transform limit, duration after GDD, peak power, −β₂L, nonlinear phase, soliton order N, and the dispersion, nonlinear, fission and modulation-instability lengths
- `pulse.solitonEnergy_J(N, fwhm_fs, β₂, γ)`: the energy that gives soliton order N
- `fft.planFft(n)`: in-place radix-2 FFT on split `Float64Array`s, planned once per size
- `glass.GLASSES`, `glass.refractiveIndex`, `glass.dispersionPerMm(material, λ)` → `{ gdd_fs2, tod_fs3 }`, `glass.totalDispersion(elements, λ)`: Sellmeier and Ghosh fits, each with its source
- `fibre.SCG_800`, `fibre.dispersion_psnmkm`, `fibre.beta2_fs2PerM`, `fibre.beta3_fs3PerM`: dispersion as a cubic through the zero-dispersion wavelengths, a table of D(λ), or Taylor coefficients
- `gnlse.simulate(input, onProgress?)`: generalized nonlinear Schrödinger equation (Kerr, Raman, self-steepening), RK4 in the interaction picture with photon-number step control; returns input and output spectra as power per bin, snapshots along the fibre, and the input and output pulse widths
- `gnlse.bandPower_W(spectrum, from_nm, to_nm)`, `gnlse.density_mWnm(spectrum, smoothFwhm_nm)`

The engine holds physics, not lab measurements: a measured spectrum is passed to `simulate` as arrays.

Conventions: e^{−iωt}, complex index N = n + ik, k ≥ 0 absorbs. Layers may be `[n, k]`; the incident medium and substrate must be lossless.

Materials may be functions of the vacuum wavelength (`λ_nm => [n, k]`) for dispersion.

Thin-film limits: light is a normal-incidence **plane wave, not a focused objective**: there is no angular spread, focal volume or depth resolution, so Raman results are relative stack factors, not absolute counts; constant (non-dispersive) indices; linear optics.

Try it: `node examples/spectrum.js` (R(λ) of the MeLPPP microcavity).

## License

MIT
