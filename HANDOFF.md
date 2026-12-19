# Swatch Studio — builder handoff

**Updated 2026-12-19 · America/Denver · v19.10 on the shared test site**

Work on [feature/studio](https://github.com/eldaje/swatch-studio/tree/feature/studio) in [PR #1](https://github.com/eldaje/swatch-studio/pull/1). The PR is open. The [v17 application commit](https://github.com/eldaje/swatch-studio/commit/545be576be904c8a19c883d94683c1a06f27ea3c) is deployed to preview. The shared test project now serves v19.10 with public artwork. The private review files remain separate. No merge.

**Start here on every turn.** Edit this file in place with **every push**, including documentation and fixes. Keep the current snapshot short. Use Git history for older notes. Before pushing, replace stale status, priorities, checks and risks, then follow the release procedure below.

**Standing UI and release standard** · Read [App Craft and Launch Baseline v1.0](APP_CRAFT_AND_LAUNCH_BASELINE.md) before UI work. Check 44 × 44 touch targets, feedback within 400 ms, routine motion under 300 ms, reduced motion, keyboard recovery, the pinned neutral canvas, safe imports and clean exports. Keep familiar icons compact with accessible names and hold hints. Apply the launch checklist in scope. No accounts, analytics, telemetry or external uploads. Confirm completed checks separately for each release.

## Where work stopped

- **2026-12-19 · CI follow-up** · The manual fullscreen rotation test in tests/phone-first.spec.ts now disables document.fullscreenEnabled for that test alone. Chromium blocks window resizing during native fullscreen. Keep this scenario on the CSS fallback and leave native API coverage in tests/studio.spec.ts. The inspector, fullscreen controls and absence of a native fullscreen element are checked before resizing. The focused Chromium run passed. See the check job on PR #1 for the full run. No app or deployment changes.

- **v19.10 review** · [Application and tests](https://github.com/eldaje/swatch-studio/commit/ed15f006497d73058bfa41388643a1e9e2b1f208). The 13:55 phone recording showed a different tool set after leaving fullscreen and entering it manually. Both paths now keep Layers, Favorites, contrast and folding controls. Manual fullscreen retains Home in the first slot and puts Layers beside the current ink. The landscape tray occupies the right column, with a dedicated wordmark row above its scroll area.
- **Implementation and next check** · src/ui/Studio.tsx distinguishes phone controls from startup preference. src/compact.css reserves the bottom safe area on startup and scopes the side tray away from object tools. Keep native fullscreen opt-in. Repeat tests/phone-first.spec.ts on a physical iPhone with Safari tabs visible, especially rotation, bottom inset, short field names and Home after edits. No audio commentary was discernible in the clip.

- **v19.9 review** · [Application and tests](https://github.com/eldaje/swatch-studio/commit/d6042f5d402fe8ed1f56089155a6ef1ad5d64228). Phones now open with a fitted canvas and a folding tray. Home returns to this view. Use Exit full screen for the inspector or Settings → Layout and interaction → Start in full screen on phones to change the default. An explicit false preference survives. Combo keeps its full inspector. Header actions remain accessible.
- **Implementation** · src/ui/Studio.tsx tracks touch viewport changes, tray state and current tools. src/ui/Zoom.tsx separates in-page expansion from manual browser fullscreen. src/compact.css puts the phone tray under the canvas in portrait and beside it in landscape. Do not call requestFullscreen on startup. Physical Safari safe areas, rotation and one-handed reach are the next checks.

- **v19.8 review** · [Application and tests](https://github.com/eldaje/swatch-studio/commit/ef72f1fbb91af252b96d8f0e4a772303685578e2). Open Layers below the field selector or from the object tools. src/ui/LayerStack.tsx shows front-to-back paint order and offers visibility, lock, sibling reordering and a reference crosshair. src/core/layers.ts applies optional layerOrder from values at render time. Keep badge center and inner edge with the ring. Crosshair enters Move with that layer as reference. Objects.tsx shows center offsets, edges and size matching. src/core/contacts.ts counts all painted owners at an overlap.
- **Limits** · Reorder contiguous single-node siblings only. Do not move across SVG transform groups, background anchors or raster boxes. Group locks remain shared. Uploaded variants use Object choices to avoid losing the selected asset. Geometric alignment excludes stroke padding. Contact detection is sampled, so inspect fine outlines manually.
- **Navigation** · The Home icon in the header or fullscreen tray returns to the fitted canvas without clearing edits. Settings → Layout and interaction → Start in full screen on phones uses the in-page expanded view on reload. Standard mobile preview now uses 44dvh. Test iPhone safe areas and this preference on a physical device next.

- **v19.7 review** · [Application commit](https://github.com/eldaje/swatch-studio/commit/9b0cecff9ed17cc5c90360a001ad262fffdd4119). In src/ui/Library.tsx current project versions preview the side or page being edited. Other projects keep their cover and snapshots retain their own page. No storage changes. Studio.tsx reports when the object tools are open. src/compact.css adds shading to the toolbars, elevation on panels and translucent surfaces to launchers, Save, Library and Export with opaque fallbacks. Keep these effects off artwork and swatches.

- **v19.6 review** · [Application commit](https://github.com/eldaje/swatch-studio/commit/7e441156f72022755ed2211b9e7d075c133a73e4). Menu and Modes use matching compact trays in src/ui/Studio.tsx and src/compact.css. The previous full-viewport backdrop consumed the first tap on the other launcher. Leave the header outside the backdrop, including bottom placement. Tap the open trigger again to dismiss. Escape returns focus. Only the launcher changed, so keep full tools in the inspector.
- **Regression** · tests/precision.spec.ts checks direct switching in both directions, active state, dismissal, canvas position, bottom header, 44px targets and tray height. The clip has no visible touch points. Confirm the interpretation with the user's written notes when available.

- **v19.5 review** · [Application commit](https://github.com/eldaje/swatch-studio/commit/904ef9a97a1b2acce8b6b700aae3278f2fdd97fd). Markup → Move → Choose a mark selects pins, notes and shapes by page. Drag from blank canvas or use the nudge arrows. A direct hit still selects the touched mark. Escape, lost capture and interrupted gestures discard previews. Hold Clear page or Remove selected annotation for 600 ms and release. Undo stays available during the session.
- **Export** · src/ui/ExportPanel.tsx shows progress and retry guidance. src/core/art.ts reports each PDF page and releases its canvas after embedding. Download started means the browser received the file request. Device storage and physical iPhone share behavior remain unverified.

- **v19.4 review** · [Application commit](https://github.com/eldaje/swatch-studio/commit/08eb59d83883f3801eda864f92bed831d981d02d). In Compare, Before / after uses src/ui/Wipe.tsx to split the pinned stage between a chosen version and current. src/ui/Hold.tsx confirms Restore defaults, Reset selected field and Remove copy on release after 600 ms. Short taps give guidance. Keyboard users can hold Space or Enter. Escape and leaving the target cancel.
- **Scope and limits** · Setup caps a design import at 32 MiB and 100 files. PDF intake caps pages at 100 and requests a 32 MP limit on embedded images. The PDF renderer may skip oversize images. SVG entity declarations are rejected. Further work includes decoded image and archive limits, physical iOS checks, destructive actions in other tools and a separate launch audit. The baseline is a living standard, not a certification.

- **v19.3 review** · [Application commit](https://github.com/eldaje/swatch-studio/commit/0dbdf9c53b27e88c29c4ce42ee6c8c20432cd6be). Four arrows → Move or Scale → sliders opens src/ui/Precision.tsx. Adjust nudges in artwork units, scale 20–300%, rotation ±180°. Grid has independent visibility and 10/20/40/80 divisions in local preferences. Tap the centered layer title to switch fields. Undo and redo keep placement open for value changes.
- **Placement** · src/core/placement.ts manages translation links independently of color groups. Scale and angle remain per layer. Locked or hidden members prevent partial moves. Overlap permissions are symmetric per pair. Optional moveGroup and allowOverlap travel in version 1 field values. Earlier strict readers cannot import files containing these keys. Keep the existing artwork, palettes and clean export behavior intact.
- **Guides** · src/core/contacts.ts samples paint at 560px on the long edge. src/ui/Objects.tsx draws overlap marks outside the artwork and names affected fields. Treat contacts as advisory. Thin strokes, clipped artwork, transparent layers and unsupported SVG paint can miss contacts. Large layered documents need device profiling. Warnings evaluate the selected layer. Check linked peers individually against third layers.
- **Move** · src/ui/Objects.tsx previews directly on the selected SVG nodes. src/core/geometry.ts normalizes browser matrices and shares the same transform logic with export. Commit once on release, roll back on cancellation. Avoid reserializing the full SVG on each drag. The iPhone recordings showed a blank page after the grid appeared. No device stack trace was available.
- **Remaining** · Real iPhone Safari and Apple Pencil are untested. Thin strokes and complex artwork may still need zoom or manual field selection. The gallery defers SVG rendering but still reads stored projects. Name sorting and Versions filtering are local. Tags and reliable dates on legacy versions remain future work. Test on device before the next save and recovery pass.

- **v18 review** · [application commit](https://github.com/eldaje/swatch-studio/commit/93fead8d81552c306feb6422353d58b1c4d7f5d0). The 70px Menu dock opens Settings, Library, Templates and Export. + opens Setup directly for owners. The folder in Setup opens project actions. Field repair is on the inspector. Phones use the grid icon for modes including presets. Desktop uses the rail. Selection opens the tapped object's options. Invert respects the existing approval and lock rules.
- **Layout** · src/compact.css loads last. Settings → Layout and interaction, Projects and Modes control local preferences. Autosave defaults to immediate with optional 400 ms delay and page-hide flush. Keep theme preferences separate from exports. Library offers device favorites, search, uploads, snapshots and named versions. Compare shortcuts require a compatible current draft. Versions lack date and tag metadata. See v19 for gallery and markup changes.
- **Markup** · Move uses normalized points, one undo entry per drag, handles for arrow endpoints, and preserves field links. Selection handles are editor-only. Touch a detected item inside the artwork, not the surrounding padding. Check touch precision on physical iPhone next.

- **v17 · Release 1.** One scrollable inspector, fixed canvas, phone landscape split, desktop rail. Bookmark saves. See v18 for the updated + shortcut. Menu → Library replaces Saves and Gallery. Modes houses Combo, Compare, Texture Explorer, Remix and Markup. Compare → Set reference stores independent validated values. Geometry and approved field definitions remain project-wide. No separate artwork clone. Keep the v1 project and old approvals compatible.
- **Connections.** Menu → Settings → Connections in the owner build stores two optional local HTTPS endpoints. Print preflight and markup review have adapter interfaces. No provider, transport, credentials, live test or order flow. Do not automatically send artwork or notes. Keep credentials on a future server, preserve manual print export and offline operation.
- **Audit.** Local v16 tests reproduced the cramped UI. The tested swatch sequence did record History, cycle via arrows and retain Name after restore. Do not claim every device-specific issue reproduced. Added explicit coverage, release field focus on selection and record undo/redo of value edits. Native iPhone verification is pending.

## Earlier milestones

- **v16 schematic review.** Modes → Markup adds an independent page overlay, six inks, variable stroke, pins, captions, text, shapes, zoom, session undo, copy and optional legend PNG. Save to library here or in Field repair stores a dated full project under Library. Keep this separate from swatch-only versions so masks and notes survive. Regular PNG, PDF and spec must remain clean.
- **Next for markup.** Verify Save Image and touch precision on physical iOS. Test large drawings against browser memory and IndexedDB quota. Consider a searchable notes list. Session undo resets on close, project undo can restore earlier notes, and previews have separate browser storage. Keep Save → To device available. No AI integration yet.

- **v15 layout detection and field repair.** General raster intake separates flat surfaces, hollow controls, labels and text blocks before falling back to bin masks. Tall portraits suggest Mobile / web. The private original produced 22 fields at 780 × 1688. The earlier annotated capture also includes browser controls and dashed overlays. Never use those as the artwork reference. No filename matching or original image in Git.
- **Repair behavior.** Inspector → Field repair or Object controls → Repair. Owner only. Refine automatic traced or raster regions, or add manual selections. Keep changes reversible, avoid broadening client approvals and store geometry separately from swatch values. Geometry applies across versions. Existing projects keep their old fields until reimported from the original image. See README for limits and the optional reference test.
- **Next detection work.** Validate compressed screenshots, alternate fonts, split columns, gradients and overlapping shapes. Add better edge snapping, feathered masks and semantic material recognition. Check physical iPhone touch and memory. SVG/PDF additions are independent overlays. No OCR or AI model in this release.
- **v14 UI polish.** Editor actions share one strip and Object controls sits beside the field heading. The desktop preview stays in reach while scrolling the inspector. Menu, Save and Export share spacing. Settings has one scroll area with navigation above the tabs. Preserve separate field reset and draft restore, full-screen swipes, accessible names and 44 px touch targets. No model, client configuration, art renderer or file format changes. Check real iOS Safari sticky positioning and short landscape screens next.
- **v13 artwork presets.** Presets next to Save previews all five shoe palettes on editable designs. Compare to current, invert, apply to active page or all and undo as one edit. Owner Apply adds the displayed inks to the project. Clients need preapproved inks. Keep surface materials independent. Locked groups and groups crossing a single-page selection stay intact. For documents over two pages only the current page is shown. Review contrast on midtone backgrounds. Check the detected roles if a generic upload maps poorly.
- **v12 studio themes.** Settings selects five shoe presets plus Custom workspace. New installations start on Chron Solarsoft. Old custom preferences retain their own workspace. Named themes keep the stage neutral. Choosing Canvas switches to Custom. Selection and per-theme overrides persist in local storage. All builds use local OFL fonts.
- **v11 tracing.** Strong brightness changes can divide two faces sharing one color. Proximity, hue and shade link smaller fragments to large faces. New traces retain shared lighting references and group gradient bounds. Edit group supports tap or checkbox selection, zoom, names, separation, undo and redo. Group changes preserve existing ink selections. Reopen a sample to use the new trace. Saved traces retain their mappings.
- **Fidelity check.** 94 hand-picked points across five examples. At 10 clusters, same-piece pairs linked rose from 115/121 in v10 to 121/121 automatically. Incorrect cross-piece links dropped from 30/742 to 9/742. All nine were between two touching Cylyndyr copper bands. The sample-only correction separates them, leaving zero incorrect links at those points. This is a development fixture, not a general recognition score. Never select sample labels by uploaded filename.
- **v10 surfaces.** Set materials by vector layer and strength. All backgrounds links eligible sides when applying an edit. Keep the white badge, ring and ink separate by default. The full-screen layers toggle temporarily hides applied materials. Export offers a clean PDF and print manifest for future provider preflight. No ordering or quotes are connected.
- **v10 samples and tracing.** Menu → Settings → Sample library loads five owner samples. The ribbon sheet is sliced locally into three designs. Trace shapes in Setup offers 3–16 clusters, grouped connected regions and reversible mask fallback. Show contours inspects paths. Edit both horizontal gradient stops and export a flat traced SVG. PNG/PDF preserve source relief.
- **v9 finished.** Save beside the design title offers To library (named local version in Saves and Gallery) or To device (editable project JSON). Setup and Export moved into Menu. Settings leaves the artwork visible and separates Workspace, Canvas, Accent and Highlight.
- **Object and color controls finished.** Double-tap or use Object controls. Move centers horizontally or vertically against the page or another field. Scale matches width or height proportionally within 20–300%, excluding stroke thickness. Used on front/back shows exact active inks, edited first, in the panel and full-screen tray. Duplicate hex values share a button. Locked and unapproved choices stay disabled.
- **Partially done.** The supplied two-sided PDF maps to nine fields. General PDF and catalog detection, floral fidelity, edge contrast and physical iPhone verification still need work. No unfinished local code is needed to run the public branch.

## Next work, in proposed order

1. Test iPhone Safari rotation, notches, keyboard, pinch, Settings and full-screen object movement. Keep existing release checks green.
2. Release 2 — clarify item vs page vs project saves, autosave recovery and optional State Start chooser. Local auto-resume remains the default.
3. Release 3 — editable Current beside a locked baseline, tags, date/product filters and deterministic field and contrast differences. Show unmatched fields explicitly. Avoid an invented composite score.
4. Release 4 — only after approval, sync and conflict handling, audit and provider integrations. Keep offline and client restrictions. Verify provider and contract before enabling a send.

### Continuing backlog

1. **Extend tracing tests to unseen artwork.** Add hand-drawn boundary masks and measure spill at the actual seams. Improve separation of similar touching ribbons, thin letters and narrow curves. Test whether an uploaded image recovers the Cylyndyr split without annotations. Confirm a print provider’s stock and bleed requirements before adding quotes.
2. **Verify on a real iPhone in Safari.** Test Files and Photos with HEIC, WebP, JPG, PNG, SVG and PDF. Check theme selection, panel scrolling, swipe versus pinch, double-tap, full screen, rotation, keyboard, the Settings sheet, both Save destinations and JSON reopen. Record device and OS. A 390 px Chromium run covers layout only.
3. **Improve intake and original fidelity.** Add anonymized fixtures for rotated trim boxes, clipped vectors, embedded fonts, scanned and mixed catalog pages. Preserve source colors and letter outlines. Verify automatic field names, type correction and undo. Compare both floral layers against the source PDF before changing the flat-ink approximation. Keep user-adjustable floral controls.
4. **Improve touching-color checks.** Cover thin strokes, nested opacity and raster boundaries. Test untouched originals separately from edited colors. Current vector sampling uses a 640 px long edge and excludes raster masks.
5. **Expand templates.** Add poster, gift card, price list, catalog page and invitation. Exercise each via normal intake. Existing choices include the card, letterhead, sign, social post, flyer, label, menu and thank-you card.
6. **Add image-derived taste presets**, submitted for owner approval before use. Then integrate the taste quiz through the same palette interface.
7. **Explore custom logo typography** beyond the two approved wordmarks. Keep font licensing and live-text eligibility explicit.
8. **Plan basic/premium entitlements and paid add-ons.** These have no implementation yet. Agree on commercial scope and the storage/account boundary before introducing services.

## Run and verify

Use Node 24 and npm from the repository root. For a fresh checkout, use the review branch. Once merged, use the current integration branch instead.

```sh
git clone --branch feature/studio https://github.com/eldaje/swatch-studio.git
cd swatch-studio
npm ci
npx playwright install chromium
npm run dev
```

Stop the development server or use a second terminal in the same directory. On Linux CI use `npx playwright install --with-deps chromium`. Use `CHROME=/absolute/path/to/chromium npm run e2e` for a compatible existing executable.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run build:offline
npm run e2e
```

Both builds must exist before Playwright. Web output is `dist/`. The DIY file is `dist-offline/swatch-studio.html`. Open it directly and check that no external requests occur. Screenshots go to `test-results/`. Run `npm run format` before staging changed TypeScript or CSS.

**v19.10 checks** · Lint, strict TS, 23 unit and 93 Playwright tests passed. After the final CSS inset and selector adjustment both builds passed and all five phone-first tests passed again. Offline fullscreen rotation made zero HTTP requests. At 834 × 330 the manual fullscreen front artwork measured 270 CSS pixels tall in emulated Chromium. Physical Safari unverified.

**v19.9 checks** · Lint, strict TS, 23 unit tests, 92 Playwright checks across the desktop suite and rerun of both phone suites, web and single-file builds passed. Playwright covers desktop, saved standard phone preferences and four fresh phone flows in tests/phone-first.spec.ts. Offline phone smoke at 390, 320, 844 and 568px widths including Library save used zero HTTP requests. No physical iPhone test.

**v19.8 checks** · Lint, strict TypeScript, 23 unit tests, web and offline builds passed. Chromium suite reached 86 of 88, then both corrected layer tests passed in targeted reruns. Also passed desktop and phone checks with two identical overlapping shapes. Offline phone smoke covered reordering, alignment, Home and fullscreen startup with zero HTTP requests. Safari on device remains unverified.

**v19.7 checks** · Lint, strict TypeScript, 23 unit tests, 86 Chromium browser checks and web and offline builds passed. The final CSS-only zoom and placeholder contrast tweaks were checked separately in the offline dark theme. Walked through editing, object tools, saving, Compare and Library at 390px and inspected desktop at 1440px. No HTTP requests during offline walkthrough. Physical Safari pending.

**v19.6 checks** · Lint, strict TypeScript, 23 unit and 86 Chromium tests across desktop and phone, web and offline builds passed. Verified 58px trays at 320, 390, 440 and 844px widths in offline Chromium with zero HTTP requests. Physical iPhone Safari still pending.

**v19.5 checks** · Local lint, strict TypeScript, 23 Vitest tests, 84 Playwright Chromium tests across desktop and phone, web and single-file builds passed. Offline Markup opened with zero HTTP requests at 390 × 844, with additional layout checks at 320 × 640 and 844 × 390. Real Safari and Apple Pencil pending.

**v19.4 checks** · ESLint, strict TypeScript, 23 unit and 82 Playwright Chromium tests passed across phone and desktop. Web and offline builds passed. Checked primary editing buttons at 320, 390, 440, 568 and 844 widths. Offline comparison and upload rejection smoke made zero HTTP requests. No device Safari test or full security assessment.

**v19.3 checks** · Local lint, strict TS, both builds, 23 Vitest and 78 Chromium Playwright tests passed. Fixed an initial Undo exit, then reran the full suite. Tested 320 and 390 widths plus desktop. Offline linked nudge and drag made zero HTTP requests. Physical Safari pending.

**v19.2 checks** · ESLint, strict TS, 22 unit and 76 Chromium Playwright checks passed, both builds. Checked 320, 390, 440 and 844 widths. Verified full-screen layer changes, contact warnings and center offsets, plus offline movement with no HTTP requests. Physical Safari still pending.

**v19.1 checks** · ESLint, strict TS, 22 unit and 74 Playwright checks passed in Chromium across phone and desktop. Both builds passed. Touch regression covers Piercing and Badge · Center in Fine script, fullscreen, canceled drag, commit and undo with DOMMatrix.fromMatrix unavailable. A 440px static smoke test retained the badge placement across reload. Verify on physical iPhone Safari next.

**v19 checks** · Local ESLint, strict TypeScript, 22 Vitest checks, web and offline builds and 72 Chromium Playwright checks passed. Inspected layouts at 320, 390, 768, 844 and 1440 widths. A 101-item simulated gallery rendered 28 thumbnails initially and 33 at the end on a 390px viewport. Both private HTML packages made zero HTTP requests during markup and save smoke tests. Physical iPhone verification is pending.

**v18 checks** · ESLint, strict TypeScript, 19 Vitest checks, 64 Playwright checks and both builds passed locally. Extra screen checks covered 320, 390, 768, 844 and 1440 widths. Both private HTML variants ran without HTTP requests during markup and save. No physical Safari or live API test. The shared test deployment uses the public build. Vercel returned READY and HTTP 200 with matching JS and CSS. A local smoke test of the same static files switched sides, saved to Library and downloaded a front PNG.

**Prior checks** — v17 passed lint, strict TypeScript, 19 unit tests, both builds and 60 Playwright tests locally. Pinned workspace tested at 320 × 680, 390 × 844, 568 × 320, 844 × 390, 768 × 1024 and 1280 × 800. Tested both packaged single files with zero HTTP requests during markup, library save and PNG preview. Tested private web output and both packaged variants locally. No physical device, live provider or production test. Application [GitHub Actions run 50219597518](https://github.com/eldaje/swatch-studio/actions/runs/50219597518) passed.

## Deployments

The test project is `acs-c4a9/swatch-studio-test`. **[Shared test URL](https://swatch-studio-test.vercel.app) serves v19.10.** Use this link for the latest public review. Protected links require Vercel access. Share temporary links privately and never commit access parameters.

These were static uploads. The table matches served JS filenames to archived builds. Git SHAs identify the corresponding public code revision, not an exact Git checkout of the private artwork. The public repo substitutes sample contact lines. Dates are Mountain time.

| Date | Version and environment | Public code | Verified JS entry | Changes |
| --- | --- | --- | --- | --- |
| 2026-12-19 | [v19.10 shared test](https://swatch-studio-test-84oypxeie-acs-c4a9.vercel.app) | [ed15f006](https://github.com/eldaje/swatch-studio/commit/ed15f006497d73058bfa41388643a1e9e2b1f208) | `index-ThM_yI89.js` | Phone fullscreen re-entry, landscape layout and layer access. READY. Stable URL HTTP 200 with matching JS and CSS. |
| 2026-12-19 | [v19.9 shared test](https://swatch-studio-test-e37rnv5po-acs-c4a9.vercel.app) | [d6042f5d](https://github.com/eldaje/swatch-studio/commit/d6042f5d402fe8ed1f56089155a6ef1ad5d64228) | `index-GVhOnHWS.js` | Phone canvas default, compact options and landscape tools. READY. Stable URL HTTP 200 with matching JS and CSS. |
| 2026-12-19 | [v19.8 superseded](https://swatch-studio-test-k38xi1w45-acs-c4a9.vercel.app) | [ef72f1fb](https://github.com/eldaje/swatch-studio/commit/ef72f1fbb91af252b96d8f0e4a772303685578e2) | `index-kc1kuoFN.js` | Layer order, overlap checks, alignment, Home and fullscreen preference. READY. Stable URL HTTP 200 with matching JS and CSS. |
| 2026-12-18 | [v19.7 superseded](https://swatch-studio-test-pa3s308m0-acs-c4a9.vercel.app) | [9b0cecff](https://github.com/eldaje/swatch-studio/commit/9b0cecff9ed17cc5c90360a001ad262fffdd4119) | `index-CkHFCbNZ.js` | Glass, toolbar states and active-side Library previews. READY. Stable URL HTTP 200 with matching JS and CSS. |
| 2026-12-18 | [v19.6 superseded](https://swatch-studio-test-2az4m5aaq-acs-c4a9.vercel.app) | [7e441156](https://github.com/eldaje/swatch-studio/commit/7e441156f72022755ed2211b9e7d075c133a73e4) | `index-CZEvWUNn.js` | One-tap switching, compact Menu and Modes trays. READY. Stable URL HTTP 200 with matching JS and CSS. |
| 2026-12-18 | [v19.5 superseded](https://swatch-studio-test-ngkt5knxu-acs-c4a9.vercel.app) | [904ef9a9](https://github.com/eldaje/swatch-studio/commit/904ef9a97a1b2acce8b6b700aae3278f2fdd97fd) | `index-DXOkZEI_.js` | Markup selector, safe gestures, hold to remove and export feedback. READY. Stable URL HTTP 200 with matching JS and CSS. |
| 2026-12-18 | [v19.4 superseded](https://swatch-studio-test-jc2xpafrk-acs-c4a9.vercel.app) | [08eb59d8](https://github.com/eldaje/swatch-studio/commit/08eb59d83883f3801eda864f92bed831d981d02d) | `index-F4l1Oq_T.js` | Baseline, comparison wipe, holds, touch sizing and intake. READY. Stable URL HTTP 200 with matching JS and CSS. |
| 2026-12-18 | [v19.3 shared test](https://swatch-studio-test-mai9b6f54-acs-c4a9.vercel.app) | [0dbdf9c5](https://github.com/eldaje/swatch-studio/commit/0dbdf9c53b27e88c29c4ce42ee6c8c20432cd6be) | `index-BkxOeUU7.js` | Placement precision, grid, links and intentional overlaps. READY, stable URL HTTP 200 with matching JS and CSS. |
| 2026-12-18 | [v19.2 shared test](https://swatch-studio-test-l3hqwmv27-acs-c4a9.vercel.app) | [0a570b94](https://github.com/eldaje/swatch-studio/commit/0a570b9408e913cd4e7bb6f2050666bd963fe52c) | `index-CuL-28pu.js` | Compact object editing and live overlap guides. READY. Shared test with ?build=19.2 returned 200 with matching JS and CSS. |
| 2026-12-18 | [v19.1 shared test](https://swatch-studio-test-7d4mnisbp-acs-c4a9.vercel.app) | [ce2fb16c](https://github.com/eldaje/swatch-studio/commit/ce2fb16c89f530b9887adc64698e591a7e5eeeef) | `index-DtkwqMFW.js` | Dropdown Object mode and Move fix. READY, stable URL HTTP 200, JS and CSS matched. |
| 2026-12-18 | [v19 shared test](https://swatch-studio-test-pewaxzyfl-acs-c4a9.vercel.app) | [9dc68f03](https://github.com/eldaje/swatch-studio/commit/9dc68f03c83a2ae953b55fdd4ee85f1d22a30eae) | `index-DpniST4o.js` | Public sample. READY, stable URL HTTP 200, JS and CSS matched. Local static smoke passed for snap settings, side switch, library save and front PNG. |
| 2026-12-17 | [v18 superseded](https://swatch-studio-test-2ydu9jyvp-acs-c4a9.vercel.app) | [93fead8d](https://github.com/eldaje/swatch-studio/commit/93fead8d81552c306feb6422353d58b1c4d7f5d0) | `index-QC5A5DNZ.js` | Compact dock, library, settings and movable markup. Public sample back. |
| 2026-12-17 | [v17 preview](https://swatch-studio-test-c6a8033c4-acs-c4a9.vercel.app) | [545be576](https://github.com/eldaje/swatch-studio/commit/545be576be904c8a19c883d94683c1a06f27ea3c) | `index-BjwvDQZ8.js` | Pinned workspace, draft-independent Ref Lock, local connection settings. Private sample back in review build only. READY and HTTP 200 verified. |
| 2026-12-17 | [v16 preview](https://swatch-studio-test-n2ox3twpj-acs-c4a9.vercel.app) | [cdb00241](https://github.com/eldaje/swatch-studio/commit/cdb0024100675c8fa1fb3b57970db04d18e42844) | `index-qb4s-Rlv.js` | Markup, notes, PNG sharing and repair library. Private Lofty back in review build only. READY and HTTP 200 verified. |
| 2026-12-17 | [v15 preview](https://swatch-studio-test-37poctqbq-acs-c4a9.vercel.app) | [7bf0b9d7](https://github.com/eldaje/swatch-studio/commit/7bf0b9d74000ff90175b17ab558e24dce4c4836c) | `index-BSyE1gnX.js` | Mobile layout detection, element preview and owner field repair. Private Lofty back in review build only. |
| 2026-12-17 | [v14 preview](https://swatch-studio-test-3ukw594wj-acs-c4a9.vercel.app) | [294ab55e](https://github.com/eldaje/swatch-studio/commit/294ab55e0fc543df547250c63467e4936a774cec) | `index-CRef56Ql.js` | Editor actions, responsive menus and Settings scroll. Private Lofty back in review build only. |
| 2026-12-17 | [v13 preview](https://swatch-studio-test-lt1p419iz-acs-c4a9.vercel.app) | [d0f291d0](https://github.com/eldaje/swatch-studio/commit/d0f291d011454e687780d6b645e94d4ab48b4689) | `index-zLzKS_KH.js` | Artwork shoe presets, compare, invert and side scope. Private Lofty back in review build only. |
| 2026-12-17 | [v12 preview](https://swatch-studio-test-qxo9kmosn-acs-c4a9.vercel.app) | [be7f7e45](https://github.com/eldaje/swatch-studio/commit/be7f7e459738cb22bb9b03c3964030c9d344d573) | `index-O6IEZ1Eh.js` | Five shoe presets, neutral stage, panel shell and local UI typefaces. Private card back. |
| 2026-12-17 | [v11 preview](https://swatch-studio-test-g8cn3i7r4-acs-c4a9.vercel.app) | [88cfdf7a](https://github.com/eldaje/swatch-studio/commit/88cfdf7ad2b2d06c9c342a4faae826760a72b2c6) | `index-BZara5u6.js` | Edge and hue grouping, sample labels, shared gradient bounds and group editor. Private card back. |
| 2026-12-17 | [v10 preview](https://swatch-studio-test-2uvuvlls0-acs-c4a9.vercel.app) | [0c023646](https://github.com/eldaje/swatch-studio/commit/0c0236465494e79775568870d59eed0c8669dea2) | `index-Dm7Wod5q.js` | Five samples, tracing, gradients, tiled material controls, ink-only PDF and manifest. Private card back. |
| 2026-12-17 | [v9 preview](https://swatch-studio-test-3nrt8a7r0-acs-c4a9.vercel.app) | [c9184228](https://github.com/eldaje/swatch-studio/commit/c9184228d4eeb03343761d9518976de9dfb3ec6b) | `index-spkNLeB-.js` | Save, theme preview, alignment, opposite-side inks |
| 2026-12-16 | [v8 preview](https://swatch-studio-test-kkupz31m0-acs-c4a9.vercel.app) | [fbfc7ae3](https://github.com/eldaje/swatch-studio/commit/fbfc7ae3fbfac8c9c685bec85c8d090ce11c7600) | `index-CGE6eb4q.js` | Uploads, object tools, pairing, PDF export |
| 2026-12-16 | [v5 superseded](https://swatch-studio-test-nzlcfulp5-acs-c4a9.vercel.app) | [bbaab07d](https://github.com/eldaje/swatch-studio/commit/bbaab07d4eb09d56c66b23252aba582a54ed1bea) | `index-DvGt1Zop.js` | Tray, gallery, history, CSV, settings |
| 2026-12-16 | [v4 superseded](https://swatch-studio-test-nan3jt7e4-acs-c4a9.vercel.app) | [c71004b0](https://github.com/eldaje/swatch-studio/commit/c71004b021427c036cc8fd59edd43df9dd9ff3f0) | `index-Cq56U2KR.js` | Pinch, pan and full screen |
| 2026-12-16 | [Initial build, superseded](https://swatch-studio-test-p16xnlslb-acs-c4a9.vercel.app) | Unverified. Predates the first public CI commit. | `index-96MV1zSf.js` | Initial studio |

### Every push and deployment

1. Check the branch and working tree. Edit this file alongside the change. Record checks passed, failed and skipped. Stage intended files explicitly. Check the full outgoing range, including staged changes.
2. Commit and push. A push alone is not a deployment. Never rewrite shared history to add labels retrospectively.
3. Include deployment to the shared test site in each completed review release unless Andrew requests otherwise. This is a release step for the builder. Use only the public sample output with empty client config. Verify the linked project is acs-c4a9/swatch-studio-test before targeting its stable alias. Use a protected preview separately for private review only. No customer production promotion or merge.

```sh
git status --short --branch
git add HANDOFF.md
git diff --cached --check
git diff --cached --name-only origin/feature/studio -- | grep -Fx HANDOFF.md
git commit -m "docs: refresh builder handoff"  # use a descriptive subject for code changes
git push origin HEAD:feature/studio

# After checks, deploy public files to the shared test project only
git rev-parse HEAD
npx vercel link dist --project swatch-studio-test --scope acs-c4a9 --yes
npx vercel deploy dist --prod --scope acs-c4a9 --yes --meta sourceSha="$(git rev-parse HEAD)"
```

4. Verify READY, open the shared test URL, compare the JS entry against `dist/index.html`, and smoke-test Save, side switching and export. Record its **source SHA**, clean URL, environment, date, artwork variant and checks in this file. The recording commit necessarily follows the deployed source. For a failed deploy, record the failure and keep the last good URL.
5. **Tag each successful deployment in the commit subject** using `[deploy YYYY-MM-DD test vN] item, item, item`. Use the actual Mountain date, environment, version and delivered items. Example only, `[deploy 2026-12-17 preview v9] save destinations, alignment, opposite-side inks`. Commit the updated handoff with that subject and push. This is a message convention, not a Git tag or a new deployment. Read the log with `git log --oneline --grep='^\[deploy '`. Do not create a second handoff file.

## Code map

| Path | Responsibility |
| --- | --- |
| `src/workspace.css`, `src/ui/Connections.tsx`, `src/core/connections.ts`, `tests/workspace.spec.ts` | Pinned layout, local endpoint configuration, provider bindings and regression checks |
| `src/ui/Markup.tsx`, `src/core/marks.ts`, `src/core/markup.ts`, `src/core/uploads.ts`, `tests/markup.spec.ts` | Annotation gestures, schema, SVG and PNG rendering, full library copies and browser checks |
| `src/core/layout.ts`, `tests/layout.spec.ts` | Connected regions, nested surfaces and labels, layout probes |
| `src/core/repair.ts`, `src/core/selection.ts`, `src/ui/Repair.tsx` | Selection math, owner editor, reversible field geometry |
| `src/core/intake.ts`, `src/ui/Setup.tsx` | File picker, PDF.js conversion, trim detection, SVG grouping, raster masks and field review |
| `src/core/model.ts`, `paint.ts`, `contact.ts` | Versioned Zod validation, approved options, locks, pairs, color names, transfer, opposite-side inks and contrast |
| `src/core/shoes.ts`, `src/ui/DesignPresets.tsx` | Shared shoe inks, role recipes, approval filtering and artwork preview |
| `src/ui/Theme.tsx`, `src/themes.css`, `src/fonts/` | Theme picker, presets, shell and panel surfaces, local UI fonts and licenses |
| `src/ui/Regions.tsx`, `src/core/sampleLabels.ts`, `tests/ribbon-probes.json` | Manual grouping editor, annotated sample anchors and trace test coordinates |
| `src/core/trace.ts`, `tracePaint.ts`, `src/ui/Samples.tsx`, `Blend.tsx`, `src/samples/` | Local color segmentation, contour walks, grouped regions, approved stops and supplied studies |
| `src/core/surfaces.ts`, `print.ts`, `src/ui/Textures.tsx` | Mirrored luminance tiles, per-layer strengths and optional provider contract |
| `src/core/art.ts`, `geometry.ts`, `finishes.ts` | SVG sanitization, shared rendering, placement, material previews, Remix, PNG, PDF and specs |
| `src/ui/Studio.tsx`, `Objects.tsx`, `Zoom.tsx`, `SideInks.tsx` | Quick Swap, Build a Combo, drafts, undo, save, gestures, alignment and color reuse |
| `src/ui/Library.tsx`, `Templates.tsx`, `Explorer.tsx`, `src/style.css` | Menu, theme, gallery, template choices, previews and responsive styling |
| `src/core/storage.ts`, `uploads.ts`, `library.ts` | localStorage, IndexedDB originals, history hashes, CSV and project archives |
| `src/configs/`, `public/samples/`, `src/materials/` | Card mapping, fine script, palettes, blank starter, client config, sample SVGs and nine local textures |
| `tests/core.test.ts`, `tests/studio.spec.ts`, `playwright.config.ts`, `.github/workflows/` | Fixtures, acceptance tests, browser sizes and CI |

## Decisions and fragile boundaries

- **Neutral stage.** Keep the five named themes at #EDEDED with no stage texture. Do not pass UI palette values, typefaces or grain into the artwork, project config or exports. Preserve explicit custom canvas choices separately.
- **Original card.** Preserve nine IDs, stacking and source paints. Front is 144 × 252 pt. Back is 252 × 144 pt. The source PDF has printer marks. The known-file mapping uses a SHA-256 fingerprint and reconstructs the uploaded contact outlines locally. Never replace those with demo text on import.
- **Front defaults.** `front` #3D4C00, `flora` #191D00, `ring` #A59D00 with #1E2300 outer stroke, white center and no inner border, `mark` #3D4C00 with #1E2300 outline, `line` #A59D00. Fine script changes the default subtitle to #3D4C00. Keep both wordmarks paired with their subtitles.
- **Back defaults.** `back` #FFFFFF, `flowers` #C8B7B1 at 42%, `name` #A59D00 with #3D4C00 outline, `contacts` #3D4C00. Quick Swap starts on the name fill. Florals retain independent ink, line weight and opacity so the owner can adjust relief without changing the base design.
- **Approval rules.** Keep all palette groups, names and exact hex values. Preserve the hex fixture. No free picker. Shuffle is gated to paint with at least two choices and only reorders swatches. It must never pick colors. Remix previews require an explicit selection. Honor locks, groups and allowlists. Restrict font swaps to live text. Only detected, unlocked foreground objects may move. Keep backgrounds and masks fixed.
- **Compatibility.** Keep project JSON version 1 readable, including older saves and drafts. Migrate and test before changing schema, storage keys or export contracts. PNG and raster PDF must use the same renderer as the preview without editor overlays. Keep the JSON spec separate from the editable project. Preserve SVG sanitization and offline operation with zero external requests.
- **Privacy.** General builds use an empty `src/configs/client.json`. For client builds use a disposable copy, insert a validated exported project there, build, and review every bundled sample. Never push private client artwork, uploads, credentials or share tokens. No analytics, server uploads, accounts, domain changes, merges or production promotions without explicit direction.

## Known rough edges

- Browser storage is local to each origin and build. Preview URLs do not share saves. Use **Save → To device**, then **Menu → Setup → Open design** in the owner app. Large files can exceed quota. File URLs and private browsing can limit persistence.
- General detection is heuristic. Complex clipping, gradients and fonts can change. Raster detection uses coarse color masks without OCR. PDF output contains rendered images, not editable paths.
- Tracing caps the long edge at 800 px and keeps up to 80 substantial components. Tiny detached details may disappear. Neighboring segments absorb speckles. The Atlas sphere reaches the cap. Colors suggest groups, not physical identity. Gradients are manually assigned, horizontal and two-stop. Hidden paths and source layers cannot be inferred reliably. Keep tracing optional.
- Original contrast readings are informational. Edge checks and material previews are estimates. Opposite-side hex values refer to underlying inks before opacity or texture blending. Scaling follows geometry, so different outline widths may extend beyond matched bounds.
