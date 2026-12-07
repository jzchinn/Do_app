# Developer mode: multi-user simulator and "View as"

Status as of 2026-12-01. Read this before touching matching, plan visibility, the fake backend, the simulator, or anything that needs to act as more than one user.

There are two parts:

1. **Done (Stage 1):** matching rules, a fake in-memory backend, six test users, tests, and a dev-only simulator screen.
2. **Planned, not started:** "View as" user switching, so you can pick a test user and then use the *real* app screens as that person. The Explore page now exists (see [Prerequisite](#prerequisite-the-explore-page-built)), so this can resume.

When this work was written it was **uncommitted on the `dev` branch**. Run `git status` and `git log` to see whether it has been committed since.

---

## Why this exists

The app's core logic needs several people: a creator posts a plan, eligible friends accept it or anonymously suggest changes, and the plan resolves once a compatible group exists. Supabase isn't set up yet (no client, no tables, no keys; only Clerk is configured). So that the logic can be built and tested now, everything shared runs through one **fake backend** module that behaves like the future server API.

The fake backend is designed to be **swapped for Supabase later without changing screens**. Screens and hooks call `fakeBackend.someCall(actingUserId, ...)` and only receive what that user is allowed to see. When Supabase arrives, those calls become real backend calls with the same names and return types.

---

## Decisions already made (don't re-ask)

| Topic | Decision |
| --- | --- |
| When a plan resolves | As soon as **any** compatible group of at least `minSize` exists on one version ("resolve at minimum viable size"). The owner chose this "for now, just to test", so it may change later. |
| Which group wins | The **smallest** compatible group (from `minSize` up to `maxSize`). If several groups of that size work, the one made of the **earliest acceptors** wins (first come, first served). |
| Creator | Always attends. Automatically accepts their own original version. Must accept a suggested version before that version can match. |
| Anonymity | The creator, who accepted, and who suggested a change are hidden from everyone until the match. After the match, only the matched attendees see the plan and each other's names. |
| Not matched | People who accepted but weren't picked simply stop seeing the plan. No "you weren't chosen" message. |
| Missing from lists | Not being on any of someone's lists means "not at all". (The Friends screen currently puts every friend on some list, so "not at all" can't be set in the UI yet.) |
| Who sees a plan (eligibility) | The viewer and creator must be able to attend together at the plan's `maxSize`, judged by **both** people's lists. So the creator's no-go friends never see it, someone who left the creator off their own lists doesn't see it, and a pair that could never fit (e.g. a 4+ friend on a max-3 plan) doesn't see it. |
| Group size 10 | `MAX_GROUP_SIZE = 10` means "10+" in the UI. Matching treats it as a hard cap of 10. That's fine, because any compatible group larger than 10 also contains a compatible group of 10. |
| Test runner | `jest-expo` was approved and installed. |

### List meaning (from `FriendList` in `src/data/demo-friends.ts`)

| List | Smallest total group (including both people) |
| --- | --- |
| `oneOnOne` | 2 |
| `threePlus` | 3 |
| `fourPlus` | 4 |
| *(missing)* | never |

A group is compatible when **every pair** in it is comfortable with each other at the size of the **whole** group, judged from **both** sides.

---

## What exists now (Stage 1)

### Files

| File | What it is |
| --- | --- |
| `src/types/matching.ts` | `UserId`, `PeopleLists` (one person's lists: friend id → `FriendList`), `ListsOf` (looks up anyone's lists). |
| `src/lib/matching.ts` | Pure functions with no React or storage: `canBeTogether`, `isCompatibleGroup`, `isEligible`, `findMatch`. `findMatch` grows the group one person at a time, trying earlier acceptors first and skipping clashes. It tries sizes from `minSize` up to `maxSize`. |
| `src/lib/fake-backend.ts` | `createFakeBackend(users)` factory plus the shared `fakeBackend` instance (seeded with `demoUsers`). All privacy rules live here. Details below. |
| `src/data/demo-users.ts` | `DemoUser` type and six synthetic users with full private lists. Separate from `src/data/demo-friends.ts` (20 sample friends used by the current Friends screen). |
| `src/hooks/useVisiblePlans.ts` | `useVisiblePlans(viewerId)` returns `PlanView[] \| null` (null while loading). It subscribes to backend changes, and right after a switch it never shows the previous viewer's plans. This is the pattern real screens should copy. |
| `src/components/simulator-screen.tsx` | The dev simulator UI (described below). |
| `src/app/simulator.tsx` | Route `/simulator`. Redirects to `/home` when `!__DEV__`. Header is set in `src/app/_layout.tsx` (title "Simulator"). |
| `src/app/profile.tsx` | Has a `__DEV__`-only button, **Multi-user simulator (dev)**, that opens `/simulator`. |
| `src/global.css` | Added BEM utilities for the simulator: `sim-chip`, `sim-chip--active`, `sim-chip__label`, `sim-chip__label--active`, `sim-card`, `sim-card--matched`, `sim-version`. |
| `src/lib/__tests__/matching.test.ts` | Unit tests for the rules. |
| `src/lib/__tests__/fake-backend.test.ts` | Tests for privacy, accepting each version separately, matching, retries, simultaneous accepts, and locking after a match. |

### Fake backend API (`src/lib/fake-backend.ts`)

Every call is `async` (like a real network call), and every call that uses data takes the **acting user's id** first. An unknown id throws `"Not signed in"`, standing in for auth.

| Call | Behavior |
| --- | --- |
| `getVisiblePlans(viewer)` → `PlanView[]` | Before a match: the creator plus eligible users. After a match: only the attendees. Newest first. |
| `postPlan(viewer, plan: NewPlan)` → `planId` | `NewPlan = Omit<PostedPlan, 'id' \| 'size'>` (from `src/types/plan.ts`). Creates version 1 (the original), already accepted by the creator. Requires `2 ≤ minSize ≤ maxSize`. |
| `acceptVersion(viewer, planId, versionId)` | Accepts **that version only**. Safe to retry: accepting twice is a no-op, and accepting the matched version after the match is a no-op. After it runs, the backend checks whether that version now matches. |
| `withdrawAcceptance(viewer, planId, versionId)` | Removes the acceptance. Throws `"This plan is already set"` after a match. |
| `suggestVersion(viewer, planId, details: VersionDetails)` → `versionId` | Anonymous suggestion of a new date, time or place. The suggester automatically accepts it. Throws after a match. |
| `subscribe(listener)` → `unsubscribe` | Called on every change. Stand-in for Supabase Realtime. |
| `reset()` | Dev only: clears all plans. |

Errors: `"Plan not found"` is returned **both** when a plan doesn't exist and when the viewer can't see it, so hidden plans don't leak. `"Option not found"` means the version id is unknown.

The view types sent to screens are `PlanView` and `VersionView`. They hold only the viewer's own flags (`isMine`, `acceptedByMe`, `suggestedByMe`, `isOriginal`) and never list other users. `match` holds the matched details plus attendee `{ id, name }`, and only attendees ever receive a matched plan. All dates and objects are copied before being returned.

Matching runs inside the same call that changed the acceptance, so in JS nothing can interleave with it. **Supabase must do the same thing inside one database transaction that locks the plan row.** The "simultaneous accepts" test only proves the fake backend's behavior; it isn't a real concurrency guarantee.

### The six test users (`src/data/demo-users.ts`)

Alex, Ben, Chloe, Dana, Eli and Farah. Built-in cases:

- Alex left Farah off every list, so Farah never sees Alex's plans (even though Farah has Alex on 1-on-1).
- Ben is only comfortable with Chloe in groups of 3 or more.
- Alex is only comfortable with Eli in groups of 4 or more (and Eli has Alex on 3+).
- Alex has Dana on 3+, so Alex and Dana alone can't match.

### Simulator screen (Profile → "Multi-user simulator (dev)")

- **Viewing as:** chips for the six users, plus a line showing that user's own lists.
- **New test plan:** Min/Max steppers, then **Post test plan**. Posts as the selected user, tomorrow at 7:00 PM at a fake "Corner Bar". The title is the category plus a number, and never names the creator.
- **What {user} can see:** a card per visible plan. Each version shows Original / Suggested change / Your suggestion, an **Accept** button (tap again to withdraw), and **Suggest +1 hr**. Matched plans show "Matched" plus the attendee names.
- **Clear all plans.**
- Backend refusals appear as an alert.

Quick check: as Alex, post min 3 / max 4. Farah sees nothing. Ben accepts, then Chloe accepts, and the plan matches with Alex, Ben and Chloe. Dana no longer sees it.

### Testing setup

- `npm test` runs jest with the `jest-expo` preset. The config is in `package.json` under `"jest"`, including a `moduleNameMapper` for the `@/` and `@/assets/` path aliases (jest doesn't read tsconfig paths).
- **Test files must `import { describe, expect, it } from '@jest/globals';`.** TypeScript 6 doesn't load jest's global types automatically, and the project deliberately avoids adding `"types"` to `tsconfig.json`. `@jest/globals` is a direct dev dependency, and `@types/jest` is intentionally not installed.
- Put tests in `__tests__/` folders next to the code, **never under `src/app/`**: Expo Router treats every file there as a route.
- Before finishing any change, run all three: `npm run lint`, `npm run typecheck`, `npm test`.

### Not built yet (Stage 1 gaps)

- Per-plan list overrides (mentioned in `AGENTS.md`).
- A "decline" response. Users can only accept or withdraw.
- The real create-plan flow (`src/store/plans.tsx`, "Post plan") doesn't talk to the fake backend. It still only adds to the poster's local "My events".
- Friend-list edits on the Friends screen are not connected to the fake backend.

---

## Prerequisite: the Explore page (built)

Explore (`src/components/explore-screen.tsx`, filtering in `src/lib/explore.ts`) reads plans through `useVisiblePlans(useCurrentUser().id)`, so "View as" plugs straight in. It shows other people's unmatched plans, soonest first, using each plan's **original** version. `src/hooks/useCurrentUser.ts` is a stand-in that always returns `alex`; the "View as" switcher should change it in one place.

Not wired yet on Explore: the card's "Suggest a change" label does nothing, and there are no Accept / withdraw actions (`acceptVersion`, `withdrawAcceptance`, `suggestVersion` exist in the fake backend). The map button is disabled. Saving a card (heart) keeps the plan id in the local saved-events store, not the backend. Home's **Saved** tab resolves those ids against `useVisiblePlans` (`savedPlanEvents` in `src/lib/plan-event.ts`), so a plan the viewer can no longer see drops out.

---

## Plan: "View as" (switch users and use the real app)

Goal: in development, pick a test user, then move through Home, Explore, Friends, create-plan and so on **as that person**, with each screen showing that person's data from the fake backend. Release builds behave exactly as today.

Guiding rule: **no scattered `if (__DEV__)` checks in screens.** Screens ask one hook who the current user is, and everything else follows from that.

### Step 1: one "current user" hook plus a dev switcher

- Add a small piece of global state for the dev override, e.g. `actingAsId: UserId | null`.
  - `AGENTS.md` says global client state should use Zustand, but **Zustand is not installed**. Existing global state uses React context providers mounted above the `Stack` in `src/app/_layout.tsx` (`PlansProvider`, `SavedEventsProvider`). Either follow that context pattern, or ask the owner for permission to install Zustand. Don't install it without asking.
  - Don't persist it to AsyncStorage unless the owner asks; resetting on reload is fine.
- Add a hook, e.g. `src/hooks/useCurrentUser.ts`, returning `{ id, name }`:
  - In `__DEV__` with an override set: that `DemoUser`.
  - Otherwise: the Clerk user (`useAuth().userId`). Clerk users don't exist in the fake backend, so for now the dev flow should default to a test user (e.g. Alex) when dev mode is on. Decide this with the owner if it's unclear.
- The user stays signed in to Clerk as themselves. Only the app's data changes. Profile can keep showing the Clerk account.
- Switcher UI: a dev-only control, e.g. on Profile next to the simulator button, and/or a small floating "Viewing as Ben" pill on every screen so it's always obvious who you are acting as. Ask the owner which they want. Reuse the `sim-chip` utilities.
- Make the simulator screen use the same current-user state, so switching in one place switches everywhere.

### Step 2: posting a plan goes to the fake backend

- `src/store/plans.tsx`: `postPlan(form, draftId)` should call `fakeBackend.postPlan(currentUser.id, …)`. `toPostedPlan(form, id)` in `src/types/plan.ts` already validates the form; convert its result to a `NewPlan` (drop `id` and `size`). Note that `postPlan` is currently synchronous and returns a boolean, and the backend call is async, so update the caller in `src/components/create-plan-screen.tsx` to match.
- Keep drafts **per user**. Today `PlansProvider` clears drafts and posted plans whenever the Clerk `userId` changes (render-time check against `owner`). Key that check on the current user id instead (or store drafts per user id) so switching users doesn't show another person's drafts.
- Drafts can stay local and in memory (they're the user's own), but they still must not leak across users.

### Step 3: Home reads from the fake backend

`src/components/home-screen.tsx` today: filters are Going / Saved / Past / My events. **My events** comes from `usePlans().posted` mapped by `toEvent`. The others come from `src/data/demo-events.ts` (fixed sample events with photos) and `useSavedEvents`.

Planned mapping, using `useVisiblePlans(currentUser.id)`:

| Filter | Source |
| --- | --- |
| My events | plans where `isMine` (matched or not) |
| Going | plans with `match`, and the matched date and time still upcoming |
| Past | plans with `match`, and the date and time already passed |
| Saved | Done: sample events plus backend plans hearted on Explore. **Open question:** whether the saved ids should be kept per user (today it is one local set). |

**Open question for the owner:** keep the fixed sample events (tennis, picnic, …) as decoration, or replace them with fake-backend data (Home starts empty until someone posts)?

`toEvent` gives posted plans the placeholder image `images.loginBgTexture`; keep that until real plan photos exist (it's listed under "Before Launch" in `AGENTS.md`).

### Step 4: Explore uses the current user

Explore already reads `useVisiblePlans(currentUser.id)` (see above). Remaining: send accept, withdraw and suggest calls as the current user. Originally: make sure it reads `useVisiblePlans(currentUser.id)`, shows only non-matched plans that aren't the user's own (or whatever the Explore design specifies), and sends accept, withdraw and suggest calls as the current user. If Explore was designed with a pixel-exact reference, keep the design and change only where its data comes from.

### Step 5: Friends shows the current user's lists

- `src/components/friends-screen.tsx` today reads `demoFriends` (20 sample friends) and keeps the pending-list and edit flow in local state, with a placeholder "New list in X hrs".
- Planned: show the current user's own lists from the fake backend (the other five test users). **Open question for the owner:** OK for the Friends screen to show just the six test users in dev?
- This needs new fake-backend calls, e.g. `getMyLists(viewer)` (returns **only the viewer's own** lists) and `saveListUpdate(viewer, lists)`. The 24-hour pending-list rule in `AGENTS.md` must eventually be enforced on the backend using server time. The fake backend can store the pending list and its timestamp per user now, and Supabase will enforce it later.
- Never return another user's lists to a client.

### Suggested order

Step 1, then 2, then 3, then 4 (after Explore exists), then 5. After each step, run lint, typecheck and tests. Add fake-backend tests for any new calls (e.g. lists are only ever returned to their owner).

### Questions still open for the owner

1. Where should the "Viewing as" switcher live (Profile only, or a floating pill on every screen)?
2. Home's fixed sample events: keep or replace?
3. Whether saved plans are kept per user, and on the backend, once plans are real.
4. Friends screen in dev: OK to show only the six test users?
5. Zustand: install it (as `AGENTS.md` intends) or keep the existing context-provider pattern?

---

## Rules to keep while extending this

- **Every privacy rule lives in the fake backend**, never in screens. A screen must not be able to get data its user shouldn't see.
- Never return to a client: other users' lists, who suggested a version, who accepted (other than yourself), or the creator's identity before a match.
- A matched plan is visible only to its attendees.
- Every call that changes data takes the acting user's id first and validates it.
- Keep the call names and return types stable. They are the contract Supabase will implement.
- Simulator and "View as" stay `__DEV__`-only.

## Later: Stage 2 (Supabase)

Replace `src/lib/fake-backend.ts` with Supabase tables, row-level security, and backend functions with the same call names. The matching code in `src/lib/matching.ts` is plain TypeScript and can be reused in a Supabase server function. Resolution must run inside a single transaction that locks the plan row, so simultaneous accepts can't overfill a group and retries can't create duplicate matches, chats or calendar invitations. For real multi-account testing, sign in as different Clerk test users (Clerk dev instance test emails: `name+clerk_test@example.com`, code `424242`) on two simulators, or a simulator plus a web tab.
