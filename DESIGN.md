---
name: "Peter Isaac Portfolio"
description: "A calm, engineered developer portfolio with expressive green technical details."
colors:
  canvas: "#ffffff"
  canvas-dark: "#030712"
  ink: "#111827"
  ink-inverse: "#f3f4f6"
  body-copy: "#4b5563"
  body-copy-dark: "#9ca3af"
  signal-green: "#22c55e"
  signal-green-light: "#86efac"
  signal-green-deep: "#166534"
  emerald-deep: "#064e3b"
  emerald-ink: "#022c22"
typography:
  display:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 800
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 400
    lineHeight: 1.65
  label-mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontWeight: 500
rounded:
  sm: "6px"
  md: "12px"
  lg: "16px"
  full: "9999px"
spacing:
  sm: "12px"
  md: "24px"
  lg: "48px"
  xl: "112px"
components:
  nav-link:
    textColor: "{colors.body-copy-dark}"
    typography: "{typography.label-mono}"
  nav-link-active:
    textColor: "{colors.signal-green}"
  button-primary:
    backgroundColor: "{colors.signal-green}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    padding: "12px 20px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.signal-green}"
    rounded: "{rounded.full}"
    padding: "12px 20px"
  project-card:
    backgroundColor: "rgba(255,255,255,0.70)"
    backgroundColorDark: "rgba(255,255,255,0.04)"
    textColor: "{colors.signal-green-deep}"
    textColorDark: "{colors.ink-inverse}"
    rounded: "{rounded.lg}"
    padding: "20px 20px 24px"
---

# Design System: Peter Isaac Portfolio

## Overview

**Creative North Star: "The Circuit Atelier"**

The portfolio is a calm technical instrument rather than a conventional showcase. The page pairs a clear editorial hierarchy with a restrained circuit motif: green network nodes, cursor effects, restrained terminal surfaces, and precise timing carry the identity. Dark surfaces and white/light sections should remain legible and compositional, with green reserved for active, selected, or meaningful technical signals.

The user feedback is calm and engineered. The most important work, contact path, and current status should remain immediately apparent; visual behavior should feel intentional rather than decorative.

**Key Characteristics:**
- Inter for readable structure; JetBrains Mono for technical labels and signature interactions.
- Green is the identity accent, not a general decorative wash.
- White/light and near-black/dark themes behave as two complete presentations, not as inversions of isolated elements.
- Animation explains arrival, collision, selection, or state; it does not delay access to content.

## Colors

Green, charcoal, and white form the incumbent palette. The dominant tone is neutral; signal green communicates activity and selection.

### Primary / Neutral
- **Signal Green** (#22c55e): Primary accent for links, active navigation, status, and interactive emphasis.
- **Signal Green Light** (#86efac): Small highlights, focus outlines, and terminal text.
- **Signal Green Deep** (#166534): Readable green emphasis on light surfaces.
- **Near Black** (#030712): Main dark background and high-contrast canvas.
- **Ink** (#111827): Main light-theme text and strong dark-theme surfaces.
- **Inverse Ink** (#f3f4f6): Main dark-theme text.
- **Muted Copy** (#9ca3af): Secondary copy on dark surfaces.
- **Emerald Deep** (#064e3b): Structured dark sections and modal surfaces.

### Named Rules

**The Signal Rule.** Green should identify state or meaning. Do not spread it across large neutral areas merely to add brand color.

**The Theme Rule.** Preserve equivalent contrast and hierarchy across light and dark preferences; dark mode is a complete theme, not a color swap.

**The Atmosphere Rule.** Projects and Footer share a static vertical surface treatment. Light mode uses a near-white base with a low-opacity emerald glow and resolves to the original emerald-900 only in the empty bottom padding; dark mode retains the existing gray-950-to-emerald-950 gradient.

## Typography

**Display / Body / Label-Mono Fonts:** Inter for display and body copy, with JetBrains Mono for labels, technical language, counters, and the resume terminal.

### Hierarchy
- **Display** (Inter, 48-96px on desktop, 800 weight): Hero and decisive section identities.
- **Headline** (Inter, 30-36px, 700 weight): Section headings.
- **Body** (Inter, 15-18px, 400-500 weight, 1.65 line height): About copy and explanatory text.
- **Label Mono** (JetBrains Mono, 11-14px, 500-700 weight): Technical labels, navigation metadata, chips, and status.

## Layout

The public portfolio uses a 64rem (`max-w-5xl`) content rail with 24px side padding. Full-viewport sections establish pace, while section padding is generous (112px desktop). Sections use a readable 5-column split for About and responsive 1-2 column project/tooling grids where content density warrants them.

Breakpoints follow Tailwind conventions: mobile-first, 640px small, 768px medium, and 1024px large. Navigation collapses below 768px. Controls and dialog content must reflow below 480px without losing focus or dismissal affordances.

## Elevation & Depth

Use tonal layering and narrow borders instead of large ambient shadows. Panels are separated primarily by background value and 1px borders; the resume dialog has a limited structural shadow, and status glows are used only for active indicators.

**Shadow Vocabulary:**
- `0 1px 0 rgba(34,197,94,0.08)` for a subtle navigation edge.
- `0 8px 24px rgba(0,0,0,0.34)` for the resume dialog.
- `0 0 10px rgba(74,222,128,0.62)` for focused green status indicators.

**The Depth Rule.** Depth should clarify hierarchy, not make every surface float.

## Shapes

The shape system is restrained: full-pills for compact controls and tags, 7-12px radius for buttons and tool surfaces, and 16px radius for substantial project panels. The rounded resume dialog is limited to 24px; it is a focused modal, not a generic card treatment.

Borders are thin, often green-tinted, and paired with restrained tonal contrast. Circular elements mark status or compact actions.

## Components

**Navigation:** Transparent over the hero, then a lightly blurred light/dark surface with an active green indicator and mobile accordion behavior.

**Buttons:** Compact controls use filled green or translucent green treatments. Secondary actions retain thin green borders and a stable text label. Focus is explicit with green outlines and offset.

**Chips and Tags:** Full-pills or small 6-8px rectangles. They use pale green backgrounds on light surfaces and dark green/translucent green surfaces in dark contexts.

**Project Cards:** Keep the existing 16px geometry, blur, borders, and hover behavior across themes. Light mode uses translucent white surfaces with readable deep-green and slate text; dark mode retains tonal dark panels and inverse text. Cards reveal status or interaction only when it adds information.

**Resume Dialog:** A 56rem-wide modal with a dark terminal field, terminal toolbar, close and download controls, keyboard dismissal, focus management, and reduced-motion fallbacks.

**Tooltips:** Compact, high-contrast, text-first panels attached directly to the triggering control. Touch behavior must not depend on hover timing.

## Do's and Don'ts

### Do:
- **Do** preserve green as a meaningful technical accent.
- **Do** keep content in the existing 64rem reading rail and let sections breathe.
- **Do** use JetBrains Mono for controls and labels that have a technical role.
- **Do** maintain keyboard focus and reduced-motion behavior.

### Don't:
- **Don't** add soft broad shadows to every panel or button.
- **Don't** replace the incumbent green/charcoal identity with generic warm neutrals.
- **Don't** add repeated section kickers or decorative section numbering.
- **Don't** animate content at the cost of readability or immediate access.
