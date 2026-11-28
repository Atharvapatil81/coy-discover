# Coy: Discover tab

A swipe-based **Discover** tab for Coy, built as a standalone Next.js app. You like or pass on one profile at a time, and you match only when the like is mutual. The app never reveals who liked you unless you liked them back, which is Coy's core promise.

- **Frontend:** Next.js 15 (App Router) + React 19, mobile-first, Framer Motion for drag gestures and animations
- **Backend:** Next.js API routes (`/feed`, `/swipe`, `/matches`)
- **Data:** a JSON file (`data/db.json`), created from seed data on first run
- **Tests:** Vitest (28 tests for business logic, privacy rules, HTTP layer and persistence)

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # run the test suite
npm run build      # production build (also type-checks)
```

No auth: the app assumes a single logged-in user (`id: "me"`).

**Demo tip:** 8 of the 32 seeded profiles have already liked you (Ishita, Arjun, Anika, Ayaan, Tara, Riya, Vivaan, Sara), so liking any of them shows **"It's a match!"**. When the deck runs out, **Reset demo data** restores the seed.

## Features

| Requirement | Where |
| --- | --- |
| Tab bar with blank Home + Discover | `app/page.tsx`, `components/TabBar.tsx` |
| 32 seeded profiles (name, age, photo, bio, city/college, interests), 8 of whom already like the user | `lib/seed.ts` |
| One card at a time. Drag right/left on mobile, buttons (and ← / → keys) on desktop | `components/SwipeCard.tsx` |
| Card tilts while dragged, LIKE/PASS stamps, springs back if released early, fly-out animation, toast after each swipe | `components/SwipeCard.tsx`, `components/Discover.tsx` |
| A swiped profile never appears again | `getFeed` + 409 on re-swipe in `lib/discover.ts` |
| Empty state, loading skeleton, error + retry | `components/Discover.tsx` |
| "It's a match!" screen | `components/MatchModal.tsx` |
| Matches view | `components/MatchesView.tsx` |
| Persists across reloads | `lib/store.ts` (JSON file on disk) |

## API

The handlers live under `/api/*`. `next.config.ts` rewrites the exact paths from the brief (`/feed`, `/swipe`, `/matches`) to them, so both forms work.

### `GET /feed`
Profiles the user hasn't swiped on yet.
```json
{ "profiles": [{ "id": "p14", "name": "Ayaan", "age": 22, "photo": "…", "bio": "…", "city": "Mumbai", "college": "IIT Bombay", "interests": ["Concerts"] }] }
```

### `POST /swipe`
```json
{ "profileId": "p14", "action": "like" }
```
| Outcome | Status | Body |
| --- | --- | --- |
| Mutual like | 200 | `{ "matched": true, "match": { "profile": {…}, "matchedAt": "…" } }` |
| Pass, or like that isn't mutual | 200 | `{ "matched": false }` |
| Bad JSON / bad `action` / missing `profileId` / swiping yourself | 400 | `{ "error": "<code>", "message": "…" }` |
| Unknown profile | 404 | `{ "error": "profile_not_found", … }` |
| Already swiped on this profile | 409 | `{ "error": "already_swiped", … }` |

### `GET /matches`
Mutual matches, newest first. `matchedAt` is the time of the second like.
```json
{ "matches": [{ "profile": {…}, "matchedAt": "2026-11-28T18:10:00.000Z" }] }
```

### `POST /api/reset`
Demo helper that restores the seed data. Set `ALLOW_RESET=false` to turn it off.

## Privacy: never reveal a one-sided like

Hiding a "likes you" badge in the UI isn't enough. Anyone can open the network tab, so **the API itself** must not leak who liked the user. Each leak path below is closed and has a test:

1. **No extra fields.** Profiles go through an explicit allow-list (`toPublicProfile`) before they leave the server. Swipes are never sent to the client. *Test:* feed and match payloads contain only allow-listed keys, and the raw `/feed` JSON has no like/swipe data.
2. **Feed order doesn't hint at anything.** If admirers were sorted first, their position would give them away. The feed is ordered by a stable hash of `(userId, profileId)`, which ignores likes. *Test:* the feed order is identical with and without incoming likes.
3. **Same response for a pass and an unrequited like.** Both return exactly `{"matched":false}`, so the response can't separate "they didn't like me" from "I passed". *Test:* the bodies match byte for byte.
4. **No probing.** Swipes are final. Without this, you could pass, then like, and watch for a match to learn whether someone liked you. Re-swiping returns `409`. *Test:* a pass on an admirer can't be turned into a like.
5. **One-sided likes never show up in `/matches`.** Matches are worked out from both swipes every time rather than stored as a flag, so the data can't drift out of sync.

## Design notes

- **Data model.** One `swipes` list of directional `(swiperId → targetId, like|pass)` records. Seeded admirers are ordinary swipes *from* them *to* the user, so matching is the same rule in both directions: a match is a like each way. A test simulates the other person liking back later and checks the match appears.
- **Logic separated from storage.** `lib/discover.ts` is pure functions over a `Db` object, which makes it simple to unit-test. `lib/store.ts` handles persistence and could be swapped for SQLite/Postgres without changing the rules.
- **Safe JSON writes.** All reads and writes go through a single in-process queue, so concurrent requests can't overwrite each other (there's a test for this). Each write goes to a temp file that is then renamed over the real one, so a crash never leaves a half-written file.
- **Optimistic UI.** The card leaves at once and the request runs in the background. If it fails, the card comes back and an error toast appears.
- **Accessibility.** Buttons have labels, keyboard shortcuts work, the match dialog closes with Esc and gets focus, and the skeleton animation respects `prefers-reduced-motion`.

## Limitations / what I'd do next

- **Deployment.** The JSON file needs a writable disk, which suits local runs or a single server (e.g. Render or Railway with a disk). On Vercel the app falls back to the temp folder, so it works, but data resets whenever the server instance is recycled. A production version would switch `lib/store.ts` to a real database (SQLite on a volume, Postgres, etc.), with a unique `(swiperId, targetId)` constraint to enforce "swipes are final".
- **Multiple users.** Take `userId` from the session instead of the hard-coded `"me"`. The logic already accepts a `userId` everywhere.
- Undo for the last *pass* only (a like can't be undone without risking probing), pagination for a large feed, and image preloading for the next card.

## Project structure

```
app/
  page.tsx               tab shell (Home + Discover)
  api/feed|swipe|matches|reset/route.ts
components/              Discover, SwipeCard, MatchModal, MatchesView, TabBar
lib/
  discover.ts            business rules (feed, swipe, matches) + privacy guarantees
  store.ts               JSON-file persistence
  seed.ts                32 mock profiles + seeded likes
  types.ts, http.ts, api-client.ts
tests/
  discover.test.ts       unit tests for the rules and privacy
  api.test.ts            route handlers against a temp JSON database
```

## Part A: Feature suggestions

After going through the app (phone OTP login, adding a crush, email verification, the invite link and the extra-slots screen), these are the two features I think Coy should have. One improves what happens **after** a match, and the other improves how **slots** work before one.

### 1. "First Hello": a short video call after a match

**The problem.** Coy's promise ends at "it's mutual", but the next step is still awkward. Text chat can drag on, and swapping phone numbers or Instagram handles just to talk feels like a big jump, especially between people who don't know each other well yet.

**The feature.** Once both people have added each other, either one can send a "Want to say hi on video?" request inside Coy.
- **Both must agree.** The call happens only if the other person accepts. There's no surprise ringing.
- **Short by default.** The first call lasts 5 minutes, and both can choose to extend it. That keeps the pressure low.
- **Voice-only option.** Shy users can start with the camera off and turn it on when they're comfortable.
- **Can be scheduled.** The receiver can reply "Tonight at 9?" instead of being put on the spot.

**Why it's needed.**
- **It turns a match into a real moment.** It gives the match an easy next step, which is what users came for.
- **Privacy.** Neither person has to share a phone number or social handle to talk.
- **It keeps people on Coy.** Users stay in the app at their most excited moment instead of moving the conversation elsewhere. It also opens a path to paid extras later, such as longer calls.

**Safety and privacy.**
- Calls are possible only between mutual matches, never with strangers.
- Block and report are one tap away, during and after the call.
- Calls are never recorded. After a call, "unmatch quietly" lets either person leave without a confrontation.
- A declined request looks the same as one that hasn't been answered yet, so the requester never gets an obvious "rejected" moment.

### 2. Crushes that expire, with a "still into them?" check-in

**The problem.** Crushes change, but slots are limited (which is why the extra-slots screen exists). Old crushes end up taking up slots, and users feel pushed to pay just to add someone new. Deleting a crush by hand also feels like a big decision ("what if they add me tomorrow?"), so people avoid doing it.

**The feature.**
- When you add a crush, you choose how long it stays active: 30, 60 or 90 days.
- Before it expires, Coy asks privately: "Still into them? Keep / Let go."
- If you let go, or the time runs out, the crush is removed and the slot frees up automatically.

**Why it's needed.**
- **Slots stay current.** They hold people you're actually interested in, so a match means more.
- **Paying feels fair.** People buy extra slots because they want more, not because they're stuck with old ones.
- **Removing a crush feels easier.** Letting it expire is gentler than deleting it.

**The privacy edge case.** An expired crush must leave **no trace**. If the other person joins Coy later, or adds the user back after the crush has expired, there should be no match and no hint that someone once liked them. Expiry has to behave exactly like the crush was never added. That keeps Coy's core promise: nobody learns about a like unless it's mutual at the same time.
