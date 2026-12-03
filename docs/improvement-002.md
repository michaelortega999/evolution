# Improvement workflow 002 — unpublished implementation

Based on 17804f8; 4750732 is an ancestor. No production deployment, database migration, payment, or AI inference was performed. The older checkout and its unfinished edits were left intact.

## Implemented
- Landing: unchanged official logo bundled locally, original proportions, stacking-context screen blending, preserved headline, clearer product explanation and earlier signup CTA. Signup opens account creation. Pricing copy matches the existing $14.99 account page; Stripe price configuration was not independently checked.
- Customization showcase: actual shared geometry and palette resolver, theme/corner/background/color controls, clearly labeled illustrative content. No fabricated customer claims.
- Theme fixes: card overlay uses selected texture; preview and module header literals replaced with tokens. Shared geometry extracted without changing its rules.
- Mind Map: separate account-synced id arrays using existing persistence and merge; multiple maps, editable nodes, unlimited coordinate canvas, parent-cycle prevention, connections, drag/keyboard positioning, pan/zoom, token colors, linked existing records, soft deletion, undo and persistent trash/restore. Mobile uses an editable list. Account changes reset transient state. No new database tables or dependencies.
- Evo: schedule-aware instructions, opt-in recovery context, event end times and partial-calendar disclosure; confirmation rejects overlap and unknown durations. AI defaults, permissions and usage limits unchanged.
- Production Pipeline: existing archive/restore/undo left intact. No duplicate deletion system.

## Verification and remaining limits
- Focused suite: 129 tests passed before final cleanup; final run recorded in the handoff.
- Type checking and production build passed before final cleanup; final run recorded in the handoff.
- Browser: landing and isolated actual Mind Map component inspected at 1280, 768 and 390 pixels. Tested node creation/editing, child relationships, record linking, dragging, keyboard movement, zoom, color selection, connection/disconnection, delete/undo and test-store refresh. Fixed a geometry positioning conflict found during testing.
- Isolated component tests used fictional local data, not a signed-in account. Live account synchronization, Production Pipeline signed-in controls, authenticated theme persistence, signup submission and Stripe payment navigation remain unverified. The app preview stayed at session checking. No transaction attempted.
- Final logo stacking-context adjustment requires another visual check.
- Existing customization supports global geometry or preview-only mode, not independent saved overrides for each app card. That missing capability is not represented as verified. Some bespoke screens retain fixed decorative/chart colors; a complete signed-in audit remains necessary.
- Calendar planning has no invented work schedule: work/care/commute availability must be supplied or recorded. Context is bounded, and same-day events with unknown durations block automatic addition pending review. Overnight suggestions need separate dated blocks.
- Existing npm lockfile is out of sync with package declarations: npm ci failed; npm install installed declared dependencies for validation. The lockfile was restored to avoid unrelated resolution churn. No dependency declarations were added.

## Owner follow-up
Provide a working test-account session for authenticated validation. Confirm existing Stripe price, redirect and entitlement provisioning before publication. Existing paid-access activation is separate from payment confirmation. Keep Evo AI disabled during development. Review and approve deployment separately.

## Cost
No paid AI calls, credits, purchases or deployment used. Development billing totals are not exposed.

Final validation after cleanup: TypeScript passed; 129 tests across 8 files passed; production build passed; git diff --check passed. Both protected commits remain ancestors. Temporary browser test pages removed.
