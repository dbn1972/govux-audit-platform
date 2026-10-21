# build-airgap-bundle.sh

**Location:** `platform/scripts/build-airgap-bundle.sh`
**Type:** Bash

## Purpose

Build a self-contained tarball that installs the entire stack inside a
restricted or air-gapped enclave with **no online dependency**. Run it on a
**connected** machine; transfer the resulting `.tar.gz` into the enclave.

The bundle packages the app + base container images, an air-gapped compose file
(`pull_policy: never`), config templates, the enclave installer, a manifest, and
SHA-256 checksums.

## Usage

```bash
cd platform

# Full bundle (builds app images, pulls base images, saves images.tar)
./scripts/build-airgap-bundle.sh

# Pin the image tag
TAG=1.1 ./scripts/build-airgap-bundle.sh

# Scaffolding only — skip images.tar (fast; used in CI/tests)
./scripts/build-airgap-bundle.sh --skip-images

# Custom output bundle name
./scripts/build-airgap-bundle.sh --out=govux-airgap-custom
```

## Arguments

| Argument | Default | Meaning |
|----------|---------|---------|
| `--skip-images` | off | Don't build/pull/save images. Produces scaffolding only (no `images.tar`). |
| `--out=<name>` | `govux-airgap-<TAG>` | Output bundle directory/tarball name. |

## Environment

| Variable | Default | Meaning |
|----------|---------|---------|
| `TAG` | `1.1` | Image tag for `govux/backend` and `govux/frontend`. |

## Images baked in

- Base: `pgvector/pgvector:pg16`, `redis:7`, `minio/minio:latest`
- App: `govux/backend:<TAG>`, `govux/frontend:<TAG>`

## Bundle contents

| File | Purpose |
|------|---------|
| `images.tar` | All container images (`docker save`). Omitted with `--skip-images`. |
| `docker-compose.airgap.yml` | Single-node compose using pre-loaded images (`pull_policy: never`). |
| `.env.example` | Config template — copy to `.env` and set real secrets in the enclave. |
| `scripts/` | `preinstall-check.sh`, `diagnostic-bundle.sh`. |
| `load-and-run.sh` | The enclave installer (see below). |
| `MANIFEST.txt` | Tag, git SHA, image list, and the air-gapped rules. |
| `SHA256SUMS` | Checksums over every bundle file, for integrity verification. |

## Installing in the enclave

Transfer `<OUT>.tar.gz` in, extract, then:

```bash
cp .env.example .env     # and set real secrets
./load-and-run.sh
```

`load-and-run.sh` makes **no network calls**: it verifies checksums, loads
images from `images.tar`, runs the pre-install check, starts the stack offline,
and waits for `/healthz`. CrUX field data is disabled in air-gapped mode.
