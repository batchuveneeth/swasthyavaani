# UI / UX Specification

_Phase 03 · swasthayavaani · 2026-11-27_

## Design principles

1. **Safety first.** 108 is always visible. When unsure, choose the more cautious pathway. Never a diagnosis.
2. **Say it and show it.** Every prompt is spoken (when a voice exists) and shown in large text. Every button has an icon and a word.
3. **One thing per screen.** One question, a few big answers, no menus.
4. **Never a dead end.** Every failure has a visible message and a next action (retry, type, tap an icon).

## Design tokens

Light theme only in v1 (simpler; high contrast outdoors).

| Token | Value | Use / contrast |
|---|---|---|
| `--bg` | `#FFFBF5` | Page background (warm white) |
| `--surface` | `#FFFFFF` | Cards |
| `--text` | `#1A1A1A` | Body text: ≈ 17:1 on `--surface` |
| `--text-muted` | `#4A4A4A` | Secondary text: ≈ 9:1 |
| `--primary` | `#0B57D0` | Primary buttons, mic. White text ≈ 6.4:1 |
| `--emergency` | `#B3261E` | Emergency tier and 108 button. White text ≈ 6.5:1 |
| `--urgent` | `#C2410C` | Urgent tier. White text ≈ 5.2:1 |
| `--nonurgent` | `#1B5E20` | Non-urgent tier. White text ≈ 7.9:1 |
| `--focus` | `#000000`, 3 px outline + 2 px offset | Visible focus |
| Font | Noto Sans Telugu (self-hosted), system sans for Latin | |
| Type scale | base 20px; large 24px; title 30px; tier headline 34px bold | Telugu line-height 1.7 (tall glyphs) |
| Spacing | 8px scale (8/16/24/32/48) | |
| Radius | 16px cards and buttons; mic button fully round | |
| Touch target | min 64×64 px; mic button 128 px | Exceeds WCAG 2.2 target size |

Contrast values are calculated estimates; Phase 05 verifies them with a checker.

## Screens / pages

All screens have the **top banner** (ప్రోటోటైప్ – వైద్య సలహా కాదు + SIMULATED tag), a **red 📞 108 button**, a language toggle (తెలుగు / EN) and a Demo button.

| Screen | Key elements | States (loading / empty / error) |
|---|---|---|
| 1 Greeting + consent | Name; greeting text; consent text; ✔ అవును / ✖ వద్దు | Loading: wait for `voiceschanged` (max 1.5 s, then proceed text-only). No Telugu voice: notice "ఈ పరికరంలో తెలుగు వాయిస్ లేదు – చదవండి" and Replay hidden |
| 2 Who | Question + 4 icon buttons (🙋 నాకు, 🧒 పిల్లలకు, 👵 పెద్దవారికి, 🤰 గర్భిణీ స్త్రీకి) | Unrecognised speech → re-ask once, then buttons only |
| 3 Describe | Prompt; 128px 🎤 mic (pulsing while listening); ⌨️ button; editable transcript (live interim text) | Listening / idle. Empty → noise notice + Retry. Silence 6 s → nudge; second silence → icon grid. Unsupported or permission denied → notice + text field + icon grid. 3 failures → icon grid |
| 4 Confirm | Read-back sentence; symptom chips with ✕; duration chip; ✔ అవును / ✖ కాదు; on కాదు: 🎤 re-record / ⌨️ edit | No symptoms found → "అర్థం కాలేదు" + icon grid. Uncertain match → disambiguation question ("జ్వరమా, నొప్పా?") |
| 5 Follow-up (≤ 4) | Progress "2/4"; question; big options + ❔ తెలియదు; mic always available | Unrecognised answer → re-ask once, then buttons only |
| 6 Result + summary | Tier card: colour + icon + word (🚨 అత్యవసరం / ⚠️ త్వరగా డాక్టర్‌ను కలవండి / ✅ అత్యవసరం కాదు; not "సాధారణం", which reads like a diagnosis); spoken message; tier actions (big Call 108 + Tele-MANAS 14416 for self-harm / fictional PHC list / home-care tips + warning signs); disclaimer; ▸ ఎందుకు? (Why) panel; **summary card on the same screen** (patient, symptoms, duration, severity, next step); 🔁 Replay; ↺ Start over; 🗑 Delete my data (if consent); mic for "మళ్లీ చెప్పు" | Emergency: 108 button 96px; heading takes focus. Storage error → "సేవ్ కాలేదు" notice, flow unaffected. Audio blocked → "🔊 వినండి" button |
| Demo panel | 4 scenario buttons, each with Telugu text + English subtitle | — |

## Critical flows

The journeys are in `../product/PRD.md` → User journeys (J1–J5). Layout notes:
- Mobile first (360×800). The mic and primary answers sit in the bottom half, in thumb reach. On desktop, a centred 480px column.
- The Emergency result replaces the screen immediately. The 108 button is the first focusable element after the headline.
- The Why? panel is collapsed by default. It opens to a bullet list of reasons in the current language, e.g. "• ఊపిరి ఇబ్బంది ఉందని చెప్పారు → అత్యవసరం".

## Accessibility

- **WCAG 2.2 AA:** text contrast ≥ 4.5:1 (all tokens above meet this); non-text contrast ≥ 3:1.
- `<html lang>` follows the toggle (`te` / `en`); mixed strings use `lang` spans.
- Transcript region `aria-live="polite"`; result headline `aria-live="assertive"` for Emergency.
- Focus moves to each new screen's heading on step change; visible focus outline everywhere.
- Never colour alone: every tier has an icon and a word.
- Touch targets ≥ 64px; no gestures needed; everything works by keyboard.
- `prefers-reduced-motion` disables the mic pulse.
- The text/tap path gives every voice feature an alternative, so deaf and speech-impaired users can still use the app.
