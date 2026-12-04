# MASTER PROMPT — BRD Section 5: Citizen-Facing Municipal Service Builder

Reusable prompt for generating a CivitasOne Fastify micro-service from any
**Municipal Digital Services ERP BRD v1.0 Section 5** module.

---

## How to use

```
Connect to cloudsphere-ec2 and run this prompt file to build
services/<SERVICE_NAME>-service as per Section 5.X of the BRD.
```

Replace the placeholders below with the target BRD sub-section, then execute.

---

## Placeholders

| Key | Example (5.8 Shops) |
|---|---|
| `SERVICE_NAME` | `shop` |
| `SERVICE_PORT` | `3060` |
| `DB_NAME` | `civitas_shop` |
| `BRD_SECTION` | `5.8` |
| `BRD_TITLE` | `Shops / Establishment Municipal Permissions` |
| `REQ_IDS` | `SHOP-001 … SHOP-004` |
| `MODULES` | `registrations, approvals, permits, lifecycle` |
| `DRIZZLE_SCHEMA` | `shop` |
| `ROUTE_PREFIX` | `/v1/shop` |

---

## Architecture constraints (from CivitasOne CLAUDE.md)

1. **Database per service** — one Postgres DB (`civitas_{service}`), own login, zero cross-DB grants.
2. **Table prefix** — every table starts with `{service}_`. Cross-prefix joins forbidden.
3. **No cross-service SQL** — reads via HTTP API, writes via queue.
4. **Module isolation (L2)** — each module owns its own Drizzle schema namespace;
   no cross-module joins or schema imports. Cross-module data via domain interface or events.
5. **CQRS + transactional outbox** — mutations publish commands to `@civitasone/queue`,
   consumers apply writes in a DB transaction with outbox event enqueue. Route handlers
   return `202 Accepted`; never write to Postgres directly from a route.
6. **Read-through cache** — all reads through `@civitasone/cache` (`getOrLoad`).
7. **Mandatory entity fields** — `id`, `tenantId`, `createdAt`, `updatedAt`, `createdBy`,
   `updatedBy`, `version`.
8. **Money as bigint minor units** (paise) + ISO 4217 currency code.
9. **All timestamps UTC** as `timestamptz`.
10. **Every mutation emits audit event** via transactional outbox → `audit.event.record`.
11. **Zod validation** at route boundary. No raw `req.body`.
12. **correlationId** on every request, propagated everywhere.

---

## File structure template

```
services/{SERVICE_NAME}-service/
├── package.json
├── tsconfig.json
└── src/
    ├── app.ts              — Fastify builder, registers all module routes
    ├── index.ts            — HTTP entrypoint (listen on SERVICE_PORT)
    ├── worker.ts           — Consumer + outbox relay entrypoint
    ├── topics.ts           — COMMANDS, EVENTS, CONSUMED_EVENTS, SERVICE const
    ├── shared/
    │   ├── audit.ts        — writeAudit() helper
    │   ├── context.ts      — resolveContext(), requireRole(), HttpError
    │   ├── db.ts           — createTenantDb() with all module schemas
    │   ├── infra.ts        — Cache + Queue singletons
    │   ├── outbox.ts       — re-export @civitasone/outbox
    │   ├── publish.ts      — publishCommand() helper
    │   └── tenant-queue.ts — tenantScoped() proxy for consumer tenant context
    └── modules/
        └── {module}/
            ├── schema.ts   — Drizzle pgSchema table definitions
            ├── domain.ts   — Pure business logic, state machines, validation
            ├── repo.ts     — Drizzle queries (scoped reads + tx writes)
            ├── routes.ts   — Fastify route handlers (zod → context → command/read)
            ├── commands.ts — publishCommand() wrappers for each mutation
            └── consumer.ts — Queue handlers: tx { markProcessed → repo write → enqueue event → writeAudit }
```

---

## Module design process

For each BRD requirement (e.g. SHOP-001):

1. **Identify entity** — what is created/tracked? (application, permit, renewal)
2. **Design Drizzle table** — columns from BRD fields, mandatory entity fields, jsonb for
   variable/nested data, bigint for money, varchar for status enums.
3. **Define domain logic** — state machine transitions, fee calculation, eligibility checks,
   validation rules. Pure functions, no DB access.
4. **Write repo** — `findById`, `list*`, `insert*`, `update*` using `scopedRead(tx => ...)` for
   reads and `ScopedTx` parameter for writes (called by consumer inside transaction).
5. **Write commands** — thin wrappers: generate UUID, call `publishCommand(ctx, COMMANDS.x, id, payload)`.
6. **Write routes** — parse with zod, `resolveContext(req)`, `requireRole(ctx, roles)`,
   call commands for mutations (return 202) or repo for reads (return 200).
7. **Write consumer** — `queue.subscribe(COMMANDS.x, async (msg) => { db.transaction(tx => { markProcessed → repo.insert → enqueue(event) → writeAudit }) })`.
8. **Register in topics.ts** — add COMMANDS and EVENTS entries following `{service}.{entity}.{action}` / `{service}.{entity}.{actioned}` convention.

---

## Naming conventions

| Item | Pattern | Example |
|---|---|---|
| Command topic | `{service}.{entity}.{verb}` | `shop.application.create` |
| Event topic | `{service}.{entity}.{past_participle}` | `shop.application.created` |
| Route path | `/v1/{service}/{entity_plural}` | `/v1/shop/applications` |
| Table name | `{service}_{entity_plural}` | `shop_applications` |
| Package name | `@civitasone/{service}-service` | `@civitasone/shop-service` |
| Roles | `{service}_user`, `{service}_admin` | `shop_user`, `shop_admin` |

---

## BRD-to-module mapping (Section 5.8 example)

| BRD Req | Module | Entities | Key routes |
|---|---|---|---|
| SHOP-001 | registrations | - | Config: enabled/disabled per State/ULB |
| SHOP-002 | registrations | `shop_applications` | POST/GET /v1/shop/applications |
| SHOP-003 (approval) | approvals | `shop_scrutiny_records` | POST /v1/shop/approvals/scrutinize, /decide |
| SHOP-003 (lifecycle) | lifecycle | `shop_renewals` | POST /v1/shop/renewals, /amendments, /surrenders |
| SHOP-004 | permits | `shop_permits`, `shop_permit_actions` | GET /v1/shop/permits, /verify |

---

## Quality gates (before declaring done)

```bash
cd ~/CivitasOne/civitasone-suite
pnpm --filter @civitasone/{SERVICE_NAME}-service typecheck
pnpm --filter @civitasone/{SERVICE_NAME}-service lint
pnpm --filter @civitasone/{SERVICE_NAME}-service test
```

- Zero `any` in exported signatures
- Every mutation emits audit event
- Every route validates with zod
- No cross-module schema imports
- No cross-service DB access
- Every entity has mandatory fields (id, tenantId, createdAt, updatedAt, createdBy, updatedBy, version)
- Money in bigint minor units
- All timestamps UTC timestamptz
