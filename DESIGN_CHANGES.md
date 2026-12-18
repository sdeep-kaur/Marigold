# Design Changes — Marigold

What was actually changed, why, and which agent's finding it traces back to.
Every item here maps 1:1 to a row in `DESIGN_AUDIT.md`. Commits:
`b7517d3` (decoy accessibility, done before the formal 10-agent audit),
`0560a84` (P0+P1), `1c4a6e4` (P2).

---

## P0 — Critical

### 1. Self-hosted Manrope (removed Google Fonts)
**Source: Agent 7 (UX).** Settings' privacy footer says "no network request
this page can make, even if it tried to" — but the app loaded two Google
Fonts URLs on every launch, which was simply false. Downloaded the actual
variable-font file Google was serving (`fonts/manrope-variable.woff2`,
24KB, covers all 5 weights the app uses) and replaced the `<link>` tags
with a local `@font-face`. Verified zero network requests to any Google
domain after the change, and that all 5 font weights still render.
**Files:** `index.html`, new `fonts/manrope-variable.woff2`.

### 2. Symptom chips are keyboard-reachable
**Source: Agent 5 (Component Quality).** `.chip input{display:none}`
removed the checkbox from the tab order entirely — no focusable element
existed in the whole control, so symptom logging (a core feature) was
impossible without a mouse. Replaced `display:none` with a standard
visually-hidden pattern (absolute position, 1px box, clipped) that keeps
the checkbox in the tab order and reachable by assistive tech; the existing
`::before` box remains the visible checkbox proxy. The app's existing
`.chip:focus-within` rule (already present) now actually fires, since
there's a focusable descendant to trigger it. Verified: Tab reaches the
checkbox, Space toggles it, the visible chip state updates.
**Files:** `index.html` (CSS only).

### 3. Reduced-motion gap in the JS tab-switch animation
**Source: Agent 6 (Animation).** `playPanelIn()` calls
`panel.animate(...)` via the Web Animations API on every tab switch. The
CSS `prefers-reduced-motion` rule only zeroes CSS animation/transition
durations — it has no effect on a JS `.animate()` call, so this one was
silently ignoring the setting. Added a `matchMedia` check that skips the
call entirely when reduced motion is requested. Also zeroed
`animation-delay` in the existing reduced-motion CSS rule, since the
staggered card/row entrance and bloom-petal animations were still visibly
popping in one-by-one with only `animation-duration` zeroed.
**Files:** `index.html` (CSS + JS).

### 4. Fixed `manifest.json` colors
**Source: Agent 1 (Design System).** `theme_color` was `#8C3A5C` (an
unrelated plum) and `background_color` was `#FBF7F2`, neither matching the
app's actual orange/cream palette — causing a jarring, unrelated-color
flash on the OS splash screen/status bar on launch. Changed to
`#E0680E`/`#F7F5F2`, matching the live `--accent`/`--bg` tokens (and the
`<meta name="theme-color">` already in `index.html`, which was correct).
**Files:** `manifest.json`.

---

## P1 — High value

### 5. Fixed a WCAG AA contrast failure
**Source: Agent 2 (Typography).** `--ink-soft` (#7A6F60) on
`--surface-sunken` (#EFEAE3) in light theme computed to ≈4.1:1, below the
4.5:1 AA minimum for normal text — on the Settings appearance toggle's
unselected labels and, more importantly, on the privacy-explanation footer
paragraph itself. Darkened `--ink-soft` to `#6B5F4F`, which computes to
≈5.2:1 against `--surface-sunken` and ≈6.2:1 against plain `--surface`,
clearing AA with margin in both contexts. Dark theme's equivalent pairing
was already fine and untouched.
**Files:** `index.html` (one token value).

### 6. Fixed bloom-petal legibility at partial counts
**Source: Agents 8 (Visual Originality) and 10 (Creative Director) —
independently, without seeing each other's work.** At low-to-mid bloom
counts the monthly flower read as a disconnected arc of dots, not a flower,
because unbloomed petals (fill `--accent-soft`, stroke `--border`) were
nearly invisible against the card background. Gave unbloomed petals a
visible `--ink-soft` stroke instead of the near-invisible `--border`, and
bumped default stroke-width slightly (1 → 1.1px). The non-punitive fill
logic (bloomed vs. unbloomed color difference) was deliberately left
untouched — this is a legibility fix, not a change to the "a quiet day
isn't held against you" design intent. Verified with a live screenshot at
13/31 days checked in: before, a sparse arc; after, a clearly legible
flower-shaped ring.
**Files:** `index.html` (JS: `buildBloomSVG()`).

### 7. Confirmation before deleting a journal entry
**Source: Agent 7 (UX).** Every other delete button in the app (period
entries, symptom logs) was already single-tap-no-confirm by design — low
stakes, easy to re-log. But a journal entry may be someone's only record of
an incident, so losing one to a stray tap costs more than the others.
Added a `confirm()` step specifically for journal deletes, matching the
pattern already used for "erase all data." Cycle/symptom deletes were
deliberately left as single-tap, since the audit judged those low-stakes
enough that friction there would be annoying rather than protective.
**Files:** `index.html` (JS: journal delete handler).

### 8. Fixed README's stale feature description
**Source: Agent 10 (Creative Director).** README advertised "a 14-day
streak" but the shipped feature (and all the code) implements a monthly
bloom with no streak concept anywhere (`checkins` is a flat date→bool map).
Updated the description to match what's actually shipped.
**Files:** `README.md`.

---

## P2 — Polish

### 9. Aligned flush-section headings with boxed-card headings
**Source: Agent 3 (Layout & Proportion).** `.card.flush` had only 2px of
horizontal padding vs. 20px on boxed `.card`s, so "Period history,"
"Recent symptom entries," and the Insights lists sat ~18px further left
than other headings on the same screen. Changed flush padding to
`8px 20px 4px`, matching boxed cards' horizontal inset while keeping the
vertical/transparent/borderless treatment that distinguishes flush
sections from boxed ones.
**Files:** `index.html` (CSS only).

### 10. Removed dead CSS
**Source: Agents 1 (Design System) and 5 (Component Quality).**
`--accent-glow` (defined in all 3 theme blocks) and `button.link` were both
confirmed, via grep, to have zero consumers anywhere in the markup or
other CSS. Removed both rather than wiring them up, since neither was
needed by any existing UI.
**Files:** `index.html` (CSS only).

### 11. Added press-feedback to nav and segmented control
**Source: Agent 6 (Animation).** Every other interactive control in the
app (primary/secondary buttons, chips, the check-in button) has a
scale-down `:active` state with the app's spring easing; the bottom nav
and the Settings appearance segmented control didn't, despite being
touched constantly. Added the same `transform:scale()` + spring-easing
pattern to both, plus a matching color transition on the nav icon's stroke
so it doesn't snap ahead of the label's fade.
**Files:** `index.html` (CSS only).

### 12. Reset scroll position on tab switch
**Source: Agent 9 (Responsive QA) — verified live via Playwright, not just
read from code.** All 5 panels share one `<main>` scroll container; the
code toggled which panel was visible but never reset scroll position, so a
short viewport could land mid-page on a newly opened tab (e.g. missing the
header of a screen you hadn't scrolled to before). Added
`main.scrollTop = 0` to the tab-click handler. Verified live: scrolled to
300px on one tab, switched tabs, confirmed scrollTop reset to 0.
**Files:** `index.html` (JS: tab click handler).

### 13. Made tablet/desktop centering visually legible
**Source: Agent 9 (Responsive QA) — verified live at 768×1024.** The
`.app` shell correctly centers at max-width:460px on wider viewports, but
`body` and `.app` shared the identical background color, so the centering
was real but invisible — wide screenshots looked like a possibly-broken
full-bleed stretch rather than an intentional phone-shell frame. Changed
`body`'s background to `--surface-sunken` (distinct from `.app`'s
`--bg`), confirmed with a 900px-wide screenshot that the framing now
reads as deliberate.
**Files:** `index.html` (CSS only).

### 14. Wired disabled-button styling to real form validity
**Source: Agent 5 (Component Quality).** A `button:disabled{opacity:0.5;
cursor:not-allowed;}` CSS rule existed but no JS ever set `.disabled`, so
tapping "Save entry," "Add to journal," or "Log this period" with nothing
filled in just silently did nothing — it looked broken rather than
unavailable. Added input/change listeners on the relevant fields
(symptom chips, flow, mood, note / journal textarea / period date) that
toggle each button's `disabled` attribute live. Verified: "Save entry"
starts disabled, becomes enabled the instant a symptom chip is checked.
**Files:** `index.html` (JS: form handlers for all three "save" buttons).

---

## Not changed (and why — see `DESIGN_ROADMAP.md` for full rationale)

- Orange-vs-ink dual button color language — **intentional**, confirmed
  across all 5 tabs (Agent 10 overriding Agent 5).
- The decoy screen's plain look and copy — **intentional**, polish here
  would undermine its purpose (Agent 8).
- A claimed "critical" dark-mode button contrast bug (Agent 4) — did not
  reproduce under live verification; excluded entirely.

---

## Visual redesign (post-audit, direct user feedback)

The 14 items above fixed real correctness/accessibility/polish problems but
left the Today screen's actual *design* untouched — a generic dual-arc
progress ring with a floating dot marker, uppercase tracked-letter section
labels, and identical drop-shadowed cards everywhere, none of which traced
to the flower the app is named for. The user called this out directly and
asked for a real redesign, not another flat patch. Ground rules came from
the `frontend-design` skill (ground the design in the real subject matter;
avoid generic-AI-template tells: uniform card-shadow kits, uppercase tracked
eyebrow labels, single-word accent gimmicks).

### 15. Today's hero is now a cycle flower, not an abstract ring
The dual-arc SVG ring + floating "you are here" dot marker is replaced with
`buildCycleFlowerSVG()`: one petal per predicted cycle day, radiating from a
center bud — literally the same petal/rotate technique the Safety tab's
monthly bloom already used and that the earlier audit confirmed actually
reads as a flower. Petals are colored by what the day means (period days =
`--accent`, fertile-window days = `--accent-mid`, everything else = pale
`--accent-soft`), and "today" is marked by giving that one petal a dark
outline instead of a separate floating element layered on top. Today and
Safety are now visibly the same flower used two ways, instead of a flower on
one screen and a generic ring on the other. All underlying math
(`predictCycleLength`, fertile-window calculation) is untouched — only what
renders it changed. Verified live in light and dark theme and at phone
width; zero console errors.
**Files:** `index.html` (markup, CSS, JS — `renderToday()` and new
`buildCycleFlowerSVG()`).

### 16. Fixed the "Log a period" / "Log a period start" duplication
The empty-state ring read "No periods yet" / "Log a period" directly above
a card titled "Log a period start" with its own "Log this period" button —
the same instruction said twice in two different voices a few inches apart.
The flower's center text is now purely a status readout ("Cycle tracking" /
"No periods logged yet"); the one actionable instruction lives only in the
card below.
**Files:** `index.html` (JS: `renderToday()` empty-state copy).

### 17. Removed the uniform card-shadow-on-everything
`.card` carried the same `box-shadow:0 1px 2px rgba(...)` on every card on
every screen regardless of content — the generic "SaaS-card-kit" look named
explicitly in the `frontend-design` skill as a default to avoid. Removed it;
cards are now separated by border + the surface/surface-sunken contrast
alone, which was already doing most of the actual separation work.
**Files:** `index.html` (CSS only).

### 18. Removed uppercase tracked-letter section labels
`.ring-eyebrow` ("CYCLE DAY 18") and `.card.flush h2` ("PERIOD HISTORY",
"RECENT SYMPTOM ENTRIES") both used `text-transform:uppercase` +
`letter-spacing` — a templated "eyebrow label" device the `frontend-design`
skill names as a generic tell, not something this app's content needed.
Both are now sentence case, distinguished by weight/color/size instead of
tracked caps.
**Files:** `index.html` (CSS only).

### 19. Added Fraunces as a second, deliberate display typeface
Self-hosted a second variable font (`fonts/fraunces-variable.woff2`, a warm,
slightly organic serif) alongside the existing self-hosted Manrope, applied
only to the handful of moments meant to carry personality — the "Marigold"
wordmark, the cycle flower's center headline, and the three stat numbers.
Every functional/UI element (buttons, labels, nav, form fields) stays on
Manrope; this is a two-typeface system with each family doing one clearly
distinct job, not a typeface swapped in for decoration everywhere.
**Files:** `index.html` (new `@font-face`, selective `font-family`
overrides), new `fonts/fraunces-variable.woff2`.

### 20. Removed the duplicate monthly bloom from Today, made the one that's left actually bicolor
The "Today's safety check-in" card rendered a shrunk copy of the exact same
monthly flower shown full-size on the Safety tab — same data, same SVG,
twice, with the small copy reading as an indistinct blob rather than a
flower at that size. Removed the duplicate; the check-in card is now just
the explanation and the action button, with a one-line pointer to the
Safety tab for the actual flower. Also rebuilt `buildBloomSVG()` itself as
a double-layered, bicolor bloom — an outer ring of petals in the base
orange (`--accent`) and a shorter inner ring, offset a half-step, in the
golden tip color (`--accent-mid`) — instead of one ring of identical
petals, which is closer to how a real marigold's layered, bicolor petals
actually look.
**Files:** `index.html` (markup, CSS, JS — `buildBloomSVG()`,
`renderBloom()`).

### 21. Replaced ellipse petals with an actual marigold petal shape + bicolor gradients
Downloaded real reference photos of Tagetes blooms (Wikimedia Commons —
`Tagetes erecta 2.jpg`, `French marigold Tagetes patula.jpg`) and compared
them directly against the app's flat pointed-oval petals. Real ray florets
are rounded, spoon-wide paddles with a soft dimple at the tip, not pointed
ovals, and they're bicolor within a single petal — brighter/golden near the
disc, deepening toward the outer edge — not one flat color per petal.
Added a shared `petalPath()` helper (a hand-built bezier path instead of
`<ellipse>`) used by both flowers, and gave bloomed/period/fertile petals a
base-to-tip linear gradient (`cfPeriodGrad`/`cfFertileGrad` on the cycle
flower, `bmOuterGrad`/`bmInnerGrad` on the monthly bloom) instead of a flat
fill. Plain/unbloomed petals stay flat and pale, unchanged. Verified live
in light and dark theme and at zero check-ins (still reads as a full
flower, just pale).
**Files:** `index.html` (CSS: `path` selectors replacing `ellipse`; JS:
new `petalPath()`, both flower builders).

### 22. Softened the whole accent palette toward a calmer, muted terracotta
Direct user feedback: this app is used by people who may be mid-period or
in distress (the safety check-in exists for exactly that), so a
high-saturation, vivid orange (the original `--accent` was 88% saturation)
is the wrong register — it should read as warm and settled, not loud.
Darkened and desaturated the whole accent family toward a muted,
sun-warmed terracotta while staying in the same real-marigold hue range
(verified against Benjamin Moore "Soft Marigold" #F0BA77 and "Easy
Marigold" #F7B49A as references for what a soft, muted marigold tone
actually looks like): `--accent` #E0680E → #B35C19 (light) /
#F28B3D → #E0A05C (dark), `--accent-mid` #F2A924 → #E0A94A (light) /
#F2C14E → #E8C07A (dark), `--accent-deep` #A6460A → #7A3E18 (light) /
#FBD3A8 → #F3D8B8 (dark), `--accent-soft` nudged slightly paler in both
themes. Applied the same new accent to `manifest.json`'s `theme_color`,
the static `<meta name="theme-color">`, the JS theme-color switch, and
(via the existing exact-color pixel remap technique) all three PWA icon
files, so every surface matches.

This also caught and fixed a real, pre-existing WCAG contrast failure:
`button.primary` and the active segmented-control button hard-coded
white text on `var(--accent)`, which computed to only 3.41:1 in light
theme and 2.46:1 in dark theme — both fail AA's 4.5:1 for normal text,
and the dark-theme case was nearly unreadable. Added a themed
`--on-accent` token (white in light theme, near-black in dark theme,
mirroring the existing `--on-ink` pattern) and switched both rules to use
it instead of a hard-coded color. New contrast, computed with the same
relative-luminance formula used for the earlier `--ink-soft` fix:
light `--on-accent` on `--accent` = 4.71:1, dark `--on-accent` on
`--accent` = 8.08:1 — both comfortably clear AA.
**Files:** `index.html` (all 3 token blocks, new `--on-accent`, 2 CSS
rules, 1 inline `<meta>`, 1 JS line), `manifest.json`, all 3
`icons/*.png` (pixel remap, shape/geometry unchanged).

### 23. Sage green for the fertile window, instead of a third shade of orange
Self-critique after shipping #22: checked the actual HSL values and found
every neutral token (`--bg`, `--border`, `--ink`, `--ink-soft`) already sat
in the same 32–36° warm hue band as the accent — true since the app's
original design, not introduced by the softening pass — and desaturating
the accent family pulled `--accent`/`--accent-mid`/`--accent-deep` closer
to each other too, so period vs. fertile-window had started to read as two
shades of the same orange rather than two distinct states. A real marigold
plant isn't monochrome either, though — its vivid bloom sits against deep
green foliage, and the app had no trace of that anywhere. Added `--sage`/
`--sage-deep` tokens (muted, desaturated green, not a bright kelly green)
and gave the cycle flower's fertile-window petals and legend swatch that
color instead of `--accent-mid`. Period petals, the monthly bloom, and
every other use of the orange family are unchanged.
**Files:** `index.html` (new `--sage`/`--sage-deep` tokens in all 3 theme
blocks, `cfFertileGrad` gradient, legend swatch).

### 24. Senior-level pass against Vercel's Web Interface Guidelines
Requested as a direct "review as a senior designer" pass, applying the
`web-design-guidelines` skill's checklist plus a manual visual review of
every tab, in both themes. Fixed the real, unambiguous findings:
- Every form input/select/textarea/checkbox was missing `name` and
  `autocomplete` — added both (`autocomplete="off"` throughout, since
  nothing syncs and nothing benefits from cross-device autofill); number
  inputs also got `inputmode="numeric"`.
- `symNote`'s placeholder used `"..."` while the rest of the app (journal
  truncation) already used a real `"…"` — made it consistent.
- Straight quotes around `"Quick exit"` in the About card's copy → curly
  `“Quick exit”`.
- No `aria-live` feedback when a save action succeeds — a screen-reader
  user got silence, not confirmation, after "Save entry," "Log this
  period," "Add to journal," "Save defaults," or "Erase all data." Added
  one shared visually-hidden `aria-live="polite"` region and an
  `announce()` helper, wired into all five actions.
- No `touch-action: manipulation` / `-webkit-tap-highlight-color` anywhere,
  despite this being an entirely touch-driven app — added both globally to
  every interactive control, removing the default double-tap-zoom delay
  and the stock gray tap flash that clashed with the palette.
- The self-hosted Manrope file (the critical, above-the-fold font) wasn't
  preloaded, causing an avoidable brief FOUT — added `<link rel="preload">`.
- Added `translate="no"` to the "Marigold" wordmark.

Also recorded as deliberate, not fixed: the guideline's generic Title Case
recommendation for headings/buttons directly conflicts with this app's
sentence-case voice, itself a considered earlier fix (#18) to remove a
templated "eyebrow label" look — reverting it would trade real work for a
generic rule that doesn't know this app's voice, so sentence case stays.
Likewise kept `theme-color` as the brand accent rather than the literal
page background (standard PWA convention), and didn't add URL-per-tab
state (no sharing/bookmarking use case for a private, single-user,
offline app).
**Files:** `index.html` (head `<link rel=preload>`, global touch-action
rule, `.visually-hidden` utility + live region + `announce()`, `name`/
`autocomplete`/`inputmode` on all form fields, 2 copy fixes).

### 25. Disc-floret texture in the flower centers, instead of a flat dot
User question after the petal/color work landed: does the center still
feel like a marigold? Honest answer: no — the petals had gotten real
shape and bicolor gradients, but both flower centers were still a flat
solid-color circle, nothing like a real marigold's center, which is a
dense cluster of tiny disc florets. First pass added a generic
`discFlorets()` helper (three concentric rings of small dots, alternating
tone, no data behind the color) to the Safety bloom's center — see #26
for how this became data-driven instead of purely decorative.

First attempt also added it to the Today cycle flower's bud — reverted
immediately: that bud has to double as the backdrop for the "Cycle day N"
/ "N days to go" text sitting on top of it, and the floret dots sat at
similar enough lightness to the `--ink-soft` eyebrow text to make "Cycle
day N" unreadable, caught via a live screenshot before it shipped. The
cycle flower's bud stays a plain fill; the floret texture lives only on
the Safety bloom, where there's no text to fight with.
**Files:** `index.html` (`buildBloomSVG()` center; `buildCycleFlowerSVG()`
left unchanged after revert).

### 26. Center floret dots now encode the same check-in data as the petals
User liked the floret dots from #25 and asked to keep them but give them
real meaning via color, not just alternate decoratively. Replaced the
generic `discFlorets()` helper with per-day dots built inside the same
loop that builds the outer/inner petal rings: one dot per day of the
month, same angle, same checked-in/not fill logic (gold `--accent-mid`
if bloomed, dim `--border` if not), and the same bloom-order stagger
delay the petals already use (`delay+35ms`). The center is no longer
generic texture sitting on top of the data — it's the same month,
zoomed in, so the whole flower (petals and bud together) reads as one
blooming-in sequence instead of a decorated dot bolted onto a data
visualization. `discFlorets()` removed, now unused.
**Files:** `index.html` (`buildBloomSVG()` loop + return, `.bloom-svg
circle` CSS for the transition/bloom-in animation, removed
`discFlorets()`).

### 27. Today's cycle flower gets the same data-dot center, text moved below
Natural follow-on to #26: user asked for the same dots-with-meaning
treatment on Today's cycle flower, and to put the "Cycle day N" / "N days
to go" text somewhere else that works. The only reason the cycle flower's
bud stayed a plain fill in #25 was that the text sat centered on top of
it; moving the text below the flower (new `.ring-caption`, replacing the
absolutely-positioned `.ring-center` overlay) removed that conflict, so
the bud could get the same one-dot-per-day treatment as the Safety
bloom — colored by period (`--accent-deep`) / fertile window
(`--sage-deep`) / plain (`--border`), matching each day's petal exactly,
with today's dot picked out by a visible ink-colored ring (a literal "you
are here" marker the old dual-arc ring used to carry, reintroduced here
instead of lost). Text keeps its existing size/weight/font, just in
normal flow under the flower instead of overlaid on it — verified in
both themes and the empty (no-data) state.
**Files:** `index.html` (`buildCycleFlowerSVG()` center dots,
`.ring-caption` replacing `.ring-center`, `.cycle-svg circle` bloom-in
CSS, HTML markup for the hero card).

### 28. Cycle flower's center goes back to a dense cluster, now meaning something new
User pushback on #27: a ring of dots just repeating the petals' own period/
fertile data read as redundant, not meaningful — what they'd actually
liked from #25 was the denser three-ring disc-floret *pattern*, as long
as it stood for something real, and something the petals don't already
say. Restored that layout as `buildCenterCluster()` (same 16/11/6-dot
ring geometry as the original `discFlorets()`), but bound each dot to a
new source: whether a symptom/mood log exists for that day of the
current cycle, from the same `logs` array the Log tab writes to. A lit
dot means "you logged something that day" — never what you logged, so it
reads as a record of attention, not a mood scoreboard, matching the
app's existing non-punitive stance on the Safety check-in. `loggedDaySet`
is computed once in `renderToday()` from `logs` filtered to the current
cycle's date range, passed into `buildCycleFlowerSVG()`'s new
`loggedDaySet` parameter.
**Files:** `index.html` (new `buildCenterCluster()`, `renderToday()`
`loggedDaySet` computation, `buildCycleFlowerSVG()` signature/body).

### 29. Fresh-eyes senior-design pass: the hero color was wallpaper, not a hero
User asked for a cold read: forget the history of this file, imagine a
senior designer/dev handed this app with only the brief "marigold flower
theme, for women's periods" — what's actually wrong with it?

The honest answer: the flower illustration was the only piece of the app
that earned its concept. Everywhere else, the muted terracotta accent had
been painted onto every piece of chrome — nav icons, the theme segmented
control, the footer privacy icon, chip borders — which is exactly the
"SaaS card kit + ambient brand tint" pattern that reads as generic/
AI-templated, and it diluted the one color the app should have made feel
special. On top of that: Log's symptom chips had a real usability
problem (checked vs. unchecked was barely distinguishable, pale-on-pale),
and Log/Insights/Settings carried zero of the flower's visual language —
plain white SaaS cards, same radius, same border, regardless of content.

Changes made:
- **Color got bolder, then got rare.** The accent moved from a muted
  terracotta (`#B35C19`) to something close to a real marigold's actual
  saturation (`#E8940F`) — but it was simultaneously stripped out of
  every piece of chrome it didn't need to be on. Nav active-state is now
  plain `--ink` plus one 4px gold dot, not a fully recolored icon. The
  Settings segmented control's selected state is `--ink`, not accent. The
  footer privacy icon is `--ink-soft`. Accent now only appears on: the
  flower, one primary CTA per screen, legend swatches, and the Insights
  bar-fill (a literal gradient echo of the petal gradient) — all places
  where it's carrying real meaning, not ambient tint.
- **Chip checked-state fixed for real legibility**, not just restyled:
  unchecked is a plain outlined pill; checked is a solid `--ink` fill
  with `--on-ink` text — unambiguous at a glance instead of two pale
  tints that were too close in value. The checkbox indicator itself is
  now a small petal silhouette (`border-radius:50% 0 50% 50%`, rotated
  at rest, unrotated when checked) that only turns gold once checked —
  the flower motif's smallest possible appearance, and the only place
  outside the hero flowers where the rare accent still shows up.
- **A small gold petal mark precedes every section heading** outside the
  two flower hero cards (`.card:not(.flower) > h2::before`), so Log,
  Insights, and Settings read as the same app as Today/Safety instead of
  a generic form UI bolted onto two nice illustrations. The Safety bloom
  card is explicitly excluded (new `.flower` class) since it already
  carries the motif at full size.
- Icons (`icons/*.png`), `manifest.json`, and the JS theme-color meta
  sync all recolored/updated to the new accent via the same exact-match
  pixel-remap workflow used in #22, verified zero unmapped colors.
- New `--on-accent` is now `--ink` itself (not white) in light theme:
  the brighter gold only has ~2.4:1 contrast against white text (fails
  AA) but ~6.75:1 against `--ink` (passes comfortably) — recomputed via
  the same Python luminance check used throughout this file. `--sage`/
  `--sage-deep` deepened slightly (`#4F6B31`/`#30431C`) to keep a safe
  margin above 4.5:1 against the new, slightly warmer `--bg`.
**Files:** `index.html` (`:root` light tokens, nav/seg-btn/footer/chip
CSS, new `.card h2::before` petal-bullet rule, `.bar-fill` gradient,
`.flower` class on the Safety bloom card, theme-color meta sync),
`manifest.json` (`background_color`, `theme_color`), `icons/*.png`
(recolored).

### 30. Today's stat row becomes botanical chips, not a KPI dashboard tile
Continuation of #29: user flagged the three-number stat row ("29 /
predicted cycle (days)") as generic — a bordered, hairline-divided
three-column row is the stock dashboard-KPI-tile pattern, identical on a
fitness or finance app, and doesn't resonate with anything else in this
app's voice. Replaced the divided row with three independent chips
(`var(--accent-soft)` fill, asymmetric `16px 16px 16px 5px` corner
echoing the petal/checkbox shape), each label prefixed with the same
small petal-bullet glyph `.card h2::before` already uses, so the stat
row reads as part of the same system instead of a separate stock widget.
**Files:** `index.html` (`.stat-row`/`.stat`/`.stat .l` CSS).

### 31. One-time intro bloom, shown once ever, never slowing down daily use
User asked for an intro animation. Flagged a real tension first: this
app's core safety feature (Quick exit) depends on being fast to open and
fast to hide — a splash animation that played on every launch would
directly undercut that. Scoped it accordingly: the intro plays exactly
once, on the first-ever launch, gated by a `marigold_intro_seen`
localStorage flag set the moment it's dismissed; every launch after that
skips straight to the app with zero added cost. It's instantly dismissible
by tap, Enter/Space/Escape, or just waiting ~2.6s for it to dismiss
itself, and `prefers-reduced-motion` skips it outright.

Built in plain CSS/SVG, not GSAP: the privacy footer already promises
"no network request this page can make, even if it tried," which is why
fonts are self-hosted rather than loaded from a CDN — pulling in GSAP
would mean either breaking that promise with a CDN script or self-hosting
a ~70kb library for one splash sequence, when the file already hand-rolls
comparable choreography (the petal bloom-in stagger, the heartbeat pulse)
in plain `@keyframes`. The intro reuses that exact mechanism: 20 petals
built with the existing `petalPath()` helper, bicolor gradient, staggered
`.bloomed` entrance, then the wordmark and a dismiss hint fade in.

A small inline script sits right after the overlay markup, before `.app`,
and decides synchronously whether to show it — so a first-ever launch
never flashes the real app before the intro, and every other launch never
flashes the intro before the app.
**Files:** `index.html` (`.intro-overlay` CSS + `@keyframes introIn`,
`#introOverlay` markup + flash-prevention inline script, intro-bloom
build/dismiss logic in the main script).
