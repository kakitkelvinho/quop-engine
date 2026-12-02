# Graphene interference-enhanced Raman: reference check for raman.js validation

Resolves issue #5. Question: do the two cited papers exist as cited, what do
they report for graphene G/2D intensity vs SiO₂ thickness on Si, and are they
good first validation targets for `src/raman.js` (normal-incidence plane wave,
backscatter, signal ∝ ∫|F_pump|²|F_Stokes|² dz, relative units)?

**Short answer:** both citations are correct. **Yoon et al. 2009 is the right
first target**: it has measured G and 2D intensities vs SiO₂ thickness, a
normal-incidence plane-wave model (the same one raman.js uses, with the pump and
Stokes wavelengths kept separate), a separate NA study showing NA moves the peaks
by only about 10 nm, and every optical constant written out. Wang et al. 2008 is
weaker: it measures intensity vs *number of graphene layers* on one oxide (about
300 nm). Its oxide-thickness curve (Fig. 3) is calculation only, with no data
points, and it uses a single wavelength for both laser and Raman light.

## Sources and how they were checked

| Claim type | Source used |
|---|---|
| Bibliographic data (authors, volume, article no., date, DOI) | Crossref API records for both DOIs (primary metadata) |
| Yoon content | arXiv:0908.4322 e-print source (the authors' `.docx`, converted to text), with full text and figure captions. Equations were embedded objects and did not come through as text. |
| Wang content | arXiv:0801.4595 PDF, with text pulled from the content streams. Pages 5–6 (equations) came out only partly. |
| Published-version text | **Not read.** Both journal versions are paywalled. Everything below is from the arXiv preprints, which may differ slightly from the published versions (see "Unverified"). |
| raman.js numbers | Scratch run of `depthIntegral` from this repo with Yoon's constants (script not committed; details in §3). |

## 1. Citations

Both exist exactly as cited.

- **Yoon et al.** D. Yoon, H. Moon, Y.-W. Son, J. S. Choi, B. H. Park, Y. H. Cha,
  Y. D. Kim, H. Cheong, "Interference effect on Raman spectrum of graphene on
  SiO₂/Si", *Phys. Rev. B* **80**, 125422 (2009), published 23 Sep 2009.
  DOI [10.1103/PhysRevB.80.125422](https://doi.org/10.1103/PhysRevB.80.125422).
  Preprint [arXiv:0908.4322](https://arxiv.org/abs/0908.4322).
- **Wang et al.** Y. Y. Wang, Z. H. Ni, Z. X. Shen, H. M. Wang, Y. H. Wu,
  "Interference enhancement of Raman signal of graphene", *Appl. Phys. Lett.*
  **92**, 043121 (2008), published 28 Jan 2008.
  DOI [10.1063/1.2838745](https://doi.org/10.1063/1.2838745).
  Preprint [arXiv:0801.4595](https://arxiv.org/abs/0801.4595).

No mismatch in authors, journal, volume, article number or year. The only
mismatch is in the content: Wang has **no measured oxide-thickness sweep** (see §2b).

## 2. What each reports

### 2a. Yoon et al. 2009 (PRB 80, 125422)

All of the following is confirmed from the arXiv source text.

- **Samples:** single-layer exfoliated graphene on SiO₂/Si. The preprint gives
  the oxide range as "~240 to ~380 nm", and a search-engine snippet of the
  published abstract page gives "~240 to ~388 nm". The substrates started as
  ~300 or ~388 nm wet thermal oxide and were thinned in BHF. Oxide thickness and
  index were measured by spectroscopic ellipsometry (190–1100 nm, at 60/70/80°),
  with thickness error ±0.3–2.0 nm.
- **Excitation:** 514.5 nm Ar⁺ only (2.41 eV), at about 1 mW, through a
  **40× / 0.6 NA** objective, in backscatter. G is at ~1586 cm⁻¹ (560.2 nm) and
  2D at ~2686 cm⁻¹ (597.0 nm).
- **Data figure to compare against: Fig. 2.**
  - Fig. 2(a) plots measured I_G and I_2D vs SiO₂ thickness, with the model curves.
  - Fig. 2(b) plots I_2D/I_G vs thickness. Stars mark samples showing a D band,
    and open circles mark highly doped samples.
  - The inset of Fig. 2 shows the model from 0 to 500 nm. Dashed curves are the
    model with NA = 0.6.
  - Measured maxima: **G at ~280 nm, 2D at ~290 nm**. The text says I_2D/I_G
    "changes by almost 370% when the thickness is varied by 60%".
- **Model figures:**
  - Fig. 3(c) gives the enhancement F vs oxide thickness at normal incidence,
    relative to free-standing graphene. F "var[ies] by a factor of up to 48".
    Its solid curve uses a single wavelength for laser and Raman light, and the
    paper says that curve "deviates significantly … when the dielectric layer
    becomes thicker than 200 nm".
  - Fig. 4 shows F_G, F_2D and F_2D/F_G for several NA values at 514.5 nm.
  - Fig. 5 maps F_G, F_2D and their ratio against oxide thickness and laser
    wavelength, at normal incidence.
- **Model ("multi-reflection model", MRM):**
  - The absorption term F_ab(x) and the scattering term F_sc(x) are built from
    Fresnel coefficients at normal incidence for air/graphene/SiO₂/Si, with
    graphene as a thin film of thickness 0.34 nm.
  - F_ab is evaluated at the laser wavelength and F_sc at the G or 2D
    wavelength. **The pump and Stokes wavelengths are kept separate**, and the
    paper stresses this as its main point of difference from earlier work.
  - Total F = N ∫|F_ab F_sc|² dx over the graphene thickness, where N normalizes
    to free-standing graphene.
  - The equation itself did not survive text extraction. The prose confirms the
    ingredients: absorption at the laser λ, scattering at the Raman λ, a depth
    variable x, and normalization to free-standing graphene. The |F_ab F_sc|²
    integrand is the standard form and is how later papers restate it, but I
    did not read it from the equation itself.
  - **This is the same quantity raman.js computes**: |F_p(z)|²|F_s(z)|² by
    reciprocity, integrated over the layer. raman.js does it by transfer matrix,
    not by summing Fresnel series, but the two are equivalent for a planar stack.
- **Fit quality:** "Overall, they show good agreement". Fitting with a single
  free scale and the intrinsic ratio I_i,2D/I_i,G gives **3.4**. Excluding
  defective or doped samples gives **3.2**, and including NA = 0.6 gives
  **3.5**. Remaining scatter is attributed to defects and doping.
- **Sensitivity (useful for test tolerances):**
  - Varying the graphene thickness from 0.1 to 1 nm shifts the maxima by under 2 nm.
  - A 0–1 nm air or water interlayer shifts them by under 2 nm.
  - Changing the graphene index changes only the amplitude, not the peak
    positions.
  - "the interference pattern changed appreciably only when the thickness or the
    refractive index of SiO₂ was varied".

### 2b. Wang et al. 2008 (APL 92, 043121)

This section is confirmed from the arXiv PDF text, except where marked.

- **Experiment:** G-band intensity vs **number of layers** (1 to about 9
  layers, plus thicker flakes of ~5 nm and ~50 nm by AFM) on a single **~300 nm
  SiO₂/Si** substrate. Excitation was **532 nm**, under 0.1 mW, on a WITec
  CRM200 with a **100× / 0.95 NA** objective. Only the G band is analysed; 2D
  appears only in the Fig. 1(a) spectra.
- **Figures:**
  - Fig. 1(b) gives measured I_G vs layer number. Intensity rises to about 10
    layers, then falls, and bulk graphite is weaker than bilayer graphene.
  - Fig. 2(c) gives the calculated I_G vs layer number, with and without
    multiple reflection of the Raman light.
  - **Fig. 3** gives the calculated enhancement E (single-layer graphene on
    SiO₂/Si relative to bare Si) vs 2·n_SiO₂·d₂/λ. It is a **calculation only,
    with no data points**. E peaks at optical path 2nd/λ = 1/4, 3/4, …; the best
    case is about 30 at d₂ = 269 nm, and the 300 nm oxide gives E ≈ 16.
- **Model:**
  - Normal-incidence Fresnel series. The laser field is summed over multiple
    reflections in the graphene and the oxide, and the Raman light is summed
    over multiple reflections in the graphene film only. The Raman paths are
    added incoherently: "the phase of spontaneous Raman lights are random".
  - The model is integrated over the depth y in the graphene film (eq. 4).
  - Yoon et al. state that Wang applied the model "without considering the
    difference in the wavelengths of the laser and Raman scattered light". I
    could not confirm this independently from Wang's garbled equation pages, so
    it rests on Yoon's reading.
- **NA:** not modelled. The authors suggest that the gap between the predicted
  peak at about 22 layers and the measured one at about 10 layers may be because
  they "don't integrate all possible incident angles and polarizations as well
  as a weight distribution accounting for the Gaussian beam profile".
- **Fit quality:** they report that the theory "matches the experimental results
  very well" in qualitative shape. The peak layer count is off by about 2×,
  22 layers predicted vs about 10 measured.

## 3. Suitability as validation targets for raman.js

**Yoon 2009: use it first.**

- **Same model.** Yoon's model is normal-incidence and plane-wave, with
  separate pump and Stokes wavelengths and an incoherent depth integral of
  |F_pump|²|F_Stokes|². raman.js computes the same thing.
- **Relative output.** It is normalized to free-standing graphene, so the
  result is a ratio, which suits relative units. The free-standing case is
  easy to build in raman.js: graphene with air on both sides.
- **Effect of NA, from the paper:**
  - The authors argue that a Gaussian beam focused at its waist is nearly
    normally incident even at high NA.
  - Their upper-bound ray-optics estimate shifts the peaks by about 10 nm at
    NA 0.9, and less at their actual 0.6.
  - F_2D/F_G shifts only slightly (Fig. 4).
  - With NA 0.6, the fitted intrinsic ratio moves only from 3.4 to 3.5.
- **So a plane-wave model should reproduce Yoon's own normal-incidence curves
  closely (Fig. 3(c), solid Fig. 2 curves, Fig. 5),** and should match the
  measured maxima to within about 10 nm. Peak positions and the F_2D/F_G ratio
  are the robust observables; absolute amplitudes are not.

**Scratch cross-check (not committed).** I ran this repo's `depthIntegral` with
Yoon's ref. 26 constants:

- Graphene 0.34 nm, at 514.5 nm pump with G at 560.2 nm and 2D at 597.0 nm.
- k signs flipped to this repo's N = n + ik convention.
- Normalized to free-standing graphene.

It gives:

- F_G maxima at **274 nm** (and 91, 457 nm). Measured: ~280 nm.
- F_2D maxima at **281 nm** (and 93, 469 nm). Measured: ~290 nm.
- F_2D/F_G over 240–388 nm runs from 0.60 at 240 nm to 2.56. The max/min of
  4.3 is consistent with the "almost 370%" change.

The G-before-2D ordering and the 7 nm offset between them come out right. The
plane-wave peaks sit about 6–9 nm below the measured ones, which is the size
and direction of shift the paper attributes to NA. I have **not** compared
against digitized curves from Yoon Fig. 3(c), so absolute F values (I got a
maximum F of about 2.9) are unchecked against the paper's. Yoon's "factor of up
to 48" looks like a max/min ratio rather than a peak value. That reading is
plausible but unconfirmed.

**Suggested test shape (for Kelvin to write).** Build Yoon's stack. Assert
that the G and 2D enhancement maxima in 200–350 nm fall within a few nm of what
Yoon's normal-incidence model gives (the robust check is G max < 2D max, with
both in about 270–295 nm). Assert that F_2D/F_G rises across 240–340 nm (my run gives 0.60, 0.82, 1.03
and 1.76 at 240, 280, 300 and 340 nm; I only sampled those points, so the rise
is not checked as monotonic). Comparing against digitized Fig. 3(c) or Fig. 4 at NA = 0
would make this tighter.

**Wang 2008: second-tier.**

- It is useful as a qualitative check of E vs oxide thickness: peaks at
  2n₂d₂/λ = 1/4, 3/4, a maximum of about 30 at 269 nm, and about 16 at 300 nm,
  all at 532 nm.
- But that curve is theory only, and per Yoon it uses one wavelength for laser
  and Raman light.
- It also treats Raman multiple reflection only inside the graphene, and it
  normalizes to graphene on bare Si rather than free-standing graphene.
- To reproduce its numbers, raman.js would have to be run with
  λ_Stokes = λ_pump and the bare-Si normalization.
- Its measured data (I_G vs layer number) is a different test, a layer-thickness
  sweep with absorbing graphite. It is useful later, but the paper itself is
  off by about 2× in peak position, partly from NA, so it is a poor
  pass/fail target.

**Other canonical references (citation metadata confirmed via Crossref):**

- R. J. Nemanich, C. C. Tsai, G. A. N. Connell, "Interference-Enhanced Raman
  Scattering of Very Thin Titanium and Titanium Oxide Films", *Phys. Rev. Lett.*
  **44**, 273 (1980),
  DOI [10.1103/PhysRevLett.44.273](https://doi.org/10.1103/PhysRevLett.44.273).
  This is the original IERS paper (a thin absorber on a dielectric spacer on a
  mirror), and both papers above cite it. It is historically canonical, but
  I did not read it, so I can't say whether it has tabulated data good enough
  for a test.
- P. Klar, E. Lidorikis, A. Eckmann, I. A. Verzhbitskiy, A. C. Ferrari,
  C. Casiraghi, "Raman scattering efficiency of graphene", *Phys. Rev. B*
  **87**, 205435 (2013),
  DOI [10.1103/PhysRevB.87.205435](https://doi.org/10.1103/PhysRevB.87.205435).
  It compares graphene on 300 nm and 90 nm SiO₂/Si and on CaF₂, and uses
  interference corrections to extract absolute G and 2D efficiencies. An open
  copy is on CORE (pdf.core.ac.uk) and FU Berlin Refubium. Secondary snippets
  suggest it includes the objective NA in its interference calculation, but I
  have **not** confirmed that from the text. It would be a good *second* target,
  checking 90 vs 300 nm, if it does.
- Ferrari & Basko, *Nature Nanotech.* 8, 235 (2013) (arXiv:1306.5856), is a
  review. It discusses IERS and cites Yoon as its ref. 74. It is a pointer, not
  a target.

## 4. Optical constants to reuse

**Yoon 2009, ref. 26.** These are confirmed verbatim from the preprint. The
paper writes N = n − ik; this repo uses N = n + ik with k ≥ 0, so use **[n, +k]**.

| Material | 514.5 nm (laser) | 560.2 nm (G) | 597.0 nm (2D) | Source per paper |
|---|---|---|---|---|
| SiO₂ | 1.4643 | 1.4620 | 1.4606 | their own ellipsometry |
| Si | 4.2194 − 0.03174i | 4.0446 − 0.02365i | 3.9468 − 0.01857i | their own ellipsometry |
| graphene (= graphite) | 2.66 − 1.33i | 2.68 − 1.36i | 2.70 − 1.39i | Borghesi & Guizzetti, "Graphite (C)", Palik *Handbook of Optical Constants of Solids II* (1991) |

- Graphene thickness: 0.34 nm.
- Medium above the graphene: air, n₀ = 1.
- Si: semi-infinite.
- Normalization: the same graphene layer in free space (air above and below).

**Wang 2008, at 532 nm only, single λ.** These are confirmed from the preprint
text.

- Graphite ñ₁ = 2.6 − 1.3i
- SiO₂ n₂ = 1.46
- Si ñ₃ = 4.15 − 0.044i
- Graphene thickness d₁ = N × 0.335 nm
- Si is semi-infinite, and E is normalized to graphene on bare Si.

## Unverified / caveats

- **Published vs preprint.** Neither journal version was read. The oxide range
  is "~240 to ~380 nm" in the preprint and "~240 to ~388 nm" in a snippet of
  the published abstract page. Figure numbering and the constants could differ
  slightly in the published version.
- **Yoon's equations (1)–(3)** were not extractable as text. The integrand form
  ∫|F_ab F_sc|² dx comes from the prose plus the standard restatement in later
  literature, not from reading the equation.
- **Wang's single-wavelength treatment** is Yoon's characterization of it. I
  could not confirm it independently because Wang's equation pages extracted
  poorly.
- **Klar 2013's NA treatment** is not confirmed. Nemanich 1980's contents are
  not read.
- **Absolute F values** from raman.js have not been compared against
  digitized Yoon curves. Only peak positions and the ratio trend were checked.
