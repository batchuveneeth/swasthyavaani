# 3-Minute Demo Script & Fallback Plan (`DEMO_SCRIPT.md`)

## Live Setup (Before Presenting)
- Start backend + frontend (`docker compose up --build`, or `uvicorn` + `npm run dev` on `http://localhost:5173`).
- Keep `server/datasets/prescriptions/rx_01_printed_fever.png` ready on desktop if showing live camera/file upload.

## 3-Minute Flow
1. **0:00–1:15 — Symptom help:**
   - Show the prototype banner and the `108` button. Tap **నాకు ఒంట్లో బాగోలేదు** → choose who → speak Telugu symptoms → answer the questions → hear the guidance.
   - Tap **Demo** → **Everyday phrasing** (needs the AI): an emergency the word list cannot recognise.
   - Tap **Demo** → **Negation check**: "no chest pain" is understood as no.
2. **1:15–2:15 — Prescription:**
   - Tap **మందుల చీటీ** → choose `rx_01_printed_fever.png` → answer **అవును** by voice to let Gemini read it (**కాదు** keeps it on our server).
   - Show that **అన్నీ సరిగ్గా ఉన్నాయి** stays disabled until the doubtful medicine is checked → say **అవును** → **అవును** to save → it reads every medicine aloud.
3. **2:15–3:00 — Reminders:**
   - Tap **మందుల రిమైండర్లు** → answer **వేసుకున్నాను** by tap or voice.
   - With the sample prescription only: **డెమో: కోర్సు చివరికి వెళ్ళు** shows the course-complete message.

## Offline / Rate-Limit Fallback Plan
- If Wi-Fi drops, camera fails, or Gemini hits a free-tier `429`:
  - Tap **Demo** → **Prescription Full Story Demo (Offline)** (`data-testid="demo-rx-story"`). The entire prescription story runs identically using cached fixtures with zero network, mic, or camera.
