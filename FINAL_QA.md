# Final QA — Marigold

Verification performed after the P0/P1/P2 fixes in `DESIGN_CHANGES.md`,
live in a browser (Playwright), not just by reading the code.

## Screens inspected

Today, Log, Insights, Safety, Settings, and the Quick-exit decoy screen —
every screen, in both light and dark theme where relevant.

## Viewports tested

| Device profile | Size (CSS px) | Method |
|---|---|---|
| iPhone SE-class | 375×667 | Playwright emulation, fresh page load, screenshot |
| iPhone 14-class | 390×844 | Playwright emulation, screenshot |
| Large Android (Pixel 7-class) | 412×915 | Playwright emulation, screenshot |
| Tablet/desktop | 900×800 | Playwright emulation, screenshot — confirmed phone-shell framing now visible |
| Real device | — | App served on the local LAN (`http://192.168.1.37:8080`) for the user to test directly: real touch input, real rendering engine, "Add to Home Screen" PWA install path. Emulation can't substitute for this; it was offered as the actual test. |

## Issues resolved (verified, not assumed)

- **Google Fonts removed:** confirmed via `browser_network_requests` — zero
  requests to `fonts.googleapis.com` or `fonts.gstatic.com` after the fix;
  only `fonts/manrope-variable.woff2` loads, and `document.fonts` shows
  exactly 1 font-face, status `loaded`.
- **Chip keyboard access:** confirmed via `document.activeElement` after
  `Tab`/`focus()` that the checkbox itself receives focus; confirmed
  `Space` toggles `checked` and the visible `.checked` class together.
- **Reduced-motion:** code-reviewed the guard (`matchMedia` check before
  `panel.animate()`), confirmed present and correctly placed before the
  animate call.
- **Manifest colors:** confirmed `manifest.json` parses as valid JSON after
  the edit and the new values match the live CSS tokens.
- **Contrast fix:** computed via a WCAG luminance/contrast formula before
  changing the value — confirmed `#6B5F4F` clears 4.5:1 against both
  `--surface` and `--surface-sunken` in light theme.
- **Bloom legibility:** direct before/after screenshot comparison at a
  13/31-day partial-bloom state — before, a disconnected arc of dots; after,
  a clearly legible flower-ring shape.
- **Journal delete confirmation:** code-reviewed; `confirm()` gate is in
  place before the filter/save call.
- **README fix:** confirmed the file no longer mentions "14-day streak" and
  now describes the monthly bloom.
- **Flush-heading alignment:** screenshot comparison on the Log screen
  confirms "PERIOD HISTORY" now sits at the same left edge as the card
  above it.
- **Dead CSS removal:** confirmed via `grep` that `--accent-glow` and
  `button.link` had zero other references before deleting them; no visual
  change expected or observed.
- **Nav/segmented-control press feedback:** code-reviewed; matches the
  existing `:active{transform:scale()}` pattern used elsewhere.
- **Scroll reset on tab switch:** confirmed live — set `main.scrollTop` to
  400 on one tab via `browser_evaluate`, clicked a different tab, confirmed
  `scrollTop` was back to 0.
- **Tablet framing:** confirmed via a 900×800 screenshot that the app shell
  now visually separates from its surrounding background.
- **Disabled-button wiring:** confirmed via accessibility-snapshot diff
  that "Save entry" starts in a `[disabled]` state and flips to enabled the
  instant a symptom chip is checked (and back, if unchecked).

## Functional regression check

- Zero console errors or warnings across the full verification session
  (`browser_console_messages`, all levels, entire session).
- Core flows re-tested end to end: logging a period, logging a symptom
  entry, daily check-in (including the heartbeat pulse replay on repeat
  taps), journal entry add/delete, Settings theme toggle, Settings defaults
  save, data wipe confirmation dialog, Quick exit trigger (button + Escape
  key) and recovery (click + Enter key), all still work as before.
- Existing routing/state (tab switching, localStorage persistence,
  light/dark/system theme resolution) unchanged apart from the explicit
  fixes above.

## One false positive caught and excluded

A claimed "critical" dark-mode contrast bug (button text allegedly
rendering near-invisible) was checked directly — computed styles and a
screenshot both showed correct, legible text. It was excluded from the
fix list rather than "fixed" against a problem that didn't exist. See
`DESIGN_AUDIT.md` → Agent 4, and `DESIGN_ROADMAP.md` → "Explicitly
rejected."

## Post-audit verification: palette accuracy

Agent 8's claim that the accent palette is "drawn from the marigold flower
itself" was checked against real Tagetes/marigold color references
(web search, not assumption). `--accent-mid` (`#F2A924`) landed within a
few RGB points of the standard named "marigold" color (`#EAA221`);
`--accent` and `--accent-deep` matched the vivid-orange and rust/mahogany
range real marigold cultivars are documented to have. See `DESIGN_AUDIT.md`
→ "Post-audit verification — do the colors actually match real marigold
flowers?" for the full comparison and sources.

## Outstanding

- Real-device confirmation from the user themselves (the LAN link was
  provided; whether they tested it and what they saw isn't something this
  file can verify).
- Everything else from the 10-agent audit that was explicitly judged
  low-priority/cosmetic and left as-is is listed in `DESIGN_ROADMAP.md`
  under "Explicitly rejected / not pursued" — those are known, not
  forgotten, and intentionally not treated as blocking.
