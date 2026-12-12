# The Department of Making You Smile

A five-chapter, 3D interactive birthday gift. The sender personalises it and sends a short link; the receiver opens it.

## How a gift travels
1. The sender opens the site and clicks **Personalize**. The **Quick** tab holds the essentials: names, an optional
   opening day, 4 photos with a line each, and the letter. Everything saves in the browser as they type.
2. **Send gift** uploads the photos and the gift to Supabase and returns a link like `https://<site>/?g=AbC123xYz9`.
3. The receiver opens the link. Before the opening day they see a countdown; after it, the gift.

Design: `docs/superpowers/specs/2026-12-12-gift-delivery-design.md`.

## Setup
Two settings, both public by design (they ship to every browser):

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API keys → publishable key (`sb_publishable_…`) |

The database and photo bucket are defined in `supabase/migrations/`. Gifts can only be created, or read one at a
time by their ID: nobody can list them.

## Commands
```bash
bun install
bun run dev                     # http://localhost:3000
npx tsx --test src/core/*.test.ts
bun run lint                    # type check
bun run build
```

## Hosting
Vercel serves the static build. `api/keepalive.js` runs daily (see `vercel.json`) so the free Supabase project
isn't paused for inactivity. Set both variables in the Vercel project's environment settings.
