# Sequence 001 — unpublished implementation

Entry: `/?section=evo`. Exact order: Evo Chat → Vision Board → Goals & Tasks.
Existing `/vision`, `/goals`, `/goals?section=planner` and conversation links remain valid. Dashboard, Evo Planner and Workflow keep their existing routes. Phones below 768px retain their existing separate interfaces.

## Implementation

- One shared shell/sidebar, including tablet sidebar; centered three-node indicator, subtle arrows, theme-primary active node and theme-secondary labels.
- Reuse EvoChat, VisionTerminal and the extracted (otherwise unchanged) GoalsWorkspace. Lazy-mount each visited workspace once, then keep it mounted, hidden and inert when inactive. Preserve local inputs, async chat work and scroll positions; clear retained components on account-owner changes.
- Existing board/mountain/timeline/Time Engine/milestone/outcome and goal/task/habit/calendar code is reused. No storage schema, permissions, AI configuration or inference changes.
- Alt+Shift+Left/Right shortcuts; horizontal wheel accumulation with direction lock and one move per momentum burst; touch swipes on blank workspace space. No wrapping at endpoints.
- Protect focused inputs, editable content, selected text, draggable tiles, sliders, dialogs and overflowing horizontal scrollers. Leave vertical scrolling, modified wheel zoom, touch pinch and fresh endpoint browser gestures native.
- Short horizontal entry transitions with reduced-motion CSS. Global sidebar links remain available; Evo's sidebar link is now client navigation.
- Saved data remains in existing stores. Unsaved state retention is between these three desktop/tablet workspaces during the same mounted sequence; page refreshes, signing out, crossing to phone mode or leaving the sequence are not draft persistence guarantees.

## Validation

- 112 focused unit/regression tests pass: navigation intent/routes, data ownership/persistence, mobile bridge, theme palette and Evo context.
- TypeScript and production build pass (final rerun recorded in task response).
- Browser fixture at 1280px and 820px: node/arrow navigation; native Alt+Shift+Right; retained typed draft; no horizontal overflow in navigation.
- 15 browser assertions pass: typing safeguards, native vertical scroll, vertical-no-nav, first boundary, draggable protection, horizontal scroller protection, selection protection, horizontal wheel, momentum lock, retained scroll, direct nodes, keyboard, synthetic touch, hidden/inert state, one mount per visited panel.
- Browser fixture uses the actual SequenceFrame with isolated sample children, no account connection. This does not verify live Evo streaming, customer uploads, signed-in cloud persistence or production navigation. Physical trackpad/touchscreen and signed-in phone checks remain pending. Phone data bridge regressions pass; no phone prototype changes.
- Reduced motion is implemented via CSS; OS-level reduced-motion emulation was not available for browser verification.

## Repeat browser checks

Run `node scripts/sequence-qa/build.mjs`, start the normal preview and open `/sequence-widths.html`. Choose desktop/tablet, then Run interaction checks. Optional: enter a draft, switch nodes and return. Always run `node scripts/sequence-qa/build.mjs --clean` before production build. The fixture never calls AI or connects to customer accounts.

## Release and costs

Unpublished branch `sequence-001`, based on approved Workflow 002 commit bb0ca47. Preserve ancestors 4750732 and 17804f8. Owner approval is required before merging/deploying. No Lovable development credits or paid AI calls used; existing dependencies installed without introducing new dependencies. No billing total is available.

## Visual follow-up — December 5

Code review found Evo's existing viewport-sized chat grid nested inside the fixed-height sequence panel. Scoped sequence CSS now lets chat fill remaining space beneath its tabs, and prevents the other existing workspace sections from shrinking. This is a layout correction, not a redesign. The browser security policy denied access to the local preview in this session, so the actual signed-in visual result is not verified. The earlier navigation-fixture screenshot is not evidence of product appearance. No upload or deployment performed.

## Sequence 001 navigation design — December 7

Nodes now follow the owner's Sequence 001 artwork: line-art Evo core, Vision peaks and Goals checklist above each node, then the node name, "01 — Think / 02 — Envision / 03 — Execute" and the workspace (Chat with Evo, Vision Board, Goals & Tasks; workspace line hidden below 1024px). Colours come from the existing theme tokens; the active node glows in the primary colour. Vision polish (board/outcome cards fill their rows, Milestones form) is merged in. Checked in a local, account-disconnected preview at 1440px and 820px: node clicks, Alt+Shift+→, URL updates. Evo chat itself still needs a signed-in check. Unpublished.
