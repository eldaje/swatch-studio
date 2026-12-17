# Swatch Studio · v9 review checklist

Checked items have been worked on. **Existing** means available before this pass. **New** means implemented in the review branch. **Partial** marks open verification or coverage gaps. Unchecked items remain planned. This tracks the branch, independently of deployment.

## v9 changes

- [x] Save beside the design name with library and device destinations. Setup and Export in Menu.
- [x] Live workspace preview and independent system highlight.
- [x] Compact object menu with horizontal and vertical centering and proportional size matching.
- [x] Reuse exact colors from the opposite side.

## Fixes

- [x] **New** · Recognize the supplied Lofty PDF as a business card. Read trim boxes on other unrotated PDFs. Correct the type during setup and undo before or after confirmation.
- [x] **New** · Shuffle reorders the swatch tray and leaves every design value alone.
- [x] **Partial** · Map all nine card fields, both borders and badge center. Preserve contact outlines from the uploaded PDF. Floral gradients still use flat inks and back floral opacity starts at 42%.
- [x] **New** · Swipe to cycle options at fit zoom. Enlarge mobile controls and swatches to at least 44 CSS pixels.
- [x] **New** · Show original contrast as information and flag low contrast on edits.

## Cleanup

- [x] **New** · Show Swatch Studio and the design title. Default to Studio card.
- [x] **New** · Sentence case for sample field names. Keep source text and custom labels intact.
- [x] **New** · Remove repeated template shortcuts from Setup and duplicate color values from settings.
- [x] **New** · Shade active and inactive tabs.
- [x] **New** · Show the font note on outlined or raster lettering only.
- [x] **New** · Display approved names or nearest color names alongside exact hex values.
- [x] **New** · Default saved version names to design title and local date.
- [x] **Existing** · PNG export per page.
- [x] **New** · Multipage PDF export with rendered images. A JSON export preserves editable layers.

## Uploads

- [x] **Partial** · SVG, PNG, JPG, WebP, PDF and HEIC picker. HEIC and WebP opened in Chromium. Physical iPhone Safari testing remains open.
- [x] **New** · Menu → My Uploads stores confirmed imports on the device.
- [x] **Partial** · Automatic field names on PDFs and catalog pages. Select or ignore fields without naming. Complex clipping, scanned text and embedded fonts need review. No OCR.

## Objects

- [x] **New** · Floral color, line weight and opacity.
- [x] **New** · Move only detected, unlocked foreground objects. Backgrounds and pixel masks stay fixed.
- [x] **New** · Double-tap for Move, Lock, Color and Scale. Object controls provides the same menu.
- [x] **New** · Snap near grid points or disable snapping.
- [x] **New** · Cyan center lines, amber page-edge spacing and violet scale bounds.
- [x] **New** · Graduated horizontal rotation control from −180° to +180°.
- [x] **Partial** · Warn when touching vector objects have low contrast. Detection samples visible edges and can miss very thin lines. Raster masks are excluded.

## Color tools

- [x] **New** · One-tap pairing presets with an invert action on each.
- [x] **New** · Invert colors swaps the background and primary lettering inks on this side.
- [x] **New** · Copy matching approved colors from front to back or back to front. Skip locked or incompatible fields.

## Future features

- [x] **Existing** · Paper, oak, felt and six more material previews.
- [x] **Existing** · Letterhead, flyer, sign, social post and product label templates.
- [ ] Poster, gift card, price list, catalog page and invitation templates.
- [ ] Taste-profile presets from an uploaded image.
- [ ] Custom logo typography beyond approved wordmark swaps.
- [x] **Partial** · Website file picker with browser-local field detection. Automatic matching outside the sample remains approximate.
- [ ] Paid add-ons.
- [ ] Taste quiz integration.
- [x] **Existing** · Custom client builds and offline single-file builds.
- [ ] Basic and premium tiers.
