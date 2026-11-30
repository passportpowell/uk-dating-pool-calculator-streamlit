"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SiteShell from "@/components/SiteShell";
import {
  DEFAULT_CRITERIA,
  validateCriteria,
  calculatePool,
  geographies,
  sourceLibrary,
  childrenStatus,
  EDUCATION_LABELS,
  RELATIONSHIP_LABELS,
  ORIENTATION_LABELS,
  BMI_LABELS,
  ETHNICITY_LABELS,
  SEX_LABELS,
  CHILDREN_LABELS,
  INCOME_OPTIONS,
  heightToDraft,
  draftToHeight,
  householdChildrenExplanation,
  readSharedCriteria,
  shareFragment,
  POPULATION_EDITION,
  EVIDENCE_VERSION,
  type Calculation,
  type Criteria,
  type FeetInchesDraft,
} from "@/lib/calculator";

const people = (n: number) =>
  n === 0
    ? "0"
    : n < 1
      ? "less than 1"
      : new Intl.NumberFormat("en-GB", { maximumSignificantDigits: 2 }).format(
          n,
        );
const pct = (n: number) =>
  n === 0
    ? "0%"
    : n < 0.00001
      ? "<0.00001%"
      : new Intl.NumberFormat("en-GB", { maximumSignificantDigits: 3 }).format(
          n,
        ) + "%";

const compactCount = new Intl.NumberFormat("en-GB", {
  notation: "compact",
  maximumSignificantDigits: 2,
});

function ageLabel(min: number, max: number) {
  const end = max === 90 ? "90+" : String(max);
  return min === max ? end : `${min}–${end}`;
}

function PopulationChart({ result }: { result: Calculation }) {
  const [inspected, inspect] = useState("");
  const { state, base, cohort, p, cohortP } = result;
  const group = SEX_LABELS[state.sex];
  const allAges = state.min === 18 && state.max === 90;
  const selectedPercent = base ? (cohort / base) * 100 : 0;
  const comparisons = [
    {
      title: `${group} aged ${ageLabel(state.min, state.max)}`,
      population: cohort,
      share: cohortP,
      selected: 100,
    },
    {
      title: `All ${group.toLowerCase()} aged 18+`,
      population: base,
      share: p,
      selected: selectedPercent,
    },
  ];
  const scales = allAges ? comparisons.slice(1) : comparisons;

  return (
    <figure className="population-chart" aria-labelledby="population-chart-title">
      <figcaption id="population-chart-title">How common are these matches?</figcaption>
      {!allAges && (
        <p className="chart-note">
          Both percentages divide the same match count by the population shown.
        </p>
      )}
      <dl>
        {scales.map(({ title, population, share, selected }) => (
          <div className="population-scale" key={title}>
            <dt>
              <button className="scale-inspect" aria-expanded={inspected === title}
                onClick={() => inspect(inspected === title ? "" : title)}
                onKeyDown={(event) => { if (event.key === "Escape") inspect(""); }}>
                {title}
              </button>
              <span>{population.toLocaleString("en-GB")} people</span>
            </dt>
            <dd>
              <strong>{pct(share * 100)}</strong> match
              <span className="population-track" aria-hidden="true">
                {!allAges && <span className="population-selected" style={{ width: selected + "%" }} />}
                <span className="population-matches" style={{ width: share * 100 + "%" }} />
                {share > 0 && share < 0.01 && (
                  <span className="population-tick" style={{ left: share * 100 + "%" }} />
                )}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      {scales.some((scale) => scale.title === inspected) && (
        <p className="scale-readout">
          About {people(result.count)} matches among {scales.find((scale) => scale.title === inspected)?.population.toLocaleString("en-GB")} people.
          <button aria-label="Close population detail" onClick={() => inspect("")}>×</button>
        </p>
      )}
      <ul className="chart-legend">
        <li><span className="legend-matches" />Estimated matches</li>
        {!allAges && <li><span className="legend-selected" />Selected ages</li>}
      </ul>
    </figure>
  );
}

type AgeBand = { min: number; max: number; matches: number; population: number };

function sumAges(rows: Calculation["rows"], min: number, max: number, step: number) {
  const bands = new Map<number, AgeBand>();
  for (const row of rows) {
    const age = parseInt(String(row.age), 10);
    if (age < min || age > max) continue;
    const start = age === 90 ? 90 : min + Math.floor((age - min) / step) * step;
    const band = bands.get(start) ?? {
      min: start,
      max: start === 90 ? 90 : Math.min(max, start + step - 1, 89),
      matches: 0,
      population: 0,
    };
    band.matches += row.estimated;
    band.population += row.population;
    bands.set(start, band);
  }
  return [...bands.values()].sort((left, right) => left.min - right.min);
}

function AgeChart({ result, baseline, onBaselineChange }: {
  result: Calculation;
  baseline: Calculation | null;
  onBaselineChange: (baseline: Calculation | null) => void;
}) {
  const [mode, setMode] = useState("Matches");
  const [previewAge, setPreviewAge] = useState<number | null>(null);
  const [pinnedAge, setPinnedAge] = useState<number | null>(null);
  const [zoom, setZoom] = useState<AgeBand | null>(null);
  const zoomed = zoom && zoom.min >= result.state.min && zoom.max <= result.state.max;
  const min = zoomed ? zoom.min : result.state.min;
  const max = zoomed ? zoom.max : result.state.max;
  const span = max - min + 1;
  const step = zoomed || span <= 6 ? 1 : span <= 25 ? 5 : span <= 55 ? 10 : 15;
  const bands = useMemo(() => sumAges(result.rows, min, max, step), [result.rows, min, max, step]);
  const reference = useMemo(() => {
    if (!baseline) return [];
    return sumAges(baseline.rows, min, max, step).filter(
      (band) => band.min >= baseline.state.min && band.max <= baseline.state.max,
    );
  }, [baseline, min, max, step]);

  if (!bands.length) return null;
  const active = bands.find((band) => band.min === previewAge)
    ?? bands.find((band) => band.min === pinnedAge)
    ?? bands[0];
  const activeReference = reference.find((band) => band.min === active.min);
  const activeLabel = ageLabel(active.min, active.max);
  const isRate = mode === "Match rate";
  const isPopulation = mode === "Population";
  const share = (band: AgeBand) => band.population ? band.matches / band.population : 0;
  const measure = (band: AgeBand) => isRate ? share(band) : isPopulation ? band.population : band.matches;
  const peak = Math.max(...[...bands, ...reference].map(measure));
  const halfOrder = peak > 0 ? 10 ** Math.floor(Math.log10(peak)) / 2 : 0.5;
  const rounded = Math.ceil(peak / halfOrder) * halfOrder || 1;
  const ceiling = isRate ? Math.min(1, rounded) : rounded;
  const axisValue = (value: number) => isRate ? pct(value * 100) : compactCount.format(value);
  const baselineLocation = baseline && geographies.find((geo) => geo.code === baseline.state.geo)?.name;

  return (
    <figure className="panel age-chart" aria-labelledby="age-chart-title">
      <div className="chart-heading">
        <figcaption id="age-chart-title">{zoomed ? `Ages ${ageLabel(min, max)} in detail` : "Estimated matches by age"}</figcaption>
        <button type="button" className="baseline-toggle" aria-pressed={!!baseline}
          onClick={() => onBaselineChange(baseline ? null : result)}>
          {baseline ? "Clear baseline" : "Save baseline"}
        </button>
      </div>
      <div className="chart-switch" role="group" aria-label="Age chart measure">
        {["Matches", "Match rate", "Population"].map((choice) => (
          <button key={choice} type="button" aria-pressed={mode === choice} onClick={() => setMode(choice)}>{choice}</button>
        ))}
      </div>
      <div className="chart-key">
        {(isPopulation || baseline) &&
          <span><i className={isRate ? "key-dot" : "key-match"} />{isRate ? "Match rate" : "Matches"}</span>}
        {isPopulation && <span><i className="key-population" />Population</span>}
        {baseline && <span><i className="key-baseline" />Baseline · {SEX_LABELS[baseline.state.sex]} · {baselineLocation}</span>}
        {!isPopulation && !baseline && <span>Select an age band to pin it.</span>}
      </div>
      {baseline && (
        <p className="chart-note">
          {reference.length
            ? "Baseline markers appear where the saved age range covers the full band."
            : "The baseline and the current view have no complete age bands in common."}
        </p>
      )}
      <div className="age-chart-inspector"
        onPointerLeave={() => setPreviewAge(null)}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPreviewAge(null); }}>
        <div className="age-chart-frame">
            <div className="age-chart-axis" aria-hidden="true">
            {[ceiling, ceiling / 2, 0].map((tick) => <span key={tick}>{axisValue(tick)}</span>)}
          </div>
          <div className="age-chart-scroll">
          <ul className="age-chart-plot" aria-label="Age bands" style={{ minWidth: bands.length > 7 ? bands.length * 42 : undefined }}>
            {bands.map((band, index) => {
              const label = ageLabel(band.min, band.max);
              const height = measure(band) / ceiling * 100;
              const prior = reference.find((entry) => entry.min === band.min);
              return (
                <li key={band.min}>
                  <button type="button" className="band-hit" data-active={active === band}
                    aria-label={`Inspect age ${label}`} aria-pressed={pinnedAge === band.min}
                    onPointerEnter={(event) => { if (event.pointerType === "mouse") setPreviewAge(band.min); }}
                    onFocus={() => setPreviewAge(band.min)}
                    onClick={() => { setPinnedAge(pinnedAge === band.min ? null : band.min); setPreviewAge(null); }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") { setPinnedAge(null); setPreviewAge(null); }
                      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                      event.preventDefault();
                      const offset = event.key === "ArrowLeft" ? -1 : 1;
                      const plot = event.currentTarget.closest("ul");
                      plot?.querySelectorAll("button")[index + offset]?.focus();
                    }}>
                    <span className="band-track" aria-hidden="true">
                      {isRate ? <span className="rate-stem" style={{ height: `${height}%` }}><span className="rate-dot" /></span> :
                        <span className={isPopulation ? "band-bar layered" : "band-bar"} style={{ height: `${height}%` }}>
                          {isPopulation && <span style={{ height: `${share(band) * 100}%` }} />}
                        </span>}
                      {prior && <span className="baseline-mark" style={{ bottom: `${measure(prior) / ceiling * 100}%` }} />}
                      <span className="band-value" style={{ bottom: `${Math.min(height, 86)}%` }}>{axisValue(measure(band))}</span>
                    </span>
                    <span className="age-chart-label">{label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          </div>
        </div>
        <div className="band-readout">
          <div role="status">
            <strong>Age {activeLabel}{pinnedAge === active.min && " · pinned"}</strong>
            <p>{people(active.matches)} estimated matches · {active.population.toLocaleString("en-GB")} people · {pct(share(active) * 100)} match</p>
            {activeReference && <p>Baseline · {axisValue(measure(activeReference))}{isRate ? " match" : isPopulation ? " people" : " matches"}</p>}
          </div>
          {(zoomed || active.min !== active.max) && (
            <button type="button" className="chart-zoom" onClick={() => {
              setZoom(zoomed ? null : active);
              setPreviewAge(null);
              setPinnedAge(null);
            }}>{zoomed ? "All age bands" : `Explore ages ${activeLabel}`}</button>
          )}
        </div>
      </div>
    </figure>
  );
}

function Disclosure({
  label,
  meta,
  children,
}: {
  label: string;
  meta?: string;
  children: React.ReactNode;
}) {
  return (
    <details className="disclosure">
      <summary>
        <span>{label}</span>
        {meta && <span className="disclosure-meta">{meta}</span>}
      </summary>
      <div className="disclosure-body">{children}</div>
    </details>
  );
}

function getCriteriaSummary(c: Criteria): string[] {
  const chips: string[] = [];
  chips.push(SEX_LABELS[c.sex] || c.sex);
  chips.push(`${c.min}–${c.max === 90 ? "90+" : c.max} yrs`);
  const geoName = geographies.find((g) => g.code === c.geo)?.name;
  if (geoName) chips.push(geoName);
  if (c.relationship !== "any") {
    chips.push(RELATIONSHIP_LABELS[c.relationship as keyof typeof RELATIONSHIP_LABELS] || c.relationship);
  }
  if (c.income > 0) chips.push(`£${c.income.toLocaleString("en-GB")}+`);
  if (c.heightMin !== null || c.heightMax !== null) {
    const cm = (n: number) => String(Number(n.toFixed(2)));
    const minH = c.heightMin !== null ? `${cm(c.heightMin)} cm+` : "";
    const maxH = c.heightMax !== null ? `≤${cm(c.heightMax)} cm` : "";
    chips.push([minH, maxH].filter(Boolean).join(" "));
  }
  if (c.orientation !== "any") {
    chips.push(ORIENTATION_LABELS[c.orientation as keyof typeof ORIENTATION_LABELS] || c.orientation);
  }
  if (c.bmi !== "any") {
    chips.push(BMI_LABELS[c.bmi as keyof typeof BMI_LABELS]?.split(" (")[0] || c.bmi);
  }
  if (c.education !== "any") {
    chips.push(EDUCATION_LABELS[c.education as keyof typeof EDUCATION_LABELS] || c.education);
  }
  if (c.ethnicity !== "any") {
    chips.push(ETHNICITY_LABELS[c.ethnicity as keyof typeof ETHNICITY_LABELS] || c.ethnicity);
  }
  if (c.children !== "any") {
    chips.push(CHILDREN_LABELS[c.children as keyof typeof CHILDREN_LABELS] || c.children);
  }
  return chips;
}

function Select({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        {Object.entries(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
// Feet and inches keep their own text so clearing one box never wipes the
// other; the bound is only emitted from complete, valid entries.
function FeetInchesBound({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const [draft, setDraft] = useState<FeetInchesDraft>(() =>
    heightToDraft(value),
  );
  const [synced, setSynced] = useState<number | null>(value);
  if (!Object.is(value, synced)) {
    setSynced(value);
    setDraft(heightToDraft(value));
  }
  const edit = (patch: Partial<FeetInchesDraft>) => {
    const next = { ...draft, ...patch },
      cm = draftToHeight(next);
    setDraft(next);
    setSynced(cm);
    onChange(cm);
  };
  return (
    <div>
      <span className="small">{label}</span>
      <div className="pair">
        <label>
          Feet
          <input
            aria-label={label + " feet"}
            type="number"
            min="3"
            max="8"
            step="1"
            placeholder="Any"
            value={draft.feet}
            onChange={(e) => edit({ feet: e.target.value })}
          />
        </label>
        <label>
          Inches
          <input
            aria-label={label + " inches"}
            type="number"
            min="0"
            max="11.99"
            step=".01"
            placeholder="0"
            value={draft.inches}
            onChange={(e) => edit({ inches: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}
function HeightBound({
  label,
  value,
  unit,
  onChange,
}: {
  label: string;
  value: number | null;
  unit: string;
  onChange: (v: number | null) => void;
}) {
  return unit === "cm" ? (
    <label>
      {label}, cm
      <input
        type="number"
        min="100"
        max="230"
        step="0.01"
        placeholder="Any"
        value={value !== null && Number.isFinite(value) ? value : ""}
        onChange={(e) =>
          onChange(e.target.value === "" ? null : Number(e.target.value))
        }
      />
    </label>
  ) : (
    <FeetInchesBound label={label} value={value} onChange={onChange} />
  );
}
export default function Calculator() {
  const [criteria, setCriteria] = useState<Criteria>(DEFAULT_CRITERIA);
  const [unit, setUnit] = useState("cm");
  const [message, setMessage] = useState("");
  const [linkError, setLinkError] = useState("");
  const [scenarios, setScenarios] = useState<Criteria[]>([]);
  const [chartBaseline, setChartBaseline] = useState<Calculation | null>(null);
  const estimateRef = useRef<HTMLDivElement>(null);
  // Once requirements change, a shared link in the address bar no longer
  // describes the page, so it is removed. Links are only made on request.
  const clearSharedLink = () => {
    const url = new URL(window.location.href);
    if (!url.hash.includes("c=") && !url.searchParams.has("c")) return;
    url.searchParams.delete("c");
    url.hash = "";
    window.history.replaceState(null, "", url);
  };
  const update = (patch: Partial<Criteria>) => {
    setCriteria((c) => ({ ...c, ...patch }));
    setMessage("");
    clearSharedLink();
  };
  useEffect(() => {
    const restore = () => {
      try {
        setCriteria(readSharedCriteria(window.location.href) ?? DEFAULT_CRITERIA);
        setLinkError("");
      } catch (e) {
        setCriteria(DEFAULT_CRITERIA);
        setLinkError(
          "This shared link could not be restored: " +
            (e instanceof Error ? e.message : "invalid criteria.") +
            " The default requirements are shown instead.",
        );
      }
    };
    queueMicrotask(restore);
    window.addEventListener("popstate", restore);
    window.addEventListener("hashchange", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("hashchange", restore);
    };
  }, []);
  const calculation = useMemo(() => {
    try {
      return { result: calculatePool(validateCriteria(criteria)), error: "" };
    } catch (e) {
      return {
        result: null,
        error: e instanceof Error ? e.message : "Check your requirements.",
      };
    }
  }, [criteria]);
  const result = calculation.result;
  const scenarioResults = useMemo(
    () => scenarios.map((c) => calculatePool(c)),
    [scenarios],
  );
  // Screen readers hear one short summary once the inputs settle.
  const [announcement, setAnnouncement] = useState("");
  const summary = result
    ? `Estimated matches: ${people(result.count)} people, or ${pct(result.cohortP * 100)} of your selected age range.`
    : calculation.error;
  const firstSummary = useRef(true);
  useEffect(() => {
    if (firstSummary.current) {
      firstSummary.current = false;
      return;
    }
    const t = setTimeout(() => setAnnouncement(summary), 700);
    return () => clearTimeout(t);
  }, [summary]);
  const copy = async () => {
    if (!result) return;
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = shareFragment(result.state);
    try {
      await navigator.clipboard.writeText(url.href);
      setMessage(
        "Share link copied.",
      );
    } catch {
      setMessage("Copying was blocked. Select and copy this link: " + url.href);
    }
  };
  const download = () => {
    if (!result) return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            version: 2,
            populationEdition: POPULATION_EDITION,
            evidenceVersion: EVIDENCE_VERSION,
            criteria: result.state,
            count: result.count,
            base: result.base,
            p: result.p,
            cohort: result.cohort,
            cohortP: result.cohortP,
            incomeRange: result.incomeRange,
            stages: result.stages,
            notes: result.notes,
            warnings: result.warnings,
            sources: sourceLibrary,
            rows: result.rows,
            heightSensitivity: result.heightSensitivity,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dating-pool-result.json";
    a.click();
    URL.revokeObjectURL(url);
    setMessage("Download started with requirements and sources.");
  };
  const optionalFilters = Number(criteria.income > 0)
    + Number(criteria.heightMin !== null || criteria.heightMax !== null)
    + [criteria.orientation, criteria.bmi, criteria.education, criteria.ethnicity, criteria.children]
      .filter((value) => value !== "any").length;
  const location = result ? geographies.find((g) => g.code === result.state.geo)?.name : "";
  return (
    <SiteShell activePage="/">
      <div className="intro">
        <h1>UK dating pool calculator</h1>
        <p>Estimate how many adults meet your criteria using published UK data.</p>
        <button
          className="result-jump text-button"
          type="button"
          onClick={() => {
            estimateRef.current?.focus({ preventScroll: true });
            estimateRef.current?.scrollIntoView({ block: "start" });
          }}
        >
          See your estimate
        </button>
      </div>
      {linkError && (
        <div role="alert" className="error link-error">
          <p>{linkError}</p>
          <button
            type="button"
            onClick={() => {
              setLinkError("");
              clearSharedLink();
            }}
          >
            Dismiss
          </button>
        </div>
      )}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <div className="calculator-grid">
        <section className="panel filters" aria-labelledby="requirements">
          <div className="filter-header">
            <h2 id="requirements">Your criteria</h2>
            <button
              className="text-button"
              type="button"
              onClick={() => {
                update(DEFAULT_CRITERIA);
                setLinkError("");
              }}
            >
              Reset<span className="sr-only"> criteria</span>
            </button>
          </div>
          <Select
            label="I'm looking for"
            value={criteria.sex}
            options={SEX_LABELS}
            onChange={(v) => update({ sex: v as Criteria["sex"] })}
          />
          <Select
            label="Location"
            value={criteria.geo}
            options={Object.fromEntries(
              geographies.map((g) => [g.code, g.name]),
            )}
            onChange={(v) => update({ geo: v })}
          />
          <div className="pair field">
            <label>
              Minimum age
              <input
                type="number"
                min="18"
                max="90"
                value={Number.isFinite(criteria.min) ? criteria.min : ""}
                onChange={(e) =>
                  update({
                    min: e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Maximum age
              <input
                type="number"
                min="18"
                max="90"
                value={Number.isFinite(criteria.max) ? criteria.max : ""}
                onChange={(e) =>
                  update({
                    max: e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
              />
            </label>
          </div>
          <p className="small">
            Enter 90 to include ages 90 and over.
          </p>
          <Select
            label="Relationship status"
            value={criteria.relationship}
            options={RELATIONSHIP_LABELS}
            onChange={(v) => update({ relationship: v })}
          />
          <p className="small">
            “Single” means no live-in partner.
          </p>
          <Disclosure label="More filters" meta={optionalFilters ? `${optionalFilters} active` : undefined}>
            <Select
              label="Minimum income before tax"
              value={String(criteria.income)}
              options={Object.fromEntries(
                INCOME_OPTIONS.map((v) => [
                  String(v),
                  v === 0 ? "No minimum" : "£" + v.toLocaleString("en-GB") + "+",
                ]),
              )}
              onChange={(v) => update({ income: Number(v) })}
            />
            <p className="small">
              HMRC counts total income for taxpayers, including pensions and investments.
            </p>
            <fieldset className="height-group">
              <legend>Height</legend>
              <Select
                label="Height units"
                value={unit}
                options={{ cm: "Centimetres", ft: "Feet and inches" }}
                onChange={setUnit}
              />
              <div className="pair height-bounds">
                <HeightBound
                  label="Minimum"
                  value={criteria.heightMin}
                  unit={unit}
                  onChange={(v) => update({ heightMin: v })}
                />
                <HeightBound
                  label="Maximum"
                  value={criteria.heightMax}
                  unit={unit}
                  onChange={(v) => update({ heightMax: v })}
                />
              </div>
              <p className="small">
                Leave either limit blank for any height on that side.
                {unit === "ft" && " Enter feet first. Blank inches count as zero."}
              </p>
              <label>
                Height spread, cm
                <input
                  type="number"
                  min="3"
                  max="15"
                  step=".1"
                  value={Number.isFinite(criteria.spread) ? criteria.spread : ""}
                  onChange={(e) =>
                    update({
                      spread:
                        e.target.value === "" ? NaN : Number(e.target.value),
                    })
                  }
                />
              </label>
              <p className="small">
                Use 3–15 cm. 7 cm is a modelling assumption. Changing it can
                affect results when a height bound is active.
              </p>
            </fieldset>
            <Select
              label="Sexual orientation"
              value={criteria.orientation}
              options={ORIENTATION_LABELS}
              onChange={(v) => update({ orientation: v })}
            />
            <p className="small">
              Reported identity; this does not measure attraction to you.
            </p>
            <Select
              label="BMI category"
              value={criteria.bmi}
              options={BMI_LABELS}
              onChange={(v) => update({ bmi: v })}
            />
            <Select
              label="Highest qualification"
              value={criteria.education}
              options={EDUCATION_LABELS}
              onChange={(v) => update({ education: v })}
            />
            <Select
              label="Ethnic group"
              value={criteria.ethnicity}
              options={ETHNICITY_LABELS}
              onChange={(v) => update({ ethnicity: v })}
            />
            <Select
              label={
                childrenStatus.available
                  ? childrenStatus.label
                  : "Children — data unavailable"
              }
              value={criteria.children}
              options={CHILDREN_LABELS}
              onChange={(v) => update({ children: v })}
              disabled={!childrenStatus.available}
            />
            <p className="small">
              {criteria.children.startsWith("hh")
                ? householdChildrenExplanation
                : "The first options use Ipsos parental responsibility for under-18s, by age only. The Census options count dependent children in the household and are measured together with relationship status."}
            </p>
            <label className="field">
              Different co-parents
              <select disabled>
                <option>Data unavailable</option>
              </select>
            </label>
          </Disclosure>
        </section>
        <div ref={estimateRef} className="result-column" tabIndex={-1}>
          {calculation.error && (
            <p role="alert" className="panel error">
              {calculation.error}
            </p>
          )}
          {result && (
            <>
              <section
                className="panel result"
                aria-labelledby="result-heading"
              >
                <div className="result-overview">
                  <div>
                    <h2 id="result-heading">Estimated matches</h2>
                    <p className="result-number">
                      {result.count >= 1 && <span className="approximation" aria-hidden="true">≈</span>}
                      {people(result.count)}
                    </p>
                  </div>
                  <p className="result-location">
                    <strong>{pct(result.cohortP * 100)}</strong>
                    <span>of {SEX_LABELS[result.state.sex].toLowerCase()} aged {ageLabel(result.state.min, result.state.max)}</span>
                    <span>{location}</span>
                  </p>
                </div>
                {result.warnings.length > 0 && (
                  <details className="result-warnings">
                    <summary>Estimate limitations ({result.warnings.length})</summary>
                    <ul>
                      {result.warnings.map((warning) => <li key={warning}>{warning}</li>)}
                    </ul>
                  </details>
                )}
                <div className="actions result-actions">
                  <button type="button" className="button-primary" onClick={copy}>Copy share link</button>
                  <button type="button" className="text-button" onClick={download}>Download result</button>
                </div>
                <p className="status" role="status">
                  {message}
                </p>
              </section>
              <AgeChart result={result} baseline={chartBaseline} onBaselineChange={setChartBaseline} />
              <PopulationChart result={result} />
              <div className="result-disclosures">
                <Disclosure label="Filter breakdown">
                  <p className="small">
                    The starting pool is {Math.round(result.base).toLocaleString("en-GB")} adults.
                    Of those, {Math.round(result.cohort).toLocaleString("en-GB")} are in your age range
                    ({POPULATION_EDITION}).
                  </p>
                  {result.oneIn !== null && result.oneIn > 1 && (
                    <p className="small">About 1 in {people(result.oneIn)} adults in the starting pool match.</p>
                  )}
                  {result.stages.filter((s) => s.active).map((s, i) => (
                    <div className="funnel-row" key={s.label}>
                      <span>{s.label}</span>
                      <span className="funnel-count">≈ {people(s.count)}</span>
                      <div className="bar" aria-hidden="true">
                        <span style={{ width: Math.max(0, Math.min(100, s.remainingPct)) + "%" }} />
                      </div>
                      <p className="small">{pct(s.remainingPct)} remain{i > 0 && ` · ${pct(s.dropPct)} drop`}</p>
                    </div>
                  ))}
                  {result.stages.some((s) => !s.active) && (
                    <details className="funnel-unused">
                      <summary>
                        Not used ({result.stages.filter((s) => !s.active).length})
                      </summary>
                      <p className="small">
                        {result.stages
                          .filter((s) => !s.active)
                          .map((s) => s.label)
                          .join(" · ")}
                      </p>
                    </details>
                  )}
                </Disclosure>
                <Disclosure label="Try fewer filters">
                  <p className="small">
                    See how the estimate changes when you remove one filter at a time.
                  </p>
                  {result.relaxations.length ? (
                    result.relaxations.map((r) => (
                      <div className="relaxation" key={r.label}>
                        <div>
                          {r.label}
                          <div className="small">
                            {pct(r.p * 100)} · ≈ {people(r.count)} people
                          </div>
                        </div>
                        <button type="button" aria-label={`Apply: ${r.label}`} onClick={() => update(r.patch)}>Apply</button>
                      </div>
                    ))
                  ) : (
                    <p className="small">
                      No filter-removal previews are available for these
                      settings.
                    </p>
                  )}
                </Disclosure>
                <Disclosure label="Compare scenarios" meta={scenarios.length ? `${scenarios.length} saved` : undefined}>
                  <p className="small">Save up to three results in this tab.</p>
                  <button
                    type="button"
                    disabled={scenarios.length >= 3}
                    onClick={() => {
                      setScenarios((s) => [...s, result.state]);
                      setMessage("");
                    }}
                  >
                    Save current result
                  </button>
                  {scenarios.map((c, i) => {
                    const r = scenarioResults[i];
                    return (
                      <article className="scenario" key={i}>
                        <div className="scenario-header">
                          <h3>
                            Scenario {i + 1}: {pct(r.p * 100)}
                          </h3>
                          <span className="scenario-count">≈ {people(r.count)} people</span>
                        </div>
                        <div className="criteria-chips" aria-label="Scenario requirements summary">
                          {getCriteriaSummary(c).map((chip, idx) => (
                            <span className="chip" key={idx}>
                              {chip}
                            </span>
                          ))}
                        </div>
                        <details>
                          <summary>View all requirements (raw data)</summary>
                          <pre style={{ whiteSpace: "pre-wrap" }}>
                            {JSON.stringify(c, null, 2)}
                          </pre>
                        </details>
                        <div className="actions">
                          <button onClick={() => update(c)}>
                            Load scenario {i + 1}
                          </button>
                          <button
                            onClick={() =>
                              setScenarios((s) => s.filter((_, j) => j !== i))
                            }
                          >
                            Remove scenario {i + 1}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </Disclosure>
                <Disclosure label="Sources and assumptions">
                  <p className="muted">
                    The calculator combines published data to estimate how your criteria overlap.
                  </p>
                  {result.incomeRange && (
                    <p className="small income-range">
                      HMRC’s age and regional tables allow{" "}
                      {people(result.incomeRange.low)}–{people(result.incomeRange.high)} people at the income step.
                    </p>
                  )}
                  {result.stages.filter((s) => s.active).map((s) => {
                    const source = sourceLibrary.find((x) => x.id === s.sourceId);
                    return (
                      <article className="source-proof" key={s.label}>
                        <h3>{s.label}</h3>
                        {source ? (
                          <>
                            <p>{source.explanation}</p>
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Read original source ↗
                            </a>
                            {" · "}
                            <Link href={"/sources#" + source.id}>
                              Source details
                            </Link>
                            <details>
                              <summary>Source table and coverage</summary>
                              <p className="small">
                                {String(source.tables)} ·{" "}
                                {String(source.reference)} · {source.geography}
                              </p>
                              {source.file && (
                                <a href={source.file} download>
                                  Download retained data
                                </a>
                              )}
                            </details>
                          </>
                        ) : (
                          <p className="small">
                            This step uses the published population count.
                          </p>
                        )}
                      </article>
                    );
                  })}
                  <h3>What this estimate leaves uncertain</h3>
                  <ul className="notes">
                    {result.notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                  {result.heightSensitivity && (
                    <p className="small">
                      Height model comparison:{" "}
                      {result.heightSensitivity.cases
                        .map(
                          (h) =>
                            `a ${h.spread} cm spread gives ≈ ${people(h.count)} people`,
                        )
                        .join(" and ")}

                      . These two results do not bound other spreads; this is a
                      model comparison, not a confidence interval.
                    </p>
                  )}
                  <Link href="/methodology">
                    More detail about the calculation
                  </Link>
                </Disclosure>
              </div>
            </>
          )}
        </div>
      </div>
    </SiteShell>
  );
}
