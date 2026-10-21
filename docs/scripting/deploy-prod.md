# deploy-prod.sh

**Location:** `platform/scripts/deploy-prod.sh`
**Type:** Bash

## Purpose

Production deploy on the host itself: build images, bring the stack up with the
prod compose file, then poll `/healthz` until the API is healthy (or time out
and dump logs). Intended to be invoked by CI/CD, often through SSM
RunShellScript (see [`deploy-ssm.sh`](./deploy-ssm.md)).

## Usage

```bash
cd /opt/govux/app/platform
bash scripts/deploy-prod.sh

# Skip the image rebuild (e.g. only config changed)
bash scripts/deploy-prod.sh --no-build
```

## Arguments

| Argument | Default | Meaning |
|----------|---------|---------|
| `--no-build` | off | Skip `docker build`; reuse existing images. |

## Environment

| Variable | Default | Meaning |
|----------|---------|---------|
| `GOVUX_ENV_FILE` | `/opt/govux/config/.env` | Env file passed to compose. |

## Behaviour / fixed values

- Compose file: `docker-compose.prod.yml`
- Health URL: `http://127.0.0.1:8000/healthz`
- Health check timeout: **300s** (5 min) — covers migrations + container startup
- Build timeout (practical): up to ~10 min on first build after a Dockerfile change

On success it prints the container status table and exits `0`. The frontend
(`:3000`) is checked too, but a slow frontend is a **non-blocking** warning.

On failure (health never comes up within the timeout) it prints container
status and the last lines of the `api` and `web` logs, then exits `1`.
