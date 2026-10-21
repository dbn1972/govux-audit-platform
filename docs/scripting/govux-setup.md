# govux-setup.py

**Location:** `platform/scripts/govux-setup.py`
**Type:** Python 3 (standard library only — no dependencies to install)

## Purpose

A guided setup wizard and architecture-recommendation engine. You answer a few
business-level questions (how many users, is HA required, what network posture)
and it:

1. Recommends a deployment **tier** — Small / Medium / Enterprise / HA.
2. Generates a secure `.env` with freshly generated, unique secrets.
3. For K8s tiers, generates a `helm-values.yaml` sized to the tier.
4. Writes an operator handoff summary (`SETUP_SUMMARY.md`).

It never prints secrets: they're written to `.env` at mode `0600`.

## Usage

```bash
# Interactive wizard (prompts for each answer, Enter accepts the default)
python3 scripts/govux-setup.py

# Non-interactive, from an answers file (for CI/DevOps)
python3 scripts/govux-setup.py --answers ans.json

# Preview the recommendation without writing any files
python3 scripts/govux-setup.py --answers ans.json --dry-run

# Choose the output directory
python3 scripts/govux-setup.py --out ./deploy-out
```

## Arguments

| Argument | Default | Meaning |
|----------|---------|---------|
| `--answers <file>` | (none) | JSON answers file for non-interactive runs. If omitted and stdin is a TTY, the interactive wizard runs; if omitted and non-interactive, it exits with code 2. |
| `--out <dir>` | `deploy-out` | Output directory for generated files. |
| `--dry-run` | off | Print the recommendation and exit without writing files. |

## The answers file

See `platform/scripts/setup-answers.example.json`. Every key has a default, so a
partial file is fine — missing keys fall back to the question defaults.

| Key | Type | Example | Notes |
|-----|------|---------|-------|
| `purpose` | `trial` \| `internal` \| `production` | `production` | A `trial` is always sized Small. |
| `total_users` | int | `80000` | Drives tier sizing. |
| `concurrent_users` | int | `1500` | Drives tier sizing. |
| `monthly_growth_gb` | int | `50` | Drives tier sizing. |
| `ha_required` | bool | `true` | Forces the HA tier. |
| `downtime_acceptable` | bool | `false` | `false` forces the HA tier. |
| `target` | `onprem` \| `private_cloud` \| `public_cloud` | `private_cloud` | Where it runs. |
| `network` | `standard` \| `restricted` \| `airgapped` | `standard` | Restricted/air-gapped disables external CrUX calls. |
| `compliance` | `standard` \| `dpdp` \| `certin` | `dpdp` | Adds compliance notes (retention, restore drill). |
| `sso_required` | bool | `true` | Adds an OIDC integration note (SSO is not shipped). |
| `cors_origin` | string | `https://govux.gov.in` | Public frontend origin; also used as the ingress host. |

## How the tier is chosen

Roughly, in order (later rules override earlier ones):

- `production` -> at least **Medium**
- `> 2000` users OR `> 100` concurrent -> **Medium**
- `> 50000` users OR `> 1000` concurrent OR `> 200 GB/mo` -> **Enterprise**
- `ha_required` OR `downtime_acceptable = false` -> **HA**
- `purpose = trial` -> always **Small**

Enterprise and HA tiers are Kubernetes (Helm); Small/Medium are Docker Compose.

## Output

Written to `--out` (default `deploy-out/`):

- `.env` (mode `0600`) — generated secrets: `GOVUX_JWT_SECRET` and
  `GOVUX_SECRET_KEY` are distinct by construction.
- `SETUP_SUMMARY.md` — your answers, the recommended architecture, operator notes.
- `helm-values.yaml` — only for Enterprise/HA tiers.

## Next step

```bash
cd platform && ./scripts/preinstall-check.sh --prod --env-file ../deploy-out/.env
```
