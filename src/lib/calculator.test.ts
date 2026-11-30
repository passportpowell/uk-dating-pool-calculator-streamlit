import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  calculatePool,
  calculateRegions,
  exploreRegions,
  validateCriteria,
  DEFAULT_CRITERIA,
  cmToFeetInches,
  feetInchesToCm,
  heightToDraft,
  draftToHeight,
  incomeAgeWarning,
  dependenceWarning,
  sourceLibrary,
  RELATIONSHIP_LABELS,
  EDUCATION_LABELS,
  UnavailableError,
  readSharedCriteria,
  shareFragment,
  type Criteria,
} from "./calculator";
const base: Criteria = {
  ...DEFAULT_CRITERIA,
  min: 18,
  max: 90,
  relationship: "any",
};
const calc = (patch: Partial<Criteria> = {}) =>
  calculatePool({ ...base, ...patch });
const close = (a: number, b: number) =>
  assert.ok(
    Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 1e-10),
    `${a} != ${b}`,
  );
describe("population and aggregation", () => {
  it("exact adult sex counts and Any sum", () => {
    // ONS mid-2025 edition (mid-2024 was 26,625,856 / 28,396,397).
    close(calc().count, 26862210);
    close(calc({ sex: "Females" }).count, 28622457);
    close(calc({ sex: "Persons" }).count, 55484667);
  });
  it("Any equals male plus female with several strict filters", () => {
    const p: Partial<Criteria> = {
      min: 25,
      max: 34,
      income: 75000,
      heightMin: 180,
      heightMax: 190,
      education: "level4",
      ethnicity: "Black",
      orientation: "straightBi",
      children: "none",
    };
    close(
      calc({ ...p, sex: "Persons" }).count,
      calc({ ...p, sex: "Males" }).count + calc({ ...p, sex: "Females" }).count,
    );
  });
  it("age partitions add exactly with income and qualification", () => {
    const p: Partial<Criteria> = {
      education: "level4",
      income: 100000,
      min: 25,
      max: 44,
    };
    close(
      calc(p).count,
      calc({ ...p, max: 34 }).count + calc({ ...p, min: 35 }).count,
    );
  });
  it("national counts reconcile to all twelve regional calculations", () => {
    const c = {
      ...base,
      min: 25,
      max: 44,
      education: "level4",
      ethnicity: "Black",
      children: "one",
    };
    const r = calculatePool(c),
      regions = calculateRegions(c);
    assert.equal(regions.length, 12);
    close(
      r.count,
      regions.reduce((s, r) => s + r.count, 0),
    );
    close(
      r.base,
      regions.reduce((s, r) => s + r.base, 0),
    );
  });
  it("90+ is counted once and older single-year claims rejected", () => {
    const old = calc({ min: 90, max: 90 });
    assert.equal(old.rows.length, 12);
    assert.ok(old.count > 0);
    assert.throws(() => calc({ min: 99, max: 99 }), /ages/);
    assert.throws(() => calc({ min: 100, max: 100 }), /ages/);
  });
  it("selected region changes actual local population denominator", () => {
    const uk = calc(),
      london = calc({ geo: "E12000007" });
    assert.ok(london.base < uk.base);
    close(london.count, london.base);
  });
});
describe("measurement and result consistency", () => {
  it("headline equals last funnel stage without boost", () => {
    const r = calc({ income: 100000, education: "level4" });
    close(r.count, r.stages.at(-1)!.count);
    assert.equal(r.stages[0].remainingPct, 100);
    assert.ok(!("confidenceInterval" in r));
  });
  it("all funnel stages monotone and bounded", () => {
    const r = calc({
      income: 75000,
      orientation: "straightBi",
      children: "none",
    });
    for (let i = 1; i < r.stages.length; i++) {
      assert.ok(r.stages[i].count <= r.stages[i - 1].count + 1e-6);
      assert.ok(r.stages[i].dropPct >= 0 && r.stages[i].dropPct <= 100);
      assert.ok(
        r.stages[i].remainingPct >= 0 && r.stages[i].remainingPct <= 100,
      );
    }
  });
  it("blank height has pass rate exactly one", () => {
    const r = calc();
    const height = r.stages.find((s) => s.label === "Height")!;
    assert.equal(height.dropPct, 0);
    assert.equal(r.heightSensitivity, null);
  });
  it("reported orientation does not redistribute other/nonresponse", () => {
    const r = calc({ min: 25, max: 34, orientation: "straightBi" });
    for (const row of r.rows) assert.ok(row.rates[2] < 1);
  });
  it("joint qualifications/ethnicity are observed and unsupported degree splits reject", () => {
    const r = calc({
      min: 25,
      max: 34,
      education: "level4",
      ethnicity: "Black",
    });
    assert.ok(r.count > 0);
    assert.ok(
      r.rows.every((row) =>
        row.refs.some((ref) => ref.startsWith("observations[")),
      ),
    );
    assert.throws(
      () => calc({ education: "Postgraduate degree" }),
      /qualification/,
    );
    assert.ok(Object.hasOwn(EDUCATION_LABELS, "apprenticeship"));
  });
  it("five relationship choices and no extra availability multiplier", () => {
    assert.equal(Object.keys(RELATIONSHIP_LABELS).length, 5);
    assert.equal(
      calc({ min: 25, max: 29, relationship: "single" }).stages.filter(
        (s) => s.sourceId === "relationships",
      ).length,
      1,
    );
  });
  it("suppressed relationship data are not treated as zero", () => {
    assert.throws(
      () => calc({ min: 90, max: 90, relationship: "divorced" }),
      /unavailable|suppressed|denominator/,
    );
  });
  it("every relaxation matches exact patch in same location", () => {
    const c = {
      ...base,
      geo: "E12000007",
      min: 25,
      max: 34,
      income: 100000,
      heightMin: 180,
      heightMax: 195,
      education: "level4",
      ethnicity: "Black",
      children: "none",
    };
    const r = calculatePool(c);
    for (const t of r.relaxations) {
      const changed = calculatePool({ ...c, ...t.patch });
      close(t.count, changed.count);
      close(t.p, changed.p);
      assert.ok(t.count >= r.count - 1e-6);
    }
  });
  it("height sensitivity is named model comparison, not confidence", () => {
    const r = calc({ heightMin: 182, heightMax: 195 });
    assert.ok(r.heightSensitivity);
    assert.ok(r.heightSensitivity.low <= r.heightSensitivity.high);
    assert.ok(r.notes.some((n) => n.includes("not a confidence interval")));
  });
});
describe("ADR-003 evidence model (audit 2026-11-30)", () => {
  const men = (patch: Partial<Criteria>) =>
    calculatePool({ ...DEFAULT_CRITERIA, ...patch });
  it("golden default scenario on the mid-2025 population", () => {
    const r = men({});
    close(Number(r.count.toFixed(3)), 2701992.609);
    assert.equal((r.p * 100).toFixed(4), "10.0587");
    assert.equal((r.cohortP * 100).toFixed(2), "39.11");
    close(r.cohort, r.stages[1].count);
  });
  it("income never exceeds the HMRC age-table bound for men 18–24 at £30k+", () => {
    const r = men({ min: 18, max: 24, relationship: "any", income: 30000 });
    assert.ok(r.count < 601750, String(r.count));
    assert.ok(r.incomeRange && r.incomeRange.low <= r.count + 1e-6);
    assert.ok(r.count <= r.incomeRange!.high + 1e-6);
    const women = men({ sex: "Females", min: 30, max: 54, relationship: "any", income: 30000 });
    const flat = men({ sex: "Females", min: 45, max: 49, relationship: "any", income: 100000 });
    assert.ok(women.incomeRange!.low > 0);
    assert.ok(flat.incomeRange!.low <= flat.count && flat.count <= flat.incomeRange!.high);
  });
  it("London income uses Table 3.11 and thresholds above £200k fall back visibly", () => {
    const uk = men({ relationship: "any", income: 100000 }).p,
      london = men({ geo: "E12000007", relationship: "any", income: 100000 }).p;
    assert.ok(london > uk * 1.5, `${london} vs ${uk}`);
    assert.ok(
      men({ geo: "E12000007", income: 300000 }).notes.some((n) =>
        n.includes("does not publish regional counts above £200,000"),
      ),
    );
  });
  it("single rate has no cliff at 30 and regions differ", () => {
    const at = (age: number) => men({ min: age, max: age }).cohortP;
    for (let age = 19; age <= 90; age++)
      assert.ok(Math.abs(at(age) - at(age - 1)) < 0.12, `age ${age}`);
    const london = men({ geo: "E12000007", min: 25, max: 34 }).cohortP,
      sw = men({ geo: "E12000009", min: 25, max: 34 }).cohortP;
    assert.ok(london > sw + 0.08, `${london} vs ${sw}`);
  });
  it("household children reconcile: single + partnered = no preference", () => {
    for (const children of ["hhNone", "hhSome"]) {
      const n = (relationship: string) =>
        men({ relationship, children, min: 30, max: 44, geo: "K02000001" }).count;
      close(n("single") + n("partnered"), n("any"));
    }
    const single = men({ children: "hhNone", min: 30, max: 44 }).cohortP /
      men({ min: 30, max: 44 }).cohortP;
    assert.ok(single > 0.85 && single < 0.95, String(single));
    assert.equal(dependenceWarning({ ...DEFAULT_CRITERIA, children: "hhNone" }), null);
  });
  it("rounded Ipsos categories show their residual instead of hiding it", () => {
    const r = men({ relationship: "any", min: 25, max: 34, children: "two" });
    assert.ok(r.notes.some((n) => n.includes("100.13%")));
  });
  it("share links use a v2 fragment and still read v1 query links", () => {
    const c = { ...DEFAULT_CRITERIA, geo: "W92000004", income: 50000, children: "hhSome" };
    assert.deepEqual(readSharedCriteria("https://x.test/" + shareFragment(c)), c);
    const v1 = "https://x.test/?c=" + encodeURIComponent(JSON.stringify({ v: 1, criteria: c }));
    assert.deepEqual(readSharedCriteria(v1), c);
    assert.equal(readSharedCriteria("https://x.test/"), null);
    assert.throws(() => readSharedCriteria("https://x.test/#c=%7Bbroken"), /incomplete/);
    assert.throws(
      () => readSharedCriteria("https://x.test/#c=" + encodeURIComponent('{"v":9,"criteria":{}}')),
      /version/,
    );
  });
  it("funnel marks only the requirements in use", () => {
    const r = men({ income: 50000 });
    assert.deepEqual(
      r.stages.filter((s) => s.active).map((s) => s.sourceId),
      ["population", "population", "relationships", "income"],
    );
  });
  it("relaxations are sorted by the pool they recover", () => {
    const r = men({ income: 50000, education: "level4", bmi: "1" });
    for (let i = 1; i < r.relaxations.length; i++)
      assert.ok(r.relaxations[i - 1].count >= r.relaxations[i].count);
  });
});
describe("children measured household fallback", () => {
  it("no-child rates change by age using published counts", () => {
    const a = calc({ min: 25, max: 34, children: "none" }),
      b = calc({ min: 55, max: 64, children: "none" });
    close(a.p / calc({ min: 25, max: 34 }).p, 341 / 766);
    close(b.p / calc({ min: 55, max: 64 }).p, 667 / 736);
    assert.ok(
      a.notes.some((n) => n.includes("Children who never stay")),
    );
  });
  it("children none/up-to-one/up-to-two are monotonic", () => {
    const counts = ["none", "one", "two", "any"].map(
      (children) => calc({ min: 25, max: 34, children }).count,
    );
    for (let i = 1; i < counts.length; i++)
      assert.ok(counts[i] >= counts[i - 1]);
  });
  it("source links directly to exact PDF page", () => {
    assert.match(
      sourceLibrary.find((s) => s.id === "children")!.url,
      /#page=172$/,
    );
  });
});
describe("runtime validation and units", () => {
  for (const patch of [
    { min: 24.5 },
    { max: Infinity },
    { income: NaN },
    { income: -1 },
    { income: 12345 },
    { heightMin: 200, heightMax: 150 },
    { heightMin: NaN },
    { spread: 0 },
    { geo: "unknown" },
    { sex: "Alien" },
    { orientation: "unknown" },
    { children: "unknown" },
    { ethnicity: ["White", "White"] },
    { correlationAdjustment: true },
  ])
    it(`rejects ${JSON.stringify(patch)}`, () =>
      assert.throws(() => validateCriteria({ ...base, ...patch })));
  it("rejects non-object input", () => {
    for (const x of [null, [], 42, "bad"])
      assert.throws(() => validateCriteria(x));
  });
  it("six feet equals 182.88cm and rounded inches carry", () => {
    close(feetInchesToCm(6, 0), 182.88);
    assert.deepEqual(cmToFeetInches(152.3), { feet: 5, inches: 0 });
    assert.throws(() => feetInchesToCm(5, 12));
    assert.throws(() => feetInchesToCm(5.5, 0));
  });
  it("complete versioned canonical criteria round-trip", () => {
    const c = {
      ...base,
      geo: "W92000004",
      min: 25,
      max: 34,
      income: 50000,
      education: "level3plus",
      ethnicity: "Mixed",
      bmi: "1",
      children: "two",
    };
    const payload = JSON.parse(
      new URLSearchParams(
        "c=" + encodeURIComponent(JSON.stringify({ v: 1, criteria: c })),
      ).get("c")!,
    );
    assert.deepEqual(validateCriteria(payload.criteria), c);
  });
  it("all active sources have traceable metadata and retained fingerprints", () => {
    for (const s of sourceLibrary) {
      assert.ok(
        s.id &&
          s.title &&
          s.tables &&
          s.reference &&
          s.geography &&
          s.explanation,
      );
      assert.match(s.url, /^https:\/\//);
      assert.match(s.sha256!, /^[a-f0-9]{64}$/);
      assert.ok(s.file?.startsWith("/evidence/"));
    }
  });
});
describe("Phase 0 audit hotfixes (ACTION_PLAN_AUDIT_2026-10-19)", () => {
  const men = (patch: Partial<Criteria>) =>
    calculatePool({ ...DEFAULT_CRITERIA, ...patch });
  it("T0.2 divorced 30–34 uses the living-arrangement partition total", () => {
    const r = men({ min: 30, max: 34, relationship: "divorced" });
    assert.equal((r.rows[0].rates[0] * 100).toFixed(6), "0.463332");
    for (const cell of ["2!C75", "5!C16", "5!C30", "5!C44", "5!C58", "5!C72"])
      assert.ok(r.rows[0].refs.includes(cell), cell);
    assert.ok(!r.rows[0].refs.includes("2!C94"), "suppressed widow cell unused");
  });
  it("T0.2 divorced and widowed return results for ages with measured cells", () => {
    for (const sex of ["Males", "Females", "Persons"] as const) {
      assert.ok(
        men({ sex, min: 30, max: 39, relationship: "divorced" }).count > 0,
      );
      assert.ok(
        men({ sex, min: 40, max: 69, relationship: "widowed" }).count > 0,
      );
    }
    assert.ok(men({ min: 70, max: 74, relationship: "divorced" }).count > 0);
  });
  it("T0.2 default 25–39 divorced names the suppressed ages instead of a number", () => {
    // Ages 25–29 have no matching living band and a suppressed widowed cell;
    // ADR-002 forbids filling it, so they stay an explicit unavailable state.
    assert.throws(
      () => men({ relationship: "divorced" }),
      (e: unknown) =>
        e instanceof UnavailableError &&
        /men aged 25–29/.test(e.message) &&
        /men aged 30–74/.test(e.message) &&
        /try another age range or relationship preference/i.test(e.message),
    );
    assert.throws(
      () => men({ sex: "Persons", min: 18, max: 90, relationship: "widowed" }),
      /men aged 18–39 and 75\+; women aged 18–34 and 80\+/,
    );
  });
  it("T0.1 every explorer sex × bracket × status renders rows or a handled unavailable state", () => {
    const brackets = [
      [18, 90],
      [18, 29],
      [25, 39],
      [30, 49],
      [50, 90],
    ];
    let combos = 0;
    for (const sex of ["Males", "Females", "Persons"] as const)
      for (const [min, max] of brackets)
        for (const relationship of Object.keys(RELATIONSHIP_LABELS)) {
          const outcome = exploreRegions({
            ...DEFAULT_CRITERIA,
            sex,
            min,
            max,
            relationship,
          });
          if (outcome.ok) assert.equal(outcome.rows.length, 12);
          else {
            assert.ok(outcome.unavailable, outcome.message);
            assert.match(outcome.message, /unavailable for (men|women) aged \d/);
          }
          if (relationship === "divorced" || relationship === "widowed")
            combos++;
        }
    assert.equal(combos, 30);
    assert.ok(
      exploreRegions({
        ...DEFAULT_CRITERIA,
        min: 30,
        max: 49,
        relationship: "divorced",
      }).ok,
    );
  });
  it("T0.5 income-age warning fires only where the flat rate is ruled out", () => {
    const c = (patch: Partial<Criteria>) => ({
      ...DEFAULT_CRITERIA,
      relationship: "any",
      ...patch,
    });
    assert.match(
      incomeAgeWarning(c({ min: 18, max: 24, income: 30000 }))!,
      /national all-age rate at £30,000\+ is too high for men aged 18–24/,
    );
    assert.equal(
      incomeAgeWarning(c({ min: 45, max: 49, income: 100000 })),
      null,
    );
    // Solving every threshold (not just £30k/£50k/£100k) also rules out £20k+.
    assert.match(
      incomeAgeWarning(c({ min: 18, max: 24, income: 20000 }))!,
      /too high for men aged 18–24/,
    );
    assert.equal(incomeAgeWarning(c({ min: 35, max: 44, income: 50000 })), null);
    assert.match(
      incomeAgeWarning(c({ sex: "Females", min: 25, max: 60, income: 30000 }))!,
      /too low for women aged 30–54/,
    );
    assert.match(
      incomeAgeWarning(c({ min: 60, max: 90, income: 30000 }))!,
      /men aged 65\+/,
    );
    assert.ok(
      men({ min: 18, max: 24, relationship: "any", income: 30000 }).warnings.some(
        (w) => w.includes("too high"),
      ),
    );
  });
  it("T0.4 dependence warning appears exactly when two or more independently combined filters are active", () => {
    const c = (patch: Partial<Criteria>) => ({ ...DEFAULT_CRITERIA, ...patch });
    assert.equal(dependenceWarning(c({})), null);
    assert.equal(
      dependenceWarning(
        c({ relationship: "any", education: "level4", ethnicity: "Black" }),
      ),
      null,
    );
    assert.match(
      dependenceWarning(c({ children: "none" }))!,
      /relationship status and children are known to be related/,
    );
    assert.match(
      dependenceWarning(
        c({ relationship: "any", income: 50000, education: "level4" }),
      )!,
      /income and qualification/,
    );
    assert.match(
      dependenceWarning(c({ orientation: "gay" }))!,
      /orientation and relationship status/,
    );
    assert.ok(
      !/\d×/.test(dependenceWarning(c({ children: "none" }))!),
      "no correction scalar",
    );
    assert.equal(men({}).warnings.length, 0);
    assert.equal(men({ children: "none" }).warnings.length, 1);
  });
  it("T0.6 feet and inches are edited independently and never undershoot 100 cm", () => {
    assert.deepEqual(heightToDraft(182.88), { feet: "6", inches: "0" });
    assert.deepEqual(heightToDraft(null), { feet: "", inches: "" });
    close(draftToHeight({ feet: "6", inches: "" })!, 182.88);
    close(draftToHeight({ feet: "6", inches: "2" })!, 187.96);
    assert.equal(draftToHeight({ feet: "", inches: "5" }), null);
    close(draftToHeight({ feet: "5", inches: "5" })!, 165.1);
    for (const inches of ["", "0", "5", "11.5"]) {
      const v = draftToHeight({ feet: "", inches });
      assert.ok(v === null || v >= 100);
    }
    assert.ok(Number.isNaN(draftToHeight({ feet: "6", inches: "12" })));
    assert.ok(Number.isNaN(draftToHeight({ feet: "5.5", inches: "0" })));
    for (const spread of [3, 15]) assert.ok(validateCriteria({ ...base, spread }));
    for (const spread of [2.9, 15.1])
      assert.throws(() => validateCriteria({ ...base, spread }), /3–15/);
  });
  it("T0.3 height comparison names both spreads", () => {
    const r = calc({ min: 25, max: 25, heightMin: 180, heightMax: 190 });
    assert.deepEqual(
      r.heightSensitivity!.cases.map((h) => h.spread),
      [5, 9],
    );
  });
  const read = (p: string) => readFileSync(p, "utf8");
  const files = {
    page: read("src/app/page.tsx"),
    explorer: read("src/app/explorer/page.tsx"),
    sources: read("src/app/sources/page.tsx"),
    methodology: read("src/app/methodology/page.tsx"),
    shell: read("src/components/SiteShell.tsx"),
    calculator: read("src/lib/calculator.ts"),
    manifest: read("public/evidence/manifest.json"),
    readme: read("README.md"),
  };
  const flat = (s: string) => s.replace(/\s+/g, " ");
  it("T0.3 corrected Appendix A strings are present", () => {
    const present: [keyof typeof files, string][] = [
      ["page", "Changing it can affect results when a height bound is active."],
      ["page", "No filter-removal previews are available for these settings."],
      ["page", "Download started with requirements and sources."],
      ["page", "Minimum income before tax"],
      ["page", "HMRC counts total income for taxpayers"],
      ["page", "Sources and assumptions"],
      ["page", "Source table and coverage"],
      ["page", "do not bound other spreads"],
      ["page", 'min="3" max="15"'],
      ["explorer", "Select a region with a click, Enter or Space."],
      [
        "explorer",
        "English regions and Wales use their own Census 2021 relationship offsets",
      ],
      [
        "explorer",
        "Compare the population and estimated matches across 12 UK regions and nations.",
      ],
      ["explorer", "estimated criteria matches"],
      ["explorer", "of selected-sex adults aged 18+ in this region"],
      ["explorer", "Smaller share of UK criteria matches"],
      ["explorer", "Share of selected-sex local adults aged 18+"],
      [
        "explorer",
        "Regional population baselines come from ONS mid-2025 estimates.",
      ],
      ["explorer", "Adults aged 25–39"],
      [
        "sources",
        "Check what each dataset covers and download the retained source tables.",
      ],
      [
        "sources",
        "This filter does not establish all children ever had, adult children, or children who never stay.",
      ],
      ["methodology", "How the estimate works"],
      [
        "methodology",
        "Qualification and ethnicity use one observed joint Census table.",
      ],
      [
        "methodology",
        "We assume independence between the remaining filters within each modelled stratum",
      ],
      [
        "methodology",
        "The model does not separately identify biological/adopted parenthood or different co-parents.",
      ],
      [
        "methodology",
        "Result notes describe implemented requirements and known evidence limitations.",
      ],
      ["calculator", 'partnered: "Living with a partner"'],
      ["calculator", "for whom they have parental responsibility"],
      ["calculator", "Children who never stay with the respondent"],
      [
        "calculator",
        "HMRC total income before deductions, allowances and Income Tax",
      ],
      [
        "calculator",
        "measured England height means by sex and published age band (ages 18–24 borrow 16–24)",
      ],
      ["calculator", "the estimated counts are summed"],
      ["calculator", "Remaining dependencies are not incorporated in this model"],
      [
        "calculator",
        "This model does not jointly condition income, orientation or relationship status on these characteristics.",
      ],
      ["calculator", "official statistics in development"],
      ["calculator", "the current model uses the Census 16–19 band"],
      ["calculator", "the source populations and periods do not align exactly"],
      ["manifest", "Pinned published evidence"],
      [
        "manifest",
        "England private-household adults aged 16+; valid measurements only",
      ],
      ["manifest", "UK adults aged 16+"],
      [
        "readme",
        "HMRC total income before deductions, allowances and tax, for taxpayers",
      ],
      [
        "readme",
        "The filter does not identify all children living elsewhere or all children ever had",
      ],
      ["readme", "explicit unavailable state"],
      ["readme", "input-validated calculation engine with regression tests"],
      ["readme", "stratum calculations, source references"],
      [
        "readme",
        "prints the PDF fingerprint and relevant question/count text for manual verification",
      ],
      ["readme", "tailscale serve --bg 3000"],
      ["readme", "ages 18–24 use 16–24"],
    ];
    for (const [file, text] of present)
      assert.ok(flat(files[file]).includes(text), `${file}: ${text}`);
    assert.ok(
      sourceLibrary.some((s) => s.geography.includes("private-household")),
    );
  });
  it("T0.3 FALSE Appendix A strings are gone", () => {
    const absent: [keyof typeof files, string][] = [
      ["page", "Changing it changes the estimate."],
      ["page", "No active requirement to loosen."],
      ["explorer", "Click or focus"],
      ["explorer", "unavailable in official publications"],
      ["explorer", "Core dating age"],
      ["methodology", "Where a published table measures two requirements together"],
      ["methodology", "Published facts."],
      ["calculator", "Married or living with partner"],
      ["readme", "verifies the original Ipsos PDF"],
      ["readme", "ages18–24"],
    ];
    for (const [file, text] of absent)
      assert.ok(!flat(files[file]).includes(text), `${file}: ${text}`);
  });
  it("T0.7 no committed preview hostname, PDF outside public/, evidence bytes pinned", () => {
    assert.ok(!/ts\.net/i.test(files.shell));
    assert.match(files.shell, /process\.env\.NEXT_PUBLIC_PRIVATE_PREVIEW_URL/);
    assert.ok(!existsSync("public/evidence/sources/ipsos-parenthood-2025.pdf"));
    assert.match(read(".gitattributes"), /^public\/evidence\/\*\* -text$/m);
  });
  it("T0.8 map fill is quantitative only; selection is an outline", () => {
    assert.ok(!files.explorer.includes("isSelected ? 0.95"));
    assert.match(files.explorer, /fillOpacity: 0\.25 \+ ratio \* 0\.65/);
    assert.ok(
      !/selected \.map-path \{[^}]*fill-opacity/.test(
        read("src/app/globals.css"),
      ),
    );
  });
});
