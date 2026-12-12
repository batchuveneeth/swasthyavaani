# SwasthyaVaani — Screen Implementation Tracker

Design source: `design/stitch_swasthyavaani_healthcare_design_system/` (extracted from `stitch_swasthyavaani_healthcare_design_system.zip`).

| ZIP reference | Route / component | Function | Impl | Responsive | Verified | Notes |
|---------------|-------------------|----------|------|------------|----------|-------|
| `swasthyavaani_visual_design_system_reference_board` | `src/styles.css`, `src/app/PrefsContext.tsx` | Clinical teal tokens, typography, accessibility scaling, high-contrast & reduced motion | Implemented | Implemented | Verified | Zero external font/image requests; offline `@fontsource/noto-sans-telugu` |
| `swasthyavaani_application_shell_{mobile,desktop}` | `src/layout/AppShell.tsx`, `src/ui/components.tsx`, `src/app/router.tsx` | Safety banner, desktop header workspace nav, mobile bottom nav, EN/తె toggle, Call 108, global speech notices, toasts, confirm dialogs | Implemented | Implemented | Verified | Desktop header nav >=900px, mobile 2-tab bottom nav <900px |
| `swasthyavaani_welcome_{mobile,desktop}` | `/symptoms` → `WelcomeScreen` (`src/ui/screens.tsx`) | Vaani SVG portrait, concise LLT intent hero + 3-pathway pills, interactive live Telugu phrase triage preview, compact Local Storage Consent bar, VoiceDock | Implemented | Implemented | Verified | Flow step `welcome` |
| `swasthyavaani_who_is_unwell_{mobile,desktop}` | `/symptoms` → `WhoScreen` (`src/ui/screens.tsx`) | Me / Child / Elderly / Pregnant tiles with Lucide icons, Read Aloud, text input | Implemented | Implemented | Verified | Flow step `who` |
| `swasthyavaani_describe_symptoms_{mobile,desktop}` | `/symptoms` → `DescribeScreen` (`src/ui/screens.tsx`) | Unified surface console: Giant Mic, live/editable transcript, 8-symptom grid with emergency borders | Implemented | Implemented | Verified | Flow step `describe` |
| `swasthyavaani_confirm_symptoms_{mobile,desktop}` | `/symptoms` → `ConfirmScreen` (`src/ui/screens.tsx`) | Left-accented read-back quote block, removable symptom chips, duration pill, negated symptoms, Yes/No tiles | Implemented | Implemented | Verified | Flow step `confirm` |
| `swasthyavaani_clarify_pain_location_{mobile,desktop}` | `/symptoms` → `ClarifyScreen` (`src/ui/screens.tsx`) | Elder-friendly badge, 5 pain location tiles (Head, Stomach, Chest danger tone, Whole body, Somewhere else), Read Aloud | Implemented | Implemented | Verified | Flow step `clarify` |
| `swasthyavaani_follow_up_questions_{mobile,desktop}` | `/symptoms` → `FollowupScreen` (`src/ui/screens.tsx`) | Progress pill, Read Aloud, option tiles, compact 4-step question progress rail, Previous navigation | Implemented | Implemented | Verified | Flow step `followup` |
| `swasthyavaani_guidance_emergency_{mobile,desktop}` | `/symptoms` → `ResultScreen` (`src/ui/screens.tsx`) | Emergency hero, Call 108 + Tele-MANAS 14416, warning signs & Before You Go columns, grouped summary/Why panel, borderless footer | Implemented | Implemented | Verified | Tier `emergency` |
| `swasthyavaani_guidance_urgent_{mobile,desktop}` | `/symptoms` → `ResultScreen` (`src/ui/screens.tsx`) | Urgent hero, Nearby simulated PHC discovery with search & SIMULATED tags, split guidance columns, grouped summary/Why panel | Implemented | Implemented | Verified | Tier `urgent` |
| `swasthyavaani_guidance_non_urgent_{mobile,desktop}` | `/symptoms` → `ResultScreen` (`src/ui/screens.tsx`) | Non-urgent hero, Home-Care & warning split columns, grouped summary/Why panel, borderless footer | Implemented | Implemented | Verified | Tier `nonurgent` |
| `swasthyavaani_demo_scenarios_modal_{mobile,desktop}` | `DemoPanel` (`src/ui/components.tsx`) | Modal with inline EN/తె toggle, 5 severity-bordered triage scenarios + Offline Prescription Full Story Demo | Implemented | Implemented | Verified | Accessible from header & welcome CTA |
| `swasthyavaani_prescriptions_capture_consent_{mobile,desktop}` | `/prescriptions` → `CaptureScreen.tsx` (`PrescriptionWorkspace`) | Consent, local/cloud reader choice, camera/upload, quality hints, demo sample; backed by `POST /api/prescriptions/preprocess` & `extract` | Implemented | Implemented | Verified | Scan sub-tab |
| `swasthyavaani_prescriptions_verify_prescription_{mobile,desktop}` | `/prescriptions` → `ReviewScreen.tsx` | Side-by-side verification, flagged fields, gated Confirm all; `POST …/confirm` | Implemented | Implemented | Verified | Scan sub-tab |
| `swasthyavaani_prescriptions_confirmed_q_a_{mobile,desktop}` | `/prescriptions` → `PrescriptionReadAloud.tsx`, `QaScreen.tsx` | Read-aloud + grounded Q&A (`/api/qa/classify-intent`) | Implemented | Implemented | Verified | After confirm |
| `swasthyavaani_prescriptions_reminders_{mobile,desktop}` | `/prescriptions` → `RemindersScreen.tsx` | Web push, in-tab fallback, adherence, SOS log (`/api/reminders/*`) | Implemented | Implemented | Verified | Reminders sub-tab |
| `swasthyavaani_prescriptions_library_{mobile,desktop}` | `/prescriptions` → `LibraryScreen.tsx` | Search, archive, delete; syncs with `GET /api/prescriptions` | Implemented | Implemented | Verified | Library sub-tab |
| `swasthyavaani_prescriptions_settings_{mobile,desktop}` | `/prescriptions` → `SettingsScreen.tsx` | Language, a11y, meal times, reader mode, privacy export/wipe (`/api/settings`, `/api/privacy/*`) | Implemented | Implemented | Verified | Settings sub-tab |

**Statuses:** Not started · In progress · Implemented · Verified

**Intentional Architecture & Safety Decisions:**
- `VaaniIllustration` is local SVG only (no external image URLs). Symptom triage stays client-only; prescriptions use the FastAPI backend (`server/`) via same-origin `/api` (Vite proxy in dev, nginx in Docker).
- Demo/sample prescription flows work offline without network; real scans require the local backend. Cloud reader (Gemini) is opt-in via settings/consent.
- Telugu TTS never silently falls back to an English voice; when Telugu speech is unavailable, an explicit notice is shown.
- Entry: `PrescriptionRoute` → `src/ui/PrescriptionWorkspace.tsx`. Local verification: `npm run check`, optional `npm run test:e2e` with Vite preview.
