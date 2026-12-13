import { expect, test } from '@playwright/test'
import { boot, openSampleRx } from './helpers'

test('demo: 3 full prescription runs in a row, offline, without reloading', async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort())
  await boot(page, { supported: true, voice: true, results: Array.from({ length: 3 }, () => ({ final: 'వేసుకున్నాను' })) })

  for (let run = 1; run <= 3; run++) {
    await openSampleRx(page)
    await expect(page.getByTestId('scripted-demo-banner')).toBeVisible()
    await expect(page.getByTestId('rx-confirm-all')).toBeDisabled()
    await page.getByTestId('med-0-name-confirm').click()
    await page.getByTestId('rx-confirm-all').click()
    await page.getByTestId('rx-read-all').click()
    await page.getByTestId('rx-go-reminders').click()
    await page.getByTestId('rem-voice-btn').click()
    await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 1')
    await page.getByTestId('time-skip-complete').click()
    await expect(page.getByTestId('course-complete-banner')).toContainText('మీ మందుల కోర్సు పూర్తయింది')
  }
})

test('demo: every symptom story runs without a microphone', async ({ page }) => {
  await boot(page)
  for (const [id, target] of [['emergency', 'tier-emergency'], ['blood', 'tier-emergency'], ['urgent', 'readback'], ['nonurgent', 'readback'], ['negation', 'negated']] as const) {
    await page.getByTestId('demo-cta').click()
    await page.getByTestId(`demo-${id}`).click()
    await expect(page.getByTestId(target)).toBeVisible()
  }
})
