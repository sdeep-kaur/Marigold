# Design Roadmap — Marigold

Prioritized plan built from `DESIGN_AUDIT.md`. All items below are **done**
(see `DESIGN_CHANGES.md` for exactly what changed and `FINAL_QA.md` for how
it was verified). Kept here as the record of what was planned and in what
order, and as the place to add anything found later.

## P0 — Critical (shipped)

| # | Item | Source | Dependency/Risk |
|---|---|---|---|
| 1 | Self-host Manrope; remove Google Fonts network calls | Agent 7 | None — font file is static, no build step needed |
| 2 | Make symptom chips keyboard-reachable | Agent 5 | None — CSS-only visibility change, behavior unaffected |
| 3 | Guard the JS tab-switch animation behind `prefers-reduced-motion` | Agent 6 | None |
| 4 | Fix `manifest.json` theme/background colors | Agent 1 | None — static JSON, no code path depends on the old values |

## P1 — High value (shipped)

| # | Item | Source | Dependency/Risk |
|---|---|---|---|
| 5 | Fix WCAG AA contrast failure (`--ink-soft` on `--surface-sunken`, light theme) | Agent 2 | None — single token change, checked against both surfaces it's used on |
| 6 | Fix bloom-petal legibility at partial counts | Agents 8 + 10 (convergent) | Must preserve the non-punitive "no visual difference between missed and not-yet" principle — addressed via stroke only, fill logic untouched |
| 7 | Add confirmation before deleting a journal entry | Agent 7 | None — matches the pattern already used for "wipe all data" |
| 8 | Fix README's stale "14-day streak" description | Agent 10 | None — docs only |

## P2 — Polish (shipped)

| # | Item | Source | Dependency/Risk |
|---|---|---|---|
| 9 | Align flush-section headings with boxed-card headings | Agent 3 | None |
| 10 | Remove dead CSS (`--accent-glow`, `button.link`) | Agents 1 + 5 | None — confirmed zero usages before removing |
| 11 | Add press-feedback to bottom nav and segmented control | Agent 6 | None |
| 12 | Reset scroll position on tab switch | Agent 9 | None |
| 13 | Make tablet/desktop centering visually legible | Agent 9 | None — background-only change, `.app`'s own background untouched |
| 14 | Wire disabled-button styling to real form validity | Agent 5 | None — existing `:disabled` CSS rule, just needed JS to apply it |

## Explicitly rejected / not pursued

| Item | Source | Why |
|---|---|---|
| "Critical" dark-mode button text contrast bug | Agent 4 | Did not reproduce in a live browser check — computed styles and a screenshot both showed correct, legible rendering. Root-cause theory (UA dark-mode default beating an explicit author `color`) doesn't match how CSS cascades. |
| Unify orange/ink button colors into one accent | Agent 5 (overridden by Agent 10) | Confirmed intentional and consistent across all 5 tabs: orange = cycle-tracking actions, ink = safety/journal actions. Unifying this would remove real art direction, not fix a bug. |
| Add more personality/polish to the decoy screen | Agent 8 (explicitly warned against) | The decoy's entire job is to look boring. Any polish there actively undermines its purpose. |
| Derive `.card`'s shadow tint from `--ink` instead of its current blue-gray leftover value | Agent 1 | Left as a known low-priority item — the shadow is subtle enough that the mismatch isn't visible in practice; not worth the risk of a visual regression for a cosmetic-only fix. |
| Shadow/radius/spacing/type-scale full tokenization | Agent 1 | Not actionable at this app's current size; values are already visually coherent even though not formally tokenized. Noted for future maintainers, not acted on now. |
| Chip-grid ragged right-edge whitespace | Agent 3 | Minor cosmetic artifact of pill-style tags; not worth a layout change (e.g. forcing a grid) for this app's size. |
| Stat-row rhythm gap | Agent 3 | Low severity, cosmetic only. |

## Sequencing rationale

P0 items were done first because they were either (a) a false claim actively
undermining the app's core promise (privacy), (b) a feature outright broken
for a class of users (keyboard-only), (c) an accessibility setting being
silently ignored, or (d) a concrete visual bug (wrong splash colors). P1
items were real but one level down in urgency — a contrast failure on
secondary text, a legibility issue on a secondary (not primary) screen, a
data-loss risk gated behind a deliberate user action, and a docs mismatch.
P2 items were genuine but cosmetic/polish-level, safe to do last and batch
together since none of them touch the same code paths as the P0/P1 fixes.
