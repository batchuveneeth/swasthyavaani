import { expect, test, type Page } from '@playwright/test'

async function confirmAndGoToReminders(page: Page, voice = false, results?: Array<{ final: string }>) {
  await page.addInitScript(
    (cfg) => {
      ;(window as Window & { __SV_FAKE_SPEECH__?: unknown }).__SV_FAKE_SPEECH__ = cfg
    },
    { supported: voice, voice, results },
  )
  await page.goto('/')
  await page.getByTestId('nav-prescription').click()
  await page.getByTestId('rx-load-demo').click()
  await page.getByTestId('med-0-name-confirm').click()
  await page.getByTestId('rx-confirm-all').click()
  await page.getByTestId('subtab-reminders').click()
  await expect(page.getByTestId('reminders-screen')).toBeVisible()
}

test('W5 reminder parity (tap) + time-skip course completion + library + wipe', async ({ page }) => {
  await confirmAndGoToReminders(page)

  await page.getByTestId('trigger-live-reminder').click()
  await expect(page.getByTestId('live-reminder-card')).toContainText('వేసుకున్నారా?')
  await page.getByTestId('rem-taken-btn').click()
  await expect(page.getByTestId('adherence-stats')).toContainText('1')

  await page.getByTestId('time-skip-complete').click()
  await expect(page.getByTestId('course-complete-banner')).toContainText('మీ మందుల కోర్సు పూర్తయింది')
  await expect(page.getByTestId('missed-no-double-warn')).toBeVisible()

  // Library + Settings + Wipe
  await page.getByTestId('subtab-library').click()
  await expect(page.getByTestId('lib-item-rx_demo_01')).toBeVisible()
  await page.getByTestId('lib-search-input').fill('Ramesh')
  await expect(page.getByTestId('lib-item-rx_demo_01')).toBeVisible()

  await page.getByTestId('subtab-settings').click()
  await page.getByTestId('set-high-contrast').click()
  await page.getByTestId('wipe-all-btn').click()
  await page.getByTestId('wipe-confirm-input').fill('అవును')
  await page.getByTestId('wipe-confirm-btn').click()

  await page.getByTestId('subtab-library').click()
  await expect(page.getByTestId('lib-empty')).toBeVisible()
})

test('W5 reminder parity (text): answers live reminder via text', async ({ page }) => {
  await confirmAndGoToReminders(page)
  await page.getByTestId('trigger-live-reminder').click()
  await page.getByTestId('rem-text-input').fill('వేసుకున్నాను')
  await page.getByTestId('rem-text-submit').click()
  await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 1')
})

test('W5 reminder parity (voice): answers live reminder via mocked speech', async ({ page }) => {
  await confirmAndGoToReminders(page, true, [{ final: 'వేసుకున్నాను' }])
  await page.getByTestId('trigger-live-reminder').click()
  await page.getByTestId('rem-voice-btn').click()
  await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 1')
})
