# Design Audit — Marigold

Conducted by 10 independent specialist agents, each reviewing the live code
(`index.html`, `manifest.json`, `sw.js`, `README.md`) and reference screenshots
of every screen in both light and dark theme. Each agent worked without
seeing the others' findings or the author's own prior read of the code, to
avoid groupthink. A coordinator (not one of the 10) then fact-checked
disputed claims live in a browser before anything was reported as real.

This file is the raw findings. See `DESIGN_ROADMAP.md` for the prioritized
plan built from it, and `DESIGN_CHANGES.md` for what was actually done.

---

## Agent 1 — Design System Auditor

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| `manifest.json` vs `index.html` tokens | PWA `theme_color`/`background_color` were an unrelated plum (`#8C3A5C`), not the app's actual orange/cream palette | Color tokens | High | Set manifest colors from the live tokens |
| `:root` (all 3 theme blocks) | `--accent-glow` defined 3× but never consumed anywhere in CSS | Dead token | Low | Remove |
| `.card` box-shadow | Shadow tint (`rgba(16,33,44,0.04)`) is a blue-gray leftover from an earlier "clinical-premium" palette, unrelated to the current warm `--ink` | Shadow tokens | Medium | Derive from `--ink` (not implemented — cosmetic only, shadow is too subtle to matter in practice) |
| Radius usage | Only `--radius` (16px) is tokenized; 12/10/9/4/2/999px repeat as hardcoded literals | Radius tokens | Low | Not actionable at this size; noted for future maintainers |
| Color tokens | `color:#fff` hardcoded in 2 places instead of a `--on-accent` token | Color tokens | Low | Harmless today, fragile if accent luminance changes later |

**Classification:** Component patterns (buttons, cards, rows, chips) — **KEEP**, genuinely disciplined reuse. PWA manifest colors — **REDESIGN** (fixed). Shadow/token hygiene — **REFINE** (partially addressed; the dead token was removed, the shadow tint was left as a known low-priority item).

**Verdict:** A mature, deliberately-maintained system for its size. Gaps are the ordinary residue of an iterative recolor, not systemic drift.

---

## Agent 2 — Typography & Readability Specialist

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| `.seg-btn` unselected state, Settings | `--ink-soft` on `--surface-sunken`, light theme ≈ 4.1:1 — fails WCAG AA (4.5:1) for normal text | Contrast | Medium | Darken `--ink-soft` |
| `footer.privacy`, Settings | Same pairing, same failure — on the privacy-reassurance copy itself | Contrast | Medium | Same fix |
| `nav.tabs button` inactive labels | Smallest text in the app (0.65rem) but contrast is fine on `--surface` | Size | Low | Not changed — mitigated by bold weight + icon |
| `.decoy .hint` | Very low contrast, very small — but likely intentional understatement for a disguise screen | Contrast/Size | Low | No change recommended |

**Classification:** Headings, body/muted text, labels, stat numbers — **KEEP**. Any text on `--surface-sunken` using `--ink-soft` — **REFINE** (fixed).

**Verdict:** A deliberate, well-executed type system with one narrow, specific contrast crack — a token-pairing oversight, not a systemic typography problem.

---

## Agent 3 — Layout & Proportion Specialist

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| `.card.flush` vs `.card`, Log/Insights | Flush section headings ("Period history," "Recent symptom entries," insight lists) sat ~18px left of boxed-card headings on the same screen, because flush only had 2px horizontal padding vs. 20px on boxed cards | Alignment | Medium | Match horizontal padding |
| `.stat-row`, Today | Breaks the ~20px card rhythm down to 6px since it isn't a `.card` | Vertical rhythm | Low-Medium | Noted, not changed — cosmetic and low-impact |
| `.chip-grid`, Log | Flex-wrap produces ragged right edges on the last rows | Whitespace | Low | Noted, not changed — minor cosmetic artifact of pill tags |
| Insights screen, low data | Large empty area below two history rows | Whitespace | Low | Correctly judged as an expected low-data state, not a defect |

**Classification:** Today, Insights, Safety, Settings — **KEEP**. Log — **REFINE** (fixed: heading alignment).

**Verdict:** One consistent spacing system holds up on 4 of 5 screens; the one real deviation traced to flush sections not carrying a matching horizontal offset.

---

## Agent 4 — Color & Visual Hierarchy Specialist

| Location | Issue | Category | Severity | Status |
|---|---|---|---|---|
| `.checkin-btn.todo` / `.primary.sage`, dark theme | Claimed: button text renders near-invisible (near-white on near-white) due to `color-scheme:dark` overriding author color | Contrast | Claimed Critical | **Rejected** — live browser check (computed styles + screenshot) showed correct rendering: `color: rgb(26,21,15)` on `background: rgb(243,236,226)`, fully legible. The claimed root cause (UA dark-mode defaults beating an explicit author `color` declaration) doesn't match how CSS cascades. Likely a misread of a reference screenshot captured mid-animation. |
| Bottom nav active state | Communicated by color alone (no weight/fill difference) | Color-only signal | Low | Not changed — minor, nav icons also carry distinct labels/position |
| `.card` light theme | Shadow is nearly load-bearing-free; separation works because of surface/bg value contrast, not the shadow | Visual hierarchy | Low (informational) | No action needed |

**Classification:** Overall color system — **KEEP**, accent reserved consistently for primary actions. Dark theme — **KEEP** (the one claimed defect did not reproduce).

**Verdict:** This agent's one high-severity claim was the single false positive of the whole audit — it was checked independently and did not survive verification. Everything else it reported was either informational or low-severity and left as-is.

---

## Agent 5 — Component Quality Specialist

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| `.chip input{display:none}` | Symptom checkboxes were removed from the tab order entirely — keyboard-unreachable. Core feature (symptom logging) unusable without a mouse. | Accessibility | **High** | Visually-hidden pattern instead of `display:none` |
| `.primary.sage` vs `.primary` | Two colors ("orange" vs "ink") for what looked like the same semantic role (save a new entry) | Buttons | Medium | *(Overridden by Agent 10 — see below; this is intentional, not a bug)* |
| Disabled button styling | `:disabled` CSS rule exists but was never applied by any form's JS | Buttons/Forms | Medium | Wire validity checks to toggle `disabled` |
| `#wipeBtn` | The one destructive action is inline-styled instead of using a class | Buttons | Low | Noted, not changed — maintenance smell only |
| `button.link` | Dead CSS, unused in markup | Buttons | Low | Remove |

**Classification:** Chips — **REDESIGN** (fixed: the focus mechanism, not just styling). Buttons — **REFINE** (disabled-state wiring fixed; dead `.link` removed; the sage-color "inconsistency" was overruled as intentional). Form fields, row-lists, nav, ring, bloom, check-in button — **KEEP**.

**Verdict:** More disciplined component reuse than most single-file apps. The one serious issue (chip keyboard access) was architectural, not cosmetic.

---

## Agent 6 — Animation & Interaction Specialist

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| `playPanelIn()` — `panel.animate(...)` | The CSS `prefers-reduced-motion` rule has no effect on a JS Web Animations API call; this one was silently ignoring the user's setting on every tab switch | Reduced-motion gap | **High** | Guard the call with a `matchMedia` check |
| `animation-delay` (card/row stagger, bloom petals) | The reduced-motion CSS rule zeroed `animation-duration` but not `animation-delay`, so staggered content still visibly "popped in" one by one | Reduced-motion gap | Medium | Zero `animation-delay` too |
| `nav.tabs button`, `.seg-btn` | No press-feedback (scale on `:active`), unlike every other button in the app | Consistency | Medium | Add matching press feedback |
| `button.exit` | Release transition used plain `ease` instead of the spring easing every other button uses | Consistency | Low | Noted, not changed — cosmetic only |
| `nav.tabs button.active svg` | Icon stroke color snaps instantly while the label fades over .15s | Consistency/polish | Low | Added a matching transition |

**Things flagged as working well, left untouched:** the heartbeat pulse's reflow-restart trick, the ring's synchronized `.5s` arc/marker transitions, the press-down/spring-release button pattern, the bloom SVG's rotation/transform separation (a previously-fixed bug, confirmed still correct).

**Classification:** Motion system — **REFINE** (both reduced-motion gaps fixed; nav/segmented-control press feedback added).

**Verdict:** Motion is largely purposeful and coherent; the one real miss was a reduced-motion accessibility gap, notable given this app's explicit care for distress-sensitive users.

---

## Agent 7 — UX Specialist

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| Google Fonts `<link>`s | The app made a live network request on every launch while Settings claimed "no network request this page can make, even if it tried to" — a false privacy claim | Privacy copy consistency | **High** | Self-host the font |
| Journal "Remove" buttons | Single-tap delete, zero confirmation, unlike the "wipe all data" action which does confirm | Destructive action guarding | Medium-High | Add a confirm step, specifically for journal (least recoverable data type) |
| Quick exit (button + Escape key) | Fast, reliable, available from every screen, doesn't lose in-progress typing | — (positive) | — | None needed |
| "Quick exit" label + "About Quick exit" card | Plainly labeled in English — a discoverability/plausible-deniability tradeoff | Low | Judgment call, not changed — labeling aids trust for a self-help privacy app |
| Journal/symptom save | No success feedback beyond the field clearing | Feedback clarity | Low | Noted, not changed |
| Check-in button | Strong, clear, non-punitive feedback (checkmark, heartbeat, bloom) | — (positive) | — | None needed |

**Verdict:** The mechanics that matter most under pressure (quick exit, daily check-in) are well built. The false privacy claim was a real credibility risk and the biggest single finding of the whole audit.

---

## Agent 8 — Visual Originality Specialist

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| Bloom SVG at low bloom counts | Reads as a comma-shaped sprawl, not a flower, because unbloomed petals were nearly invisible against the card | Visual clarity | Medium | More contrast on unbloomed petals, keep the non-punitive pale fill |
| Ring hero (dual-arc + marker + legend) | Genuinely distinctive, data-driven, not a generic single-color streak ring | — (positive) | — | Protect as-is |
| Color tokens | Marigold-specific palette, not the generic pink/purple of most competitors | — (positive) | — | Keep |
| Decoy screen | Convincingly boring — passes as a real weather widget | — (positive) | — | Keep exactly as-is; any polish here reduces plausibility |
| Decoy "Tap the cloud" hint | Slightly more instructional than a real widget would ever show | Low | Not changed — low stakes |

**Classification:** Overall visual identity — **KEEP**.

**Verdict:** A genuine, defensible identity, not a generic wellness-app skin. One legibility polish item, not a sign of templated design.

---

## Agent 9 — Responsive & Cross-Screen QA Specialist

Actually ran the app in a browser at 360×740, 430×932, 768×1024, and 380×560 — not just read from code.

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| Any tab, 768px+ (tablet/desktop) | `.app` correctly centers at max-width:460px, but `body` and `.app` shared the same background color, so the centering was real but visually invisible | Visual design | Low | Give the outer body a distinct background |
| Any tab, short viewports | All 5 panels share one scroll container; switching tabs didn't reset scroll position, so a short viewport could land mid-page on a newly opened tab | Functional | Medium | Reset `main.scrollTop` on tab switch |
| Stat-row, chip-grid, ring/bloom SVG scaling, bottom nav, decoy | No issues found at any tested size | — | — | — |

**Verdict:** Responsive layout is solid; both findings were polish-level, not breaking.

---

## Agent 10 — Independent Creative Director

Reviewed last, independently, holistically.

| Location | Issue | Category | Severity | Recommendation |
|---|---|---|---|---|
| Bloom petal contrast | Independently converged on the same issue Agent 8 found — two unrelated agents landing on the same specific problem is a strong signal it's real | Visual/Cohesion | High | (Same fix as Agent 8) |
| README vs. code | README advertised a "14-day streak" feature; the shipped feature is a monthly bloom with no streak logic anywhere in the code | Consistency/Docs | Medium | Update README |
| Orange vs. ink button colors (cycle actions vs. safety/journal actions) | Flagged by Agent 5 as an inconsistency — but reviewed across all 5 tabs, this is a consistent, deliberate separation: cycle-tracking is always orange, safety/journal is always ink-black | Visual language | — (explicitly protect) | **Do not unify.** An eager designer "fixing" this would erase intentional art direction. |
| Washed-out button in one reference screenshot | Confirmed as an animation-capture artifact (the `riseIn` entrance caught mid-flight), not a persisted bug | — (not a bug) | — | Do not "fix" — nothing to fix |

**Verdict:** Marigold is cohesive and close to production-ready. One visual system runs through every screen in both themes without drift, and the copy voice ("kept on your phone, not ours," "nothing is sent anywhere") is a deliberate, consistent refrain. The highest-leverage single fix was the bloom-petal contrast issue — the app's one dedicated emotional set-piece for its safety feature.

---

## Cross-agent resolution notes

- **Agent 5 vs. Agent 10** disagreed on the orange/ink button-color split. Resolved in favor of Agent 10's holistic, cross-screen read: the split is consistent and intentional (verified by checking every tab), not an accidental inconsistency. **Not changed.**
- **Agent 8 and Agent 10** independently flagged the identical bloom-petal legibility issue without seeing each other's work — strong convergent signal, treated as the single highest-priority visual fix.
- **Agent 4**'s one high-severity claim (dark-mode button text contrast) was checked live in a browser by the coordinator and did not reproduce. Excluded from the roadmap entirely.

---

## Post-audit verification — do the colors actually match real marigold flowers?

Agent 8 (Visual Originality) asserted the palette was "drawn from the
marigold flower itself," per the code's own design-token comment. That
claim was checked against real references rather than taken on faith.

**Real marigold (Tagetes) color references found:**
- `#EAA221` — the standard named "marigold" color (Wikipedia, Icons8)
- `#FCB130` — "bright marigold," an orange-leaning yellow
- `#C45103` — "lush marigold," a darker true orange
- Botanically, Tagetes blooms range across golden-yellow, vivid orange, and
  bronze/maroon, frequently as bicolors within the same flower (deep
  orange/maroon petals with a golden-yellow center, or the reverse)

**Compared against the app's light-theme tokens:**

| Token | Hex | Verdict |
|---|---|---|
| `--accent-mid` (fertile-window arc, bloom center) | `#F2A924` | Nearly identical to the canonical marigold `#EAA221` — within a few RGB points |
| `--accent` (primary orange, period arc) | `#E0680E` | More saturated than golden-yellow, but matches vivid-orange and "burnt orange" signet-marigold cultivars documented in the sources below |
| `--accent-deep` (ring marker, bloomed-petal shadow) | `#A6460A` | A rust/mahogany tone, matching the maroon/bronze highlights real Tagetes blooms are documented to have |
| `--accent-soft` (pale unbloomed petals) | `#FBE3C7` | A pale cream/peach tint — not itself a petal color; works as the "not yet bloomed" base rather than mimicking a real petal |

**Verdict:** the palette isn't an arbitrary orange pick dressed up with a
flattering comment — the three "real" accent colors land on golden-yellow,
vivid orange, and rust/mahogany, which is close to the documented color
spread of actual marigold flowers, including the bicolor deep-orange/
golden-center pattern many real cultivars have. Agent 8's claim holds up
under independent verification.

**Sources:**
- [Marigold (color) — Wikipedia](https://wikipedia.com/wiki/Marigold_(color))
- [Marigold Color — Icons8](https://icons8.com/colors/marigold)
- [bright marigold — Mobbin](https://mobbin.com/colors/meaning/bright-marigold.md)
- [colors.codes — Lush Marigold](https://colors.codes/color/c45103)
- [Tagetes — Wikipedia](https://www.wikipedia.org/wiki/Tagetes)
- [African Marigold (Tagetes erecta) — UNL](https://byf.unl.edu/african-marigold-tagetes-erecta/)
- [French Marigold — NC State Plant Toolbox](https://plants.ces.ncsu.edu/plants/tagetes-patula/common-name/french-marigold)
- [Marigolds (Tagetes erecta) for the Farmer Florist — Mississippi State Extension](https://extension.msstate.edu/publications/marigolds-tagetes-erecta-for-the-farmer-florist?page=2)
