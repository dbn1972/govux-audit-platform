# GovUX Scripting Guide

A complete reference to every operational script in the GovUX Audit Platform:
what it does, why it exists, how to run it, and what it expects.

This guide is written for someone new to the platform. If you only read one
thing, read the [Quick reference](#quick-reference) table, then jump to the page
for the script you need.

---

## Where the scripts live

There are two script directories in the repo. They are separate on purpose.

| Directory | Scope | Run from |
|-----------|-------|----------|
| `platform/scripts/` | Day-to-day platform operations: setup, deploy, backup, diagnostics, catalogue build, screen verification | Mostly from `platform/` (the compose files live there) |
| `scripts/` (repo root) | Repo-wide tooling that isn't tied to a running stack | Repo root |

Most shell scripts `cd` to the correct directory themselves (they resolve their
own location), so you can usually invoke them by path from anywhere. The one
rule worth remembering: **the compose files live in `platform/`**, and the
scripts that talk to Docker Compose expect to run there.

---

## Quick reference

| Script | Purpose | Type |
|--------|---------|------|
| [`govux-setup.py`](./govux-setup.md) | Guided setup wizard: asks business questions, recommends a deployment tier, generates `.env` + Helm values | Python (stdlib only) |
| [`preinstall-check.sh`](./preinstall-check.md) | Validate prerequisites (Docker, RAM, disk, ports) and, for prod, `.env` secret posture | Bash |
| [`deploy-prod.sh`](./deploy-prod.md) | Build + deploy on the host, then wait for health | Bash |
| [`deploy-ssm.sh`](./deploy-ssm.md) | Deploy to a remote EC2 instance over AWS SSM, with live status polling | Bash |
| [`build-airgap-bundle.sh`](./build-airgap-bundle.md) | Produce a self-contained tarball that installs the whole stack in an air-gapped enclave | Bash |
| [`govux-backup.sh`](./govux-backup.md) | Postgres backup / **verified** restore drill / restore / list | Bash |
| [`diagnostic-bundle.sh`](./diagnostic-bundle.md) | Collect a redacted support snapshot (status, logs, config) | Bash |
| [`email-doctor.sh`](./email-doctor.md) | Diagnose and fix the OTP email relay (the common "502 on OTP request" bug) | Bash |
| [`build_guideline_catalogue.py`](./build_guideline_catalogue.md) | Regenerate the unified guideline catalogue CSV from WCAG + tools + UX4G sources | Python |
| [`verify_screens.py`](./verify_screens.md) | Static check that every frontend route is well-formed **and reachable** | Python |
| [`generate-sbom.sh`](./generate-sbom.md) | Generate CycloneDX SBOMs for backend, engine, frontend, and base images | Bash |

---

## Conventions used across the scripts

These scripts don't all share one flag convention — here's the shape of each family so nothing surprises you.

- **Shell scripts** use short/long flags (`--prod`, `-f <file>`) plus `GOVUX_*`
  environment variables for overrides. Flags win over env vars where both exist.
- **Python scripts** use `argparse` long options (`--answers`, `--out`,
  `--dry-run`).
- **Exit codes** matter: `0` = success/ready, non-zero = a real failure you
  should act on. `preinstall-check.sh` and `verify_screens.py` are designed to
  gate CI on their exit code.
- **Secrets are never printed.** Scripts that touch secrets (`govux-setup.py`,
  `email-doctor.sh`, `diagnostic-bundle.sh`) generate, mask, or redact them —
  they never echo a secret value to the console or into a file world-readably.

---

## Typical first-time flow (dev)

```bash
cd platform

# 1. Check your machine is ready (Docker, RAM, disk, ports free)
./scripts/preinstall-check.sh

# 2. Bring the stack up
docker compose up --build

# 3. Confirm every screen renders and is reachable
python3 scripts/verify_screens.py
```

## Typical first-time flow (production)

```bash
# 1. Generate a sized deployment plan + secrets (interactive, or --answers file)
python3 platform/scripts/govux-setup.py --out ./deploy-out

# 2. Validate the generated secrets and host prerequisites
cd platform
./scripts/preinstall-check.sh --prod --env-file ../deploy-out/.env

# 3. Deploy (on the host, or remotely via SSM)
./scripts/deploy-prod.sh
#   or: ./scripts/deploy-ssm.sh --timeout 900

# 4. Before go-live: take a backup and prove it restores
./scripts/govux-backup.sh backup
./scripts/govux-backup.sh verify ./backups/govux-<timestamp>.dump
```

---

## How these fit the platform's invariants

A few scripts exist specifically to protect the platform's core rules:

- **`verify_screens.py`** enforces that every route is reachable from the
  `NAV`/AppShell navigation — a route built but linked from nowhere fails CI.
- **`govux-backup.sh verify`** asserts the gov-only CHECK constraints
  (`chk_gov_email`, `chk_gov_domain`, `chk_gov_invite_email`) survive a restore,
  because the `.gov.in`/`.nic.in` restriction lives in the schema.
- **`build_guideline_catalogue.py`** re-derives the audit inventory from live
  tool versions so it can't silently drift, and files anything non-deterministic
  as `manual` so it never inflates the deterministic score.
- **`email-doctor.sh`** explains why production refuses console-OTP (it would
  write the only auth factor to a log) and configures the relay through the
  encrypted settings store rather than raw SQL.

See [`CLAUDE.md`](../../CLAUDE.md) and [`PRODUCT.md`](../../PRODUCT.md) for the
full invariant list.
