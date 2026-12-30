---
name: Marlowe
version: 1.4.0
description: A component system for booking and billing tools. Deep green primary, used only for the primary action, links, and the focus ring. Display type is Onest 500 with tight tracking; weight never goes above 600.
colors:
  canvas: "#faf9f6"
  surface: "#fffdf9"
  surface-2: "#f1ede3"
  ink: "#1c1a17"
  ink-muted: "#5f594f"
  hairline: "#ddd6c9"
  primary: "#0f5c4d"
  on-primary: "#ffffff"
  primary-hover: "#0b463b"
  focus: "#0f5c4d"
  success: "#177245"
  warning: "#8a5200"
  danger: "#b3261e"
typography:
  display: { fontFamily: "Onest", fontSize: "44px", fontWeight: 500, lineHeight: 1.05, letterSpacing: "-0.03em" }
  section: { fontFamily: "Onest", fontSize: "26px", fontWeight: 500, lineHeight: 1.15, letterSpacing: "-0.02em" }
  card: { fontFamily: "Onest", fontSize: "17px", fontWeight: 600, lineHeight: 1.3 }
  body: { fontFamily: "Onest", fontSize: "16px", fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: "Onest", fontSize: "13px", fontWeight: 500, lineHeight: 1.4 }
  mono: { fontFamily: "JetBrains Mono", fontSize: "13px", fontWeight: 400, lineHeight: 1.6 }
rounded: { sm: "6px", md: "10px", lg: "16px", pill: "999px" }
spacing: { xs: "4px", sm: "8px", md: "16px", lg: "24px", xl: "40px", xxl: "64px" }
components:
  button-primary: { background: "{colors.primary}", color: "{colors.on-primary}", rounded: "{rounded.md}", padding: "10px 18px" }
  button-secondary: { background: "{colors.surface}", color: "{colors.ink}", border: "1px solid {colors.hairline}", rounded: "{rounded.md}" }
  input: { background: "{colors.surface}", color: "{colors.ink}", border: "1px solid {colors.hairline}", rounded: "{rounded.md}" }
  card: { background: "{colors.surface}", border: "1px solid {colors.hairline}", rounded: "{rounded.lg}" }
---

# Marlowe design system

## Overview
Marlowe is the component system behind a fictional booking and billing product.
This file is the source of truth, and the playground page renders it live:
edit a token on the page and the YAML above, the components, and the contrast
checks all update from the same values.

## Colors
One accent: deep green. Its job is the primary action, links, and the focus
ring. It is never a section background, a card fill, or body text. Neutrals
are warm, tinted toward the canvas. Semantic colours (success, warning,
danger) appear only with a label or icon, never as decoration.

## Typography
Onest for interface text, JetBrains Mono for token values and code. One ratio,
1.25, derives the scale from a 16px base. Display tracking is -0.03em; body
tracking is 0. Weight stops at 600.

## Layout
Content caps at 1240px. Whitespace does the grouping first; hairlines second;
surface lift third. Inner gaps stay smaller than outer gaps at every level.

## Elevation and depth
Border or surface lift, never both, and never a wide soft shadow under a 1px
border. Modals and toasts are the only shadowed layers.

## Shapes
One radius geometry: 6 / 10 / 16px, pills only for badges and switches.

## Components
Buttons, inputs, cards, tables, tabs, modals, toasts, badges, empty states,
and dashboard widgets are shown working on the playground page, in five skins:
modern, tacky, brutalist, editorial, terminal. Each skin remaps the same
token names, so component code never changes.

## Do's and Don'ts
- Do keep one filled button per view.
- Do pair every colour signal with words.
- Do not add a second chromatic accent.
- Do not use gradient text, glow shadows, or glass panels as decoration.
- Do not set body text below 16px or targets below 44px on touch layouts.
- Do not hard-code a colour inside a component. Add a token instead.

## Responsive behavior
One column below 860px, controls stay at least 44px tall, tables scroll inside
their own frame, and nothing scrolls sideways at 320px.

## Known gaps
Date picker and data grid are not in this version. The tacky skin is a period
parody and is exempt from the decoration bans, not from contrast or focus rules.
