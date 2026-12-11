// @ts-check
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { GLASSES, refractiveIndex, dispersionPerMm, totalDispersion } from "../src/glass.js";

const close = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ rel, what = "") =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${what} ${a} is not within ${rel * 100}% of ${b}`);

// The lab write-up's table (Appendix C): n, GDD in fs²/mm, TOD in fs³/mm at 795 nm
/** @type {[string, number | null, number, number][]} */
const WRITE_UP = [
  ["N-BK7", 1.511, 45, 32],
  ["N-SF1", 1.701, 150, 98],
  ["N-SF10", 1.712, 158, 103],
  ["fused-silica", 1.453, 37, 27],
  ["MgF2-o", 1.375, 20, 14],
  ["quartz-o", 1.538, 43, 31],
  ["calcite-e", 1.482, 41, 21],
  ["D-ZLAF52LA", null, 122, 76],
  ["TGG", null, 170, 94],
];

describe("glass", () => {
  test("every entry cites a source; the table is frozen", () => {
    for (const g of GLASSES) assert.ok(g.source.length > 0, g.id);
    assert.ok(Object.isFrozen(GLASSES) && Object.isFrozen(GLASSES[0]) && Object.isFrozen(GLASSES[0].terms));
  });

  test("3: n at 795 nm for the 7 fitted materials, write-up table within 0.1%", () => {
    for (const [id, n] of WRITE_UP) {
      if (n !== null) close(/** @type {number} */ (refractiveIndex(id, 0.795)), n, 0.001, `${id} n`);
    }
  });

  test("4: GDD and TOD per mm at 795 nm, GDD within 3%, TOD within 5%", () => {
    for (const [id, , gdd, tod] of WRITE_UP) {
      const d = dispersionPerMm(id, 795);
      close(d.gdd_fs2, gdd, 0.03, `${id} GDD`);
      close(d.tod_fs3, tod, 0.05, `${id} TOD`);
    }
  });

  test("5: 10 mm of N-BK7 is ≈ 450 fs², within 2%", () => {
    close(totalDispersion([{ material: "N-BK7", thickness_mm: 10 }], 795).gdd_fs2, 450, 0.02);
  });

  test("6: coupling kit sums to 1,850–1,990 fs² and 1,210–1,300 fs³", () => {
    const wavePlate = [{ material: "quartz-o", thickness_mm: 1.5 }, { material: "MgF2-o", thickness_mm: 1.5 }];
    const d = totalDispersion([
      ...wavePlate,
      { material: "N-SF1", thickness_mm: 10 },
      ...wavePlate,
      { material: "D-ZLAF52LA", thickness_mm: 1.9 },
    ], 795);
    assert.ok(d.gdd_fs2 > 1850 && d.gdd_fs2 < 1990, `GDD ${d.gdd_fs2}`);
    assert.ok(d.tod_fs3 > 1210 && d.tod_fs3 < 1300, `TOD ${d.tod_fs3}`);
  });

  test("typed elements add as given; a fixed material has no index", () => {
    const d = totalDispersion([{ gdd_fs2: 500, tod_fs3: 400 }, { material: "TGG", thickness_mm: 2 }], 795);
    assert.deepEqual(d, { gdd_fs2: 840, tod_fs3: 588 });
    assert.equal(refractiveIndex("TGG", 0.795), null);
  });

  test("an unknown material throws", () => {
    assert.throws(() => dispersionPerMm("unobtainium", 795), RangeError);
  });
});
