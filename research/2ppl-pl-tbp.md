# Handoff physics check: 2PPL pulse scaling, PL source term, sech² TBP, Raman broadening

Resolves issue #4. Each claim gets a verdict (**confirmed**, **corrected** or **unverified**), the formula to use, and its sources. "Confirmed in source" means I read the statement in the source itself or in a direct quote of it. "Derived" means I worked it out (numbers checked in Node) and the source is the standard reference I could not open in full.

Conventions as in the library: e^{−iωt}, N = n + ik with k ≥ 0, F(z) = E(z)/E_inc, FWHM widths throughout.

## Summary

| # | Claim | Verdict |
|---|-------|---------|
| 1 | 2P signal ∝ ⟨I²⟩; ⟨I²⟩/⟨I⟩² = g_p/(f τ) with g_p = 0.664 (Gaussian), 0.588 (sech²) | **Confirmed.** Caveat: for a 50 nm pulse the stack reshapes the pulse in time |
| 2 | 1P absorbed power density = (4π n k/λ)\|F_p\|² × I_inc | **Confirmed**, but divide by n₀ (incident-medium index). n·k and Im ε = 2nk are the same thing here |
| 2b | Emission weight \|F_e\|² by reciprocity | **Confirmed with caveats:** it holds for normal emission, per solid angle, isotropic dipoles. It is not total PL and does not include Purcell / quantum-yield changes |
| 3 | TBP: sech² 0.315, Gaussian 0.441 | **Confirmed** (0.3148, 0.4413) |
| 4 | Observed Raman = intrinsic line ⊛ pump spectrum; Lorentzian widths add, Gaussian widths add in quadrature, mixed gives a Voigt | **Confirmed** (derived). **Correction:** a sech² pulse has a sech² spectrum, so Lorentzian ⊛ sech² is not a Voigt |
| 4b | 100 fs sech² transform limit ≈ 105 cm⁻¹ | **Confirmed** (105.0 cm⁻¹; a Gaussian gives 147 cm⁻¹) |

---

## 1. Two-photon excited signal and the pulse-shape factor

**Claim.** The time-averaged two-photon excitation rate is ∝ ⟨I²(t)⟩. For a pulse train at repetition rate f with intensity FWHM τ:

    ⟨I²⟩ / ⟨I⟩² = g_p / (f τ)

so ⟨F_2P⟩ ∝ σ₂ g_p ⟨P⟩² / (f τ) (times spatial factors).

**Verdict: confirmed.**

Closed forms (one pulse, ∫I² dt / (∫I dt)² = g_p/τ; the train factor follows because ⟨I⟩ = f ∫I and ⟨I²⟩ = f ∫I²):

| Shape | I(t) | g_p closed form | value |
|---|---|---|---|
| Gaussian | exp(−4 ln2 t²/τ²) | √(2 ln2 / π) | **0.6643** |
| sech² | sech²(t/T), τ = 2 arccosh(√2) T ≈ 1.7627 T | ∫sech⁴/(∫sech²)² = (4T/3)/(2T)² = 1/(3T), so g_p = 2 arccosh(√2)/3 | **0.5876** |

Both closed forms were checked by numerical integration (sech²: 0.587582).

Sources:
- C. Xu and W. W. Webb, "Measurement of two-photon excitation cross sections of molecular fluorophores with data from 690 to 1050 nm," *J. Opt. Soc. Am. B* **13**, 481–491 (1996), doi:10.1364/JOSAB.13.000481. In its "Analysis of Two-Photon Excitation of Fluorophores" section the paper defines g = ⟨I²⟩/⟨I⟩² = g_p/(fτ) and states g_p = 0.664 for Gaussian and 0.588 for hyperbolic-secant-squared pulses. *I confirmed this from quoted text (search extract of the Optica full text, and PMC3283774, which cites it as ref. 12). I did not read the PDF page myself.*
- Supporting reference: M. Drobizhev, N. S. Makarov, S. E. Tillo, T. E. Hughes, A. Rebane, "Two-photon absorption properties of fluorescent proteins," *Nat. Methods* **8**, 393 (2011), and the PMC review PMC3283774 ("Excitation spectra and brightness optimization of two-photon excited probes"). That review restates g = g_p/(fτ) with the same values.

**Caveats for quop:**
- The g_p in Xu & Webb is for the *incident* pulse at a point. Inside a stack the 2P source at depth z is ∝ ∫|E(z,t)|⁴ dt. If |F_p(z,λ)| is roughly flat across the pump spectrum, this reduces to |F_p(z)|⁴ · ⟨I_inc²⟩. **The Vitara spectrum is 50 nm FWHM at 795 nm, about 791 cm⁻¹ or 23.7 THz, with a transform limit of about 13.6 fs Gaussian.** Over that band a resonant stack can change |F| and the phase of F noticeably, which reshapes the pulse locally. The faithful source term is E(z,t) = 𝓕⁻¹[F(z,ω) Ẽ_inc(ω)] followed by ∫|E(z,t)|⁴ dt. Use |F_p(λ₀)|⁴ g_p/(fτ) only after checking that F is flat across the band.
- τ in g_p/(fτ) is the pulse duration *at the sample* (after GDD; see `pulse.js`), not the transform limit.
- In a focused geometry there is an extra spatial factor ∫S²/(∫S)² that this plane-wave model leaves out. This matches the README's plane-wave caveat.

## 2. One-photon PL source term

### 2a. Absorbed power density

**Claim.** q(z) = (4π n k/λ) |F_p(z)|² × I_inc.

**Verdict: confirmed, with a 1/n₀ factor.**

Derivation (e^{−iωt}, ε = N² = n² − k² + 2i n k, so Im ε = 2nk):

    q = ½ ω ε₀ Im(ε) |E|² = ω ε₀ n k |E|²
    I_inc = ½ c ε₀ n₀ |E_inc|²
    q / I_inc = (2ω n k / (c n₀)) |F|² = (4π n k / (λ n₀)) |F|² = α n |F|² / n₀,   α = 4πk/λ

So "n·k vs Im ε" is not a real conflict. Im ε = 2nk, and the ½ in the time average cancels the 2, which leaves 4π n k/λ. **The only correction is the 1/n₀ for an incident medium that is not air.** (The README allows any lossless incident medium.) Check: ∫ q dz summed over layers should equal A · I_inc = (1 − R − T) I_inc. That makes a good unit test against `tmm.absorptance`.

The PL source per unit volume is then

    G_PL(z, λ_e) = [q(z) / (h c/λ_p)] · Φ_PL · S(λ_e)      (photons s⁻¹ m⁻³ per unit λ_e, ∫S dλ_e = 1)

To quote PL as *power*, multiply by h c/λ_e (the Stokes factor λ_p/λ_e relative to absorbed power). For a broadband pump, integrate q over the pump spectrum. That is linear, so it is safe here, unlike §1.

Sources:
- L. A. A. Pettersson, L. S. Roman, O. Inganäs, "Modeling photocurrent action spectra of photovoltaic devices based on organic thin films," *J. Appl. Phys.* **86**, 487–496 (1999), doi:10.1063/1.370757. This is the standard source of Q_j(x) = ½ c ε₀ α_j n_j |E_j(x)|², α_j = 4πk_j/λ, written for an air (n₀ = 1) incident medium. *I could not open the paper. The formula is quoted from the standard TMM literature and matches the derivation above.*
- G. F. Burkhard, E. T. Hoke, M. D. McGehee, "Accounting for interference, scattering, and electrode absorption to make accurate internal quantum efficiency measurements in organic and other thin solar cells," *Adv. Mater.* **22**, 3293 (2010). The companion note "Transfer Matrix Optical Modeling" (web.stanford.edu/group/mcgehee/transfermatrix/TransferMatrix.pdf) uses the same Q. *I fetched the PDF, but its text layer could not be extracted, so this is not independently confirmed.*
- Textbook basis: Poynting's theorem with time-averaged dissipation ½ ω Im(ε) ε₀ |E|². See, e.g., J. D. Jackson, *Classical Electrodynamics*, 3rd ed., §6.8, and Born & Wolf, *Principles of Optics*, ch. 14. *These are from memory and I did not reopen them.*

### 2b. Emission weight |F_e|² by reciprocity

**Claim.** The PL that leaves the top surface at λ_e is weighted by |F_e(z)|², the field a plane wave at λ_e incident from the detector side would have at z.

**Verdict: confirmed, as a statement about emission per unit solid angle along the normal, for isotropically oriented, incoherent dipoles.** It needs these qualifiers:

1. **Reciprocity statement.** A dipole **p** at **r** radiates power into direction û with polarization σ ∝ |**p** · **E**_σ(**r**)|². Here **E**_σ is the total field at **r** for a plane wave incident *from* û with polarization σ (Lorentz reciprocity). Averaging over random orientations gives ∝ |p|² |**E**_σ(**r**)|²/3. Incoherent emitters add in intensity, so the signal is ∫ G(z) |F_e(z)|² dz.
2. **Normal direction only.** At normal incidence the plane-wave field is purely in-plane, so only in-plane dipole components contribute. If the emitters are **oriented** (e.g. horizontal transition dipoles in layered materials), the 1/3 average is wrong. Use the actual orientation distribution (in-plane fraction × 1/2 per in-plane axis).
3. **Collection NA.** An objective collects a cone. The correct weight is ∑_σ ∫_NA |**E**_σ(z; θ)|² dΩ, using s and p fields at oblique incidence, where p-polarization brings in the z-component. A normal-incidence |F_e|² is a valid proxy only at small NA. Like §1, this belongs under the README plane-wave caveat.
4. **Exit medium.** Radiance in a detection medium of index n_d carries a factor of n_d through the reciprocity normalization (dP/dΩ ∝ n_d k₀² |**p**·**E**|²). The incident plane wave must also be normalized in that medium. This is a constant for a fixed detection medium.
5. **Purcell / LDOS.** Reciprocity gives the angular emission for a *fixed dipole moment*. The stack also changes the *total* decay rate (the local density of states). For emitters with non-radiative competition this changes the effective quantum yield with depth: Φ_eff(z) = Γ_r(z)/(Γ_r(z) + Γ_nr). Taking Φ_PL as a depth-independent constant is the approximation being made. It is fine for a relative stack factor and for Φ ≈ 1 or Φ ≪ 1 (then the shape follows Γ_r/Γ_r,0), but it is not exact.
6. The same argument is the basis of `raman.js` (∫|F_p|²|F_s|² dz, the plane-wave analogue of the SERS |E|⁴ factor).

Sources:
- E. C. Le Ru and P. G. Etchegoin, "Rigorous justification of the |E|⁴ enhancement factor in Surface Enhanced Raman Spectroscopy," *Chem. Phys. Lett.* **423**, 63–66 (2006), doi:10.1016/j.cplett.2006.03.042. It applies the optical reciprocity theorem to emission from a dipole, which reduces to two plane-wave-excitation problems. *I confirmed the abstract. The full text is available at wgtn.ac.nz (2006-CPL-E4-factor.pdf), but I did not read the derivation.* Longer form: arXiv:physics/0509154, and Le Ru & Etchegoin, *Principles of Surface-Enhanced Raman Spectroscopy* (Elsevier, 2009), ch. 4 and App. on reciprocity.
- Reciprocity for randomly oriented emitters in thin films, giving the orientation-averaged |E|² integrated over the emitting layer: "Chiral electroluminescence from thin-film perovskite metacavities," *Sci. Adv.* (2023), doi:10.1126/sciadv.adh0414 (arXiv:2302.05241). *I confirmed the statement from quoted text.*
- Classical dipole-in-multilayer theory, the exact alternative that also captures LDOS: W. Lukosz, *J. Opt. Soc. Am.* **71**, 744 (1981); H. Benisty, R. Stanley, M. Mayer, *J. Opt. Soc. Am. A* **15**, 1192 (1998); K. A. Neyts, *J. Opt. Soc. Am. A* **15**, 962 (1998). *These are cited for completeness and were not read.*
- L. Novotny and B. Hecht, *Principles of Nano-Optics*, 2nd ed. (CUP, 2012), reciprocity theorem and LDOS chapters. *From memory, not reopened.*

## 3. Time–bandwidth products

**Verdict: confirmed.**

| Shape (intensity) | Δν·τ (FWHM, transform-limited) | closed form |
|---|---|---|
| Gaussian | **0.4413** | 2 ln2 / π |
| sech² | **0.3148** | (2 arccosh√2 / π)² = 4 arccosh²(√2)/π² |

For the sech² derivation: the field sech(t/T) has a spectral amplitude ∝ sech(π² T ν), so the power spectrum is sech²(π² T ν) with FWHM 2 arccosh(√2)/(π² T). The pulse has τ = 2 arccosh(√2) T. Note that **the spectrum of a sech² pulse is itself sech²-shaped.** `pulse.js` already uses `GAUSSIAN_TBP = 2 ln2/π`, which is correct.

Sources:
- RP Photonics Encyclopedia, "Bandwidth-limited pulses" (rp-photonics.com/bandwidth_limited_pulses.html): "0.315" for sech², "0.44" for Gaussian, and the example "a 100 fs sech² pulse needs 3.15 THz". *Confirmed from quoted text.* (This is an authoritative reference, not peer-reviewed.)
- J.-C. Diels and W. Rudolph, *Ultrashort Laser Pulse Phenomena*, 2nd ed. (Academic Press, 2006), Table 1.1. *This is the standard table and I could not access it.*
- My closed-form derivation above agrees to four digits.

## 4. Raman line with a broadband pump

**Claim.** The observed Raman line is the intrinsic line ⊛ the pump spectrum. Lorentzian ⊛ Lorentzian: FWHMs add. Gaussian ⊛ Gaussian: FWHMs add in quadrature. Mixed: Voigt.

**Verdict: confirmed by derivation, with one correction about the pump shape.**

- Spontaneous Raman is incoherent and linear in pump intensity. Each pump frequency ν_p scatters into ν_p − Ω with probability ∝ σ(Ω). The material fluctuations are uncorrelated with the pump phase. So the scattered spectrum is

      S(ν_s) = ∫ P(ν_p) σ(ν_p − ν_s) dν_p     (convolution in wavenumber)

  This holds for chirped or transform-limited pulses alike, because only the pump *power spectrum* enters. Neglected here: the ν_s⁴ (or ν_p ν_s³ for photon counting) prefactor and the λ-dependence of the stack factor |F_p|²|F_s|² across the band. With a 791 cm⁻¹ pump band, both vary noticeably. Strictly, put them inside the integral.
- Lorentzian ⊛ Lorentzian = Lorentzian, Γ = Γ₁ + Γ₂. The Cauchy distribution is stable, and its characteristic function e^{−Γ|t|/2} multiplies.
- Gaussian ⊛ Gaussian = Gaussian, Γ = √(Γ₁² + Γ₂²). The variances add.
- Gaussian ⊛ Lorentzian = Voigt profile (DLMF §7.19, Eq. 7.19.1 is exactly this integral). Its width is f_V ≈ 0.5346 f_L + √(0.2166 f_L² + f_G²) (Olivero & Longbothum, ≈0.02 %).
- **Correction:** a sech² pulse has a **sech²** power spectrum (§3), which is neither Gaussian nor Lorentzian. So a Lorentzian Raman line ⊛ sech² pump spectrum is **not** a Voigt. There is no simple closed form; convolve numerically. A Voigt with a Gaussian of the same FWHM is a fair approximation, since sech² is close to Gaussian in the core and has exponential, not power-law, tails. For the Vitara, `pulse.js` models the pump as Gaussian, and then Voigt is exact.

**100 fs sech² transform limit:** Δν = 0.3148 / 100 fs = 3.148 THz, which is **105.0 cm⁻¹**. **Confirmed** (RP Photonics: 3.15 THz). For comparison, a 100 fs Gaussian gives 147.2 cm⁻¹.

**Note:** the actual Vitara spectrum (50 nm at 795 nm) is about **791 cm⁻¹** FWHM. Convolved with that, any Raman line of width ~10 cm⁻¹ is about 790 cm⁻¹ wide. The observed Raman feature is essentially the pump spectrum shifted by Ω. So intrinsic linewidths in `raman.js` Modes will not be resolvable with this pump unless it is spectrally filtered.

Sources:
- NIST DLMF §7.19 "Voigt Functions", Eq. 7.19.1 (dlmf.nist.gov/7.19). *Confirmed: U(x,t) ∝ ∫ e^{−(x−y)²/4t}/(1+y²) dy, a Gaussian–Lorentzian convolution integral, although DLMF does not use the word "convolution".*
- J. J. Olivero and R. L. Longbothum, "Empirical fits to the Voigt line width: a brief review," *J. Quant. Spectrosc. Radiat. Transfer* **17**, 233–236 (1977), doi:10.1016/0022-4073(77)90161-3. *I confirmed the abstract. The coefficients 0.5346 and 0.2166 come from secondary quotes.*
- **Unverified:** I found no peer-reviewed source that states "spontaneous Raman excited by a broadband pulse = pump spectrum ⊛ Raman line" in those words. My searches turned up only stimulated- and coherent-Raman papers, where the resolution rules differ. The statement here rests on the derivation above, which is standard linear-response reasoning.

## What I could not verify directly

- Xu & Webb 1996 and Pettersson et al. 1999 full texts (I relied on quoted text and the matching derivations).
- Diels & Rudolph Table 1.1.
- Textbook sections (Jackson, Born & Wolf, Novotny & Hecht), which are cited from memory.
- A primary citation for the broadband spontaneous-Raman convolution statement.
