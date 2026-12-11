/**
 * Propagate a pulse through a fibre.
 * @param {SimulationInput} input
 * @param {(fractionDone: number) => void} [onProgress]
 * @returns {SimulationResult}
 */
export function simulate(input: SimulationInput, onProgress?: (fractionDone: number) => void): SimulationResult;
/**
 * Average power between two wavelengths: the sum of the bins whose centres
 * lie in [from_nm, to_nm). No smoothing.
 * @param {{ lambda_nm: Float64Array, binPower_W: Float64Array }} spectrum
 * @param {number} from_nm
 * @param {number} to_nm
 * @returns {number} W
 */
export function bandPower_W(spectrum: {
    lambda_nm: Float64Array;
    binPower_W: Float64Array;
}, from_nm: number, to_nm: number): number;
/**
 * Power per unit wavelength, optionally smoothed with a Gaussian of this FWHM
 * (0: none). The smoothing is weighted by bin width, so ∫ S dλ is kept.
 * For a snapshot, pass `{ ...result.output, binPower_W: snapshot.binPower_W }`.
 * @param {Spectrum} spectrum
 * @param {number} [smoothFwhm_nm]
 * @returns {Float64Array} mW/nm
 */
export function density_mWnm(spectrum: Spectrum, smoothFwhm_nm?: number): Float64Array;
/** @typedef {import("./fibre.js").Fibre} Fibre */
/** @typedef {import("./fft.js").Fft} Fft */
export const C_NM_PER_FS: 299.792458;
/** The frequency window is then 1,024 THz: down to 337 nm with a 795 nm centre. */
export const TIME_STEP_FS: number;
export type Fibre = import("./fibre.js").Fibre;
export type Fft = import("./fft.js").Fft;
/**
 * The pump's spectrum. "measured" is power per unit wavelength, any scale,
 * on ascending wavelengths; it is 0 outside them.
 */
export type InputSpectrum = {
    kind: "gaussian";
    fwhm_nm: number;
} | {
    kind: "measured";
    lambda_nm: readonly number[];
    values: readonly number[];
};
/**
 * `power_W` is the power coupled into the fibre. `points` is a power of two
 * (default 8,192); the time window is points × TIME_STEP_FS. `tolerance` is
 * the relative photon-number error allowed per step (default 1e-6).
 * `snapshots` spectra are kept along the fibre, evenly spaced in z, input and
 * output included (default 2). Light outside absorbBelow_nm–absorbAbove_nm
 * (default 470–1,900 nm, which suit a ~800 nm pump) is absorbed before it
 * wraps round the periodic frequency grid.
 */
export type SimulationInput = {
    lambda0_nm: number;
    spectrum: InputSpectrum;
    gdd_fs2?: number;
    tod_fs3?: number;
    power_W: number;
    repRate_Hz: number;
    fibre: Fibre;
    points?: number;
    tolerance?: number;
    raman?: boolean;
    selfSteepening?: boolean;
    snapshots?: number;
    absorbBelow_nm?: number;
    absorbAbove_nm?: number;
};
/**
 * Bins between 350 and 2,400 nm, ascending in wavelength.
 */
export type Spectrum = {
    lambda_nm: Float64Array;
    binWidth_nm: Float64Array;
    binPower_W: Float64Array;
};
/**
 * Snapshot bin powers lie on the output's bins. `absorbedFraction` is the
 * share of photons taken out by the absorbing edges of the grid.
 */
export type SimulationResult = {
    input: Spectrum;
    output: Spectrum;
    snapshots: {
        z_m: number;
        binPower_W: Float64Array;
    }[];
    inputFwhm_fs: number;
    inputPeakPower_W: number;
    outputFwhm_fs: number;
    outputPeakPower_W: number;
    steps: number;
    rejectedSteps: number;
    absorbedFraction: number;
};
