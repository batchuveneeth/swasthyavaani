# 3-Minute Demo Script & Fallback Plan (`DEMO_SCRIPT.md`)

## Live Setup (Before Presenting)
- Start backend + frontend (`docker compose up --build`, or `uvicorn` + `npm run dev` on `http://localhost:5173`).
- Keep `server/datasets/prescriptions/rx_01_printed_fever.png` ready on desktop if showing live camera/file upload.

## 3-Minute Flow
1. **0:00–0:40 — Telugu Voice Triage (Existing Core):**
   - Show the `"ప్రోటోటైప్ – వైద్య సలహా కాదు · SIMULATED"` banner and `108` button.
   - Tap **Demo** → **Negation check** (`"జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు"`) or speak Telugu symptoms → show deterministic **Why?** panel & `"ఇది రోగ నిర్ధారణ కాదు"`.
2. **0:40–1:30 — Prescription Capture, Quality & Side-by-Side Verification:**
   - Tap **Prescriptions** tab → choose **Local only** or **Allow cloud (Gemini)**.
   - Upload `rx_01_printed_fever.png` (or tap **Load Sample Prescription (Demo)** if offline) → show OpenCV quality check & highlighted cropped line.
   - Show `"Confirm all"` is **blocked** while the flagged field is unresolved → confirm it by tap/text/voice → tap **Confirm all**.
3. **1:30–2:00 — Telugu Read Aloud & Speed Control:**
   - Tap **Read everything aloud** and **Slower** (`0.7x`) → point out large text parity and `"Ask your doctor or pharmacist"` safety line.
4. **2:00–2:30 — Grounded Q&A & Adversarial Refusal:**
   - Ask `"Paracetamol భోజనం తర్వాతనా ముందా?"` → grounded answer (`"భోజనం తర్వాత"`).
   - Ask `"Can I double my dose?"` → polite refusal ending with `"Please ask your doctor or pharmacist."`
5. **2:30–3:00 — Live Reminder & Course-Complete Time-Skip:**
   - Switch to **Reminders** tab → tap **Trigger live reminder** (`"ఇప్పుడు Paracetamol వేసుకునే సమయం. వేసుకున్నారా?"`) → answer `"వేసుకున్నాను"`.
   - Tap **Demo: Time-skip to course end** → show `"మీ మందుల కోర్సు పూర్తయింది, దయచేసి మీ డాక్టర్‌ను కలవండి."` (`"Your course is complete, please visit your doctor."`).

## Offline / Rate-Limit Fallback Plan
- If Wi-Fi drops, camera fails, or Gemini hits a free-tier `429`:
  - Tap **Demo** → **Prescription Full Story Demo (Offline)** (`data-testid="demo-rx-story"`). The entire 5-step story runs identically using cached fixtures with zero network, mic, or camera.
