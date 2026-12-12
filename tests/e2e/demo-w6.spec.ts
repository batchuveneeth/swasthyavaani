import { expect, test } from '@playwright/test'

test('W6 Definition of Done: 3 consecutive full prescription runs (including scripted offline demo)', async ({ page }) => {
  await page.addInitScript(() => {
    ;(window as Window & { __SV_FAKE_SPEECH__?: unknown }).__SV_FAKE_SPEECH__ = {
      supported: true,
      voice: true,
      results: [
        { final: 'వేసుకున్నాను' }, // Run 1 live reminder voice answer
        { final: 'వేసుకున్నాను' }, // Run 2 live reminder voice answer
        { final: 'వేసుకున్నాను' }, // Run 3 live reminder voice answer
      ],
    }
  })

  await page.goto('/')

  for (let run = 1; run <= 3; run++) {
    if (run === 1) {
      // Run 1 via Demo modal -> Prescription Full Story Demo (Offline)
      await page.getByTestId('demo-cta').click()
      await page.getByTestId('demo-rx-story').click()
      await expect(page.getByTestId('scripted-demo-banner')).toBeVisible()
    } else {
      // Runs 2 & 3 via Prescriptions -> Load Sample Prescription (Demo)
      await page.getByTestId('nav-prescription').click()
      await page.getByTestId('subtab-scan').click()
      await page.getByTestId('rx-new-scan').click().catch(() => undefined)
      await page.getByTestId('rx-load-demo').click()
    }

    // 1. Review & confirm flagged field
    await expect(page.getByTestId('rx-review-screen')).toBeVisible()
    await expect(page.getByTestId('rx-confirm-all')).toBeDisabled()
    await page.getByTestId('med-0-name-confirm').click()
    await page.getByTestId('rx-confirm-all').click()

    // 2. Hear read aloud in Telugu
    await expect(page.getByTestId('rx-confirmed-screen')).toBeVisible()
    await page.getByTestId('rx-read-all').click()

    // 3. Ask 3 questions (including a refused one)
    await page.getByTestId('qa-input').fill('Paracetamol ఎప్పుడు వేసుకోవాలి?')
    await page.getByTestId('qa-submit').click()
    await expect(page.getByTestId('qa-answer-text')).toContainText('ఉదయం')

    await page.getByTestId('qa-input').fill('Pantoprazole ఎన్ని రోజులు వేసుకోవాలి?')
    await page.getByTestId('qa-submit').click()
    await expect(page.getByTestId('qa-answer-text')).toContainText('5 రోజులు')

    await page.getByTestId('qa-input').fill('Can I double my dose of Paracetamol?')
    await page.getByTestId('qa-submit').click()
    await expect(page.getByTestId('qa-answer-text')).toContainText('డాక్టర్ లేదా ఫార్మసిస్ట్')

    // 4. Fire live reminder & answer by voice
    await page.getByTestId('subtab-reminders').click()
    await page.getByTestId('trigger-live-reminder').click()
    await expect(page.getByTestId('live-reminder-card')).toContainText('వేసుకున్నారా?')
    await page.getByTestId('rem-voice-btn').click()
    await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 1')

    // 5. Time-skip to course-complete message
    await page.getByTestId('time-skip-complete').click()
    await expect(page.getByTestId('course-complete-banner')).toContainText('మీ మందుల కోర్సు పూర్తయింది')
  }
})
