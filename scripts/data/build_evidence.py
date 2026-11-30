"""Rebuild and check the calculator's evidence extracts from the retained originals.

    python scripts/data/build_evidence.py           # rewrite derived extracts
    python scripts/data/build_evidence.py --check   # exit 1 if any extract differs

The check re-reads every source cell referenced by evidence.json and filters.json,
so editing an extracted number without changing its original now fails. Derived
extracts (mid-2025 population, income age bounds, regional income, smoothed and
regional relationship rates, Census household children) are regenerated and
compared with the committed files.

Requires: openpyxl, odfpy, pandas, numpy, scipy.
"""
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
import openpyxl
import pandas as pd
from scipy.optimize import linprog

ROOT = Path(__file__).resolve().parents[2]
EV = ROOT / "public" / "evidence"
SRC = EV / "sources"
CHECK = "--check" in sys.argv
SEXES = ("Males", "Females")
CENSUS_SEX = {"Males": "Male", "Females": "Female"}
EW_REGIONS = ["E12000001", "E12000002", "E12000003", "E12000004", "E12000005",
              "E12000006", "E12000007", "E12000008", "E12000009", "W92000004"]
ENGLAND_REGIONS = EW_REGIONS[:-1]
failures: list[str] = []


def fail(msg: str) -> None:
    failures.append(msg)


def load(name: str):
    return json.loads((EV / name).read_text(encoding="utf-8"))


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def col_index(letters: str) -> int:
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n - 1


def split_ref(ref: str):
    sheet, cell = ref.rsplit("!", 1)
    letters = "".join(c for c in cell if c.isalpha())
    return sheet, letters, int(cell[len(letters):])


class Book:
    """Cell lookups by 'Sheet!A1' for xlsx (openpyxl) and ods (pandas)."""

    def __init__(self, path: Path):
        self.path = path
        if path.suffix == ".ods":
            self.frames = pd.read_excel(path, sheet_name=None, header=None, engine="odf")
        else:
            self.wb = openpyxl.load_workbook(path, data_only=True)

    def cell(self, ref: str):
        sheet, letters, row = split_ref(ref)
        if self.path.suffix == ".ods":
            v = self.frames[sheet].iat[row - 1, col_index(letters)]
            return None if pd.isna(v) else v
        return self.wb[sheet][f"{letters}{row}"].value


def close(a: float, b: float, rel: float = 1e-9) -> bool:
    return abs(a - b) <= rel * max(1.0, abs(a), abs(b))


# ---------------------------------------------------------------- population
def population_from(path: Path, codes: list[str]):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    out = {code: {} for code in codes}
    for sex in ("Persons", "Males", "Females"):
        ws = wb[f"MYE2 - {sex}"]
        for i, row in enumerate(ws.iter_rows(min_row=1, values_only=True), start=1):
            if row[0] in out:
                out[row[0]]["name"] = row[1]
                out[row[0]][sex] = [int(v) for v in row[4:95]]
                out[row[0]].setdefault("sourceRows", {})[sex] = f"MYE2 - {sex}!E{i}:CQ{i}"
    return out


evidence = load("evidence.json")
filters = load("filters.json")
codes = list(evidence["population"])
pop24 = population_from(SRC / "mye24tablesuk.xlsx", codes)
for code in codes:
    for sex in ("Persons", "Males", "Females"):
        if pop24[code].get(sex) != evidence["population"][code][sex]:
            fail(f"population mid-2024 {code} {sex} differs from MYE2")
pop25 = population_from(SRC / "mye25tablesuk.xlsx", codes)
for code in codes:
    p = pop25[code]
    p["name"] = evidence["population"][code]["name"]
    for i in range(91):
        if p["Males"][i] + p["Females"][i] != p["Persons"][i]:
            fail(f"mid-2025 {code} age {i}: Persons != Males + Females")
POP = {code: pop25[code] for code in codes}

# ------------------------------------------------- existing extracts vs cells
la = Book(SRC / "living-arrangements.xlsx")
for r in evidence["relationships"]:
    v = la.cell(r["cell"])
    if isinstance(r["count"], (int, float)):
        if not isinstance(v, (int, float)) or not close(v, r["count"]):
            fail(f"relationship {r['cell']}: extract {r['count']} vs source {v}")
    elif isinstance(v, (int, float)):
        fail(f"relationship {r['cell']}: suppressed in extract but source has {v}")
hmrc = Book(SRC / "hmrc-2023-24.ods")
for sex, rows in filters["income"].items():
    for b in rows:
        v = hmrc.cell(b["cell"])
        if v is None or not close(float(v) * 1000, b["taxpayers"]):
            fail(f"income {b['cell']}: extract {b['taxpayers']} vs source {v}")
hse = Book(SRC / "hse-2024.xlsx")
for sex, rows in filters["health"].items():
    for h in rows:
        v = hse.cell(h["heightCell"])
        if v is None or not close(float(v), h["mean"]):
            fail(f"height {h['heightCell']}: extract {h['mean']} vs source {v}")
        for rate, ref in zip(h["bmi"], h["bmiCells"]):
            v = hse.cell(ref)
            ok = rate is None if not isinstance(v, (int, float)) else close(float(v) / 100, rate)
            if not ok:
                fail(f"BMI {ref}: extract {rate} vs source {v}")
ori = Book(SRC / "orientation-2024.xlsx")
for sex, bands in filters["orientationByAgeSex"].items():
    for band in bands:
        for key, c in band["categories"].items():
            v = ori.cell(c["cell"])
            ok = c["rate"] is None if not isinstance(v, (int, float)) else close(float(v) / 100, c["rate"])
            if not ok:
                fail(f"orientation {c['cell']}: extract {c['rate']} vs source {v}")
joint = json.loads((SRC / "joint-census-api.json").read_text(encoding="utf-8"))["observations"]
for r in filters["jointCensus"]:
    v = joint[int(r["ref"].split("[")[1].rstrip("]"))]["observation"]
    if v != r["count"]:
        fail(f"joint census {r['ref']}: extract {r['count']} vs source {v}")


# --------------------------------------------------------- income age bounds
LOWS = [0, 15000, 20000, 30000, 40000, 50000, 70000, 100000, 150000, 200000, 300000, 500000, 1000000]
HIGHS = LOWS[1:] + [None]
THRESHOLDS = [20000, 30000, 40000, 50000, 70000, 100000, 150000, 200000, 300000, 500000, 1000000]
AGE_BANDS = [("Under 20", 18, 19, 16), ("20-24", 20, 24, 20), ("25-29", 25, 29, 25),
             ("30-34", 30, 34, 30), ("35-39", 35, 39, 35), ("40-44", 40, 44, 40),
             ("45-49", 45, 49, 45), ("50-54", 50, 54, 50), ("55-59", 55, 59, 55),
             ("60-64", 60, 64, 60), ("65-69", 65, 69, 65), ("70-74", 70, 74, 70),
             ("75 and over", 75, 90, 75)]


def r3(v: float) -> float:
    """Half a unit in the third significant figure (HMRC rounding)."""
    return 0.5 if v == 0 else 0.5 * 10 ** (math.floor(math.log10(abs(v))) - 2)


def income_bounds(sex: str):
    label = "Male" if sex == "Males" else "Female"
    t32 = hmrc.frames["Table_3_2"]
    rows = [(r[0], float(r[2]), float(r[3]), float(r[5])) for _, r in t32.iterrows()
            if r[1] == label and r[0] in {b[0] for b in AGE_BANDS}]
    t33 = hmrc.frames["Table_3_3_before_tax"]
    brackets = [(float(r[2]), float(r[3])) for _, r in t33.iterrows()
                if r[1] == label and isinstance(r[0], (int, float))]
    assert len(rows) == 13 and len(brackets) == 13, (len(rows), len(brackets))
    R, J = len(rows), len(LOWS)
    nv = 2 * R * J
    xi = lambda a, j: a * J + j
    yi = lambda a, j: R * J + a * J + j
    A, b = [], []

    def le(coefs, bound):
        row = np.zeros(nv)
        for i, c in coefs:
            row[i] += c
        A.append(row)
        b.append(bound)

    for a, (_, n, med, mean) in enumerate(rows):
        tn = r3(n)
        le([(xi(a, j), 1) for j in range(J)], n + tn)
        le([(xi(a, j), -1) for j in range(J)], -(n - tn))
        le([(yi(a, j), 1) for j in range(J)], (mean + 50) * (n + tn) / 1000)
        le([(yi(a, j), -1) for j in range(J)], -(mean - 50) * (n - tn) / 1000)
        for j in range(J):
            le([(yi(a, j), -1), (xi(a, j), LOWS[j] / 1000)], 0)
            if HIGHS[j] is not None:
                le([(yi(a, j), 1), (xi(a, j), -HIGHS[j] / 1000)], 0)
        kup = max(j for j in range(J) if LOWS[j] <= med + 50)
        klo = max(j for j in range(J) if LOWS[j] <= med - 50)
        le([(xi(a, j), 1) for j in range(kup + 1, J)], 0.5 * (n + tn))
        le([(xi(a, j), -1) for j in range(klo, J)], -0.5 * (n - tn))
    for j, (count, amount) in enumerate(brackets):
        le([(xi(a, j), 1) for a in range(R)], count + r3(count))
        le([(xi(a, j), -1) for a in range(R)], -(count - r3(count)))
        le([(yi(a, j), 1) for a in range(R)], amount + r3(amount))
        le([(yi(a, j), -1) for a in range(R)], -(amount - r3(amount)))
    A, b = np.array(A), np.array(b)
    uk = POP["K02000001"][sex]
    out = []
    for a, (lab, lo_age, hi_age, pop_from) in enumerate(AGE_BANDS):
        pop = sum(uk[pop_from:hi_age + 1])
        bounds = {}
        for T in THRESHOLDS:
            c = np.zeros(nv)
            for j in range(J):
                if LOWS[j] >= T:
                    c[xi(a, j)] = 1
            lo = linprog(c, A_ub=A, b_ub=b, bounds=(0, None), method="highs")
            hi = linprog(-c, A_ub=A, b_ub=b, bounds=(0, None), method="highs")
            if lo.status or hi.status:
                raise SystemExit(f"income LP infeasible: {sex} {lab} {T}")
            bounds[str(T)] = [round(lo.fun * 1000 / pop, 8), round(-hi.fun * 1000 / pop, 8)]
        # £75k sits inside the £70k–£100k bracket: P(>=100k) <= P(>=75k) <= P(>=70k).
        bounds["75000"] = [bounds["100000"][0], bounds["70000"][1]]
        out.append({"label": lab, "min": lo_age, "max": hi_age, "populationAges": [pop_from, hi_age],
                    "bounds": bounds})
    return out


# ---------------------------------------------------------- regional income
T311_GEO = {"United Kingdom": "K02000001", "England": "E92000001", "North East": "E12000001",
            "North West": "E12000002", "Yorkshire and the Humber": "E12000003",
            "East Midlands": "E12000004", "West Midlands": "E12000005",
            "East of England": "E12000006", "London": "E12000007", "South East": "E12000008",
            "South West": "E12000009", "Wales": "W92000004", "Scotland": "S92000003",
            "Northern Ireland": "N92000002"}


def regional_income():
    frame = hmrc.frames["Table_3_11"]
    out = {}
    for i, r in frame.iterrows():
        geo, sex = T311_GEO.get(r[0]), {"Male": "Males", "Female": "Females"}.get(r[1])
        if not geo or not sex or not isinstance(r[2], (int, float)):
            continue
        entry = out.setdefault(geo, {}).setdefault(sex, {"lows": [], "taxpayers": [], "cells": []})
        entry["lows"].append(int(r[2]))
        entry["taxpayers"].append(int(round(float(r[11]) * 1000)) if isinstance(r[11], (int, float)) else None)
        entry["cells"].append(f"Table_3_11!L{i + 1}")
    for geo, sexes in out.items():
        for sex, e in sexes.items():
            adults = sum(POP[geo][sex][18:])
            e["adults18plus"] = adults
            e["topLow"] = max(e["lows"])
    return out


# ---------------------------------------------------- relationship smoothing
def census(name: str):
    rows = []
    for o in json.loads((SRC / name).read_text(encoding="utf-8"))["observations"]:
        rows.append(({d["dimension_id"]: d["option_id"] for d in o["dimensions"]}, o["observation"]))
    return rows


def sigmoid(x):
    return 1 / (1 + np.exp(-x))


def logit(p):
    return np.log(p / (1 - p))


def lfs_single_rate(sex: str):
    bands = {}
    for r in evidence["relationships"]:
        if r["mode"] == "living" and r["sex"] == sex:
            if not isinstance(r["count"], (int, float)):
                raise SystemExit(f"LFS living cell suppressed: {r['cell']}")
            b = bands.setdefault(r["age"], [0.0, 0.0])
            b[1] += r["count"]
            if r["category"].startswith("Not living in a couple"):
                b[0] += r["count"]
    out = []
    for label, (single, total) in bands.items():
        nums = [int(x) for x in label.split() if x.isdigit()]
        out.append((nums[0], nums[1] if len(nums) > 1 else 90, single / total, label))
    return sorted(out)


def smooth_single(sex: str):
    """2021 Census single-year shape, benchmarked to every LFS 2025 band (T2.1)."""
    single = np.zeros(91)
    total = np.zeros(91)
    for dims, n in census("census-living-single-year.json"):
        if dims["sex"] != ("2" if sex == "Males" else "1") or dims["living_arrangements_5a"] == "-8":
            continue
        age = min(90, int(dims["resident_age_101a"]))
        total[age] += n
        if dims["living_arrangements_5a"] == "4":
            single[age] += n
    ages = np.arange(18, 91)
    shape = logit(single[18:] / total[18:])
    w = np.array(POP["K04000001"][sex][18:91], dtype=float)
    bands = lfs_single_rate(sex)
    knots = np.array([np.average(np.arange(lo, hi + 1), weights=w[lo - 18:hi - 17]) for lo, hi, _, _ in bands])
    target = np.array([rate for _, _, rate, _ in bands])
    basis = np.zeros((len(ages), len(knots)))
    for k in range(len(knots)):
        e = np.zeros(len(knots))
        e[k] = 1
        basis[:, k] = np.interp(ages, knots, e)
    delta = np.zeros(len(knots))
    for _ in range(50):
        p = sigmoid(shape + basis @ delta)
        F = np.zeros(len(bands))
        Jm = np.zeros((len(bands), len(knots)))
        for bi, (lo, hi, rate, _) in enumerate(bands):
            s = slice(lo - 18, hi - 17)
            ww = w[s] / w[s].sum()
            F[bi] = ww @ p[s] - rate
            Jm[bi] = (ww * p[s] * (1 - p[s])) @ basis[s]
        if np.max(np.abs(F)) < 1e-12:
            break
        delta -= np.linalg.solve(Jm, F)
    p = sigmoid(shape + basis @ delta)
    for lo, hi, rate, label in bands:
        s = slice(lo - 18, hi - 17)
        if abs(np.average(p[s], weights=w[s]) - rate) > 1e-9:
            fail(f"smoothed single rate does not reproduce LFS {sex} {label}")
    steps = np.abs(np.diff(p))
    return {
        "rates": [round(float(v), 10) for v in p],
        "census2021": [round(float(v), 10) for v in sigmoid(shape)],
        "bands": [{"label": label, "min": lo, "max": hi, "lfs": round(rate, 10)} for lo, hi, rate, label in bands],
        "knots": [round(float(k), 6) for k in knots],
        "delta": [round(float(d), 8) for d in delta],
        "maxAnnualChangePts": round(float(steps.max() * 100), 4),
    }


CENSUS_8D = {"2": (18, 24), "3": (25, 34), "4": (35, 44), "5": (45, 54), "6": (55, 64), "7": (65, 74), "8": (75, 90)}


def regional_single(national: dict):
    """Census 2021 regional logit offsets, rebenchmarked to the E&W rate at each age (T2.2)."""
    counts = {}
    for dims, n in census("census-living-regional.json"):
        band = CENSUS_8D.get(dims["resident_age_8d"])
        if not band or dims["living_arrangements_5a"] == "-8":
            continue
        sex = "Males" if dims["sex"] == "2" else "Females"
        key = (dims["rgn"], sex, band)
        c = counts.setdefault(key, [0, 0])
        c[1] += n
        if dims["living_arrangements_5a"] == "4":
            c[0] += n
    out = {g: {} for g in EW_REGIONS + ["E92000001"]}
    offsets = {g: {} for g in EW_REGIONS}
    for sex in SEXES:
        p = np.array(national[sex]["rates"])
        off = np.zeros((len(EW_REGIONS), 73))
        for band in CENSUS_8D.values():
            ew = [sum(counts[(g, sex, band)][i] for g in EW_REGIONS) for i in (0, 1)]
            for gi, g in enumerate(EW_REGIONS):
                s, t = counts[(g, sex, band)]
                o = float(logit(s / t) - logit(ew[0] / ew[1]))
                off[gi, band[0] - 18:band[1] - 17] = o
                offsets[g].setdefault(sex, []).append({"min": band[0], "max": band[1], "logitOffset": round(o, 8)})
        weights = np.array([POP[g][sex][18:91] for g in EW_REGIONS], dtype=float)
        rates = np.zeros_like(off)
        for ai in range(73):
            wa = weights[:, ai] / weights[:, ai].sum()
            lo_k, hi_k = -10.0, 10.0
            for _ in range(200):
                k = (lo_k + hi_k) / 2
                if wa @ sigmoid(logit(p[ai]) + off[:, ai] + k) > p[ai]:
                    hi_k = k
                else:
                    lo_k = k
            rates[:, ai] = sigmoid(logit(p[ai]) + off[:, ai] + (lo_k + hi_k) / 2)
            if abs(wa @ rates[:, ai] - p[ai]) > 1e-9:
                fail(f"regional single rates do not reproduce E&W {sex} age {ai + 18}")
        for gi, g in enumerate(EW_REGIONS):
            out[g][sex] = [round(float(v), 10) for v in rates[gi]]
        eng = weights[:9] * rates[:9]
        out["E92000001"][sex] = [round(float(v), 10) for v in eng.sum(0) / weights[:9].sum(0)]
    return out, offsets


# ------------------------------------------------- household dependent children
CENSUS_17A = {"3": "18-19", "4": "20-24", "5": "25-29", "6": "30-34", "7": "35-39", "8": "40-44",
              "9": "45-49", "10": "50-54", "11": "55-59", "12": "60-64", "13": "65-69",
              "14": "70-74", "15": "75-79", "16": "80-84", "17": "85+"}


def household_children():
    """Counts by geography, sex, Census age band, living group and dependent-children status."""
    out = {}
    for dims, n in census("census-children-living.json"):
        band = CENSUS_17A.get(dims["resident_age_17a"])
        la5, dep = dims["living_arrangements_5a"], dims["hh_dependent_children_3a"]
        if not band or la5 == "-8" or dep == "-8":
            continue
        sex = "Males" if dims["sex"] == "2" else "Females"
        group = "single" if la5 == "4" else "couple"
        for geo in (dims["rgn"], "K04000001") + (("E92000001",) if dims["rgn"] in ENGLAND_REGIONS else ()):
            cell = out.setdefault(geo, {}).setdefault(sex, {}).setdefault(band, {"single": [0, 0], "couple": [0, 0]})
            cell[group][0 if dep == "0" else 1] += n
    return out


# ------------------------------------------------------------------ assemble
national_single = {sex: smooth_single(sex) for sex in SEXES}
regional_rates, regional_offsets = regional_single(national_single)
derived = {
    "description": "Derived extracts rebuilt by scripts/data/build_evidence.py from retained originals.",
    "populationEdition": "Mid-2025",
    "inputs": {name: sha256(SRC / name) for name in [
        "mye25tablesuk.xlsx", "hmrc-2023-24.ods", "living-arrangements.xlsx",
        "census-living-single-year.json", "census-living-regional.json", "census-children-living.json"]},
    "incomeAgeBounds": {sex: income_bounds(sex) for sex in SEXES},
    "incomeRegional": regional_income(),
    "singleNational": national_single,
    "singleRegional": regional_rates,
    "singleRegionalOffsets": regional_offsets,
    "householdChildren": household_children(),
}
population = {"edition": "Mid-2025", "file": "sources/mye25tablesuk.xlsx", "population": POP}


def canonical(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def numbers_close(a, b) -> bool:
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(numbers_close(a[k], b[k]) for k in a)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(numbers_close(x, y) for x, y in zip(a, b))
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return close(float(a), float(b), 1e-6)
    return a == b


for name, obj in (("derived.json", derived), ("population-mid2025.json", population)):
    path = EV / name
    if CHECK:
        if not path.exists() or not numbers_close(json.loads(path.read_text(encoding="utf-8")), obj):
            fail(f"{name} differs from a rebuild of its originals")
    else:
        path.write_text(canonical(obj) + "\n", encoding="utf-8", newline="\n")

if failures:
    print("\n".join(f"FAIL {f}" for f in failures))
    sys.exit(1)
print(("Checked" if CHECK else "Rebuilt") + " every extracted cell and derived extract against the retained originals.")
for sex in SEXES:
    s = national_single[sex]
    print(f"  {sex}: smoothed single rates reproduce {len(s['bands'])} LFS bands; max annual change {s['maxAnnualChangePts']} pts")
