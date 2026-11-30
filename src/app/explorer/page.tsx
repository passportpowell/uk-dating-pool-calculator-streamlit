"use client";
import { useState, useMemo } from "react";
import Link from "next/link";
import SiteShell from "@/components/SiteShell";
import {
  DEFAULT_CRITERIA,
  exploreRegions,
  relationshipGaps,
  SEX_LABELS,
  RELATIONSHIP_LABELS,
  shareFragment,
  type Criteria,
} from "@/lib/calculator";

const REGION_PATHS: Record<
  string,
  { d: string; labelX: number; labelY: number; shortName: string }
> = {
  // Scotland (North)
  S92000003: {
    d: "M 130 145 L 140 100 L 160 55 L 195 35 L 230 45 L 245 75 L 225 105 L 240 135 L 205 160 L 160 160 Z",
    labelX: 185,
    labelY: 95,
    shortName: "Scotland",
  },
  // Northern Ireland
  N92000002: {
    d: "M 55 185 L 85 168 L 115 178 L 110 215 L 75 225 L 50 205 Z",
    labelX: 82,
    labelY: 198,
    shortName: "N. Ireland",
  },
  // North East
  E12000001: {
    d: "M 205 160 L 240 135 L 255 170 L 250 210 L 220 215 L 205 185 Z",
    labelX: 232,
    labelY: 185,
    shortName: "North East",
  },
  // North West
  E12000002: {
    d: "M 160 160 L 205 160 L 205 185 L 220 215 L 195 250 L 165 240 L 175 190 Z",
    labelX: 185,
    labelY: 210,
    shortName: "North West",
  },
  // Yorkshire and The Humber
  E12000003: {
    d: "M 220 215 L 250 210 L 275 245 L 255 275 L 210 270 L 195 250 Z",
    labelX: 232,
    labelY: 248,
    shortName: "Yorkshire",
  },
  // East Midlands
  E12000004: {
    d: "M 210 270 L 255 275 L 265 315 L 240 340 L 200 330 L 200 295 Z",
    labelX: 232,
    labelY: 305,
    shortName: "E. Midlands",
  },
  // West Midlands
  E12000005: {
    d: "M 165 255 L 200 270 L 200 330 L 175 345 L 150 315 L 160 275 Z",
    labelX: 175,
    labelY: 300,
    shortName: "W. Midlands",
  },
  // Wales
  W92000004: {
    d: "M 140 270 L 160 275 L 150 315 L 175 345 L 155 365 L 115 365 L 95 330 L 115 285 Z",
    labelX: 125,
    labelY: 325,
    shortName: "Wales",
  },
  // East of England
  E12000006: {
    d: "M 255 275 L 275 275 L 315 320 L 305 365 L 260 375 L 240 340 L 265 315 Z",
    labelX: 280,
    labelY: 335,
    shortName: "East",
  },
  // London
  E12000007: {
    d: "M 235 375 L 265 375 L 265 398 L 235 398 Z",
    labelX: 250,
    labelY: 388,
    shortName: "London",
  },
  // South East
  E12000008: {
    d: "M 200 340 L 240 340 L 260 375 L 275 385 L 295 405 L 270 435 L 210 430 L 195 380 Z",
    labelX: 245,
    labelY: 420,
    shortName: "South East",
  },
  // South West
  E12000009: {
    d: "M 155 365 L 195 375 L 210 430 L 175 440 L 110 475 L 70 470 L 95 440 L 140 400 Z",
    labelX: 135,
    labelY: 435,
    shortName: "South West",
  },
};

// The map can show where most matches live (share of UK matches) or where a
// match is most likely (local rate); they answer different questions.
const SHADE_MODES = {
  share: {
    label: "Share of UK matches",
    low: "Smaller share of UK criteria matches",
    high: "Larger share of UK criteria matches",
  },
  rate: {
    label: "Local match rate",
    low: "Lower share of local adults",
    high: "Higher share of local adults",
  },
} as const;

const AGE_BRACKETS: Record<string, { min: number; max: number; label: string }> = {
  all: { min: 18, max: 90, label: "All adults (18+)" },
  young: { min: 18, max: 29, label: "Young adults (18–29)" },
  core: { min: 25, max: 39, label: "Adults aged 25–39" },
  mid: { min: 30, max: 49, label: "Mid adulthood (30–49)" },
  mature: { min: 50, max: 90, label: "Mature adults (50+)" },
};

export default function Explorer() {
  const [sex, setSex] = useState<Criteria["sex"]>("Persons");
  const [ageKey, setAgeKey] = useState<string>("all");
  const [relKey, setRelKey] = useState<string>("any");
  const [selectedGeo, setSelectedGeo] = useState<string>("E12000007");
  const [shade, setShade] = useState<keyof typeof SHADE_MODES>("share");

  const ageConfig = AGE_BRACKETS[ageKey] || AGE_BRACKETS.all;

  const currentCriteria: Criteria = useMemo(
    () => ({
      ...DEFAULT_CRITERIA,
      sex,
      min: ageConfig.min,
      max: ageConfig.max,
      relationship: relKey,
    }),
    [sex, ageConfig, relKey],
  );

  // Never throws: suppressed-cell combinations return an unavailable state.
  const outcome = useMemo(
    () => exploreRegions(currentCriteria),
    [currentCriteria],
  );

  const relationshipOptions = useMemo(
    () =>
      Object.entries(RELATIONSHIP_LABELS).map(([key, label]) => {
        let available = true;
        try {
          available = !relationshipGaps({
            ...currentCriteria,
            relationship: key,
          }).length;
        } catch {
          available = false;
        }
        return [
          key,
          available ? label : `${label} (unavailable for these ages)`,
        ] as const;
      }),
    [currentCriteria],
  );

  const rows = useMemo(() => (outcome.ok ? outcome.rows : []), [outcome]);

  const totalPool = useMemo(
    () => rows.reduce((acc, r) => acc + r.count, 0),
    [rows],
  );

  const maxCount = useMemo(
    () => Math.max(1, ...rows.map((r) => r.count)),
    [rows],
  );
  const maxRate = useMemo(
    () => Math.max(1e-12, ...rows.map((r) => r.p)),
    [rows],
  );

  const activeRegion = useMemo(
    () => rows.find((r) => r.geo === selectedGeo) || rows[0],
    [rows, selectedGeo],
  );

  const activeSharePct =
    activeRegion && totalPool > 0 ? (activeRegion.count / totalPool) * 100 : 0;
  return (
    <SiteShell activePage="/explorer">
      <div className="intro">
        <h1>UK data explorer</h1>
        <p>
          Compare the population and estimated matches across 12 UK regions and nations.
        </p>
      </div>

      <section className="panel" aria-labelledby="explorer-controls">
        <h2 id="explorer-controls">Demographic criteria</h2>
        <div className="explorer-filters">
          <label>
            Target sex
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value as Criteria["sex"])}
            >
              {Object.entries(SEX_LABELS).map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Age range
            <select
              value={ageKey}
              onChange={(e) => setAgeKey(e.target.value)}
            >
              {Object.entries(AGE_BRACKETS).map(([key, config]) => (
                <option value={key} key={key}>
                  {config.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Relationship status
            <select
              value={relKey}
              onChange={(e) => setRelKey(e.target.value)}
            >
              {relationshipOptions.map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {!outcome.ok || !activeRegion ? (
        <section
          className="panel unavailable"
          aria-labelledby="unavailable-heading"
          role="status"
        >
          <h2 id="unavailable-heading">
            {outcome.ok || outcome.unavailable
              ? "Unavailable for these ages"
              : "These settings cannot be calculated"}
          </h2>
          <p>
            {outcome.ok
              ? "No regional results are available for these settings."
              : outcome.message}
          </p>
          <p className="small muted">
            Suppressed ONS cells are never treated as zero or filled in. Choose
            another age range or relationship status above.
          </p>
        </section>
      ) : (
        <>
      <div className="explorer-layout">
        {/* Map visualization */}
        <section className="panel map-card" aria-labelledby="map-heading">
          <div className="map-card-header">
            <h2 id="map-heading">UK Regional Map</h2>
            <span className="small">
              Select a region with a click, Enter or Space.
            </span>
          </div>

          <div className="svg-map-wrapper">
            <svg
              viewBox="0 0 360 490"
              className="uk-choropleth-svg"
              role="group"
              aria-label={`Interactive map of UK regions, shaded by ${SHADE_MODES[shade].label.toLowerCase()}`}
            >
              <defs>
                <filter id="map-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.25" />
                </filter>
              </defs>

              {rows.map((r) => {
                const pathData = REGION_PATHS[r.geo];
                if (!pathData) return null;
                const isSelected = r.geo === selectedGeo;
                // count/maxCount equals share/maxShare; selection never alters it.
                const value = shade === "share" ? r.count / maxCount : r.p / maxRate;
                const ratio = Math.max(0.15, Math.min(1, value));
                const ukShare = totalPool > 0 ? (r.count / totalPool) * 100 : 0;

                return (
                  <g
                    key={r.geo}
                    className={`map-group ${isSelected ? "selected" : ""}`}
                    onClick={() => setSelectedGeo(r.geo)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedGeo(r.geo);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${r.name}: ${Math.round(r.count).toLocaleString("en-GB")} estimated criteria matches; ${ukShare.toFixed(1)}% of UK criteria matches; ${(r.p * 100).toFixed(1)}% of selected-sex adults aged 18+ in this region`}
                    aria-pressed={isSelected}
                  >
                    <path
                      d={pathData.d}
                      className="map-path"
                      style={{ fillOpacity: 0.25 + ratio * 0.65 }}
                    />
                    <text
                      x={pathData.labelX}
                      y={pathData.labelY}
                      className="map-text"
                    >
                      {pathData.shortName}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <fieldset className="segmented">
            <legend className="small">Shade the map by</legend>
            {Object.entries(SHADE_MODES).map(([key, mode]) => (
              <label key={key}>
                <input
                  type="radio"
                  name="shade"
                  value={key}
                  checked={shade === key}
                  onChange={() => setShade(key as keyof typeof SHADE_MODES)}
                />
                {mode.label}
              </label>
            ))}
          </fieldset>
          <p className="small">
            {shade === "share"
              ? "Share of UK criteria matches: large regions shade darker because more people live there."
              : "Local match rate: the share of selected-sex adults aged 18+ in each region who meet the criteria, regardless of region size."}{" "}
            A dashed outline marks the selected region.
          </p>
          <div className="map-legend">
            <span className="small">{SHADE_MODES[shade].low}</span>
            <div className="legend-gradient" aria-hidden="true" />
            <span className="small">{SHADE_MODES[shade].high}</span>
          </div>
        </section>

        {/* Selected region spotlight */}
        <section className="panel region-spotlight" aria-labelledby="spotlight-heading">
          <h2 id="spotlight-heading" className="spotlight-title">
            {activeRegion.name}
          </h2>

          <div className="spotlight-stats">
            <div className="spotlight-metric">
              <strong className="stat-large">
                {Math.round(activeRegion.count).toLocaleString("en-GB")}
              </strong>
              <span className="small">estimated matches in region</span>
            </div>

            <div className="spotlight-grid">
              <div>
                <strong>{activeSharePct.toFixed(1)}%</strong>
                <span className="small">of UK matches</span>
              </div>
              <div>
                <strong>{(activeRegion.p * 100).toFixed(2)}%</strong>
                <span className="small">
                  Share of selected-sex local adults aged 18+
                </span>
              </div>
              <div>
                <strong>{Math.round(activeRegion.base).toLocaleString("en-GB")}</strong>
                <span className="small">adult baseline (18+)</span>
              </div>
            </div>
          </div>

          <p className="small muted">
            Calculated within local single-age and sex strata. English regions
            and Wales use their own Census 2021 relationship offsets; Scotland
            and Northern Ireland use England-and-Wales rates.
          </p>

          <Link
            className="button-link"
            href={
              "/" + shareFragment({ ...currentCriteria, geo: activeRegion.geo })
            }
          >
            Launch calculator for {activeRegion.name} ↗
          </Link>
        </section>
      </div>

      {/* Regional ranking table */}
      <section className="panel" aria-labelledby="table-heading">
        <h2 id="table-heading">All 12 UK Regions Ranked</h2>
        <div className="table-wrap">
          <table>
            <caption
              className="small"
              style={{ textAlign: "left", padding: "16px 0" }}
            >
              Adults aged 18+ and estimated pool by region, based on ONS mid-year
              population baselines.
            </caption>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Location</th>
                <th scope="col">Adults aged 18+</th>
                <th scope="col">Estimated matches</th>
                <th scope="col">Share of UK matches</th>
                <th scope="col">Local match rate</th>
                <th scope="col">Calculator</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, index) => {
                const share = totalPool > 0 ? (r.count / totalPool) * 100 : 0;
                const isSelected = r.geo === selectedGeo;

                return (
                  <tr
                    key={r.geo}
                    className={isSelected ? "row-highlight" : ""}
                    onClick={() => setSelectedGeo(r.geo)}
                    style={{ cursor: "pointer" }}
                  >
                    <td>
                      <span className="rank-badge">#{index + 1}</span>
                    </td>
                    <th scope="row">
                      <strong>{r.name}</strong>
                    </th>
                    <td className="compact-number">
                      {Math.round(r.base).toLocaleString("en-GB")}
                    </td>
                    <td className="compact-number">
                      <strong>{Math.round(r.count).toLocaleString("en-GB")}</strong>
                    </td>
                    <td>
                      <div className="share-cell">
                        <span className="small compact-number">
                          {share.toFixed(1)}%
                        </span>
                        <div className="mini-bar" aria-hidden="true">
                          <span style={{ width: `${Math.min(100, share * 3)}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className="compact-number">
                      {(r.p * 100).toFixed(2)}%
                    </td>
                    <td>
                      <Link
                        href={
                          "/" + shareFragment({ ...currentCriteria, geo: r.geo })
                        }
                        onClick={(e) => e.stopPropagation()}
                      >
                        Choose {r.name}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="small muted" style={{ marginTop: 20 }}>
          Regional population baselines come from ONS mid-2025 estimates. Any
          filter applied using a wider geographic proxy is disclosed in the
          calculator and methodology.
        </p>
        <Link href="/sources">View population source and retained tables</Link>
      </section>
        </>
      )}
    </SiteShell>
  );
}
