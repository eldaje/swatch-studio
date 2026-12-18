# Swatch Studio

A browser-only proofing tool for swapping approved properties on existing artwork. The studio has no drawing tools, accounts, uploads to a server, tracking, remote fonts or backend. Client-side approval limits the interface. It does not protect files from someone editing the source.

## v19 precision controls

- Hold an icon with a label for half a second to see its action. Release without activating it. Tap normally to run the action.
- Use Select object and tap the artwork. When several fields share that area, choose a layer in the object toolbar. Hit testing samples up to 12 CSS pixels around the tap. Use the main field list for hidden layers.
- Choose the page or another object as the alignment reference. Move snaps edges and centers. Scale uses the closest valid width, height or original scale. Change sensitivity in Settings → Layout and interaction or untick Snap in the tool.
- Under Markup → Move, select a mark for one-unit nudges. Drag the handles of an arrow, circle or highlight to reshape the annotation. These edits stay in the markup layer.
- Field repair → Wand → Subtract with wand removes sampled regions. Adjust tolerance before the next stroke. Connected matching stops at protected pixels. Match across page still permits disconnected areas.
- Library → Versions filters out uploads and editable snapshots. Name sorts by project and then version. Thumbnails render near the visible gallery area.

## Navigation

The top bar centers the studio name. On phones use the grid icon for modes. On desktop use the left rail. The bookmark saves. The plus opens design setup in owner builds. Open its folder for project actions, including duplicate draft. The menu dock opens Settings, Library, Templates and Export. Client builds omit owner tools.

In the inspector, activate the pointer and tap a detected shape to open its controls. In Markup, use Move to drag an existing mark. Select an arrow to expose its endpoint handles. Ordinary exports omit markup. Library thumbnails expand to reveal actions. The heart here favorites a library item separately from color favorites.

In Settings, expand Layout and interaction for handedness, spacing, toolbar placement, snapping, grid and swipes. Projects offers confirmation before restore and an optional short autosave delay. Modes lets you hide secondary tools or move one first. Use Workspace colors to preview chrome changes, Imports for CSV and artwork, and Information for build details and notices. Keep Connections offline until a provider is approved.

## Development

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Use the URL printed by Vite.

| Command | Purpose |
| --- | --- |
| npm run lint | ESLint |
| npm run typecheck | Strict TypeScript |
| npm run format | Prettier on source and tests |
| npm test | Vitest model and palette checks |
| npm run build | Static site in dist |
| npm run build:offline | dist-offline/swatch-studio.html |
| npm run e2e | Playwright against both builds |

Run both builds and `npx playwright install chromium` before browser tests. On Linux CI use the additional flag `--with-deps`. Set CHROME to an existing compatible executable if needed. Tests capture both modes at 1440 × 960 and 390 × 844 in test-results. GitHub Actions checks pushes and pull requests.

## Distribution

- Hosted site. Use Vercel's Vite settings with build command `npm run build` and output folder `dist`. All samples are public in the output. Review artwork rights before distribution.
- DIY download. Give buyers only the offline HTML and applicable license notices. Open it directly in a modern browser with JavaScript enabled. The demo card opens first. Use Setup to load an SVG, a multi-page PDF, PNG, JPG, WebP, HEIC or previously exported project. A file previewer may not run JavaScript.
- Client. In the owner interface, review artwork, approve fields and lists, pin the desired target and export Project JSON. Replace src/configs/client.json with the exported project, then run either build. The client interface hides Setup. Restore the file to an empty JSON object for the general edition. Build separately per client. The sample assets remain bundled. Never commit confidential designs.
- Each mode and client config has separate browser storage. Export Project JSON before switching designs, moving devices or renaming offline files. Local storage may fail under file URLs, private browsing or large projects. The storage adapter is in src/core/storage.ts. Project files include artwork and saved combos.

## Using the studio

1. Open Setup. For a two-sided SVG design select both files together in page order. Auto-detect suggests a design type. Confirm after reviewing the pages, role, field name and groups. Type controls side labels, default artwork names and PNG resolution. Existing page count and proportions always come from the source. Long edges in pixels are 1050 for cards, 1080 for social, 1800 for labels, 3300 for letterhead and flyers, 3600 for menus and 4096 for signs. Other keeps source size up to 4096.
2. Expand each candidate to edit its settings. Drag color masks and fine-tune their boxes for raster images. Give fields a matching group name to swap shared properties together. For live text use installed font family names separated by commas. Owner text entry is available on simple existing text nodes. Outlines and raster regions cannot use font swaps. Upload PNG or JPEG object alternatives. Variants fit within the original bounds.
3. Tap a layer or select its name. Swipe at Fit or press the arrow keys to cycle approved options. Select Filter for palette groups, usage, favorites and Hide faint. The heart beside a color saves it. Reset selected field affects its group. Modes → Combo includes pairs, group locks and swatch reordering. On desktop the modes live in the left rail.
4. Export a PNG for each page, a multipage raster PDF, a JSON specification or the complete editable project. PNG uses the same SVG as the preview without selection highlighting.

## Layouts and field repair

Upload the original screenshot in + → Setup. Tall portrait images above a 1.85 height-to-width ratio suggest Mobile / web. Confirm or correct the type before opening. For flat layouts, tap the preview or use Preview detected field. A single highlight shows the exact selection, including holes. The highlighted field becomes the initial target. Use Build a Combo to select by tapping the artwork. Full screen helps with thin borders.

In the owner studio and DIY edition, choose Inspector → Field repair or Object controls → Repair. Choose New field or Refine for an eligible region. The canvas shows the original source. Use Wand for touching pixels and Match across page for disconnected colors. Tolerance changes the latest wand stroke. Brush and Erase add or remove pixels. Lasso draws a freehand area. Polygon joins tapped points. Pinch, Pan or use the zoom controls. Refine edges offers edge sensitivity for connected picks, expansion, contraction, smoothing, interior gap fills, speck removal and a one-pixel inner border.

Field options offers automatic naming, a role for new fields, and optional shading on image regions. Restore detection reverts a refined automatic mask. The selection has 12 undo steps. Committing creates one studio undo step. Geometry is shared across versions, so save a project copy first if you want to preserve old geometry. New SVG and PDF selections are independent color overlays sampled at 1200 px on the long side. Original live text and paths stay intact. New overlays do not reconstruct hidden content or track moved artwork.

The layout test uses a generated fixture in CI. To include the private 780 × 1688 reference and 20 coordinate checks locally, run `STUDIO_LAYOUT_PNG=/path/to/IMG_6090.png npm run e2e` after both builds. Keep the source image and downloaded project outside Git.

## Markup and editable project copies

Open Modes → Markup on the page you want to review. Tap for a pin or text box, or drag with Draw, Circle, Arrow or Highlight. Tap an existing mark with Pin or Text to edit its note or link a field. Choose ink and size before drawing. Tap the zoom value to cycle through 1×, 2× and 4×. At higher zoom scroll to position the page, then select a tool. Erase removes the touched mark. Clear affects the current page. Markup undo and redo last for the editor session.

The eye toggles the full layer across pages. Captions toggles inline pin text. Copy notes gives the current page’s numbered list. Export image always includes the layer, with an optional legend for the full pin notes. On iPhone use Share / Photos → Save Image where supported, or hold the preview or download the PNG. The browser controls Photos access. Standard artwork exports stay clean.

Save to library in Markup saves the full editable project. In Field repair it applies the selection and saves the resulting project. Find these dated copies under Menu → Library → Projects. Opening a copy replaces the working project. Save current work first. These copies use IndexedDB scoped to this origin and build. Browser data can be cleared, storage may fill and preview URLs change. For portability use Save → To device and reimport that JSON in Setup.

The optional markup object has version 1, visible, captions and items. Each item stores an id, zero-based page, kind, normalized x/y points measured from top left, ink, size relative to a 1000-unit short edge, note and optional field ID. Pins have a positive number unique on their page. Notes are local plain text. No AI service receives them.

## Version 1 model

The Zod definitions and approval checks live in src/core/model.ts. A project contains version 1, title, type, target field ID, pages (sanitized SVG strings with viewBox), fields, palette, fonts, values keyed by field ID, favorites and saved combos. Each field has a unique id matching data-id in the rendered SVG, zero-based page, name and role. Optional fill and stroke identify the original paint to replace. Optional font is valid only for live text. Use group, ignore, lock, large, allowed (hex subset), steps (opacity between 0 and 1), variants (name and embedded PNG/JPEG URL) and box for region metadata. Import validates current and saved choices. Keep ids stable. The blank starter is an empty scaffold. The Lofty preset resolves front and back tokens to the two sample SVGs in card(). Use exported projects for portable builds.

Version 1 also supports a layout flag, Mobile / web as a type and optional field.repair data (integer contour path, sampling dimensions, manual flag and shading preference). Use v15 or later for these files. Original geometry is retained for automatic traced fields. Manual overlays are materialized during rendering.

## Palette management

Setup accepts six-digit hex, simple CSV or JSON. Add appends. Replace clears old combinations and favorites. For CSV use one named color or pair per line, optionally followed by an accent. Avoid quoted commas.

```csv
Clay,#744B43
Pines,#1A3628,#E6DEC3,#D4AF37
```

JSON can be an array of colors and pairs or a complete library like src/configs/palettes-lofty.json. Keep the four top-level group names for a complete library. To change the shipped defaults edit this file and update the palette fixture intentionally.

```json
[{"name":"Clay","hex":"#744B43"},{"name":"Pines","dark":{"name":"Forest Green","hex":"#1A3628"},"light":{"name":"Warm Cream","hex":"#E6DEC3"}}]
```

## Scope and review notes

- The supplied Illustrator PDF has two portrait trim boxes. The curated sample strips marks, rotates the back clockwise and uses the floral clip contours with flat ink. The exact PDF is recognized by SHA-256. Generic files use geometry and paint heuristics and require review.
- PDF.js 3 uses its legacy SVG renderer with evaluation disabled. Use trusted PDFs and prefer simple SVGs. Advanced PDF effects, gradients, clipping, linked assets, complex text, CSS and embedded fonts may be lost. No fonts are distributed. Check local font availability. Browser fonts can affect line length.
- In Menu → Settings → Sample library, open Hyvmynd, Cylyndyr, Dryvmynd, Atlas sphere or Atlas facets. Each ribbon logo loads as its own 512 × 530 crop of the supplied sheet. Samples are available in the owner web and DIY editions.
- For other images choose Setup → Open design → Trace shapes. Choose 3–16 clusters, review outlines and confirm. Restore masks returns to the initial layout or box workflow before confirmation. Tracing analyzes the color and lightness of visible pixels at up to 800 px on the long edge, creates connected regions and follows their boundaries. The largest 80 eligible regions absorb adjacent tiny fragments. Small isolated marks and details under overlaps may be lost. Group suggestions use nearby edges and hue to connect darker folds to a larger region. Separate lettering uses the color cluster. Choose Edit group on traced artwork to correct the result. Tap pieces or check them in the list, zoom to 2× or 4× for narrow bands, enter a name such as Strap and apply. Only this piece isolates the current selection. Undo and redo include these changes. Locks are respected. Group edits affect future swaps and leave existing colors in place.
- Show contours reveals detected boundaries. Fill preserves local shading. Gradient stops adds an approved second color and two horizontal positions across the selected group, blending over the original image. New traces save optional field properties `traceReference` (the shading reference hex) and `traceSpan` (left and right edges in SVG coordinates). Older traces use their original local shading and gradient range. Version 1 fields support optional `traced`, and values support `gradient: {end, startAt, endAt}` with ordered integer percentages. Traced SVG exports independent paths and gradients without source pixels. PNG and PDF retain photographic detail. The trace is an approximation of visible regions and cannot reconstruct hidden shapes or original gradient settings.
- The five bundled designs include reviewed labels in `src/core/sampleLabels.ts`. The two adjacent Cylyndyr copper ribbons have a manual separation there. Uploaded files always use general tracing. The Playwright checks compare grouped regions at 94 hand-picked coordinates in `tests/ribbon-probes.json`. Each inner list represents one intended piece. The checks exercise these examples only and do not measure boundary accuracy on unseen artwork.
- Raster intake tries connected layout regions first, then falls back to six dominant color masks on unstructured imagery. Tall images use up to 1900 px and other images up to 1400 px. Field names describe geometry without OCR. JPEG artifacts, gradients or touching shapes can interfere. Masks can miss antialiasing and disjoint details. Raster layers can exceed storage quotas.
- Contrast uses the page background role or white, including the white badge, plus selected opacity. Gradients, outlines, overlaps and nested transparency are not sampled. Treat warnings as review aids. Pair actions prioritize roles across pages. Manual swaps honor groups. Shuffle reorders the palette without altering the design.
- Undo history is session-only and covers artwork selections. A confirmed setup can be undone in the current session. Test Safari and mobile file handling before commercial release.

The public review sample substitutes outlined example contact lines. The private client build retains the supplied contact artwork.

## Outlines, defaults and comparison

Select Name outline or Wordmark outline in the field list, or choose Outline on a text or logo field with an existing stroke. The outline uses the approved stroke colors and preserves line width. A field without a stroke retains its original geometry.

Use + → Duplicate draft A to start B. Compare → Set reference stores an independent snapshot of current swatch values. Ref Lock stays unchanged when you edit or switch drafts. It shares the project’s artwork and field definitions. Replacing it requires confirmation. Switch drafts to edit each independently. Both drafts persist in project JSON and local storage. Compare can show the current draft, the other draft, original defaults and saved combos in either mode. Uncheck Current to view four saved combos. Page switching inside Compare leaves the editor on the original page.

Restore defaults clears all property overrides across all pages of the active draft, including locked fields. Undo can reverse the restore until you switch drafts. The other draft, named saves, locks, groups, favorites and owner approvals stay intact.

On the Lofty front, choose Signature (the original) or Fine script. This swaps the wordmark and matching PIERCING line together. Fine script uses paths traced from the supplied PNG and a straight subtitle. Explicit color overrides carry across styles. Restore defaults returns to Signature.

Use the ⇄ toggle to reach the front and choose Signature or Fine script, including in full screen. Pinch the artwork with two fingers or use the zoom percentage button for 100% to 800% magnification. Drag while magnified and tap Fit to reset the view. At Fit, a horizontal swipe still cycles approved options in Edit. Full screen uses an in-page fallback when native fullscreen is unavailable. Zoom and pan only affect the preview.

## Local workspace and integrations

- The canvas stays in place while the inspector scrolls. In landscape the two sit side by side. On desktop the left rail lists modes and layers. Tap Modes on smaller screens. Double-tap artwork for object controls. Under Settings, Left-handed controls reverses the canvas toolbar and field header.
- The bookmark is the entry to Save. The adjacent + opens Setup for owners. Its folder opens project actions including templates and draft switching. Blank workspace waits for an existing design. The working project is untouched until confirmation. Custom clients keep their approved sources.
- The version 1 project adds an optional reference value map alongside the active and alternate drafts. Each imported map is checked against field approvals. The local view remembers Combo and the selected property separately by project. No migration, accounts or sync are required.
- Owner Settings → Connections accepts optional public HTTPS endpoints for a print service and a review API. Saving validates addresses locally and keeps them in this browser under the mode and client key. No provider ships, nothing is transmitted, and project files omit these settings. Never paste credentials. Use Clear to forget the endpoints.
- Future hosts can call `bindConnections(readConnections(), adapters)` from `src/core/connections.ts`. Print preflight passes the existing print manifest. Review passes structured markup, which may contain private notes. Leave methods unbound in offline builds. Before enabling live calls, add explicit send controls, destination review, server-side credentials and error handling. Print PDF and JSON export remain manual.

## Studio menu

- In full screen, scroll the compact tray beneath the preview. The field and property selectors use the same approvals, locks and filters as the editor.
- History stores the last 100 artwork changes per project. Its eight-character identifier is derived from the design, field IDs, original colors and sorted overrides, including object choices. It is a display label, not a unique database key. Tap an entry to restore the snapshot into the active draft.
- Library shows current drafts and saved versions across projects on the device. Changing designs archives the previous project using its title and source pages. Export project JSON to back up that design and its history. Storage is browser-local and limited by available quota.
- Templates opens the Lofty card, Northline letterhead, sign, social post, flyer, product label, café menu or thank-you card. New templates inherit the current palette and installed font list. Choose Setup to review fields.
- Settings changes the workspace, canvas and accent colors using the approved palette. The theme stays out of the design and exports.
- Import colors accepts a file or pasted CSV with Color Name and Hex Code columns. Headers and leading hash signs are optional. Use double quotes around names containing commas. Invalid rows block the whole import. Repeated hex values within a batch use the last supplied name. Existing colors are skipped. Client builds hide template switching and palette imports.

## Texture Explorer and Remix

On Front, choose Badge · Outer border, Badge · Inner border or Badge · Center in Field. The original ring fill stays separate. Choose None to remove the optional inner border. In full screen choose Badge Ring and the property in the tray.

Texture Explorer tiles nine local AI-generated material samples inside approved vector fills. Select a layer, material and strength (0–100%, initially 40%). Apply to all backgrounds copies the current selection across eligible sides and pages. Set the badge ring, center or florals separately. Plain clears a surface. Apply textures saves the edits together. The layers button in the full-screen tray temporarily hides the grain once a texture is active. Contrast uses the original ink values. Legacy Pinstripe and Dotted choices revert to flat artwork.

Normal PNG and PDF proofs include simulated grain. In Menu → Export → Print on demand, download the ink-only PDF and print-job JSON for a printer. The manifest records page dimensions in points and surface preferences. It contains no order. A future provider can implement `PrintProvider` in `src/core/print.ts` to check artwork and quote a job. Confirm stock, trim, bleed, resolution and color requirements with the printer before ordering.

Remix previews up to four approved pairs per batch. Each option shows the pages together. Choose a preview to apply it or close the window to discard the previews. Remix keeps existing finishes, artwork, font, opacity, locks and object selections. The Lofty subtitle takes dark ink on its white badge. Groups that would split across incompatible colors stay unchanged. Use Try a copy first to preserve a separate working draft.

## v8 review

See [the checklist](ROADMAP.md) for current coverage. Open Setup to import and confirm a design. Menu → Library → My Uploads keeps the original confirmed projects in IndexedDB. The working copy, history and saved versions still use localStorage. Export project JSON as a portable backup. Clearing browser data clears local projects.

Choose Build a Combo → Pairing presets to apply or invert a pair. Copy matches by role and order on two-page designs. Invert colors exchanges the current background and first lettering inks on the visible page. The optional sourceColors array approves additional original ink hex values for the project. Field allowlists still apply.

Double-tap a detected object or choose Object controls. Drag in Move or Scale mode. Snap attracts movement near grid intervals and can be turned off. Use the graduated wheel for rotation. Placement uses page coordinates saved in values[field].pose with x, y, angle and scale. Ornament weight adds stroke in SVG units. Undo, restore, comparison and exports share these values. Changes to an individual object's placement leave other objects in place.

The PDF export embeds a rendered PNG on each page. Business cards use a 3.5-inch long edge. Other designs use SVG viewBox units as PDF points. Contrast between touching objects is an approximate check of visible vector boundaries at a 640-pixel long edge. Complex art and thin lines need visual review.

The color-name lookup, file decoding, upload storage, palette actions and rendering are separate modules. Future quiz and taste suggestions should produce candidate palettes for owner approval. A future account or tier service can supply entitlements and a storage adapter. There is no billing or external data transfer in this build. Component notices appear under Settings.

## v9 review

The header bookmark opens two destinations in both modes. To library adds a named version to Library on the current browser and origin. To device downloads an editable project JSON with the named version, drafts and project history. Use + → Setup → Open design to reopen it in the owner app. Menu → Export contains the PNG, PDF and specification downloads. Client builds retain Export and omit owner Setup.

### Apply a shoe palette to artwork

Open the swatch book icon beside + on any design. Choose a shoe to preview mapped inks. Show current compares with the active draft. Invert exchanges the background and lettering roles. Uncheck All sides or All pages to limit changes to the active page. For longer documents the proof shows the active page only. Apply commits one undoable change. Existing textures, objects, fonts and geometry stay in place.

In the owner studio Apply adds the listed new inks to this project's Identity sheet. Client builds use only the approved colors already in the configuration. Preload the desired shoe inks in that sheet before building a client file. Field restrictions and locks still apply. Groups spanning multiple pages are skipped in single-page mode. Untraced photos need editable regions first. Check contrast on the result, especially on mid-grey or locked backgrounds.

### Studio themes

Use Menu → Settings to choose Chron Solarsoft (the fresh-install default), Poler Dunk High, KD 7 N7, Huarache Utility or ACG Stasis Mineral Teal. These use the supplied shoe palettes and CSS surface effects. The studio preview stays neutral #EDEDED without grain. Applied design materials remain visible.

Workspace sets the outer background, Accent sets action colors, and Highlight sets selection and focus indicators. Choosing a Canvas color switches to Custom workspace. Older saved custom settings reopen in that mode. Per-theme overrides stay in local browser storage and never enter project JSON, the approved ink palette or print exports. Reset workspace clears local overrides.

The shell and panels use Outfit for labels and IBM Plex Mono for tabular values. Latin WOFF2 files and SIL Open Font License notices are bundled locally under src/fonts and the notices appear in Settings. The UI fonts do not become approved design fonts. Add a new palette and mapping in src/core/shoes.ts and define its surface tokens in src/themes.css. Keep material treatments outside the preview and rendered SVG.

On a two-sided project, the opposite side’s active colors appear above the palette and in the full-screen tray. Edited colors appear first. Repeated hex values share one swatch. Tap to reuse the exact value. Locked targets and unapproved colors are disabled. This lists field colors before blending, opacity or material effects.

Double-tap a foreground object, choose Move or Scale, and select the page or a second field as the reference. Move centers on either axis. Scale matches the geometry width or height (excluding stroke thickness) proportionally within the 20–300% range. A dashed blue guide shows the reference, and violet marks the selected bounds. The back arrow returns to the object menu.
