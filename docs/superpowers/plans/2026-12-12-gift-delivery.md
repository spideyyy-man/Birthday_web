# Gift delivery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Short gift links with real photos, a one-tab "Quick" setup with Send, an optional opening date, hosted on Vercel and backed by Supabase.

**Architecture:** Supabase stores gifts behind two `security definer` RPCs, and photos in a public, insert-only bucket. The client talks to it with plain `fetch` (`src/core/giftApi.ts`). `?g=<id>` puts the app into recipient mode.

**Tech Stack:** React 19, Vite 8, TypeScript, node:test via `npx tsx --test`, Supabase (project `vntdiliecfjdyyshtafv`, ap-south-1), Vercel.

**Spec:** `docs/superpowers/specs/2026-12-12-gift-delivery-design.md`

## Global Constraints
- No new npm dependencies.
- Env: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The key goes only in the `apikey` header, never `Authorization: Bearer`.
- Gift ID: 10 characters of `[A-Za-z0-9]`. Link format `<origin>/?g=<id>`.
- Bucket `gift-photos`: jpeg/png/webp only, 5 MB max. Content is capped at 262144 bytes (`pg_column_size`).
- Tests: `npx tsx --test src/core/*.test.ts`. Type check: `npx tsc --noEmit`.

## Review Focus
1. Unknown or malformed `?g=` → a "This gift link doesn't work" screen, never a blank page or a crash. Owned by Task 2 and Task 4.
2. Supabase down or paused during Send → an error in the send panel; the sender's local content is unchanged. Owned by Task 2.
3. One photo upload fails (too big, wrong type) → no gift row is created, and the message names the problem. Owned by Task 2.
4. A garbage `opensOn` coming from the database → treated as "no lock". Owned by Task 3.
5. Content over the size cap → a readable error, not a raw Postgres message. Owned by Task 2.

---

### Task 1: Supabase schema
**Files:** Create `supabase/migrations/20261212000000_gifts.sql` (the same SQL is applied with the Supabase tool).
- [ ] Table `public.gifts(id text pk check (id ~ '^[A-Za-z0-9]{10}$'), content jsonb not null check (pg_column_size(content) <= 262144), created_at timestamptz not null default now())`, with RLS enabled and no policies.
- [ ] `public.create_gift(content jsonb) returns text`: `security definer`, `set search_path = ''`. Generates the ID from `extensions.gen_random_bytes`, retries on collision, rejects non-object JSON.
- [ ] `public.get_gift(gift_id text) returns jsonb`: `security definer`, `stable`, returns null when not found.
- [ ] Revoke all on the table from anon and authenticated. Revoke execute on both functions from public; grant to anon and authenticated.
- [ ] Bucket `gift-photos`: public, `file_size_limit` 5242880, `allowed_mime_types` `{image/jpeg,image/png,image/webp}`. Policy: insert for anon where `bucket_id = 'gift-photos'`.
- [ ] Verify with `curl` using the publishable key:
  - `select` on `/rest/v1/gifts` returns no rows or an error.
  - `rpc/create_gift` returns an ID.
  - `rpc/get_gift` returns the content.
  - Uploading a 1×1 PNG returns 200; a `.txt` upload is rejected.
- [ ] Run security advisors; no new warnings for `gifts`.

### Task 2: `src/core/giftApi.ts`
**Files:** Create `src/core/giftApi.ts`, `src/core/giftApi.test.ts`.
**Produces:**
- `type GiftApiConfig = { url: string; key: string; fetchImpl?: typeof fetch }`
- `giftApiConfigFromEnv(): GiftApiConfig | null`, which returns null when either env var is missing.
- `isValidGiftId(id: string): boolean`
- `sendGift(cfg, content: BirthdayContentConfig): Promise<{ id: string }>`, which uploads each `data:` photo to `gift-photos/<uuid>.<ext>` and swaps in its public URL (`<url>/storage/v1/object/public/gift-photos/<path>`), then calls `rpc/create_gift`.
- `fetchGift(cfg, id): Promise<BirthdayContentConfig | null>`, which returns null for an invalid ID or a null response and runs the result through `mergeBirthdayContent`.
- `giftLink(origin: string, id: string): string`
- Errors: `GiftApiError` with a user-facing `message`.

**Tests**, each with a fake `fetchImpl`:
- `sendGift uploads data photos then creates gift`: asserts 1 upload plus 1 RPC, that the content sent has an https photo URL, and that `apikey` is set with no `Authorization` header.
- `sendGift creates nothing when an upload fails`: asserts no RPC call and a message containing "photo".
- `sendGift maps size error`: a 400 with a check-violation body → the message contains "too long".
- `fetchGift rejects bad ids without network`: `'abc'` → null, 0 fetches.
- `fetchGift sanitizes`: a response with `imageUrl: 'javascript:x'` → the merged item keeps the default URL.
- `sendGift network failure`: fetch throws → `GiftApiError` "Couldn't reach the gift server".

### Task 3: opening date
**Files:** Modify `src/config/birthdayContent.ts` (add `opensOn?: string`) and `src/core/personalizationCodec.ts` (the merge keeps `opensOn` only when it matches `^\d{4}-\d{2}-\d{2}$` and is a real date). Create `src/core/giftLock.ts` and its test, and `src/components/GiftLocked.tsx`.
**Produces:**
- `unlockTime(opensOn?: string): Date | null`, which is local midnight.
- `msUntilUnlock(opensOn: string | undefined, now: Date): number`, which is ≤0 when unlocked.
- `<GiftLocked recipientName opensOn onUnlock />` shows "A gift for {name} · Opens on {weekday, d month}" and days/hours/minutes. It ticks every second and calls `onUnlock` at 0.

**Tests:**
- past or empty date → ≤0
- tomorrow → positive
- `'2026-02-30'` and `'soon'` → null
- the merge drops an invalid `opensOn`

### Task 4: App recipient flow
**Files:** Modify `src/App.tsx`.
- [ ] Read `g` from `location.search`:
  - Present: recipient mode; state `loading | ready | missing | error`. While loading, show a centred "Unwrapping your gift…"; on missing or error, show "This gift link doesn't work" plus a retry button for error.
  - Locked: render `GiftLocked` until `onUnlock`.
  - Absent: the current local-editor behaviour.
- [ ] Remove the `parseGiftFromLocation` use. Progress and initial state must be created after content is ready, so the experience mounts only when status is `ready`.

### Task 5: Quick tab and send panel
**Files:** Create `src/components/SendGiftPanel.tsx`. Modify `src/components/PersonalizeDrawer.tsx`, and in `src/core/personalizationCodec.ts` delete `computeShareableDiff`, `encodeSharePayload`, `decodeSharePayload`, `buildShareableGiftUrl`, `parseGiftFromLocation` and their tests.
- [ ] `SendGiftPanel({ content })`:
  - States: idle → sending ("Uploading photos…/Saving…") → sent (link, Copy, Share) or error with retry.
  - Share uses `navigator.share` when available, otherwise `https://wa.me/?text=<encoded message + link>`.
  - The panel is disabled with an explanation when `giftApiConfigFromEnv()` is null.
- [ ] A new first tab, `quick` ("Quick"):
  - recipient name, your name, a date input for "Opens on (optional)"
  - the 4 evidence photos (reuse `handlePhotoUpload`) with their `personalMessage` as "One line about this memory"
  - `chapter4.letterBody` as "Your letter"
  - `<SendGiftPanel>` at the bottom
  - Default tab becomes `quick`.
- [ ] The Share tab replaces the long-link card and recipient-mode toggle with `<SendGiftPanel>`. The JSON backup stays.
- [ ] Tests and type check pass, with 0 references to the deleted functions.

### Task 6: Hosting
**Files:** Create `api/keepalive.js` and `vercel.json`. Add to `.gitignore`: `.vercel`.
- [ ] `api/keepalive.js` POSTs `rpc/get_gift` with id `'keepalive0'` and returns 200 with Supabase's status.
- [ ] `vercel.json`: `{"crons":[{"path":"/api/keepalive","schedule":"0 6 * * *"}]}`
- [ ] Deploy to production with both env vars set. Verify in a real browser at desktop and phone widths:
  - Quick tab → upload a photo → Send gets a link
  - opening the link in a fresh tab shows the gift with that photo
  - a future `opensOn` shows the countdown
  - a bad `?g=` shows the error screen
  - `/api/keepalive` returns 200
