# Vision Terminal — minimal safe implementation

## Blocker to flag first
The Vision Terminal spec/reference is not in this chat or in the uploaded files (no file named vision/terminal). The plan below covers what your message describes: board items, images, timelines, milestones, reflections, links to goals/calendar/focus areas. Exact layout, card list and wording wait on the reference. If it adds features beyond these, the plan gets extended, not rewritten.

## What exists today (checked)
- Desktop pages are files in src/routes (calendar, goals, focus, wealth, …); the sidebar lists them in src/components/evolution/Sidebar.tsx.
- Phones show public/evolution-mobile/index.html in a frame; it switches screens with `state.route` ("home", "nav-tasks", "sys-01", …) and has its own bottom nav.
- Goals (`goals: Goal[]` with id) and calendar (`calendar: CalendarEvent[]` with id) live in the account's `user_data` record and sync with record-by-record merge, compare-and-swap and retries.
- Focus areas are the six `GoalCategory` values (Wealth, Fitness, Trading, Business, Nutrition, Hobby). No storage buckets exist.

## Persistence decision
- Text data goes in the existing `user_data` record as a new `vision` section (items, timelines, milestones, reflections, each with a stable id). No new table. Why: it inherits the existing per-account isolation, offline edits, cross-device merge and conflict handling for free; a separate table would need its own sync and conflict code. The volume is small text.
- Links store ids only: `goalIds`, `calendarEventIds`, `focusArea` (a GoalCategory). Deleted targets show as "link removed", never as copies.
- Images go in a new private bucket `vision-images`, path `<user id>/<item id>/<random>.<ext>`, images only, ~5 MB limit. Storage policies let a signed-in user read, upload and delete only under their own folder. The app shows them through short-lived signed links. The record stores only the path, never a public URL.
- Signed out (guest copy): text works on the device; image upload is disabled with a "sign in to add images" note.
- New accounts start with an empty `vision` section: blank state, no sample data, no invented stats. Counts are computed from real records only.
- Time values ("days left", "today", streaks) come from the local clock using the existing localISO day keys, never toISOString.

## Desktop
- New route src/routes/vision.tsx at /vision inside the existing shell/HUD and card styles; add a Vision entry to the sidebar and desktop bottom nav.
- Sections: Board (image/text cards with a focus area), Timeline with milestones (date, done), Reflections (dated notes), linked goals/events shown read-only with links to /goals and /calendar.

## Phone (without breaking the bridge)
- Add a real "vision" screen to the phone design driven by `state.route = "vision"`, reachable from the phone menu/bottom nav (no modal), styled with existing phone tokens.
- Sync: `vision` becomes a shared domain in src/lib/mobile-bridge.ts using the same three-way merge against the per-owner base already used for tasks/events (full sync before the frame loads, owner checks, alias map for id collisions). It is excluded from phoneStore so it is not stored twice.
- Images on phone: the frame never holds a sign-in session. It asks the parent app via the existing origin-checked messages for signed links and sends picked files to the parent to upload; the parent checks the owner before acting.
- Goals/calendar for links are read from the data the bridge already syncs.

## Files expected to change
- src/lib/evolution-data.ts — `vision` type, default `[]`s, load/merge by id.
- src/lib/vision.ts (new) — pure helpers: countdowns from local date, milestone progress, link resolution.
- src/lib/vision-images.ts (new) — upload, signed link, delete.
- src/routes/vision.tsx (new); src/components/evolution/vision/* (new cards).
- src/components/evolution/Sidebar.tsx, MobileBottomNav.tsx — nav entry.
- src/lib/mobile-bridge.ts, src/components/evolution/MobileApp.tsx — vision domain + image messages.
- public/evolution-mobile/index.html — vision screen and nav entry.
- Tests: src/test or src/lib/*.test.ts for merge of vision records, bridge round-trip, local-date countdowns, blank state.
- Migration: storage.objects policies for `vision-images`; bucket created with the storage tool.
- AGENTS.md — record the vision persistence and image rules.

## Not touched
Bank data, auth, theme palette rules, existing goals/calendar records.
