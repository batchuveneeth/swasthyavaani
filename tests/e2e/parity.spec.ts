import { expect, test, type Page } from '@playwright/test'

type FakeResult = { final: string; confidence?: number } | { error: string } | { silence: true }
interface FakeConfig {
  supported: boolean
  voice: boolean
  results?: FakeResult[]
}

async function boot(page: Page, fake: FakeConfig = { supported: true, voice: false }) {
  await page.addInitScript((cfg) => {
    ;(window as Window & { __SV_FAKE_SPEECH__?: unknown }).__SV_FAKE_SPEECH__ = cfg
  }, fake)
  await page.goto('/')
}

test('parity: completes triage purely by tap mode', async ({ page }) => {
  await boot(page, { supported: false, voice: false })
  await page.getByTestId('mode-tap').click()
  await page.getByTestId('consent-no').click()
  await page.getByTestId('patient-self').click()
  await page.getByTestId('icon-grid').getByRole('button', { name: /జ్వరం/ }).click()
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await page.getByTestId('answer-duration-today').click()
  await page.getByTestId('answer-severity-mild').click()
  await expect(page.getByTestId('tier-nonurgent')).toBeVisible()
})

test('parity: completes triage purely by text mode across every step', async ({ page }) => {
  await boot(page, { supported: true, voice: false })
  await page.getByTestId('mode-text').click()

  await page.getByTestId('step-text-input').fill('వద్దు')
  await page.getByTestId('step-text-submit').click()

  await page.getByTestId('step-text-input').fill('పిల్లలకు')
  await page.getByTestId('step-text-submit').click()

  await page.getByTestId('transcript').fill('రెండు రోజులుగా జ్వరం')
  await page.getByTestId('submit-transcript').click()

  await page.getByTestId('step-text-input').fill('అవును')
  await page.getByTestId('step-text-submit').click()

  await page.getByTestId('step-text-input').fill('లేదు')
  await page.getByTestId('step-text-submit').click()

  await page.getByTestId('step-text-input').fill('లేదు')
  await page.getByTestId('step-text-submit').click()

  await page.getByTestId('step-text-input').fill('మధ్యస్థం')
  await page.getByTestId('step-text-submit').click()

  await expect(page.getByTestId('tier-urgent')).toBeVisible()
})

test('parity: switches seamlessly mid-task between voice, text, and tap', async ({ page }) => {
  await boot(page, {
    supported: true,
    voice: false,
    results: [
      { final: 'లేదు' }, // voice breathing answer
      { final: 'లేదు' }, // auto-listened voice chestOrDizzy answer
    ],
  })

  // Start in tap (consent + patient)
  await page.getByTestId('mode-tap').click()
  await page.getByTestId('consent-no').click()
  await page.getByTestId('patient-child').click()

  // Switch to text for symptoms + confirm
  await page.getByTestId('mode-text').click()
  await page.getByTestId('transcript').fill('రెండు రోజులుగా జ్వరం')
  await page.getByTestId('submit-transcript').click()
  await page.getByTestId('step-text-input').fill('అవును')
  await page.getByTestId('step-text-submit').click()

  // Switch to voice for breathing & chestOrDizzy
  await page.getByTestId('mode-voice').click()
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('answer-severity-moderate')).toBeVisible()

  // Switch back to tap for final severity
  await page.getByTestId('mode-tap').click()
  await page.getByTestId('answer-severity-moderate').click()

  await expect(page.getByTestId('tier-urgent')).toBeVisible()
})

test('navigation: switches to Prescription PWA workspace and back without losing triage state', async ({ page }) => {
  await boot(page, { supported: false, voice: false })
  await page.getByTestId('consent-no').click()
  await page.getByTestId('nav-prescription').click()
  await expect(page.getByTestId('prescription-workspace')).toBeVisible()
  await expect(page.getByTestId('rx-disclaimer')).toContainText('ఇది రోగ నిర్ధారణ కాదు')
  await page.getByTestId('nav-triage').click()
  await expect(page.getByTestId('patient-self')).toBeVisible()
})
