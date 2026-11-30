# UK Dating Pool Calculator

Estimate the number and share of selected-sex adults meeting requirements. Next.js/TypeScript app with separate calculator, explorer, sources and methodology pages.

## Run and verify

```sh
npm ci
npm test
npm run typecheck
npm run lint
npm run verify:evidence
pip install -r scripts/data/requirements.txt
npm run check:evidence   # re-reads every extracted cell from its original
npm run build
npm run test:browser     # Playwright smoke suite against a running build
npm start -- --hostname 127.0.0.1 --port 3000
```

On the NAS, use a disposable local verification mirror containing source/config/public evidence/tests, excluding `.env`, credentials and `.git`. The NAS remains canonical. GitHub Actions repeats checks on Linux.

## Evidence and limits

The denominator is all selected-sex adults aged 18+ in the chosen location. Population is pinned to ONS mid-2025 (the original mid-2024 edition is retained for comparison); age 90 includes the full 90+ group once. Calculate within local sex-and-age strata, then sum. Both-sex results add male and female counts; national results reconcile to twelve regions.

Qualification and ethnicity use observed joint Census 2021 counts (ages 18–19 use the Census 16–19 band). Other overlaps remain assumptions: the remaining filters are treated as independent within each stratum, and the result shows a warning beside the headline when two or more such filters are active. England/England-and-Wales rates are disclosed proxies elsewhere. Income uses HMRC total income before deductions, allowances and tax, for taxpayers, including pensions/investments, not salary alone; taxpayer counts are divided by resident adult population estimates. The sex-specific national rate is held inside the range that HMRC's published age tables (3.2 and 3.3) allow for each age band, found by linear programming, and the result shows that identification range; regions are scaled by their own HMRC Table 3.11 rate, with a visible national fallback above £200,000. Unverified calibrated tails, degree/postgraduate splits, correlation boosts and confidence claims are removed. Height uses measured England age-band/sex means (ages 18–24 borrow 16–24; private households, valid measurements) with an assumed spread and a two-spread model comparison.

Children can use the Census 2021 household measure (dependent children living in the household, measured jointly with living arrangement, age, sex and region) or Ipsos QD6/Table636/PDF page 172: under-18 children living permanently or temporarily with an adult who has parental responsibility. Published age rates are a proxy for both sexes; ages 18–24 use 16–24. The filter does not identify all children living elsewhere or all children ever had; grown-up children, adoption-specific rates and different co-parent counts are not established by it. The old fixed 43% childlessness multiplier is removed.

Single means not living in a couple. Single and partnered rates follow the Census 2021 single-year age curve, benchmarked to reproduce every LFS 2025 band, with Census regional offsets rebenchmarked to England and Wales. Partnered means a married/civil-partnered or cohabiting couple sharing a home; married people living apart are not identified by that category. Divorced/widowed describe legal status and can include new partners. For ages 30–69 their denominator is the matching LFS living-arrangement total; other ages need every legal-status cell in the band. Where a required cell is suppressed, the calculator and explorer show an explicit unavailable state naming the affected ages; suppressed cells are never treated as zero. Unsupported medical-risk and marriage-by-ethnicity claims are removed.

## Reproducibility

- `src/lib/calculator.ts`: input-validated calculation engine with regression tests (`calculator.test.ts`).
- `public/evidence/`: active extracts, original published files, publisher/table metadata and fingerprints. `.gitattributes` keeps these bytes unconverted on every OS.
- `scripts/data/verify-evidence.mjs`: fingerprint and invariant checks.
- `scripts/data/build_evidence.py`: re-reads every extracted cell from its retained original and rebuilds the derived extracts (mid-2025 population, income age bounds, regional income, smoothed and regional relationship rates, household children). `--check` fails CI on any mismatch.
- `scripts/data/prepare-evidence.mjs`: recovery from the existing local archive; not required on a fresh checkout because active evidence is supplied in the repository (verify its tracked state before publishing).
- `scripts/data/children_inspect.py`: prints the PDF fingerprint and relevant question/count text for manual verification. The full third-party PDF must remain outside deployment assets (keep it in the git-ignored `local-evidence/`, never `public/`); the application links to the publisher's copy. The limited factual extraction is retained with attribution and coverage notes.
- `docs/audit/`: audit reports and dispositions; `docs/archive/`: pre-remediation engine and historical notes. Original archive preservation must be checked in the canonical checkout.

Share links are created only on request and carry every canonical requirement in the URL fragment as `#c={v:2,criteria:...}`, which is never sent to the server; older `?c={v:1,...}` links still open. Exports retain requirements, stages, stratum calculations, source references, warnings and limitations. Comparisons stay in the current tab. The calculator uses no account, database, tracking service or project credential.

## Hosting and local remote access

Vercel Root Directory must be repository root, framework Next.js, build `npm run build`. If Root Directory still points to `temp-next-app`, change it to the repository root. Git push does not confirm production deployment.

The footer shows a private preview link only when `NEXT_PUBLIC_PRIVATE_PREVIEW_URL` is set at build time (for example in a local, git-ignored `.env.local`); no hostname is committed, so production builds omit it. For a local preview on port 3000 behind Tailscale:

```sh
tailscale serve --bg 3000
```

The link does not establish that service is running. No cloud or tailnet settings are changed by this project.

## Rights

Existing MIT `LICENSE` applies to project code. Original ONS/HMRC/NHS publisher attribution and applicable upstream terms, including Open Government Licence where supplied, remain attached to data. Third-party data are not relicensed under MIT. The Ipsos publication remains subject to its upstream rights and terms; the original PDF is linked rather than redistributed, and the limited factual extraction retains attribution and coverage notes.
