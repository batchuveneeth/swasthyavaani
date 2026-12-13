import { expect, test, type Page } from '@playwright/test'
import { boot, openSampleRx, type FakeResult } from './helpers'

async function toReminders(page: Page, results?: FakeResult[]) {
  await boot(page, { supported: !!results, voice: !!results, results })
  await openSampleRx(page)
  await page.getByTestId('med-0-name-confirm').click()
  await page.getByTestId('rx-confirm-all').click()
  await page.getByTestId('rx-go-reminders').click()
  await expect(page.getByTestId('live-reminder-card')).toContainText('వేసుకున్నారా?')
}

test('reminders: answer by tap, then finish the course', async ({ page }) => {
  await toReminders(page)
  await page.getByTestId('rem-taken-btn').click()
  await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 1')

  await page.getByTestId('time-skip-complete').click()
  await expect(page.getByTestId('course-complete-banner')).toContainText('మీ మందుల కోర్సు పూర్తయింది')
  await expect(page.getByTestId('missed-no-double-warn')).toBeVisible()
})

test('reminders: answer by voice', async ({ page }) => {
  await toReminders(page, [{ final: 'వేసుకున్నాను' }])
  await page.getByTestId('rem-voice-btn').click()
  await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 1')
})

test('reminders: an answer that is not understood says so', async ({ page }) => {
  await toReminders(page, [{ final: 'xyz' }])
  await page.getByTestId('rem-voice-btn').click()
  await expect(page.getByTestId('live-reminder-card')).toContainText('అర్థం కాలేదు')
})
