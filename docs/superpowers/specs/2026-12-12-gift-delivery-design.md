# Gift delivery: short links, real photos, quick setup — design

Approved in chat on 2026-12-12 ("do improvements if it is needed then host it").

## Why
Today a sender edits about 40 fields across 6 tabs, and "Share" packs every word into a very long link.
Uploaded photos never reach the receiver, because the link can't hold them. The site isn't hosted, so a link made
on the sender's PC doesn't open anywhere else.

## Goals
- The sender makes a gift from one short tab: names, the day it opens, up to 4 photos with a line each, and the letter.
- The receiver gets a short link (`https://<site>/?g=AbC123xYz9`) that works in WhatsApp and shows the sender's real photos.
- If an opening date is set and is still in the future, the receiver sees "Opens on …" with a countdown instead of the gift.
- The site is hosted on Vercel, and gifts are stored in Supabase.

## Non-goals
Accounts; editing a gift after sending it (send again to get a new link); read receipts; QR codes; moderation.

## Anti-goals
- Anyone can list or read other people's gifts. Links must be unguessable, and nothing may be listable.
- The sender loses their work. Local saving, the full editor tabs and the .json backup all stay.

## Approaches considered
1. **Supabase (table + storage) + Vercel. Chosen.** Stores the text and photos and gives short IDs; free tiers cover it; the Supabase connector is already set up.
2. Link only, with photos on a third-party image host. Links stay long and fragile and depend on an outside host. Rejected.
3. Vercel Blob/KV only. Would work, but the Vercel connector isn't usable in this setup, and Supabase is already connected. Rejected.

## Design
**Data (Supabase)**
- Table `gifts(id text primary key, content jsonb not null, created_at timestamptz default now())`, capped at about 256 KB of content.
- RLS is on with no policies, so the table can't be read or written directly.
- Two `security definer` functions are the only way in:
  - `create_gift(content jsonb) returns text` makes a random 10-character ID.
  - `get_gift(gift_id text) returns jsonb` returns that one gift.
  - `anon` may only execute these two.
- A public bucket `gift-photos` (images only: jpeg, png, webp; 5 MB each). `anon` may insert but not list, update or delete. Files get random UUID names.

**Client**
- A new module `src/core/giftApi.ts` uses plain `fetch` with no new dependency.
  - `sendGift(content)` uploads each browser-only photo (`data:` URL), swaps in its public URL, then calls `create_gift`.
  - `fetchGift(id)` calls `get_gift` and passes the result through the existing `mergeBirthdayContent`, which sanitises it.
  - Configuration comes from `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, both public by design.
- `App`:
  - `?g=<id>` turns on recipient mode and loads the gift, with loading and error states.
  - Without it, the app behaves as now: local editor, local save.
- New optional content field `opensOn` (`YYYY-MM-DD`). While it is in the future, the receiver sees a locked screen with a countdown that unlocks at local midnight.
- Drawer:
  - A new first tab, **Quick**, holds: recipient name, your name, opens on, 4 photo uploads with a one-line memory each, the letter, and **Send gift**.
  - After sending, the sender sees the link, a Copy button and a Share button (the phone's share sheet, or a WhatsApp link on desktop).
  - The Share tab uses the same send panel; the .json backup stays.
- The old way of packing everything into the link is removed, along with its tests.

**Hosting**
- A Vercel static build.
- `api/keepalive.js` plus a daily Vercel cron calls `get_gift`, so the free Supabase project isn't paused after 7 idle days.

## Risks / left to the builder
- Anyone can upload images to the bucket (5 MB, images only). Acceptable for a personal project; add a rate limit if it's abused.
- Anyone holding a link can view that gift, which is the intent.
- The countdown uses the receiver's local midnight.
