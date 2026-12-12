# Manual Browser Verification Checklist (`MANUAL_BROWSER_CHECKLIST.md`)

Automated Playwright runs headless Chromium with mocked speech; verify the following items manually on a real browser (`NEEDS MANUAL BROWSER CHECK`):

1. **PWA Installation & Offline Reload**
   - Open `http://localhost:5173` (or `http://localhost:3000` via Docker) in Chrome.
   - Confirm the **Install** icon appears in Chrome's address bar and installs cleanly.
   - Open DevTools → **Network** → **Offline**, reload, and confirm Triage + Scripted Prescription Demo run without errors.
2. **Telugu Voice Availability (`speechSynthesis`)**
   - On Triage and Confirmed Prescription screens, tap **Read aloud** / **Read everything aloud**.
   - Verify either a genuine `te-IN` voice speaks Telugu, OR the `voiceMissing` banner appears cleanly without an English voice reading Telugu text.
3. **Live Microphone Permission & Voice Parity**
   - Grant microphone permission when prompted.
   - Speak `"నాకు జ్వరంగా ఉంది"` in Triage, `"confirm"` in Review, `"Paracetamol ఎప్పుడు వేసుకోవాలి?"` in Q&A, and `"వేసుకున్నాను"` in Reminders.
4. **Live Camera Capture on Phone Browser**
   - Open on phone Chrome over HTTPS (`localhost` or tunnel) → **Prescriptions** → **Open Camera** → photograph a printed prescription → verify quality score & side-by-side crop overlay.
5. **Web Push With Tab Closed, Minimized & After Server Restart**
   - In **Reminders**, tap **Enable reminders** and grant Chrome Notification permission.
   - Call `POST /api/push/test` (or wait for a scheduled dose), then **minimize or close the browser tab**.
   - Verify the OS notification arrives with `Taken`, `Remind in 15 min`, and `Skip` action buttons; verify tapping the notification opens the app to the live reminder.
   - Restart the FastAPI server (`uvicorn` / `docker compose restart backend`) and verify `GET /api/reminders` retains all scheduled reminders from SQLite.
