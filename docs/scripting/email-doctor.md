# email-doctor.sh

**Location:** `platform/scripts/email-doctor.sh`
**Type:** Bash

## Purpose

Diagnose (and fix) the one bug that makes `POST /v1/auth/otp/request` return
**502**: `send_otp()` returned `False`, so the OTP row exists but no mail went
out. Production has no console-OTP fallback by design (writing the only auth
factor to a log is forbidden — SAST-003), so the failure surfaces instead of
passing silently.

This script prints which of the four causes it is, can configure the relay, and
can send a real test message. It **never prints a password** — only whether one
is present and whether it decrypts.

## Usage

```bash
cd platform

# Diagnose
./scripts/email-doctor.sh -f docker-compose.prod.yml

# Configure the SMTP relay (interactive prompts)
./scripts/email-doctor.sh -f docker-compose.prod.yml --set

# Send a real test message
./scripts/email-doctor.sh -f docker-compose.prod.yml --test you@gov.in

# Help
./scripts/email-doctor.sh --help
```

## Arguments

| Argument | Default | Meaning |
|----------|---------|---------|
| `-f`, `--file <compose-file>` | `docker-compose.yml` | Compose file to operate against. |
| `--set` | — | Interactively configure the SMTP relay (host, port, user, from, password). |
| `--test <address>` | — | Send a real test email to the given address. |
| `-h`, `--help` | — | Print usage and exit. |

## Environment

| Variable | Default | Meaning |
|----------|---------|---------|
| `GOVUX_ENV_FILE` | (unset) | If set, passed to compose as `--env-file`. |

## Why `--set` instead of raw SQL

`--set` writes through the application's `settings_store`, which:

- Encrypts the SMTP password under **this instance's** `GOVUX_SECRET_KEY`, and
- Drops the Redis settings cache.

A raw `UPDATE` does neither — which is exactly how a "fixed" instance keeps
failing for another hour. The password is fed via stdin, never argv or the
environment (both readable by other users on the box via `ps` / `/proc`).

## The four causes it distinguishes

1. **`email_provider = console`** in production — the most common cause. Fix:
   `--set`. (Note: `app_settings` is per-database, so configuring email on
   another instance does nothing here.)
2. **`smtp` selected but `smtp_host` unset**. Fix: `--set`.
3. **Stored password won't decrypt** under this instance's `GOVUX_SECRET_KEY`
   (the row was copied from another instance). Fix: `--set` to re-enter it.
4. **Relay unreachable** — config is complete but egress to `host:port` is
   blocked. No setting fixes this; the egress needs whitelisting.

After diagnosing, it prints recent OTP/SMTP log lines from the last 30 minutes.
