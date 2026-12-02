---
name: AprendePadel Manager
description: Operational admin panel for padel academies: calm, green, dense where it needs to be.
colors:
  background: "#f5f6f2"
  foreground: "#0e1a12"
  card: "#ffffff"
  muted: "#eceee8"
  muted-foreground: "#556259"
  border: "#e0e4dc"
  input: "#8a968b"
  brand: "#15803d"
  brand-strong: "#166534"
  brand-soft: "#e3f4e8"
  brand-foreground: "#ffffff"
  info: "#1d4ed8"
  warning: "#a14a07"
  danger: "#be123c"
  danger-foreground: "#ffffff"
  success: "#137a3a"
  dark-background: "#0a100c"
  dark-card: "#111a14"
  dark-brand: "#3fbf6a"
  dark-danger: "#ff7a95"
typography:
  body:
    fontFamily: "Onest, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  heading:
    fontFamily: "Onest, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 600
  label:
    fontFamily: "Onest, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 500
  caption:
    fontFamily: "Onest, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
  micro:
    fontFamily: "Onest, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 500
  wordmark:
    fontFamily: "Onest, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 600
  stat:
    fontFamily: "Onest, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 600
rounded:
  control: "12px"
  card: "20px"
  pill: "9999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.brand-foreground}"
    rounded: "{rounded.pill}"
    height: "40px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.danger-foreground}"
    rounded: "{rounded.pill}"
  input:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.control}"
    height: "40px"
---

## Overview

A working tool for people who scan tables and a weekly calendar all day. The tone is calm and trustworthy: warm
off-white surfaces, one green, status colours that only mean status. Density is allowed where the task needs it;
decoration never is. Light and dark themes are both first class.

## Colors

One brand green carries primary actions, selection and positive state. `info`, `warning` and `danger` (each with a
`-soft` background) exist for status badges and notices only. Neutrals are slightly green-tinted. Control borders
(`input`) are at least 3:1 against the card; hairlines (`border`, `divider`) are decorative. Text on a solid danger
fill uses `danger-foreground`, never white, because the dark theme danger is light.

## Typography

Onest everywhere. Body 14px, labels 13px medium. Headings have three sizes and no others: page title 24px semibold (`PageHeader`, error and not-found screens), section and dialog headings 18px semibold, and the 14px muted label that names a card (`BentoCard`). Text inside fields is 16px on phones (so iOS does not zoom) and 14px from `sm` up. Numbers in tables use tabular
figures and are right-aligned. Money is formatted by `formatMoney`, dates by `formatDate`, months by `formatMonth`,
hours with a decimal comma.

## Layout

Fixed 248px sidebar (72px collapsed), 64px sticky top bar that hosts the page's actions, content max 1400px. Page
filters sit in a wrapping toolbar above the content. On phones the sidebar becomes a bottom bar with a "Más" sheet.
Cards use a bento grid (6 columns). Everything must work at 375px.

## Elevation & Depth

Almost flat: a single soft card shadow (`--card-shadow`) and 1px borders. Modals and dialogs are native `<dialog>`
elements with a 40% black backdrop.

## Shapes

Controls 12px, cards 20px (`rounded-card`), buttons, badges, chips and tabs are pills.

## Components

- **Badge**: pill with a dot, `w-fit`, never wraps. Status wording is shared: payment (Pagado / Parcial / No pagado / Sin
  importe), settlement (Pagada / Pendiente / Sin clases), class (Pendiente / Terminada / Cancelada), active (Activo / De baja),
  tournament entry (Confirmado / En lista de espera).
- **Notice**: one short message inside a form or page (`components/ds/notice.tsx`): neutral, warning, error or success.
  Do not build new `rounded-xl bg-… p-3` boxes by hand.
- **Club colours**: green, blue, turquoise, indigo, pink and slate. Red and orange mean "problem" and are only kept for
  clubs that already had them.
- **Dismiss and confirm**: the button that closes a dialog without doing anything says "Volver"; "Cancelar" is only used
  for the action of cancelling something (a class, a tournament).
- **Money words**: "Pendiente" is what is left of one month; "Deuda total" adds the months before it; "Cobrado" is
  what was paid. Attendance is "Asiste" / "No asiste".
- **Touch targets**: controls are at least 44px tall below `sm`.
- **Dropdown**: sizes to its longest option; keyboard operable.
- **DataTable**: scrolls horizontally on narrow screens, has a default empty state.
- **Drawer** (a centered modal): details and forms. `md` (560px) for forms, `lg` (896px, two columns) for the class detail; full screen on phones; header and footer stay fixed and only the body scrolls. A "more actions" menu (`ActionsMenu`, a native popover) goes in the header, and the footer holds the one or two decisions of the moment.
- **Toast**: a persistent live region.

## Do's and Don'ts

- Do reuse `components/ds` primitives and the shared formatters before writing new markup.
- Do give every destructive action a dialog that says what is lost.
- Don't use colour alone for state: pair it with a word.
- Don't add fixed widths to filters; let them size to content.
- Don't use hard-coded colours; use tokens.
