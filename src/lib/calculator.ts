import rawEvidence from "../../public/evidence/evidence.json";
import rawPopulation from "../../public/evidence/population-mid2025.json";
import rawFilters from "../../public/evidence/filters.json";
import rawDerived from "../../public/evidence/derived.json";
import childrenEvidence from "../../public/evidence/children-ipsos-2025.json";
import manifest from "../../public/evidence/manifest.json";

export type Sex = "Males" | "Females" | "Persons";
type OneSex = Exclude<Sex, "Persons">;
export interface Criteria {
  geo: string;
  sex: Sex;
  min: number;
  max: number;
  relationship: string;
  income: number;
  orientation: string;
  bmi: string;
  education: string;
  ethnicity: string;
  heightMin: number | null;
  heightMax: number | null;
  spread: number;
  children: string;
}
export interface Source {
  id: string;
  title: string;
  url: string;
  file?: string;
  tables: string;
  reference: string;
  geography: string;
  sha256?: string;
  apiURL?: string;
  explanation: string;
}
type SourceRecord = Omit<Source, "explanation">;
interface Population {
  name: string;
  Males: number[];
  Females: number[];
  Persons: number[];
  sourceRows: Record<Sex, string>;
}
interface Relationship {
  mode: string;
  sex: Sex;
  age: string;
  category: string;
  count: number | string | null;
  cv: string;
  cell: string;
}
interface Evidence {
  relationships: Relationship[];
}
interface JointRow {
  country: string;
  sex: Sex;
  min: number;
  max: number;
  education: string;
  ethnicity: string;
  count: number;
  ref: string;
}
interface Health {
  min: number;
  max: number;
  mean: number;
  heightCell: string;
  bmi: (number | null)[];
  bmiCells: string[];
}
interface OrientationBand {
  min: number;
  max: number;
  categories: Record<string, { rate: number | null; cell: string; cv: string }>;
}
interface Filters {
  income: Record<
    string,
    { low: number; high: number | null; taxpayers: number; cell: string }[]
  >;
  health: Record<string, Health[]>;
  jointCensus: JointRow[];
  orientationByAgeSex: Record<string, OrientationBand[]>;
}
interface Derived {
  incomeAgeBounds: Record<
    OneSex,
    { label: string; min: number; max: number; bounds: Record<string, [number, number]> }[]
  >;
  incomeRegional: Record<
    string,
    Record<OneSex, { lows: number[]; taxpayers: (number | null)[]; cells: string[]; adults18plus: number; topLow: number }>
  >;
  singleNational: Record<OneSex, { rates: number[] }>;
  singleRegional: Record<string, Record<OneSex, number[]>>;
  householdChildren: Record<
    string,
    Record<OneSex, Record<string, { single: [number, number]; couple: [number, number] }>>
  >;
}
const evidence = rawEvidence as unknown as Evidence;
const population = (rawPopulation as unknown as { population: Record<string, Population> })
  .population;
const filters = rawFilters as unknown as Filters;
const derived = rawDerived as unknown as Derived;
export const POPULATION_EDITION = "mid-2025";
// Set at build time by next.config.mjs; names the evidence behind a result.
export const EVIDENCE_VERSION =
  process.env.NEXT_PUBLIC_EVIDENCE_VERSION ?? `manifest ${manifest.checked}`;
export const SEX_LABELS = {
  Males: "Men",
  Females: "Women",
  Persons: "Men and women",
};
export const RELATIONSHIP_LABELS = {
  any: "No preference",
  partnered: "Living with a partner",
  single: "Single",
  divorced: "Divorced",
  widowed: "Widowed",
};
export const ORIENTATION_LABELS = {
  any: "No preference",
  straight: "Straight",
  gay: "Gay or lesbian",
  bi: "Bisexual",
  straightBi: "Straight or bisexual",
  gayBi: "Gay, lesbian or bisexual",
};
export const BMI_LABELS = {
  any: "No preference",
  "0": "Underweight (BMI below 18.5)",
  "1": "Healthy weight (BMI 18.5–24.9)",
  "2": "Overweight (BMI 25–29.9)",
  "3": "Obese (BMI 30+)",
};
export const EDUCATION_LABELS = {
  any: "No preference",
  none: "No formal qualifications",
  level1plus: "GCSEs / Level 1 or higher",
  level2plus: "5+ GCSE passes / Level 2 or higher",
  level3plus: "A-levels / Level 3 or higher",
  level4: "HNC/HND, degree or postgraduate",
  apprenticeship: "Apprenticeship as highest qualification",
  other: "Other / unknown qualification level",
};
export const ETHNICITY_LABELS = {
  any: "No preference",
  White: "White",
  Asian: "Asian",
  Black: "Black",
  Mixed: "Mixed",
  Other: "Other ethnic group",
};
// The Ipsos options keep their v1 meaning; the hh* options are the Census
// household measure (decision D1), measured jointly with living arrangement.
export const CHILDREN_LABELS = {
  any: "No preference",
  none: "No under-18 children staying with them, for whom they have parental responsibility",
  one: "Up to 1 under-18 child staying with them, for whom they have parental responsibility",
  two: "Up to 2 under-18 children staying with them, for whom they have parental responsibility",
  threePlus:
    "3 or more under-18 children staying with them, for whom they have parental responsibility",
  hhNone: "No dependent children living in their household (Census 2021)",
  hhSome: "Dependent children living in their household (Census 2021)",
};
const householdChildren = (c: Criteria) => c.children.startsWith("hh");
export const childrenStatus = {
  available: true,
  label: "Children",
  explanation:
    "Ipsos counts children aged 17 or under living permanently or temporarily with an adult who has parental responsibility. Published age rates are used for both sexes because joint age-and-sex rates are unavailable; ages 18–24 use the 16–24 band. Children who never stay with the respondent, grown-up children and different co-parents are outside this measure. The question does not distinguish biological and adopted children.",
};
export const householdChildrenExplanation =
  "Census 2021 counts dependent children living in the same household: aged 0–15, or 16–18 in full-time education and living with a parent. It is measured together with living arrangement, sex, age and region, so “Single” and “Living with a partner” use their own rates. For ages 18–24 the dependent child may be the person themselves or a sibling. Rates are from 2021; Scotland and Northern Ireland use England and Wales.";
export const INCOME_OPTIONS = [
  0, 20000, 30000, 40000, 50000, 70000, 75000, 100000, 150000, 200000, 300000,
  500000, 1000000,
];
export const DEFAULT_CRITERIA: Criteria = {
  geo: "K02000001",
  sex: "Males",
  min: 25,
  max: 39,
  relationship: "single",
  income: 0,
  orientation: "any",
  bmi: "any",
  education: "any",
  ethnicity: "any",
  heightMin: null,
  heightMax: null,
  spread: 7,
  children: "any",
};
export const geographies = Object.entries(population)
  .filter(([code]) => code !== "K03000001")
  .map(([code, p]) => ({ code, name: p.name }));
const regions = geographies.filter(
  (g) =>
    g.code.startsWith("E12") ||
    ["W92000004", "S92000003", "N92000002"].includes(g.code),
);
const descriptions: Record<string, string> = {
  population:
    "We start with all adults of your selected sex in your chosen location, then keep your chosen ages. Counts are the ONS mid-2025 estimates. The final age option includes everyone aged 90 and over.",
  populationPrior:
    "The original mid-2024 edition is retained so earlier results can be reproduced. It is no longer used in calculations.",
  relationships:
    "Single means not living with a partner; some people may be dating someone who lives elsewhere. Partnered means a married/civil-partnered or cohabiting couple sharing a home. Single and partnered rates follow the 2021 Census single-year age curve, adjusted so every published 2025 LFS age band is reproduced exactly; English regions and Wales add their 2021 Census offset, rebenchmarked so England and Wales still match the LFS at each age. Scotland and Northern Ireland use England-and-Wales rates as a proxy. Divorced and widowed describe legal marriage status and may include people now living with a new partner; they use the published LFS age bands. For ages 30–69 their denominator is the matching living-arrangement total, so suppressed legal-status cells are never filled in; other ages need every legal-status cell for that band.",
  relationshipShape:
    "Census 2021 single-year counts give the shape of the age curve, so there is no artificial jump between published LFS bands such as 29 to 30. The LFS 2025 bands still set the level.",
  relationshipRegional:
    "Census 2021 regional age-band shares give each English region and Wales its offset from the England-and-Wales rate. The census band 16–24 is used for ages 18–24.",
  income:
    "HMRC total income before deductions, allowances and Income Tax, including pensions and investments. Taxpayer counts are divided by resident adult population estimates; the source populations and periods do not align exactly. The national rate is first held inside the range HMRC's published age tables allow for each age band (Tables 3.2 and 3.3), then scaled by the region's own rate from Table 3.11. Table 3.11 stops at £200,000+ for regions, so higher thresholds use the national rate. A threshold within a source band uses linear interpolation; this remains an approximation.",
  health:
    "Height uses measured England height means by sex and published age band (ages 18–24 borrow 16–24), plus a normal curve and your assumed spread. The spread is not an NHS statistic. BMI uses measured category shares by sex and age band. HSE covers adults in private households, and valid measurements are projected to the selected population. England survey rates are a proxy elsewhere; BMI does not describe appearance.",
  orientation:
    "We use reported sexual identity by age and sex. APS orientation figures are official statistics in development, and selected unreliable cells are flagged. Other identities and unanswered questions are not assigned to any group. Identity does not establish attraction to a particular person. The 16–24 band is used for ages 18–24.",
  education:
    "Census counts combine age, sex, qualification and ethnicity. HNC/HND, degrees and postgraduate qualifications share one category. Apprenticeships and unknown-level qualifications stay separate. For ages 18–19, the current model uses the Census 16–19 band. English regions use England rates; Scotland and Northern Ireland use an England-and-Wales proxy.",
  ethnicity:
    "This step uses ethnicity within the selected qualification, age and sex group, preserving the measured overlap between those preferences. These are 2021 Census counts; ages 18–19 use the Census 16–19 band. English regions use England rates; Scotland and Northern Ireland use an England-and-Wales proxy.",
  children: childrenStatus.explanation,
  householdChildren: householdChildrenExplanation,
};
type ManifestSource = SourceRecord & { id: string };
const manifestSources = manifest.sources as ManifestSource[];
export const sourceLibrary: Source[] = [
  ...manifestSources,
  {
    ...manifestSources.find((s) => s.id === "ethnicity")!,
    id: "education",
    title: "Qualifications within the joint Census table",
  },
].map((s) => ({
  ...s,
  file: s.file ? `/evidence/${s.file}` : undefined,
  explanation: descriptions[s.id],
}));
export interface Stage {
  label: string;
  sourceId: string;
  count: number;
  remainingPct: number;
  dropPct: number;
  active: boolean;
}
export interface Calculation {
  state: Criteria;
  count: number;
  base: number;
  cohort: number;
  p: number;
  cohortP: number;
  oneIn: number | null;
  stages: Stage[];
  notes: string[];
  warnings: string[];
  incomeRange: { low: number; high: number } | null;
  rows: {
    geo: string;
    sex: string;
    age: number | string;
    population: number;
    estimated: number;
    rates: number[];
    refs: string[];
  }[];
  heightSensitivity: {
    low: number;
    high: number;
    cases: { spread: number; count: number }[];
  } | null;
  relaxations: {
    label: string;
    patch: Partial<Criteria>;
    count: number;
    p: number;
  }[];
}
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
// Rates depend on a handful of keys, so each lookup is computed once per key.
function memo<T>(fn: (...args: (string | number)[]) => T) {
  const cache = new Map<string, T>();
  return (...args: (string | number)[]) => {
    const key = args.join("|");
    if (!cache.has(key)) cache.set(key, fn(...args));
    return cache.get(key)!;
  };
}
const enumCheck = (
  key: string,
  value: unknown,
  labels: Record<string, string>,
) => {
  if (typeof value !== "string" || !Object.hasOwn(labels, value))
    throw Error(`Choose a supported ${key}.`);
};
export function validateCriteria(input: unknown): Criteria {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw Error("Invalid saved criteria.");
  const incoming = input as Record<string, unknown>;
  if (Object.keys(incoming).some((k) => !Object.hasOwn(DEFAULT_CRITERIA, k)))
    throw Error("Saved criteria contain unsupported fields.");
  const c = { ...DEFAULT_CRITERIA, ...incoming } as Criteria;
  if (typeof c.geo !== "string" || !Object.hasOwn(population, c.geo))
    throw Error("Choose a supported location.");
  enumCheck("target group", c.sex, SEX_LABELS);
  enumCheck("relationship status", c.relationship, RELATIONSHIP_LABELS);
  enumCheck("orientation", c.orientation, ORIENTATION_LABELS);
  enumCheck("BMI category", c.bmi, BMI_LABELS);
  enumCheck("qualification", c.education, EDUCATION_LABELS);
  enumCheck("ethnic group", c.ethnicity, ETHNICITY_LABELS);
  enumCheck("children preference", c.children, CHILDREN_LABELS);
  if (!childrenStatus.available && c.children !== "any")
    throw Error(
      "The children preference cannot be calculated from verified data yet.",
    );
  if (
    !Number.isInteger(c.min) ||
    !Number.isInteger(c.max) ||
    c.min < 18 ||
    c.max > 90 ||
    c.min > c.max
  )
    throw Error(
      "Use whole ages 18–90 in ascending order. 90 includes everyone aged 90+.",
    );
  if (!INCOME_OPTIONS.includes(c.income))
    throw Error("Choose a supported income threshold.");
  for (const [name, v] of [
    ["Minimum height", c.heightMin],
    ["Maximum height", c.heightMax],
  ] as const) {
    if (v !== null && (!Number.isFinite(v) || v < 100 || v > 230))
      throw Error(`${name} must be 100–230 cm, or blank.`);
  }
  if (
    c.heightMin !== null &&
    c.heightMax !== null &&
    c.heightMin >= c.heightMax
  )
    throw Error("Minimum height must be below maximum height.");
  if (!Number.isFinite(c.spread) || c.spread < 3 || c.spread > 15)
    throw Error("Assumed height spread must be 3–15 cm.");
  return c;
}
export function cmToFeetInches(cm: number) {
  if (!Number.isFinite(cm) || cm < 0) throw Error("Invalid height.");
  const inches = Math.round(cm / 2.54);
  return { feet: Math.floor(inches / 12), inches: inches % 12 };
}
export function feetInchesToCm(feet: number, inches: number) {
  if (
    !Number.isInteger(feet) ||
    feet < 0 ||
    !Number.isFinite(inches) ||
    inches < 0 ||
    inches >= 12
  )
    throw Error(
      "Use whole feet and inches from 0 up to, but not including, 12.",
    );
  return (feet * 12 + inches) * 2.54;
}
export interface FeetInchesDraft {
  feet: string;
  inches: string;
}
export function heightToDraft(cm: number | null): FeetInchesDraft {
  if (cm === null || !Number.isFinite(cm)) return { feet: "", inches: "" };
  const inches = Math.round((cm / 2.54) * 100) / 100;
  return {
    feet: String(Math.floor(inches / 12)),
    inches: String(Number((inches % 12).toFixed(2))),
  };
}
// Feet and inches are edited independently. A blank feet box means no bound
// yet, so typing inches first never produces a sub-100 cm value; blank inches
// count as 0. NaN marks genuinely invalid entries for validation.
export function draftToHeight(draft: FeetInchesDraft): number | null {
  const feet = draft.feet.trim(),
    inches = draft.inches.trim();
  if (feet === "") return null;
  const f = Number(feet),
    i = inches === "" ? 0 : Number(inches);
  if (!Number.isInteger(f) || f < 0 || !Number.isFinite(i) || i < 0 || i >= 12)
    return NaN;
  return (f * 12 + i) * 2.54;
}
export function normalCDF(x: number) {
  const z = Math.abs(x) / Math.SQRT2,
    t = 1 / (1 + 0.3275911 * z);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-z * z);
  return (1 + (x < 0 ? -erf : erf)) / 2;
}
function bandIncludes(band: string, age: number) {
  const ns = band.match(/\d+/g)?.map(Number);
  return Boolean(ns && age >= ns[0] && (ns.length === 1 || age <= ns[1]));
}
const measured = (rows: Relationship[]) =>
  rows.length > 0 &&
  rows.every((r) => typeof r.count === "number" && Number.isFinite(r.count));
const relationshipBand = memo((sex, mode, age) =>
  evidence.relationships.filter(
    (r) => r.sex === sex && r.mode === mode && bandIncludes(r.age, age as number),
  ),
);
// Legal status keeps the published LFS bands. Returns null when a required
// ONS cell is suppressed: suppressed cells are never treated as zero or filled
// in (ADR-002).
const legalStatusRate = memo((relationship, sex, age) => {
  const all = relationshipBand(sex, "marital", age);
  const selected = all.filter(
    (r) => r.category === (relationship === "divorced" ? "Divorced" : "Widowed"),
  );
  // Interim T0.2: a living-arrangement band with the same sex and ages
  // (30–34 … 65–69) partitions the same LFS population, so its published total
  // is an exact denominator and no suppressed legal-status cell needs filling.
  const partition = evidence.relationships.filter(
    (r) => r.sex === sex && r.mode === "living" && r.age === all[0]?.age,
  );
  const denominator = measured(partition) ? partition : all;
  if (!measured(selected) || !measured(denominator)) return null;
  const total = sum(denominator.map((r) => r.count as number));
  if (total <= 0) return null;
  return {
    rate: sum(selected.map((r) => r.count as number)) / total,
    refs: [...new Set([...selected, ...denominator].map((r) => r.cell))],
    unreliable: selected.some((r) => r.cv === "d"),
  };
});
// Single/partnered: Census single-year shape benchmarked to the LFS bands,
// with regional Census offsets (ADR-003, T2.1/T2.2).
const livingRate = memo((relationship, geo, sex, age) => {
  const rates =
    derived.singleRegional[geo as string]?.[sex as OneSex] ??
    derived.singleNational[sex as OneSex].rates;
  const single = rates[(age as number) - 18];
  const band = relationshipBand(sex, "living", age);
  return {
    rate: relationship === "single" ? single : 1 - single,
    refs: [
      ...band.map((r) => r.cell),
      "census-living-single-year.json",
      ...(derived.singleRegional[geo as string] ? ["census-living-regional.json"] : []),
    ],
    unreliable: band.some((r) => r.cv === "d"),
  };
});
function relationshipRate(c: Criteria, geo: string, sex: Sex, age: number) {
  if (c.relationship === "any") return { rate: 1, refs: [], unreliable: false };
  if (c.relationship === "single" || c.relationship === "partnered")
    return livingRate(c.relationship, geo, sex, age);
  return legalStatusRate(c.relationship, sex, age);
}
const ageRanges = (ages: number[]) => {
  const ranges: string[] = [];
  for (let i = 0; i < ages.length; ) {
    let j = i;
    while (j + 1 < ages.length && ages[j + 1] === ages[j] + 1) j++;
    const [a, b] = [ages[i], ages[j]];
    ranges.push(
      a === b ? (a === 90 ? "90+" : String(a)) : b === 90 ? `${a}+` : `${a}–${b}`,
    );
    i = j + 1;
  }
  return ranges.length > 1
    ? ranges.slice(0, -1).join(", ") + " and " + ranges.at(-1)
    : (ranges[0] ?? "");
};
const sexWord = (sex: Sex) => SEX_LABELS[sex].toLowerCase();
const sexesOf = (sex: Sex): OneSex[] =>
  sex === "Persons" ? ["Males", "Females"] : [sex];
export class UnavailableError extends Error {
  gaps: { sex: Sex; ages: string }[];
  constructor(message: string, gaps: { sex: Sex; ages: string }[]) {
    super(message);
    this.name = "UnavailableError";
    this.gaps = gaps;
  }
}
// Ages in the selected range whose relationship rate needs a suppressed ONS
// cell, plus the ages 18–90 where that status can be calculated.
export function relationshipGaps(c: Criteria) {
  if (c.relationship !== "divorced" && c.relationship !== "widowed") return [];
  return sexesOf(c.sex).flatMap((sex) => {
    const missing: number[] = [],
      available: number[] = [];
    for (let age = 18; age <= 90; age++)
      (legalStatusRate(c.relationship, sex, age) ? available : missing).push(age);
    const selected = missing.filter((a) => a >= c.min && a <= c.max);
    return selected.length
      ? [{ sex, ages: ageRanges(selected), available: ageRanges(available) }]
      : [];
  });
}
function assertRelationshipAvailable(c: Criteria) {
  const gaps = relationshipGaps(c);
  if (!gaps.length) return;
  const status =
    RELATIONSHIP_LABELS[c.relationship as keyof typeof RELATIONSHIP_LABELS];
  const who = gaps.map((g) => `${sexWord(g.sex)} aged ${g.ages}`).join("; ");
  const where = gaps
    .filter((g) => g.available)
    .map((g) => `${sexWord(g.sex)} aged ${g.available}`)
    .join("; ");
  throw new UnavailableError(
    `${status} is unavailable for ${who}: this combination currently needs suppressed ONS source cells. Try another age range or relationship preference.` +
      (where ? ` ${status} can be calculated for ${where}.` : ""),
    gaps.map(({ sex, ages }) => ({ sex, ages })),
  );
}
// Share of all adults 18+ of one sex at or above a threshold, from bracket
// counts; a threshold inside a bracket interpolates linearly.
function shareAbove(
  lows: number[],
  counts: (number | null)[],
  threshold: number,
  adults: number,
) {
  let count = 0;
  for (let j = 0; j < lows.length; j++) {
    const high = lows[j + 1] ?? null;
    if (threshold <= lows[j]) count += counts[j] ?? 0;
    else if (high !== null && threshold < high)
      count += ((counts[j] ?? 0) * (high - threshold)) / (high - lows[j]);
  }
  return count / adults;
}
const nationalIncomeRate = memo((sex, threshold) => {
  const rows = filters.income[sex];
  return {
    rate: shareAbove(
      rows.map((b) => b.low),
      rows.map((b) => b.taxpayers),
      threshold as number,
      sum(population.K02000001[sex as OneSex].slice(18)),
    ),
    refs: rows
      .filter((b) => b.high === null || (threshold as number) < b.high)
      .map((b) => b.cell),
  };
});
const incomeGeo = (geo: string) =>
  derived.incomeRegional[geo] ? geo : "K02000001";
// Ratio of the region's Table 3.11 rate to the UK row of the same table.
const regionalIncomeRatio = memo((geo, sex, threshold) => {
  const row = derived.incomeRegional[incomeGeo(geo as string)][sex as OneSex];
  const uk = derived.incomeRegional.K02000001[sex as OneSex];
  if (geo === "K02000001" || (threshold as number) > row.topLow)
    return { ratio: 1, fallback: geo !== "K02000001", refs: [] };
  const share = (r: typeof row) =>
    shareAbove(r.lows, r.taxpayers, threshold as number, r.adults18plus);
  return {
    ratio: share(row) / share(uk),
    fallback: false,
    refs: row.cells.filter((_, j) => (threshold as number) < (row.lows[j + 1] ?? Infinity)),
  };
});
// D2: the national rate is held inside the identified range from HMRC's age
// tables (observed-only LP bounds), then scaled by the regional ratio.
const incomeRate = memo((geo, sex, age, threshold) => {
  const national = nationalIncomeRate(sex, threshold);
  const band = derived.incomeAgeBounds[sex as OneSex].find(
    (b) => (age as number) >= b.min && (age as number) <= b.max,
  )!;
  const [lo, hi] = band.bounds[String(threshold)];
  const regional = regionalIncomeRatio(geo, sex, threshold);
  const cap = (v: number) => Math.min(1, v * regional.ratio);
  const adjusted = Math.min(hi, Math.max(lo, national.rate));
  return {
    rate: cap(adjusted),
    low: cap(lo),
    high: cap(hi),
    clamped:
      national.rate > hi ? ("over" as const) : national.rate < lo ? ("under" as const) : null,
    fallback: regional.fallback,
    refs: [...national.refs, `Table_3_2 ${band.label}`, ...regional.refs],
  };
});
const educationGroups: Record<string, string[]> = {
  any: [
    "none",
    "level1",
    "level2",
    "apprenticeship",
    "level3",
    "level4",
    "other",
  ],
  none: ["none"],
  level1plus: ["level1", "level2", "level3", "level4"],
  level2plus: ["level2", "level3", "level4"],
  level3plus: ["level3", "level4"],
  level4: ["level4"],
  apprenticeship: ["apprenticeship"],
  other: ["other"],
};
const jointCountries = (geo: string) =>
  geo === "W92000004"
    ? "W92000004"
    : geo === "E92000001" || geo.startsWith("E12")
      ? "E92000001"
      : "E92000001,W92000004";
const jointRows = memo((countries, sex, age) =>
  filters.jointCensus.filter(
    (r) =>
      r.sex === sex &&
      (age as number) >= r.min &&
      (age as number) <= r.max &&
      String(countries).split(",").includes(r.country),
  ),
);
const jointRates = memo((countries, sex, age, education, ethnicity) => {
  const all = jointRows(countries, sex, age);
  const qualified = all.filter((r) =>
    educationGroups[education].includes(r.education),
  );
  const matching = qualified.filter(
    (r) => ethnicity === "any" || r.ethnicity === ethnicity,
  );
  const total = sum(all.map((r) => r.count)),
    q = sum(qualified.map((r) => r.count));
  if (!total) throw Error("Joint Census denominator unavailable.");
  return {
    qualification: q / total,
    ethnicity: q ? sum(matching.map((r) => r.count)) / q : 0,
    refs: matching.map((r) => r.ref),
  };
});
const orientationRate = memo((orientation, sex, age) => {
  if (orientation === "any") return { rate: 1, refs: [], unreliable: false };
  const band = filters.orientationByAgeSex[sex].find(
    (b) => (age as number) >= b.min && (age as number) <= b.max,
  );
  const keys =
    orientation === "straightBi"
      ? ["straight", "bi"]
      : orientation === "gayBi"
        ? ["gay", "bi"]
        : [String(orientation)];
  const values = keys.map((k) => band?.categories[k]);
  if (values.some((v) => !v || v.rate === null))
    throw Error("ONS orientation cells unavailable.");
  return {
    rate: sum(values.map((v) => v!.rate!)),
    refs: values.map((v) => v!.cell),
    unreliable: values.some((v) => v!.cv === "d"),
  };
});
const healthBand = memo((sex, age) =>
  filters.health[sex].find((r) => (age as number) >= r.min && (age as number) <= r.max),
);
function populationLocations(geo: string) {
  if (geo === "K02000001") return regions.map((r) => r.code);
  if (geo === "K04000001")
    return regions
      .filter((r) => r.code.startsWith("E12") || r.code === "W92000004")
      .map((r) => r.code);
  return [geo];
}
const IPSOS_BANDS = ["16-24", "25-34", "35-44", "45-54", "55-64", "65-74", "75+"];
const ipsosBand = (age: number) =>
  age <= 24 ? 0 : age <= 74 ? Math.floor((age - 25) / 10) + 1 : 6;
const ipsosRate = memo((children, age) => {
  const q = childrenEvidence.tables.QD6;
  const column = q.columns.indexOf(IPSOS_BANDS[ipsosBand(age as number)]),
    counts = q.weightedCounts;
  const count =
    children === "none"
      ? counts.none[column]
      : children === "one"
        ? counts.none[column] + counts.one[column]
        : children === "two"
          ? counts.none[column] + counts.one[column] + counts.two[column]
          : counts.three[column] + counts.fourPlus[column];
  return count / q.weightedBase[column];
});
// Ipsos publishes rounded weighted counts, so complementary options can sum to
// slightly more or less than the base. The residual is shown, never spread.
export function ipsosResidual(c: Criteria) {
  if (!["two", "threePlus"].includes(c.children)) return null;
  const q = childrenEvidence.tables.QD6,
    counts = q.weightedCounts;
  let worst: { band: string; pct: number } | null = null;
  for (let b = ipsosBand(c.min); b <= ipsosBand(c.max); b++) {
    const i = q.columns.indexOf(IPSOS_BANDS[b]);
    const total =
      counts.none[i] + counts.one[i] + counts.two[i] + counts.three[i] + counts.fourPlus[i];
    const pct = (total / q.weightedBase[i] - 1) * 100;
    if (Math.abs(pct) >= 0.005 && (!worst || Math.abs(pct) > Math.abs(worst.pct)))
      worst = { band: IPSOS_BANDS[b].replace("-", "–"), pct };
  }
  return worst;
}
const CENSUS_CHILD_BANDS = ["18-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49",
  "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80-84", "85+"];
const householdRate = memo((children, relationship, geo, sex, age) => {
  const area = derived.householdChildren[geo as string] ? geo : "K04000001";
  const a = age as number;
  const band = CENSUS_CHILD_BANDS[a <= 19 ? 0 : Math.min(14, Math.floor((a - 20) / 5) + 1)];
  const cell = derived.householdChildren[area as string][sex as OneSex][band];
  const share = (pair: [number, number]) =>
    (children === "hhNone" ? pair[0] : pair[1]) / (pair[0] + pair[1]);
  // Other statuses mix the single and couple rates with the model's own single
  // share, so Single + Partnered always reconciles to No preference.
  const single = livingRate("single", geo, sex, age).rate;
  return {
    rate:
      relationship === "single"
        ? share(cell.single)
        : relationship === "partnered"
          ? share(cell.couple)
          : single * share(cell.single) + (1 - single) * share(cell.couple),
    ref: `census-children-living.json ${area} ${band}`,
  };
});
function childrenRate(c: Criteria, geo: string, sex: OneSex, age: number) {
  if (c.children === "any") return { rate: 1, refs: [] };
  if (householdChildren(c)) {
    const r = householdRate(c.children, c.relationship, geo, sex, age);
    return { rate: r.rate, refs: [r.ref] };
  }
  return { rate: ipsosRate(c.children, age), refs: ["Ipsos QD6/Table636/page172"] };
}
// Income ages where HMRC's published age tables rule out the national rate, so
// the estimate uses the nearest value they allow.
export function incomeAgeWarning(c: Criteria): string | null {
  if (c.income === 0) return null;
  const parts: string[] = [];
  for (const direction of ["over", "under"] as const) {
    const who: string[] = [];
    for (const sex of sexesOf(c.sex)) {
      const ages: number[] = [];
      for (let a = c.min; a <= c.max; a++)
        if (incomeRate("K02000001", sex, a, c.income).clamped === direction) ages.push(a);
      if (ages.length) who.push(`${sexWord(sex)} aged ${ageRanges(ages)}`);
    }
    if (who.length)
      parts.push(
        `${direction === "over" ? "too high" : "too low"} for ${who.join(" and ")}`,
      );
  }
  if (!parts.length) return null;
  return `HMRC's age tables show the national all-age rate at £${c.income.toLocaleString("en-GB")}+ is ${parts.join(", and ")}. Those ages use the nearest rate the tables allow, so treat the income range below as the evidence.`;
}
// Filters combined without a measured joint distribution. Qualification and
// ethnicity share one observed joint table, and so do relationship status and
// the Census household-children measure. No correction scalar is applied.
export function dependenceWarning(c: Criteria): string | null {
  const height = c.heightMin !== null || c.heightMax !== null;
  const jointChildren =
    householdChildren(c) && ["any", "single", "partnered"].includes(c.relationship);
  const groups = [
    [
      jointChildren && c.relationship !== "any"
        ? "relationship status with household children"
        : "relationship status",
      c.relationship !== "any",
    ],
    ["income", c.income > 0],
    ["orientation", c.orientation !== "any"],
    ["height", height],
    ["BMI", c.bmi !== "any"],
    ["qualification and ethnicity", c.education !== "any" || c.ethnicity !== "any"],
    ["children", c.children !== "any" && !(jointChildren && c.relationship !== "any")],
  ] as const;
  const active = groups.filter(([, on]) => on).map(([label]) => label);
  if (active.length < 2) return null;
  const known = [
    c.relationship !== "any" && c.children !== "any" && !jointChildren &&
      "relationship status and children",
    c.income > 0 && c.education !== "any" && "income and qualification",
    c.income > 0 && c.bmi !== "any" && "income and BMI",
    c.income > 0 && height && "income and height",
    c.orientation !== "any" && c.relationship !== "any" && "orientation and relationship status",
  ].filter(Boolean);
  const list = active.slice(0, -1).join(", ") + " and " + active.at(-1);
  return (
    `These requirements are combined as if independent within each age-and-sex group: ${list}. Their joint distribution is not measured in these sources` +
    (known.length ? ` (${known.join("; ")} are known to be related)` : "") +
    ", so the true number could be noticeably higher or lower. Several rates are also wider-area, all-age or other proxies; see the notes below. No correction is applied."
  );
}
const STAGES: [string, string][] = [
  ["Starting adult population", "population"],
  ["Age range", "population"],
  ["Relationship status", "relationships"],
  ["Income", "income"],
  ["Orientation", "orientation"],
  ["Height", "health"],
  ["Weight category (BMI)", "health"],
  ["Qualifications", "education"],
  ["Ethnic group", "ethnicity"],
  ["Children", "children"],
];
function compute(c: Criteria, detail = true): Calculation {
  const sexes = sexesOf(c.sex);
  assertRelationshipAvailable(c);
  const locations = populationLocations(c.geo);
  const base = sum(
    locations.flatMap((geo) =>
      sexes.map((sex) => sum(population[geo][sex].slice(18))),
    ),
  );
  const activeHeight = c.heightMin !== null || c.heightMax !== null;
  const active = [
    true,
    c.min > 18 || c.max < 90,
    c.relationship !== "any",
    c.income > 0,
    c.orientation !== "any",
    activeHeight,
    c.bmi !== "any",
    c.education !== "any",
    c.ethnicity !== "any",
    c.children !== "any",
  ];
  const stages: Stage[] = STAGES.map(([label, sourceId], i) => ({
    label:
      sourceId === "children" && c.children !== "any"
        ? householdChildren(c)
          ? "Dependent children in household (Census 2021)"
          : "Under-18 children staying with them (parental responsibility)"
        : label,
    sourceId: sourceId === "children" && householdChildren(c) ? "householdChildren" : sourceId,
    count: 0,
    remainingPct: 0,
    dropPct: 0,
    active: active[i],
  }));
  stages[0].count = base;
  const rows: Calculation["rows"] = [];
  let unreliable = false,
    incomeFallback = false,
    low = 0,
    high = 0;
  for (const geo of locations)
    for (const sex of sexes) {
      for (let age = c.min; age <= c.max; age++) {
        const original = population[geo][sex][age];
        if (!Number.isFinite(original))
          throw Error("Population source cell unavailable.");
        let n = original;
        stages[1].count += n;
        const relationship = relationshipRate(c, geo, sex, age);
        if (!relationship) throw Error("Relationship source cell unavailable.");
        const income =
          c.income > 0
            ? incomeRate(geo, sex, age, c.income)
            : { rate: 1, low: 1, high: 1, refs: [] as string[], fallback: false };
        const orientation = orientationRate(c.orientation, sex, age),
          joint = jointRates(jointCountries(geo), sex, age, c.education, c.ethnicity),
          children = childrenRate(c, geo, sex, age);
        unreliable ||= relationship.unreliable || orientation.unreliable;
        incomeFallback ||= income.fallback;
        const health = healthBand(sex, age);
        if (!health) throw Error("Health source band unavailable.");
        const lower =
          c.heightMin === null
            ? 0
            : normalCDF((c.heightMin - health.mean) / c.spread);
        const upper =
          c.heightMax === null
            ? 1
            : normalCDF((c.heightMax - health.mean) / c.spread);
        const height = activeHeight ? Math.max(0, upper - lower) : 1;
        const bmi = c.bmi === "any" ? 1 : health.bmi[Number(c.bmi)];
        if (bmi === null)
          throw Error(
            `NHS BMI cell unavailable for ${SEX_LABELS[sex].toLowerCase()} aged ${age}. Choose another BMI preference.`,
          );
        const rates = [
          relationship.rate,
          income.rate,
          orientation.rate,
          height,
          bmi,
          joint.qualification,
          joint.ethnicity,
          children.rate,
        ];
        let others = original;
        rates.forEach((rate, i) => {
          if (!Number.isFinite(rate) || rate < 0 || rate > 1.000001)
            throw Error("Invalid source rate.");
          n *= Math.min(1, rate);
          if (i !== 1) others *= Math.min(1, rate);
          stages[i + 2].count += n;
        });
        low += others * income.low;
        high += others * income.high;
        if (detail)
          rows.push({
            geo,
            sex,
            age: age === 90 ? "90+" : age,
            population: original,
            estimated: n,
            rates,
            refs: [
              String(population[geo].sourceRows[sex]),
              ...relationship.refs,
              ...income.refs,
              ...orientation.refs,
              ...joint.refs,
              ...(activeHeight ? [health.heightCell] : []),
              ...(c.bmi !== "any" ? [health.bmiCells[Number(c.bmi)]] : []),
              ...children.refs,
            ],
          });
      }
    }
  stages.forEach((s, i) => {
    s.remainingPct = base ? (s.count / base) * 100 : 0;
    s.dropPct =
      i && stages[i - 1].count
        ? Math.max(0, 1 - s.count / stages[i - 1].count) * 100
        : 0;
  });
  const count = stages.at(-1)!.count,
    cohort = stages[1].count,
    p = base ? count / base : 0;
  const result: Calculation = {
    state: c,
    count,
    base,
    cohort,
    p,
    cohortP: cohort ? count / cohort : 0,
    oneIn: p > 0 ? 1 / p : null,
    stages,
    notes: [],
    warnings: [],
    incomeRange: c.income > 0 ? { low, high } : null,
    rows,
    heightSensitivity: null,
    relaxations: [],
  };
  if (!detail) return result;
  const notes = [
    "The headline percentage is out of all selected-sex adults aged 18+ in your chosen location; the second share is out of everyone in your age range there. Population counts are the ONS mid-2025 estimates; 90 means the full 90+ group.",
    "Each stratum's population is multiplied by its filter rates; the estimated counts are summed. We assume independence between the remaining filters within each modelled stratum: they are multiplied without their joint distribution. Remaining dependencies are not incorporated in this model, so the combined result is an estimate. No statistical confidence interval is claimed.",
  ];
  if (c.children !== "any")
    notes.push(householdChildren(c) ? householdChildrenExplanation : childrenStatus.explanation);
  const residual = ipsosResidual(c);
  if (residual)
    notes.push(
      `Ipsos publishes rounded weighted counts. For ages ${residual.band} its children categories add up to ${(100 + residual.pct).toFixed(2)}% of the base, so “up to 2” and “3 or more” can together exceed 100% by ${Math.abs(residual.pct).toFixed(2)} points. The residual is shown rather than redistributed.`,
    );
  if (c.relationship !== "any") notes.push(descriptions.relationships);
  if (c.income > 0) notes.push(descriptions.income);
  if (incomeFallback)
    notes.push(
      `HMRC Table 3.11 does not publish regional counts above £200,000, so £${c.income.toLocaleString("en-GB")}+ uses the national rate in every region.`,
    );
  if (activeHeight)
    notes.push(
      `Height spread is your modelling assumption: ${c.spread} cm. The model comparison shows the result with spread ${Math.max(3, c.spread - 2)} and ${Math.min(15, c.spread + 2)} cm; it does not bound other spreads and is not a confidence interval.`,
    );
  if (c.bmi !== "any" || activeHeight) notes.push(descriptions.health);
  if (c.education !== "any" || c.ethnicity !== "any")
    notes.push(
      "Qualification and ethnicity use observed joint 2021 counts. This model does not jointly condition income, orientation or relationship status on these characteristics.",
    );
  if (c.orientation !== "any") notes.push(descriptions.orientation);
  if (unreliable)
    notes.push(
      "Some selected survey cells are marked unreliable by ONS. Source-cell references are retained in the downloadable result.",
    );
  result.notes = notes;
  result.warnings = [dependenceWarning(c), incomeAgeWarning(c)].filter(
    (w): w is string => w !== null,
  );
  return result;
}
export function calculatePool(input: Criteria): Calculation {
  const c = validateCriteria(input),
    result = compute(c);
  if (c.heightMin !== null || c.heightMax !== null) {
    const cases = [Math.max(3, c.spread - 2), Math.min(15, c.spread + 2)].map(
      (spread) => ({ spread, count: compute({ ...c, spread }, false).count }),
    );
    const counts = cases.map((x) => x.count);
    result.heightSensitivity = {
      low: Math.min(...counts),
      high: Math.max(...counts),
      cases,
    };
  }
  const alternatives: {
    label: string;
    patch: Partial<Criteria>;
    active: boolean;
  }[] = [
    {
      label: "Remove income minimum",
      patch: { income: 0 },
      active: c.income > 0,
    },
    {
      label: "Accept any height",
      patch: { heightMin: null, heightMax: null },
      active: c.heightMin !== null || c.heightMax !== null,
    },
    {
      label: "Any relationship status",
      patch: { relationship: "any" },
      active: c.relationship !== "any",
    },
    {
      label: "Any BMI category",
      patch: { bmi: "any" },
      active: c.bmi !== "any",
    },
    {
      label: "Any qualification",
      patch: { education: "any" },
      active: c.education !== "any",
    },
    {
      label: "Any ethnic group",
      patch: { ethnicity: "any" },
      active: c.ethnicity !== "any",
    },
    {
      label: "Any orientation",
      patch: { orientation: "any" },
      active: c.orientation !== "any",
    },
    {
      label: "Any number of children",
      patch: { children: "any" },
      active: c.children !== "any",
    },
  ];
  result.relaxations = alternatives
    .filter((a) => a.active)
    .map(({ label, patch }) => {
      const r = compute({ ...c, ...patch }, false);
      return { label, patch, count: r.count, p: r.p };
    })
    .sort((a, b) => b.count - a.count);
  return result;
}
export function calculateRegions(input: Criteria) {
  const c = validateCriteria(input);
  return regions
    .map((r) => {
      const result = compute({ ...c, geo: r.code }, false);
      return {
        geo: r.code,
        name: r.name,
        base: result.base,
        count: result.count,
        p: result.p,
      };
    })
    .sort((a, b) => b.count - a.count);
}
export type RegionalOutcome =
  | { ok: true; rows: ReturnType<typeof calculateRegions> }
  | { ok: false; unavailable: boolean; message: string };
// Explorer seam: never throws, so a suppressed-cell combination renders an
// explicit unavailable state instead of crashing the route.
export function exploreRegions(input: Criteria): RegionalOutcome {
  try {
    return { ok: true, rows: calculateRegions(input) };
  } catch (e) {
    return {
      ok: false,
      unavailable: e instanceof UnavailableError,
      message:
        e instanceof Error ? e.message : "These settings cannot be calculated.",
    };
  }
}
// Share links carry criteria in the URL fragment, which browsers never send
// to the server. v1 query links (?c=) are still read so old links keep working.
export const SHARE_VERSION = 2;
export function shareFragment(c: Criteria) {
  return "#c=" + encodeURIComponent(JSON.stringify({ v: SHARE_VERSION, criteria: c }));
}
export function readSharedCriteria(href: string): Criteria | null {
  const url = new URL(href);
  const fromHash = new URLSearchParams(url.hash.slice(1)).get("c");
  const raw = fromHash ?? url.searchParams.get("c");
  if (!raw) return null;
  let payload: { v?: unknown; criteria?: unknown };
  try {
    payload = JSON.parse(raw);
  } catch {
    throw Error("The link is incomplete or was changed after it was copied.");
  }
  if (payload?.v !== 1 && payload?.v !== SHARE_VERSION)
    throw Error("Unsupported link version.");
  return validateCriteria(payload.criteria);
}
