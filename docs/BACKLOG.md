# GovUX Platform — Findings Backlog (2026-07-20)

Compiled from a four-lane automated review: backend security, frontend/React, silent-failure
hunt, and BRD/catalogue vs. implementation. Counts: **~150 substantive findings** (10 security,
18 silent-failure, 12 frontend, 28 BRD, 71 unimplemented catalogue checks, 11 Integrity/Studio)
plus **158 ruff lint diagnostics** (134 the intentional compact-semicolon style; ~10 real).

Legend severity: 🔴 critical · 🟠 high · 🟡 medium · ⚪ low. IDs: S=security, F=silent-failure,
W=web/frontend, B=BRD, C=catalogue, I=integrity.

---

## Tier 0 — fix now (correctness/security, user-facing or score-corrupting)

| ID | Sev | Issue | Location |
|----|-----|-------|----------|
| S1 | 🔴 | **SSRF via user `webhook_url`** — worker POSTs it with no `url_validate`; reaches 169.254.169.254 / internal svcs | `schemas.py:43`, `worker.py:88,284` |
| F3 | 🔴 | axe-core crash → **fake accessibility score 60** published | `audit_engine/runner.js:58` |
| F4 | 🔴 | Lighthouse crash → **fake performance score 60**; error discarded upstream | `runner.js:371` |
| F6 | 🔴 | design score silently stays hardcoded **70** when screenshot/CV fails (no log) | `runner.js:470`, `design_cv.py:86`, `worker.py:180` |
| F2 | 🔴 | PDF document a11y failures swallowed → **compliance verdict too favorable** | `worker.py:114` |
| F1 | 🔴 | brute-force OTP lockout **fails open, zero logging** | `authguard.py:35,54` |
| F7 | 🔴 | crashed audits stuck in `crawling/analyzing` forever + **permanently block scheduled monitoring** for that domain | `queue.py:53`, `scheduler.py:26` |
| W1 | 🔴 | **token-refresh race** — concurrent 401s each refresh; with rotating tokens the loser forces spurious logout | `lib/api.ts:9-33` |
| S2 | 🟠 | cross-org IDOR — any user edits any org's findings (`PATCH /findings/{id}`, no org/role check) | `library.py:28` |
| S3 | 🟠 | cross-org IDOR — create/**delete any org's monitoring schedule** | `monitoring.py:16,41` |
| S4 | 🟠 | cross-org IDOR — `GET /ci/gate` leaks any domain's score/verdict | `ci.py:20` |
| F5 | 🟠 | `avg(...) || 60` clobbers a legitimate **score of 0** on worst sites | `runner.js:467-474` |

## Tier 1 — high (integrity, abuse, reliability)

| ID | Sev | Issue | Location |
|----|-----|-------|----------|
| S5 | 🟡 | Studio sanitizer misses inline `<script>` (only strips `src=`); served to public showcase | `studio.py:87` |
| S6 | 🟡 | verify-metafile fetch follows redirects with no per-hop SSRF check (DNS-rebind) | `verification.py:21` |
| S7/F16 | 🟡 | Redis outage collapses **all** abuse controls (ratelimit+lockout+captcha) at once, silently | `ratelimit.py`, `authguard.py` |
| S8 | 🟡 | cross-org IDOR — scan-request against foreign domain; pollutes admin queue | `scan_requests.py:37` |
| F8 | 🟠 | public-scan stream has **no reclaim/DLQ** — crashed worker → scan stuck `running` forever | `queue.py:95`, `public_worker.py:66` |
| F9 | 🟠 | email API 4xx/5xx treated as **success** → user silently locked out of sign-in | `email.py:90` |
| W2 | 🟠 | API-sourced doc `href` rendered with no scheme allowlist (`javascript:` vector) | `audits/[id]/documents/page.tsx:38` |
| W3 | 🟠 | **no ESLint configured** — `next lint` can't run; hook/a11y rules unenforced | `frontend/package.json` |
| W4 | 🟠 | missing form labels (WCAG 1.3.1/4.1.2) on config/discovery/bulk-scan/domains — our own UI fails our own audit | `admin/config`, `admin/discovery`, `admin/bulk-scan`, `domains/new` |
| W5 | 🟠 | empty-state flash (findings init `[]`, no loading) says "0 issues" before fetch | `issues/page.tsx`, `remediation/page.tsx`, `admin/discovery` |
| W6 | 🟠 | index-based `key` on filtered list desyncs AI-explanation from row | `issues/page.tsx:71` |
| W7 | 🟠 | polling `setState` after unmount (no abort/flag) | `scan/page.tsx:80`, `studio/page.tsx:38` |

## Tier 2 — medium (observability, hardening, UX)

| ID | Issue | Location |
|----|-------|----------|
| F10 | compat-matrix failure → 0 findings, looks like a clean pass (stdout only) | `worker.py:56` |
| F11 | CI webhook delivery failure log-and-forget (no retry/flag) | `worker.py:284` |
| F12 | Redis PDF-cache write failure silent → anonymous PDF unretrievable, status `completed` | `public_worker.py:47` |
| F13 | S3 put failure → `pdf_key=None` + status `completed` (indistinguishable from success) | `public_worker.py:52` |
| F14 | CrUX API failure indistinguishable from "no field data" (silent perf degrade) | `crux.py:67` |
| F15 | S3 read/presign outage returns `None`, no log | `storage.py:43` |
| F17 | DNS/HTTP transient error = "verification failed" (poor diagnosability) | `verification.py:32` |
| F18 | advisory ML load/score failure stdout-only | `worker.py:259` |
| W8 | no `<form>`/Enter-submit on login + domain register | `login/page.tsx`, `domains/new` |
| W9 | steward route renders protected page for one frame before auth check resolves | `AppShell.tsx:107` |
| W10 | `dangerouslySetInnerHTML` for static strings (needless sink) | `scan/page.tsx:257` |
| W11 | `iframe sandbox="allow-same-origin"` around LLM HTML (latent if `allow-scripts` added) | `studio`, `showcase` |
| S9 | `TestEmail.to` not `EmailStr` (admin SMTP header injection surface) | `admin_config.py:22` |
| S10 | `Content-Disposition` filename interpolation without RFC 6266 encoding | `public.py:120` |
| — | 8 unused imports (F401) + 2 unused vars (F841) — `ruff --fix` | backend |

---

## BRD v1.1 — unimplemented / partial (28)

**Auth/session:** B1 WebAuthn/passkey device-key binding (only cookie-bound); B2 new-device/location
alerts + step-up re-auth; B3 SSO (Parichay/JanParichay/Keycloak) is a stub.
**Audit config:** B4 scope controls (URL lists, include/exclude, sitemap import) — only `depth`;
B5 device/browser profiles + throttled network + scripted citizen journeys (accepted, never consumed);
B6 robots.txt Disallow not respected + spoofed Chrome UA (should be identifiable agent);
B7 priority queue (on-demand ahead of scheduled).
**Reporting/review:** B8 standalone CSV export + shareable registered-report link; B9 guided
per-criterion manual-review checklist (only approve/reject); B10 regression/exception alerts
(`admin/alerts` is a mockup, no backend); B11 governance-gated public ranking publication;
B12 completion/schedule/account notifications; B13 weight governance + second-approver;
B14 `WS /v1/audits/{id}/stream` (polling only).
**Stack:** B15 ClickHouse (trends from Postgres); B16 Vault (custom secretbox); B17 pgvector unused.
**Phase-1 ML (4 of 8 missing):** B18 M2 decorative-vs-informative CNN; B19 M3 layout/hierarchy
detection (replaced by pixel heuristic); B20 M4 colour/typography consistency; B21 M5 cross-page
consistency; B22 M6 plain-language classifier.
**Roadmap/NFR:** B23 G5 browser extension + CMS plugins + ticketing sync; B24 Office-doc a11y
(PDF only); B25 full Indic content auditing (Bhashini/AI4Bharat); B26 bilingual UI / i18n
(English-only); B27 wire up `deep.js`/`perf.js`/`evidence.js` + compat responsive array (collected,
discarded); B28 native-app/lived-experience audit capability (ledger-only stopgap).

## Automation catalogue — 71 points with no engine check (of 135)

~54 implemented, ~10 partial, ~71 missing (~12 manual-by-design, so **~59 automatable checks unbuilt**).
Biggest wins are already-collected-but-unwired (`perf.js`/`deep.js`).

- **Performance (19):** P07 TTFB, P08 TTI, P09 onload, P10 page weight, P11 request count, P12
  render-blocking, P13 unused CSS/JS, P14 image opt, P15 compression, P16 caching, P17 minification,
  P18 CDN, P19 HTTP/2/3, P20 redirect chains, P21 DOM size, P22 lazy-load, P23 font loading,
  P24 third-party impact, P25 waterfall. *(many captured by unwired `perf.js`/`deep.js`)*
- **Accessibility (13+2):** A03 alt meaningfulness, A07 heading order, A10 link text, A13 landmarks,
  A16 focus visible, A17 keyboard operable, A18 keyboard trap, A19 reading order, A20 error id,
  A22 caption quality, A23 consistent nav, A24 accessible auth, A25 hover/focus dismissible,
  A26 SR testing. *(axe runs wcag-only tags → region/heading-order rules never fire)*
- **GIGW (9+2 manual):** G08 policies index, G14 emblem/identity, G16 header/footer, G17 valid HTML
  (Nu), G23 doc formats, G25 under-construction, G26 date format, G27 print-friendly, G28
  plain-language quality; manual G29 IA, G31 CERT-In.
- **UX4G (10):** U03 component adherence, U05 typography, U06 palette, U07 CTAs, U09 search, U12
  content clarity, U13 error handling, U14 loading states, U16 cross-page, U17 onboarding.
- **SEO (5+2):** S03 canonical, S05 structured data, S06 Open Graph, S07 indexability, S09 hreflang;
  partial S02 H1, S04 sitemap-validate.
- **Security (7+1 manual):** X01 http→https redirect, X02 TLS cert/expiry (sslyze), X04 mixed
  content, X05 cookie flags, X06 vulnerable JS libs (retire.js), X07 server banner, X08 dir listing.
- **Responsiveness (1+2):** M08 orientation; M05 legible font + M07 device matrix collected but discarded.
- **Content QA (4+1):** C02 spelling, C03 grammar (LanguageTool), C05 duplicate, C08 placeholder/lorem;
  partial C06 staleness.

## Integrity Engine — Phase 1 half-done, Phases 2–3 unbuilt (11)

- **Phase 1 remaining:** I1 FR-3 dead/insubstantial mandatory links (`dpdp.py` dormant, never imported
  by worker); I2 FR-4 alt-text quality; I3 FR-5 cloaking/auditor-sniffing double-fetch (the "high
  value" detector); I4 FR-6 contrast/ARIA tricks.
- **Phase 2:** I5 FR-8 divergence tracker (auditor-view vs real, lab-vs-CrUX, auto-vs-assessor);
  I6 FR-13 steward Integrity queue + confirm/clear loop.
- **Phase 3:** I7 FR-9 cross-estate fingerprinting; I8 FR-10 private holdout monitor; I9 FR-11
  penalty asymmetry + confirmed-gaming lifecycle (needs `integrity_flags` table w/ status +
  `decided_by`; today only a JSONB column on `audits`).
- **Studio:** I10 FR-3 deviation scoring uses static regex (`studio_audit.py`), not the real
  Playwright/axe/Lighthouse engine the BRD makes arbiter of ≥80; I11 Indic generation is an
  unvalidated passthrough.

---

## Notes
- Overlaps: S1≈F11 (webhook), S7≈F1/F16 (fail-open). Counted once in totals where noted.
- The four sweeps confirmed sound: JWT alg-pinning + refresh rotation/reuse-detection, secret
  encryption-at-rest + prod key assertion, no raw-SQL/`pickle`/`eval`, `/metrics` auth. The IDOR
  gaps (S2–S4, S8) are *exceptions* to an otherwise consistently-applied org-fence pattern.
