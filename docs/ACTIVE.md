# Active workstream

Destination: release a reproducible calculator, then improve the statistical estimates and result UX.

Frontier

- [x] Reconcile both audits and record decisions.
- [x] Restore pinned population/joint evidence with fingerprints.
- [x] Correct aggregation, 90+, validation, missing cells and funnel reconciliation.
- [x] Replace invented children rates with labelled living-child age proxy; remove unsupported medical/correlation/confidence claims.
- [x] Repair visible inputs, relationship choices, height units, sharing, export/comparisons and exact relaxations.
- [x] Implement interactive Regional Data Explorer (ITL1 SVG choropleth, dynamic demographic filters, ranked share table, disclosures).
- [x] Redesign the calculator and shared site palette. Collapse result detail and optional filters, clarify denominator bars, and verify the local and Tailscale previews.
- [x] Default to light mode, add a saved dark mode choice, and clarify the two population shares with a population chart and age distribution.
- [x] Add hover, keyboard and touch inspection with match-count, rate and population views.
- [x] Audit the running page. Improve the theme control and add chart pinning, age drill-down, and a baseline overlay.
- [x] Hygiene cleanup: removed stray `.gitignore copy` tender scraper rules.
- [x] Verify the Phase 0 tests, fingerprints, lint, types and browser smoke in a disposable mirror with upstream evidence.
- [x] Publish the redesign and pinned evidence on calculator-redesign.
- [~] Reconcile the canonical NAS Git index (T0.9). The release branch uses GitHub main as its base.
- [x] Patch production dependencies (Next 16.4.6) and add build/evidence stamp. Included on the redesign branch.
- [x] Make extract regeneration reproducible and pin the mid-2025 ONS population release.
- [~] Improve income (done), regional relationship rates (done), children filter (Census household option added); suppressed legal-status intervals (T1.3) and regional qualification/ethnicity pending.
- [x] Improve result denominators, map comparison, scenario sharing, accessibility and calculation performance.

Fog-of-War: the production commit and Vercel settings are unverified. Remaining statistical coverage limits are recorded in ADR-002 and ADR-003.

- [ ] Verify the latest GitHub Actions run and review calculator-redesign for integration.

Blockers: owner review of D1–D3 and GitHub verification before integration.

Out of scope for this audit: deleting archives, renaming the repository or changing GitHub and Vercel settings.
