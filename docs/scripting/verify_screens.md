# verify_screens.py

**Location:** `platform/scripts/verify_screens.py`
**Type:** Python 3

## Purpose

Statically validate every prototype screen and every Next.js route:

1. Each route is **well-formed** — has a default export, mounts the AppShell
   (where required), and renders markup.
2. The site has a **root route** at all (`app/page.tsx` exists, so `GET /`
   isn't a bare 404).
3. Each route is **reachable** — something actually links to it.

That last check is the valuable one: it has caught real bugs a structural check
cannot, e.g. `/audits/[id]/compare` passing structure for weeks while being
linked from nowhere. This is a CI gate.

## Usage

```bash
python3 platform/scripts/verify_screens.py
```

No arguments. Exit code is non-zero if any check fails.

## What it checks

**Prototype screens** (`prototype/*.html`)
- References `app.css`, `shell.js`, `window.SCREEN`, and has a `<title>`
- Balanced `<div>` tags
- No dead internal `.html` links

**Next.js routes** (`frontend/app/**/page.tsx`)
- `export default` present
- AppShell mounted — except for routes that mount `PublicShell` by design (the
  `NO_SHELL` list: `/`, `/showcase/[slug]`, `/about-us`, `/privacy-policy`,
  `/term-and-conditions`, `/contact`) and `/login`
- Renders markup (`className` present), unless it's a redirect-only route
- **Reachability** — at least one other file references the route as a string
  literal (matches `href=`, nav tuples, `router.push`, `redirect`, etc.)

## The escape hatch: ENTRY_POINTS

Some routes are reachable only via an external URL, not an in-app link. These
are listed in `ENTRY_POINTS` inside the script, each with a justification. Today
that's just:

- `/showcase/[slug]` — public share URL for a published Studio prototype.

If you add a route that is genuinely entered another way, add it to
`ENTRY_POINTS` with a reason. Otherwise, link it from a page or the AppShell
nav. The script also warns about **stale** excuses (a route in `ENTRY_POINTS`
that is actually linked, or that no longer exists).

## When you'll hit this

Any time you add a frontend screen. The platform's convention is that a new
screen must either appear in the `NAV` constant (`AppShell.tsx`) or be linked
from another page — otherwise this script fails and CI blocks the merge.
