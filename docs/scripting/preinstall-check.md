# preinstall-check.sh

**Location:** `platform/scripts/preinstall-check.sh`
**Type:** Bash

## Purpose

Fail early, clearly, with remediation. Validates that the host is ready before
you try to bring the stack up, and separates **blocking** issues from
**warnings**. In production mode it also checks your `.env` secret posture.

Exit code: `0` = ready, `1` = one or more blocking issues.

## Usage

```bash
cd platform

# Dev prerequisites
./scripts/preinstall-check.sh

# Also validate production .env secrets
./scripts/preinstall-check.sh --prod

# Point at a specific env file
./scripts/preinstall-check.sh --prod --env-file /path/to/.env

# Help (prints the script's header comment)
./scripts/preinstall-check.sh --help
```

## Arguments

| Argument | Default | Meaning |
|----------|---------|---------|
| `--prod` | off (dev mode) | Also validate prod secrets in the env file. |
| `--env-file <path>` | `.env` | Env file to read when `--prod` is set. |
| `-h`, `--help` | — | Print usage and exit 0. |

## What it checks

**Runtime**
- `docker` present (Engine 24+)
- `docker compose` v2 plugin present
- Docker daemon reachable

**Resources**
- RAM ≥ 4 GB (warning below; browsers are heavy, 8 GB+ for prod workers)
- Free disk ≥ 10 GB (warning below; Playwright browsers + images are large)

**Ports free** — warns if any of these are already in use:
`3000` (web), `8000` (api), `5432` (postgres), `6379` (redis), `9000` (minio)

**Production secrets** (only with `--prod`)
- `GOVUX_JWT_SECRET` set and not the placeholder `change-me-in-prod`
- `GOVUX_SECRET_KEY` set and non-empty
- `POSTGRES_PASSWORD` set
- `GOVUX_JWT_SECRET` **must differ** from `GOVUX_SECRET_KEY` (one signs tokens,
  one encrypts secrets at rest) — this is a blocking failure if they match
- `GOVUX_CORS_ORIGINS` set (warning if unset — should be the real origin, not localhost)

## Reading the output

Each line is one of:
- ✔ pass
- ! warning (non-blocking, but worth fixing)
- ✗ blocking (must resolve before deploying)

The footer tallies passed / warnings / blocking. If blocking > 0 the script
exits `1` and prints "NOT READY".
