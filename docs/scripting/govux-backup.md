# govux-backup.sh

**Location:** `platform/scripts/govux-backup.sh`
**Type:** Bash

## Purpose

Postgres backup, **verified** restore drill, restore, and listing — in one
script. The key idea: *an untested backup is not a backup*. The `verify`
subcommand restores the dump into a scratch database and asserts the data
actually came back, rather than trusting that `pg_dump` exited `0`.

Scope is **Postgres only**. MinIO/S3 evidence objects are a separate concern
(losing the DB is unrecoverable; losing evidence objects is recoverable).

## Usage

```bash
cd platform

# Dump to ./backups/
./scripts/govux-backup.sh backup

# Dump elsewhere
./scripts/govux-backup.sh backup --out /srv/bk

# Verify a dump restores cleanly and completely (non-destructive)
./scripts/govux-backup.sh verify ./backups/govux-20260101-120000.dump

# Restore into the live DB — DESTRUCTIVE, requires --yes
./scripts/govux-backup.sh restore ./backups/govux-20260101-120000.dump --yes

# List existing backups
./scripts/govux-backup.sh list
```

## Subcommands

| Subcommand | Arguments | Description |
|------------|-----------|-------------|
| `backup` | `[--out <dir>]` `[--retain-days <n>]` | Dump to a `-Fc` (compressed, selective-restorable) file + a `.sha256` checksum. Prunes dumps older than the retention window. |
| `verify` | `<file.dump>` | Restore into a throwaway `govux_verify_<pid>` database and assert correctness (see below). Exits non-zero if the dump is unusable. |
| `restore` | `<file.dump> --yes` | Restore into the live DB, dropping existing objects. Refuses to run without `--yes`. |
| `list` | — | List dumps in the output dir. |

## Arguments

| Argument | Default | Meaning |
|----------|---------|---------|
| `--out <dir>` | `./backups` | Destination directory for `backup`. |
| `--yes` | off | Required to confirm the destructive `restore`. |
| `--retain-days <n>` | `30` | Delete dumps older than this after a backup. `0` disables pruning. |

## Environment

| Variable | Default | Meaning |
|----------|---------|---------|
| `GOVUX_COMPOSE_FILE` | `docker-compose.yml` | Compose file (point at the prod file in prod). |
| `GOVUX_DB_SERVICE` | `db` | Compose service name for Postgres. |
| `GOVUX_PGUSER` | `govux` | Postgres user. |
| `GOVUX_PGDATABASE` | `govux` | Database name. |
| `GOVUX_RETAIN_DAYS` | `30` | Same as `--retain-days`. |

## What `verify` actually asserts

1. **Core tables exist**: `organisations`, `users`, `domains`, `audits`,
   `findings`, `invitations`.
2. **Row counts match the live DB** for `organisations`, `users`, `domains`,
   `audits` — this catches the classic "restored empty" silent failure.
3. **Gov-only CHECK constraints survived**: `chk_gov_email`, `chk_gov_domain`,
   `chk_gov_invite_email` (all 3 must be present). This is a schema-level
   invariant of the platform.

If any assertion fails it exits non-zero with a clear message. The scratch DB is
always dropped on exit.

## After a restore

Run migrations to confirm the schema is at head:

```bash
docker compose -f docker-compose.yml exec -T api alembic upgrade head
```
