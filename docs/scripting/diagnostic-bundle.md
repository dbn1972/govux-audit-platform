# diagnostic-bundle.sh

**Location:** `platform/scripts/diagnostic-bundle.sh`
**Type:** Bash

## Purpose

Collect a structured, **redacted** support snapshot you can safely attach to a
ticket. Gathers versions, service status, adapter health, a metrics snapshot,
redacted config, and recent logs into a timestamped folder and a `.tar.gz`.

Secrets are masked — but still give the bundle a quick review before sharing.

## Usage

```bash
cd platform

# Dev compose
./scripts/diagnostic-bundle.sh

# Point at the prod compose file
./scripts/diagnostic-bundle.sh -f docker-compose.prod.yml
```

## Arguments

| Argument | Default | Meaning |
|----------|---------|---------|
| `-f`, `--file <compose-file>` | `docker-compose.yml` | Compose file to inspect. |

## What it collects

Into `govux-diagnostics-<timestamp>/`:

| File | Contents |
|------|----------|
| `version.txt` | Timestamp, compose file, git SHA/branch, Docker/Compose versions, `/healthz` result. |
| `services.txt` | `docker compose ps`. |
| `adapters.txt` | `/healthz`, Postgres `pg_isready`, Redis `ping`, and queue depths (`govux:audits`, `govux:audits:dlq`, `govux:public`). |
| `metrics.txt` | `/metrics` snapshot (may be token-gated). |
| `config-redacted.txt` | `GOVUX_*` / `POSTGRES_*` env with secrets/passwords/keys/tokens and connection-string credentials masked. |
| `logs/` | Last 300 lines per service: api, worker, scheduler, public-worker, web, db, redis. |
| `error-summary.txt` | Grep of error/critical/traceback/exception lines across the logs. |

Everything is then tarred to `govux-diagnostics-<timestamp>.tar.gz`.

## Redaction

- Any env var whose name contains `SECRET`, `PASSWORD`, `KEY`, or `TOKEN` is
  replaced with `********(redacted)`.
- Credentials inside connection strings (`scheme://user:pass@host`) are masked.
