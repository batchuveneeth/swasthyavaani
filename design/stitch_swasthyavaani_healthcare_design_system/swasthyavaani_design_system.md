---
name: "SwasthyaVaani Design System"
description: "Bilingual Telugu & English voice-first healthcare guidance design system for elderly and low-digital-literacy users in Andhra Pradesh and Telangana."
---

## Overview

**SwasthyaVaani (స్వాస్థ్యవాణి)** is a bilingual (Telugu and English), voice-assisted healthcare guidance application designed for elderly users, rural and semi-urban communities in Andhra Pradesh and Telangana, users with limited reading or digital literacy, and family caregivers. It supports two focused workspaces—**Symptom Check** (voice-first triage) and **Prescriptions** (scan, verify, listen, ask, and manage reminders)—without diagnosing, prescribing, or acting as a dense hospital dashboard.

### Healthcare UX Research Summary
- **NHS Design System (Adopted & Adapted):** Adopted strict single-column task focus ("one thing per page"), plain-language medical copy, and high-contrast care cards for urgent vs. non-urgent guidance. Adapted away from dense UK-centric form tables in favor of large voice-first selection cards and spoken Telugu audio playback.
- **U.S. Web Design System (USWDS) (Adopted):** Adopted generous 48px+ touch targets, clear focus rings, and structured alert banners that pair color with bold icons and explicit action text.
- **Material Design 3 (Adopted):** Adopted tonal surface layering (`surface-container-*`) and mathematically solved `on-<role>` contrast pairs for reliable readability on low-cost Android screens in bright outdoor sunlight.
- **WCAG 2.2 AA/AAA Guidelines (Enforced):** Enforced >=4.5:1 text contrast (targeting 7:1+ for primary actions and body copy), >=48px touch targets (56px for primary voice/CTA controls), `prefers-reduced-motion` support, adjustable text scaling, and redundant visual cues (icon + shape + label) so color is never the sole indicator of medical severity.
- **Voice-First & Conversational Patterns:** Centered around a persistent, unmistakable microphone control, live bilingual transcript bubbles, audio read-aloud buttons ("వినండి / Listen") on every instruction, and minimal 2-tab navigation so users never get lost in nested menus.

### Visual Direction
A **calm, light-first clinical minimalism**: warm-neutral mint-tinted paper surfaces, deep clinical teal for trust, warm terracotta-amber for human warmth and audio highlights, crisp 1px borders instead of heavy drop shadows, and zero decorative gradients or distracting illustrations.

## Colors

Light-first palette optimized for outdoor mobile readability and elderly vision. **Rule:** Never use color alone to communicate medical severity—always pair `emergency`, `urgent`, `non-urgent`, `success`, `warning`, `error`, and `info` with a Lucide icon and explicit Telugu + English label.

- **Primary (`#004340` / `#0F5C58`):** Deep Clinical Teal for primary actions, active navigation, and trust anchors (>10:1 contrast with `#FFFFFF`).
- **Secondary (`#286676`):** Calm Slate-Teal for secondary actions, prescription metadata, and supportive controls.
- **Accent (`#9B4500` / `#642A00`):** Warm Terracotta-Amber for voice highlights, caregiver tips, and audio playback indicators.
- **Surfaces:** Main background `#F2FBFA`, secondary background `#ECF5F4`, card background `#FFFFFF`, borders `#BEC9C7`.
- **Text:** Primary `#151D1D`, secondary `#3F4947`, muted `#57605F` (all >=4.5:1 on light surfaces).
- **Medical Severity & Status:** Emergency `#B02D29`, Urgent `#AC3400`, Non-urgent `#006A63`, Success `#006D30`, Warning `#9B4500`, Error `#B91C1C`, Info `#2151DA`.

```yaml
colors:
  accent: "#9B4500"
  on-accent: "#FFFFFF"
  accent-container: "#FFDBCA"
  on-accent-container: "#331200"
  muted-text: "#57605F"
  border-subtle: "#BEC9C7"
  border-strong: "#6F7978"
  light:
    primary: "#004340"
    on-primary: "#FFFFFF"
    primary-container: "#0F5C58"
    on-primary-container: "#FFFFFF"
    secondary: "#286676"
    on-secondary: "#FFFFFF"
    secondary-container: "#DAF5FF"
    on-secondary-container: "#001F27"
    tertiary: "#642A00"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFDBCA"
    on-tertiary-container: "#331200"
    error: "#B91C1C"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#410002"
    background: "#F2FBFA"
    on-background: "#151D1D"
    surface: "#F2FBFA"
    surface-dim: "#D3DCDA"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#ECF5F4"
    surface-container: "#E7F0EE"
    surface-container-high: "#E1EAE8"
    surface-container-highest: "#DBE4E3"
    on-surface: "#151D1D"
    surface-variant: "#DAE5E3"
    on-surface-variant: "#3F4947"
    outline: "#6F7978"
    outline-variant: "#BEC9C7"
    inverse-surface: "#293231"
    inverse-on-surface: "#E9F3F1"
    inverse-primary: "#90D3CD"
    shadow: "#000000"
    scrim: "#000000"
    success: "#006D30"
    on-success: "#FFFFFF"
    success-container: "#C5FFCA"
    on-success-container: "#00210A"
    warning: "#9B4500"
    on-warning: "#FFFFFF"
    warning-container: "#FFDBCA"
    on-warning-container: "#331200"
    info: "#2151DA"
    on-info: "#FFFFFF"
    info-container: "#DCE1FF"
    on-info-container: "#001551"
    emergency: "#B02D29"
    on-emergency: "#FFFFFF"
    emergency-container: "#FFDAD6"
    on-emergency-container: "#410002"
    urgent: "#AC3400"
    on-urgent: "#FFFFFF"
    urgent-container: "#FFDBD0"
    on-urgent-container: "#390C00"
    non-urgent: "#006A63"
    on-non-urgent: "#FFFFFF"
    non-urgent-container: "#B2FFF5"
    on-non-urgent-container: "#00201D"
  dark:
    primary: "#90D3CD"
    on-primary: "#003734"
    primary-container: "#0F5C58"
    on-primary-container: "#FFFFFF"
    secondary: "#95CFE2"
    on-secondary: "#003641"
    secondary-container: "#014E5D"
    on-secondary-container: "#DAF5FF"
    tertiary: "#FFB68E"
    on-tertiary: "#532200"
    tertiary-container: "#893C00"
    on-tertiary-container: "#FFDBCA"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000B"
    on-error-container: "#FFDAD6"
    background: "#0C1514"
    on-background: "#DBE4E3"
    surface: "#0C1514"
    surface-dim: "#0C1514"
    surface-bright: "#323B3A"
    surface-container-lowest: "#07100F"
    surface-container-low: "#151D1D"
    surface-container: "#192121"
    surface-container-high: "#232C2B"
    surface-container-highest: "#2E3636"
    on-surface: "#DBE4E3"
    surface-variant: "#3F4947"
    on-surface-variant: "#BEC9C7"
    outline: "#899391"
    outline-variant: "#3F4947"
    inverse-surface: "#DBE4E3"
    inverse-on-surface: "#293231"
    inverse-primary: "#226864"
    shadow: "#000000"
    scrim: "#000000"
    success: "#79DB8D"
    on-success: "#003916"
    success-container: "#005323"
    on-success-container: "#C5FFCA"
    warning: "#FFB68E"
    on-warning: "#532200"
    warning-container: "#763300"
    on-warning-container: "#FFDBCA"
    info: "#B7C4FF"
    on-info: "#002682"
    info-container: "#0039B5"
    on-info-container: "#DCE1FF"
    emergency: "#FFB4AC"
    on-emergency: "#690007"
    emergency-container: "#8E1214"
    on-emergency-container: "#FFDAD6"
    urgent: "#FFB59D"
    on-urgent: "#5D1800"
    urgent-container: "#832600"
    on-urgent-container: "#FFDBD0"
    non-urgent: "#51DBCE"
    on-non-urgent: "#003733"
    non-urgent-container: "#00504A"
    on-non-urgent-container: "#B2FFF5"
```

## Typography

Bilingual pairing engineered for Telugu script legibility and elderly vision:
- **Telugu (`Noto Sans Telugu`):** Generous vertical metrics (`lineHeight >= 1.55` for body, `1.3` for headings) to prevent vowel signs (*ottulu* and *gunintalu*) from clipping or colliding.
- **English (`Inter`):** Open apertures and tall x-height for effortless scanning alongside Telugu text.
- **Numeric & Medical Codes (`JetBrains Mono`):** Tabular numerals (`fontFeature: "tnum"`) for dosages, times, and phone numbers.
- **Minimum readable size:** 16px for body text (14px minimum only for secondary metadata/captions); supports 200% browser zoom and user-selectable text-size presets (Standard / Large / Extra Large).

Icons: Lucide

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  page-title:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  section-heading:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: 0px
  card-heading:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 25px
    letterSpacing: 0px
  telugu-heading:
    fontFamily: "Noto Sans Telugu"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  telugu-body:
    fontFamily: "Noto Sans Telugu"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 30px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  caption:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  medical-info:
    fontFamily: "Noto Sans Telugu"
    fontSize: 17px
    fontWeight: 500
    lineHeight: 28px
    letterSpacing: 0px
  numeric:
    fontFamily: "JetBrains Mono"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
    fontFeature: "tnum"
```

## Layout & Spacing

A calm, single-column **Fluid Grid** on mobile (390px target, 16px–20px page margins) and a **Centered Max-Width Grid** on desktop (`max-width: 1120px`, 12-column grid with 24px gutters and 32px page margins). Breakpoints: `sm` (390px–639px), `md` (640px–1023px), `lg` (1024px+).

- **Touch & Component Heights:** Standard interactive buttons/inputs `48px` minimum; primary voice/CTA buttons `56px`; large microphone FAB `72px`; bottom navigation bar `72px` height (2 primary tabs: Symptom Check & Prescriptions); top header `64px` height (language toggle + text-size/help).
- **Spacing Scale:** Built on an `8px` base unit (`4px` half-step for tight icon-label pairs). Card internal padding is `20px` (mobile) to `24px` (desktop), with `16px`–`24px` between stacked cards.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  section: 40px
  page-mobile: 16px
  page-desktop: 32px
```

## Elevation & Depth

Flat-first hierarchy using **tonal surface contrast** (`surface` `#F2FBFA` vs. `surface-container-lowest` `#FFFFFF` cards) paired with crisp `1px solid #BEC9C7` borders. Heavy drop shadows are prohibited. Only floating overlays (modals, bottom sheets, and the primary floating microphone control) use a soft tinted shadow (`0 6px 20px rgba(0, 67, 64, 0.12)`). Focus rings are mandatory: `3px solid #004340` with `2px` white offset.

## Shapes

Approachable, soft-rounded geometry that feels human and safe without looking toy-like.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Motion is calm, predictable, and strictly respects `prefers-reduced-motion: reduce` (disabling transforms and falling back to instant opacity fades). No continuous decorative pulsing or bouncing loops—only user-triggered audio waveform feedback when the microphone is actively listening.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Warm, respectful, calm, and reassuring—like a patient community health worker (*ASHA* / *ANM* nurse). Never robotic, alarmist, or clinical-jargon heavy.
- **Bilingual Rules:** Support seamless Telugu (`తెలుగు`) and English switching. Keep labels short (1–4 words) and pair every action button with a clear Lucide icon (`20px`–`24px`, `2px` stroke weight; `2.25px` for active nav/severity icons).
- **Safety & Disclaimers:** Every triage result and prescription summary clearly states it is *informational guidance, not a medical diagnosis or prescription*.
- **Error & Empty States:** Always state what happened in plain Telugu/English and provide one clear recovery button (e.g., "Retry Voice / మళ్ళీ మాట్లాడండి").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
