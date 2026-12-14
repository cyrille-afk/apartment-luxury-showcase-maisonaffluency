# Three-row desktop header

## Scope
Restructure the desktop header only. Preserve mobile navigation, English/Chinese/Indonesian addresses, French language selection, existing cart/account behavior, catalogue dropdowns, and the Trade Program menu. No new booking service, form, or data changes.

## 1. Full-width architecture
- Remove the desktop 1500px width cap and use full-width spacing: `px-6 lg:px-10`, without changing the mobile gutters.
- Replace the current brand/editorial/collection stack with the three rows below.
- Retain transparent default styling on imagery and a crisp solid-white surface with dark text on hover, keyboard focus, or an open dropdown. Keep appropriate dark text on plain white pages and restore the original surface after dismissal.

## 2. Row 1 — slim contact utility bar
- Left: `+65 9139 3850 / +33 6 16 23 74 60`, using the existing Singapore and France contact numbers. Make each number a telephone link.
- Center: empty negative space.
- Right: `CONTACT US · APPOINTMENT` with the existing subtle chevron style.
- Open a right-aligned white concierge card by hover, click, or keyboard. Include Singapore and France numbers, WhatsApp links/icons, the existing concierge email address and email icon, and two clear buttons.
- `BOOK AN APPOINTMENT` opens the existing language-aware Contact page with appointment-request context. This requests an appointment; it does not confirm a booking.
- `WRITE TO US` opens the existing Contact page. The separate email link opens the visitor's email app.
- Close on Escape, outside/backdrop click, navigation, or pointer exit; allow safe pointer travel into the card. Only one header dropdown is open at a time.

## 3. Row 2 — brand and core utilities
- Left: preserve the destination/language controls and framed `TRADE PROGRAM` dropdown. English retains SG and EN; other language modes keep their existing behavior rather than forcing EN.
- Center: keep the MAISON AFFLUENCY wordmark truly centered, with EST. 2017 beside it, without colliding with either utility group.
- Right: SEARCH, CART, ACCOUNT with their current icons, actions, and signed-in states.
- Preserve Trade badge glass/white colors and all existing Trade menu choices.

## 4. Row 3 — one consolidated navigation line
- Left group, exactly: ALL CATEGORIES, DESIGNERS, SEATING, TABLES, LIGHTING, RUGS, STORAGE, DECOR, BY ROOMS.
- Far-right group: OUR GALLERY, JOURNAL.
- Remove desktop NEW IN and the separate desktop editorial row. Leave mobile NEW IN unchanged.
- Retain existing category and room dropdown contents and link destinations; change their placement, not catalogue rules.
- Use uppercase 11px text, 0.15em tracking, no wrapping, and `gap-4 xl:gap-6`. Keep the two groups separated with flexible space.
- Ensure full labels remain visible at standard laptop widths. Preserve readable localized labels; use a deliberate compact/tablet treatment below widths that can fit the desktop layout, rather than clipping or wrapping.

## Technical details
- Main changes: `src/components/Navigation.tsx` and the header rules in `src/styles.css`.
- Add the contact card to the shared open/dismiss state and existing `NavigationBackdrop`; maintain the header's active stacking level and background blur.
- Scope new typography rules to triggers, not card contents. Replace conflicting old desktop gaps and row selectors rather than adding another competing override layer.
- Use the measured final desktop height consistently for `--header-h`, page clearance, anchor offsets, and dropdown height limits. Review the update notice and toast offsets at their differing 600px/768px breakpoints so neither is hidden under the header.
- Reuse the existing contact form and language-aware navigation; do not alter its submission or notification behavior.
- Record the desktop layout and shared dropdown/height rules in the relevant project guidance.

## Verification
- Check desktop at 1197×1028, 1280×1800, 1366px, and 1440px: exactly three rows; exact navigation order; no wrapping, clipping, horizontal page overflow, or collisions around the centered wordmark/date.
- Check homepage, Designers, Gallery, Contact, and a product page for initial surface, white hover/open state, restoration, and content clearance.
- Exercise contact, Trade, Account, All Categories, product-category, and By Rooms menus by hover/click and keyboard; check switching, Escape, outside dismissal, and blurred backdrop.
- Verify phone, WhatsApp, email, appointment-request and Write to Us destinations without sending messages or submitting a real inquiry.
- Check Chinese, Indonesian, and French header labels, language changes, and English fallback.
- Confirm mobile remains unchanged at 390px; check tablet behavior and notice clearance below 600px, between 600px and 768px, and on desktop. Installed iOS safe-area behavior remains explicitly unverified unless an installed device is available.
- Run focused tests for shared dropdown coordination where feasible, review the latest build check, and inspect desktop/mobile screenshots before reporting completion.
