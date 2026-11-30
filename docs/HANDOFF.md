# Current Handoff

<!-- Workspace ID is index-tree/worktree-tree, excluding this file, docs/ACTIVE.md and SHARED_NOTES.md.
PowerShell from the checkout root: copy the index reported by git rev-parse --path-format=absolute --git-path index
to a unique temporary file and set GIT_INDEX_FILE to it. Use git update-index --force-remove -- docs/HANDOFF.md
docs/ACTIVE.md SHARED_NOTES.md, then git write-tree for the index ID. Run git -c core.autocrlf=false add -A
-- . ':(exclude)docs/HANDOFF.md' ':(exclude)docs/ACTIVE.md' ':(exclude)SHARED_NOTES.md' then git write-tree
for the worktree ID. Restore GIT_INDEX_FILE and remove the temporary index. Run these commands on the copy only. -->
- Project: UK Dating Pool Calculator
- Updated by: Codex GPT-6.2 Sol, high effort
- Updated at: 2026-11-30T20:57:39Z
- Root: repository root
- Branch: calculator-redesign
- Previous published HEAD: e5a8a358f57edc583cb4eaa16e2b1d05778cdf0a
- Tree: the handoff commit adds the continuity notes and updates the age-chart browser test.
- Workspace ID: 374b17930fc0c58c5cf7c538a3f22230e36a4f77/374b17930fc0c58c5cf7c538a3f22230e36a4f77
- Status: READY for review of the redesign and ADR-003 model decisions. GitHub verification of the handoff commit is pending.
- Routing: deterministic handoff and push follow-up, handled inline.
- Capabilities: bundle handover template and project Wayfinder checklist.
- Usage: not measured.

## Objective

Release a reproducible calculator with the redesign and source-backed 2025 model updates.

## Done

- Published the redesign and evidence updates on [calculator-redesign](https://github.com/passportpowell/uk-dating-pool-calculator-streamlit/tree/calculator-redesign).
- Recorded model decisions and remaining limitations in [ADR-003](DECISIONS.md#adr-003-evidence-bounded-income-smoothed-regional-relationships-household-children-2026-11-30).
- Changed the all-adult chart check to enter ages 18 and 90 through the controls. Dedicated tests still cover shared links.

## Verification

- Passed locally on the release worktree: production build, typecheck, lint, 57 unit tests, evidence regeneration, 11 source fingerprints and Chromium.
- Passed locally after the test update: Playwright Chromium browser suite.
- Failed in GitHub Actions at e5a8a35: the browser test timed out waiting for the 90+ label after fragment navigation. [Run 46509500374](https://github.com/passportpowell/uk-dating-pool-calculator-streamlit/actions/runs/46509500374)
- Pending: GitHub verification of the handoff commit.

## Next

1. Check the latest Verify calculator run on calculator-redesign. Review the browser log if it fails.
2. Review the redesign and ADR-003 decisions before integrating the branch into main.
3. Track the remaining model limitations and release work in [ACTIVE.md](ACTIVE.md).

## Pointers

- [Plan](PLAN.md), [audit remediation](AUDIT-REMEDIATION.md), [decisions](DECISIONS.md), [session log](../SHARED_NOTES.md).
