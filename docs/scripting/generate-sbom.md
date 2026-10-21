# generate-sbom.sh

**Location:** `scripts/generate-sbom.sh` (repo root — not under `platform/`)
**Type:** Bash

## Purpose

Generate CycloneDX SBOMs (Software Bill of Materials) for the GovUX Audit
Platform: backend (Python), engine + frontend (Node), and — if `syft` is
installed — base container images. Reproducible from the pinned manifests and
lockfiles. See `docs/SBOM.md` for the wider context.

## Usage

```bash
./scripts/generate-sbom.sh
```

No arguments. Output is written to `sbom/` at the repo root.

## Tools used (all optional, skipped if absent)

| Tool | Install | Produces |
|------|---------|----------|
| `cyclonedx-py` | `pip install cyclonedx-bom` | `sbom/backend.cdx.json` from `platform/backend/requirements.txt` |
| `cyclonedx-npm` | `npm i -g @cyclonedx/cyclonedx-npm` | `sbom/engine.cdx.json`, `sbom/frontend.cdx.json` |
| `syft` | https://github.com/anchore/syft | `sbom/images.cdx.json` (base image OS + packages) |
| `cyclonedx` (CLI) | cyclonedx-cli | `sbom/govux.merged.cdx.json` (merge of the above) |

If a tool isn't present, the script prints a `⚠` with the install hint and skips
just that section — the other SBOMs are still produced.

## Output

All files land in `sbom/`:
- `backend.cdx.json`
- `engine.cdx.json`
- `frontend.cdx.json`
- `images.cdx.json` (if `syft` present)
- `govux.merged.cdx.json` (if the `cyclonedx` CLI is present)

## Scanning for vulnerabilities

```bash
grype sbom:sbom/govux.merged.cdx.json
```
