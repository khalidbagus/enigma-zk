---
name: ENIGMA Evolution Workstation
description: Machined cryptographic instrument HUD across four 3D hardware generations (Classic ZK, ENIGMA II, ENIGMA Q, ENIGMA ∞).
colors:
  obsidian-bg: "#090A0D"
  chassis-panel: "#111318"
  chassis-inset: "#181B22"
  chassis-elevated: "#20242E"
  hairline: "#2A2F3B"
  hairline-strong: "#3B4252"
  ink-primary: "#ECEAE4"
  ink-secondary: "#A1A6B3"
  ink-muted: "#7D8392"
  era-brass: "#E2A43B"
  era-brass-deep: "#B87D1E"
  era-cyan: "#38C6D9"
  era-cyan-deep: "#1D94A6"
  era-violet: "#9D7BFF"
  era-violet-deep: "#7550E5"
  status-verified: "#34D399"
  status-alert: "#F05252"
typography:
  title:
    fontFamily: "\"IBM Plex Sans\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.06em"
  section:
    fontFamily: "\"IBM Plex Sans\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.08em"
  body:
    fontFamily: "\"IBM Plex Sans\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  control:
    fontFamily: "\"IBM Plex Sans\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.01em"
  telemetry:
    fontFamily: "\"IBM Plex Mono\", ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.02em"
rounded:
  chip: "3px"
  control: "4px"
  panel: "8px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  panel-chassis:
    backgroundColor: "{colors.chassis-panel}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.panel}"
    padding: "12px"
  panel-inset:
    backgroundColor: "{colors.chassis-inset}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    padding: "8px"
  button-primary:
    backgroundColor: "{colors.era-brass}"
    textColor: "{colors.obsidian-bg}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "32px"
  button-secondary:
    backgroundColor: "{colors.chassis-elevated}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    padding: "6px 10px"
    height: "32px"
  segment-active:
    backgroundColor: "{colors.chassis-elevated}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
    height: "28px"
  telemetry-badge:
    backgroundColor: "{colors.chassis-inset}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.chip}"
    padding: "2px 6px"
---

## Overview

ENIGMA Evolution Workstation is an interactive 3D hardware showcase and live cryptographic instrument. The Three.js hardware models lead the viewport; the 2D HUD acts as a **machined anodized instrument panel** rather than a floating SaaS dashboard.

Every surface, label, and transition follows three principles:
- **Recede so the 3D machine owns the frame.** Minimize chrome footprint and default secondary drawers to closed.
- **Reflect the active machine era.** Header identity, protocol badge, and top-edge signal hairline switch dynamically with `activeMachine`.
- **Precision over ornament.** Replace glowing glass bubbles with tight radii, crisp structural hairlines, and tabular telemetry.

## Colors

Maintain a strict **90 / 10 split**: 90% matte neutral obsidian/gunmetal chassis + bone-white ink, 10% era signal accent.

- **Neutral Chassis:** `obsidian-bg` (`#090A0D`) canvas void; `chassis-panel` (`#111318`) primary HUD surface; `chassis-inset` (`#181B22`) recessed wells and inputs; `chassis-elevated` (`#20242E`) active segments and secondary buttons.
- **Ink & Contrast:** `ink-primary` (`#ECEAE4`) primary labels; `ink-secondary` (`#A1A6B3`) helper copy (`>= 4.5:1`); `ink-muted` (`#7D8392`) inactive chrome and captions. Structural borders (`hairline` `#2A2F3B`, `hairline-strong` `#3B4252`) preserve `>= 3:1` boundary contrast on form controls.
- **Era Signal Mapping (LEDs, 2px top rules, active indicators, primary CTAs only):**
  - **Gen 0 (Classic ZK) & Gen I (ENIGMA II):** `era-brass` (`#E2A43B`) / `era-brass-deep` (`#B87D1E`)
  - **Gen II (ENIGMA Q):** `era-cyan` (`#38C6D9`) / `era-cyan-deep` (`#1D94A6`)
  - **Gen III (ENIGMA ∞):** `era-violet` (`#9D7BFF`) / `era-violet-deep` (`#7550E5`)
- **Semantic Status:** `status-verified` (`#34D399`) for verified tags/accepted QKD; `status-alert` (`#F05252`) exclusively for tamper rejection, Eve interception, and QBER abort. Never carry status by color alone—pair with text/icon.

## Typography

Load **`IBM Plex Sans`** (400, 500, 600) and **`IBM Plex Mono`** (400, 500, 600) in `index.html`, with `-webkit-font-smoothing: antialiased` applied once on `html`/`body` in `src/index.css`.

- **UI Labels (`IBM Plex Sans`):** `title` (`0.875rem` / `600` / `0.06em`), `section` (`0.6875rem` / `600` / `0.08em`), `body` (`0.8125rem` / `400` / `1.45`), `control` (`0.75rem` / `500`). Never use weights `< 400` below `18px`.
- **Telemetry & Keys (`IBM Plex Mono`):** All rotor wheels, hex outputs, QBER percentages, round counters, and byte sizes (`ek`/`dk`/`CT`) enforce `font-variant-numeric: tabular-nums` so live updates never jitter.
- **Wrapping:** Keep badges and status pills single-line (`white-space: nowrap`).

## Layout

- **Single-Row Top Rail (`48px` max):** Left = dynamic active machine icon, title, and protocol badge; Center = 4-generation machine switcher; Right = `Clear View` (`[H]`), audio mute, reduced-motion toggle, and `Inspector` toggle.
- **Left Instrument Dock (`340px–360px` max width):** Holds the active machine's primary controls. Dense machines (**ENIGMA II**, **ENIGMA Q**, **ENIGMA ∞**) group secondary workflows into **progressive-disclosure tabs** so the panel never spans top-to-bottom or collides with the header. Scrollable regions set `overscroll-behavior: contain`.
- **Right Inspector Drawer:** Closed by default on all 4 generations (`Classic`, `II`, `Q`, `∞`). Opens on explicit toggle as an overlaid side panel (`320px–340px`).
- **Universal Clear View (`[H]`):** Collapses both side docks across all 4 generations for unobstructed 3D inspection.
- **Bottom Telemetry Strip (`36px`) + Compact Camera Strip:** Camera presets sit in a compact bottom-center or popover bar rather than wrapping the top header into two rows. Render `LAMP:` telemetry once on the right side of the bottom bar across all 4 generations.

## Elevation & Depth

Use **high-opacity matte anodized surfaces** (`rgba(17, 19, 24, 0.92)`) instead of heavy glass blur (`backdrop-blur-xl`) so the 60fps WebGL canvas stays crisp and fast. Limit blur to `backdrop-blur-sm` (`4px`) where needed.

- **Machined Sheen & Separation:** Apply a `1px` structural hairline (`#2A2F3B`), a subtle `inset 0 1px 0 rgba(255, 255, 255, 0.06)` top edge highlight, and a `2px` top era accent rule on primary docks. Reserve shadows (`0 12px 32px rgba(0, 0, 0, 0.55)`) for floating docks and drawers.

## Shapes

Use tight, instrument-grade geometry with concentric nesting (`outer radius = inner radius + padding`):
- **Outer Panels / Docks:** `8px` (`panel`)
- **Inner Wells, Inputs, Buttons, Segments:** `4px` (`control`)
- **Micro-Chips, LED Badges, Round Cells:** `3px` (`chip`)

Ban `rounded-2xl` floating bubbles, pill-shaped toolbars, and colored outer neon glows (`border-cyan-500/30` + shadow halos).

## Components

Standardize shared UI primitives under `src/components/ui/`:
- `InstrumentPanel` (matte chassis shell + 2px era top rule + `overscroll-behavior: contain`)
- `PanelSection` (uppercase section header + optional action slot + hairline divider)
- `SegmentedControl` (machine/mode/tab switcher with `role="tablist"` / `aria-pressed`)
- `InstrumentButton` (primary/secondary/ghost/danger variants, `>= 28px–32px` hit targets, `active:scale-[0.98]` press feedback)
- `StatusLed` (paired dot + crisp uppercase label, never color-only)
- `TelemetryReadout` (monospace `tabular-nums` key/value row with optional copy affordance)
- `InspectorDrawer` (consistent right-side drawer shell across Gen 0, Q, and ∞)

**Accessibility & Motion Rules:**
- Every icon-only button requires an explicit `aria-label`; all interactive controls share a crisp `2px` `focus-visible` ring in the active era accent.
- Initialize reduced-motion state from `window.matchMedia('(prefers-reduced-motion: reduce)')` and honor it globally.
- Use `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (`150ms–200ms`) for drawer/panel transitions (`transform`, `opacity` only—never `transition-all`). **Zero UI animation on high-frequency A–Z keyboard cipher typing.**

## Do's and Don'ts

- **Do** keep Gen 0 `Classic` camera framing clear of the left dock (or adjust default camera target so the machine sits centered right of the dock on load).
- **Do** label all icon-only controls (`Replay`, `Reset`, `Mute`) visibly or via clear `aria-label` + tooltip.
- **Do** size ENIGMA II's 14 AES round steps as a crisp 7×2 or interactive stepper grid (`>= 28px` cells) instead of 20px micro-pills.
- **Don't** display `"ENIGMA ZK · AES-256-GCM"` in the top-left header when ENIGMA Q or ENIGMA ∞ is active.
- **Don't** open right-hand Inspectors by default or duplicate `LAMP:` telemetry badges in the bottom bar.
- **Don't** use `backdrop-blur-xl`, `rounded-2xl`, default system sans-serif, or multi-line wrapped status badges (`PUBLIC METADATA ONLY`).
