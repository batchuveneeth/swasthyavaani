import { expect, test, type Page } from '@playwright/test'
import { boot, openSampleRx, type FakeResult } from './helpers'

const YES = { final: 'అవును' }

async function toReminders(page: Page) {
  await boot(page)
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

test('voice only: check, save, hear the medicines and answer the reminder without a tap', async ({ page }) => {
  await boot(page, { supported: true, voice: true, results: [YES, YES, YES, { final: 'వేసుకున్నాను' }] })
  await openSampleRx(page)
  await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 1')
})

test('reminders: "not yet" is never recorded as taken', async ({ page }) => {
  await boot(page, { supported: true, voice: true, results: [YES, YES, YES, { final: 'ఇంకా వేసుకోలేదు' }] as FakeResult[] })
  await openSampleRx(page)
  await expect(page.getByTestId('reminders-screen')).toContainText('తర్వాత')
  await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 0')
})

const REAL_RX = {
  prescription_id: 'rx_real', doctor: 'Dr. A', clinic: '', date: '', patient_name: null, patient_age: null, diagnosis: null,
  readers_used: { primary: 'paddle', secondary: null, fallback_triggered: false }, confirmed_at: '2026-12-13',
  medicines: [{ id: 'm1', name: 'Dolo', strength: '650mg', form: 'Tab', dose: '1 Tab', frequency: '1-0-1', food_timing: 'any', duration_days: 2, instructions: '',
    parsed_schedule: { kind: 'fixed_slots', morning: 1, afternoon: 0, night: 1, bedtime: 0, times_per_day: 2, is_sos: false, alternate_days: false, weekly: false, interval_hours: null } }],
}

test('reminders: a real dose is asked about at its time, once', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-13T19:59:00') })
  await page.route('**/api/**', (r) => r.abort())
  await page.addInitScript((rx) => localStorage.setItem('swasthyavaani.rx_library.v1', JSON.stringify([rx])), REAL_RX)
  await boot(page)
  const open = async () => {
    await page.getByTestId('start-rx').click()
    await page.getByTestId('subtab-reminders').click()
  }
  await open()
  const card = page.getByTestId('live-reminder-card')
  await expect(card).toContainText('తర్వాతి మందు') // this morning's dose is not asked about
  await expect(card).toContainText('రాత్రి 8')
  await page.clock.runFor(90_000)
  await expect(card).toContainText('వేసుకున్నారా?')
  await page.getByTestId('rem-taken-btn').click()
  await expect(card).toContainText('ఉదయం 8')
  // Still remembered after leaving the page
  await page.goto('/')
  await open()
  await expect(page.getByTestId('adherence-stats')).toContainText('వేసుకున్నాను: 1')
  await expect(card).toContainText('ఉదయం 8')
})
