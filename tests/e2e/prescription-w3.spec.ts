import { expect, test, type Page } from '@playwright/test'

type FakeResult = { final: string; confidence?: number } | { error: string } | { silence: true }
interface FakeConfig {
  supported: boolean
  voice: boolean
  results?: FakeResult[]
}

async function bootRx(page: Page, fake: FakeConfig) {
  await page.addInitScript((cfg) => {
    ;(window as Window & { __SV_FAKE_SPEECH__?: unknown }).__SV_FAKE_SPEECH__ = cfg
  }, fake)
  await page.goto('/')
  await page.getByTestId('nav-prescription').click()
}

test('W3 review parity (tap): blocks Confirm all until flagged field is confirmed, then reads aloud', async ({ page }) => {
  await bootRx(page, { supported: true, voice: true })
  await expect(page.getByTestId('rx-handwriting-warning')).toBeVisible()
  await page.getByTestId('rx-load-demo').click()

  await expect(page.getByTestId('rx-review-screen')).toBeVisible()
  await expect(page.getByTestId('rx-cropped-line')).toBeVisible()
  await expect(page.getByTestId('rx-flagged-count')).toContainText('1')
  await expect(page.getByTestId('rx-confirm-all')).toBeDisabled()

  await page.getByTestId('med-0-name-confirm').click()
  await expect(page.getByTestId('rx-flagged-count')).toContainText('0')
  await expect(page.getByTestId('rx-confirm-all')).toBeEnabled()

  await page.getByTestId('rx-confirm-all').click()
  await expect(page.getByTestId('rx-confirmed-screen')).toBeVisible()
  await expect(page.getByTestId('med-sentence-0')).toContainText('Paracetamol 650mg')
  await expect(page.getByTestId('rx-confirmed-disclaimer')).toContainText('ఇది రోగ నిర్ధారణ కాదు')

  await page.getByTestId('rx-slower').click()
  await page.getByTestId('read-med-0').click()
})

test('W3 review parity (text): confirms flagged field via text command', async ({ page }) => {
  await bootRx(page, { supported: false, voice: false })
  await page.getByTestId('rx-load-demo').click()
  await expect(page.getByTestId('rx-confirm-all')).toBeDisabled()

  await page.getByTestId('rx-review-text-cmd').fill('సరే')
  await page.getByTestId('rx-review-text-submit').click()
  await expect(page.getByTestId('rx-confirm-all')).toBeEnabled()
  await page.getByTestId('rx-confirm-all').click()

  await expect(page.getByTestId('rx-confirmed-screen')).toBeVisible()
  // Strict Telugu voice check: with voice=false, read-aloud button stays disabled and voiceMissing is shown
  await expect(page.getByTestId('voice-missing')).toBeVisible()
  await expect(page.getByTestId('rx-read-all')).toBeDisabled()
})

test('W3 review parity (voice): resolves flagged field via voice command', async ({ page }) => {
  await bootRx(page, {
    supported: true,
    voice: true,
    results: [{ final: 'confirm' }],
  })
  await page.getByTestId('rx-load-demo').click()
  await expect(page.getByTestId('rx-confirm-all')).toBeDisabled()

  await page.getByTestId('rx-review-voice-cmd').click()
  await expect(page.getByTestId('rx-confirm-all')).toBeEnabled()
})
