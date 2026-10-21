# build_guideline_catalogue.py

**Location:** `platform/scripts/build_guideline_catalogue.py`
**Type:** Python 3

## Purpose

Build the unified GovUX guideline catalogue CSV — one row per checkable
guideline across every source the platform audits against, each tagged with how
far it can be automated. It's a **generator**, not a hand-maintained sheet, so
upgrading axe-core or Lighthouse re-derives the inventory instead of silently
drifting from it.

## Usage

```bash
cd platform/backend   # (adjust to wherever you keep the source CSVs)

python3 ../scripts/build_guideline_catalogue.py \
    --mastersheet "Guidelines Mastersheet v.3.0.0 - Master Sheet.csv" \
    --tools /tmp/tools.json \
    --out data/guideline_catalogue.csv
```

## Arguments

| Argument | Required | Default | Meaning |
|----------|----------|---------|---------|
| `--mastersheet <path>` | yes | — | The UX4G mastersheet CSV (v3.0.0, ~412 rows). |
| `--tools <path>` | yes | — | JSON export of installed axe-core + Lighthouse rules. |
| `--wcag <path>` | no | `data/wcag22_aa.csv` | Canonical WCAG 2.2 A/AA success-criteria list. Must be supplied, not reconstructed from tool metadata. |
| `--out <path>` | no | `data/guideline_catalogue.csv` | Output CSV path (parent dirs created). |

## Sources merged

| Source | What it contributes |
|--------|---------------------|
| WCAG 2.2 A/AA | Canonical success criteria. Marked `automated` only where an axe rule covers the SC; otherwise `manual` (assessor judgement). |
| Lighthouse | Live audit list read from the installed package. |
| axe-core | Live rule list read from the installed package. |
| UX4G Mastersheet v3.0.0 | The 412-row sheet, mapped to GovUX categories. |
| GovUX-unique | Detectors this platform has that no external source covers (RTI link, security headers, overlay detection, cross-browser matrix, etc.). |
| Nielsen heuristics | The 10 usability heuristics — always `manual`, for assessor reports. |

## Automation levels

| Level | Meaning |
|-------|---------|
| `automated` | Deterministic pass/fail, no human judgement — **safe for the score**. |
| `assisted` | Machine narrows it down, a human decides — flagged for review. |
| `manual` | Judgement only — assessor checklist, **never scored**. |

## Output columns

`catalogue_id`, `source`, `family`, `title`, `automation`, `tool`,
`govux_category`, `reference`, `notes`.

## Why the defaults are conservative

Anything with an unrecognised automatability value in the mastersheet's "AI
Support" column is filed as `manual` — a safe default that never inflates the
deterministic score. The script prints a count of such rows at the end.

The script prints summary tallies (by source, by automation level) after
writing, so you can sanity-check a run at a glance.
