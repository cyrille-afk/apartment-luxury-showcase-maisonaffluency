# Fix four public-site bugs (mobile, installed app, desktop)

## 1. Designer list no longer pinned on the Designers landing (Ref1)
- Reproduce on mobile (390px) and desktop: scroll the Designers landing and confirm whether the list scrolls with the page instead of staying fixed over the imagery.
- Find the change that broke it (the list/imagery container in the designers landing hero) by comparing with the last working version, and restore the pinned behaviour: imagery locked, list fixed in place on landing; only scrolls once the visitor moves past the landing section.
- Check both the mobile browser and installed-app (standalone) layouts, since they use different top offsets.

## 2. "A new version is available / Refresh now" notice (Ref2)
- Mobile: the notice is placed top-centre and sits under the fixed header, so only its last line shows. Move it below the header (offset by header height + safe area) and above it in stacking order, so the whole card and its button are visible.
- Desktop: "Refresh now" does nothing on some pages because the refresh is silently skipped on protected editing pages, and the click handler can be dismissed before the reload starts. Fix so that when the notice is shown and clicked, it always reloads; on pages where reloading is unsafe, don't show the button at all (notice waits until the visitor leaves).
- Verify by triggering the update event in the browser and clicking the button on desktop and mobile.

## 3. "Welcome to our Trade Program" heading hidden on mobile (Ref3)
- Confirm on the Trade Program page at mobile width and in installed-app mode that the intro/heading is hidden (covered by the fixed header or hidden by a mobile-only rule).
- Restore it: correct top spacing under the fixed header and remove any rule hiding it on small screens, so the heading and intro appear above the application form.

## 4. Language switch placement on desktop header (Ref4)
- Move EN / 中文 from the right-hand utility group to sit immediately after "Are you a designer or architect?" on the left, with the same small separator style, so left and right of the logo are balanced.
- Right side keeps Est. 2017, Search, Cart, Account. Mobile menu placement unchanged.
- Keep the 17px trade prompt lock untouched.

## Checks
- Desktop 1280px and mobile 390px browser checks for each item; build log clean; commit.

## Technical details
- Designers landing: `src/components/DesignersHoverHero.tsx` (sticky imagery / list container, ~lines 1950–2040).
- Update notice: `src/components/BuildUpdateBanner.tsx` (`hardReload` early-returns on `isProtectedPath()`; toast position `top-center` on narrow screens) and toaster offset in `src/components/ui/sonner.tsx`.
- Trade Program page: route for `/trade-program` and its hero heading.
- Header: `src/components/Navigation.tsx` — move `<PublicLanguageSwitcher />` from the right utility group (~line 1469) into `header-utility-left` after the trade trigger.
