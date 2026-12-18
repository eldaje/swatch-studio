# App Craft & Launch Baseline
Version 1.0 — December 18, 2026

## 1. UI Motion & UX Laws (Core 20)
Disney's 12 adapted for UI: Squash & stretch, anticipation wind-up, staging the focus, pose to pose, follow through, slow in & slow out (non-linear easing), moving in arcs, secondary action, snappy timing (< 300 ms), exaggerated feedback, solid drawing in 3D, overall appeal.

UX & Interaction Laws: Fitts's law, bigger hit areas (≥ 44×44 px on mobile), Hick's law, Miller's law (5–7 item chunks), Doherty threshold (≤ 400 ms feedback), Postel's law (forgiving input, clean output), Jakob's law (familiar patterns), and Frequency of Use (high-frequency controls animate minimally/instantly; reserve expressive motion for occasional milestones).

Accessibility: Always honor prefers-reduced-motion: reduce.

## 2. Tactile Micro-Interactions & High-Craft Transitions
- Gliding tab highlight: Active pill smoothly slides to the selected tab (must support single-row scroll or 2D positioning so wrapped mobile tabs never break).
- Press-and-hold confirmation: Destructive actions (Reset, Delete) require a deliberate hold with a filling progress bar; early release or drag-off cancels cleanly; keyboard accessible.
- Button-to-progress feedback: Action buttons transition inline (Idle → Working… → Done ✓) instead of dead clicks or jarring alerts.
- Checkmark draw: Confirmation circle closes and tick draws itself (stroke-dashoffset).
- Number odometer: Numeric readouts (ratios, counts, totals) roll digits vertically into place with tabular-nums.
- Toast stack: Notifications compress cleanly into a stack and expand on hover/tap.
- Delete collapse: Removing a list row collapses its height and opacity smoothly so the list closes the gap.
- Drag lift: Reorderable cards lift with a deeper shadow while surrounding items part smoothly.
- Swipe actions: Row slides horizontally and contextual actions stretch in behind it.
- Carousel depth: Side cards subtly shrink/soften while the centered card stays sharp.
- Dark-mode wipe: Theme switch spreads cleanly outward from the toggle.
- Avatar fan-out: Stacked avatars spread apart on hover.
- Text decode: Scrambled characters resolve into a headline (use sparingly; skip for utilitarian tools).

## 3. Signature Showcase & Functional Effects
- Before / after draggable wipe: Scrubbable divider comparing original vs. updated state live.
- Exploded layers view: Object separates into labelled layers (e.g., background, artwork, lettering) and snaps back together.
- Showcase hero effects (marketing/landing pages only): Liquid distortion, particle portrait, dither explosion, magnetic type, spotlight reveal, gravity headline, infinite zoom, split-flap headline.

## 4. Core UX & Conversion Rules
- Sticky action bar: Keep the primary CTA pinned while scrolling (especially on mobile).
- One primary button: Strictly one filled primary CTA per screen or step.
- Total price upfront: Show real totals (including taxes/shipping/fees) early; never surprise at checkout.
- Live preview: Reflect edits live rather than hiding them behind a Save step.
- Forgiving search: Handle typos, spacing, and formatting variations gracefully.
- Icons need labels: Pair icons with short text labels so users never guess.
- Inline validation: Validate fields as users complete them instead of a wall of red errors after submit.
- Address autocomplete: Speed up entry while keeping a clear manual fallback and separate unit/apt box.
- Smart defaults: Prefill the obvious or recommended choice.
- Recently viewed / used: Offer one-tap return to recent items, presets, or combos.

## 5. Pre-Launch Website Checklist (19 Items)
- [ ] Custom 404 page
- [ ] Clear CTA above the fold
- [ ] Unique meta title per page
- [ ] Meta description per page
- [ ] Open Graph image for shared links
- [ ] Favicon set
- [ ] robots.txt
- [ ] sitemap.xml
- [ ] Alt text on every image
- [ ] Mobile breakpoints (no horizontal overflow)
- [ ] Sticky mobile CTA
- [ ] Loading states
- [ ] Clear form error messages
- [ ] Thank-you / confirmation page
- [ ] Privacy policy page
- [ ] Terms page
- [ ] Cookie banner (where applicable)
- [ ] Analytics installed
- [ ] Real contact details

Break test on phone: Blank required fields, bad email format, dead URL, end-to-end form delivery.

## 6. App Security Hardening Baseline
- Uploaded files & SVGs: Sanitize `<script>`, inline event handlers (`onload`, `onerror`), `javascript:` URLs, and unsafe `<foreignObject>` before rendering or exporting; enforce file-size and decompression limits.
- Auth & identity edge cases: Guard against username length/truncation bugs, Unicode normalization collisions on emails/usernames, and SAML/OAuth assertion bypasses.
- Abuse & resilience: Enforce server-side rate limiting, strict input validation, and least-privilege API keys/tokens.

## 7. Saved Visual Inspiration Queue (To Expand When Reviewed)
- Tab bar elevation: @arshan.adili — “10 app navigations that don't feel like AI SLOP” (Instagram link not supplied).

## Application guidance (assistant-proposed)
Use this as the master reference alongside UI_UX_PRINCIPLES.md. Apply relevant launch and conversion checks according to product scope; do not add decorative effects indiscriminately. For Swatch Studio, prioritize canvas responsiveness, direct manipulation, safe uploads, live preview, cross-layer guidelines, and recoverable gestures. This is a baseline, not evidence of completed security or release testing.
