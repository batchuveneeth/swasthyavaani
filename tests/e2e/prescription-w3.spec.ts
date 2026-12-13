import { expect, test } from '@playwright/test'
import { boot, openSampleRx } from './helpers'

test('review: cannot finish until the doubtful field is checked, then reads aloud', async ({ page }) => {
  await boot(page, { supported: true, voice: true })
  await openSampleRx(page)

  await expect(page.getByTestId('rx-review-screen')).toBeVisible()
  await expect(page.getByTestId('rx-cropped-line')).toBeVisible()
  await expect(page.getByTestId('rx-flagged-count')).toContainText('1')
  await expect(page.getByTestId('rx-confirm-all')).toBeDisabled()

  await page.getByTestId('med-0-name-confirm').click()
  await expect(page.getByTestId('rx-flagged-count')).toContainText('0')
  await page.getByTestId('rx-confirm-all').click()

  await expect(page.getByTestId('med-sentence-0')).toContainText('Paracetamol 650mg')
  await expect(page.getByTestId('rx-confirmed-disclaimer')).toContainText('ఇది రోగ నిర్ధారణ కాదు')
  await page.getByTestId('read-med-0').click()
  await expect(page.getByTestId('rx-read-all')).toBeEnabled()
})

test('review: a doubtful field can be corrected by typing', async ({ page }) => {
  await boot(page)
  await openSampleRx(page)
  await page.getByTestId('med-0-name-input').fill('Dolo')
  await page.getByTestId('rx-confirm-all').click()
  await expect(page.getByTestId('rx-confirmed-screen')).toBeVisible()
  // No Telugu voice: reading aloud is off and the screen says why
  await expect(page.getByTestId('voice-missing')).toBeVisible()
  await expect(page.getByTestId('rx-read-all')).toBeDisabled()
})

test('review: a doubtful field can be confirmed by voice', async ({ page }) => {
  await boot(page, { supported: true, voice: true, results: [{ final: 'confirm' }] })
  await openSampleRx(page)
  await expect(page.getByTestId('rx-confirm-all')).toBeDisabled()
  await page.getByTestId('rx-review-voice-cmd').click()
  await expect(page.getByTestId('rx-confirm-all')).toBeEnabled()
})

test('capture: the photo is read locally unless the user ticks the Gemini box', async ({ page }) => {
  const bodies: string[] = []
  await page.route('**/api/prescriptions/preprocess', (r) =>
    r.fulfill({ json: { pages: [{ page_index: 0, quality_score: 0.4, retake_reasons: ['blurry'], width: 8, height: 8, preview_data_url: '' }] } }),
  )
  await page.route('**/api/prescriptions/extract', (r) => {
    bodies.push(r.request().postDataBuffer()?.toString('latin1') ?? '')
    return r.fulfill({ status: 500, json: {} })
  })
  await boot(page)
  await page.getByTestId('start-rx').click()
  await page.getByTestId('rx-file-input').setInputFiles({ name: 'rx.png', mimeType: 'image/png', buffer: Buffer.from('x') })
  await expect(page.getByTestId('retake-reasons')).toBeVisible()
  await expect(page.getByTestId('rx-consent-cloud')).not.toBeChecked()
  await page.getByTestId('rx-extract-btn').click()
  await expect(page.getByTestId('rx-error')).toBeVisible()
  await page.getByTestId('rx-consent-cloud').check()
  await page.getByTestId('rx-extract-btn').click()
  await expect.poll(() => bodies.length).toBe(2)
  expect(bodies[0]).toContain('local_only')
  expect(bodies[1]).not.toContain('local_only')
})

test('review: correcting how often also corrects what is read aloud and the reminders', async ({ page }) => {
  await boot(page)
  await openSampleRx(page)
  await expect(page.getByTestId('review-sentence-1')).toContainText('ఉదయం')
  await page.getByTestId('med-1-edit').click()
  await page.getByTestId('med-1-frequency-input').fill('0-0-1')
  await expect(page.getByTestId('review-sentence-1')).toContainText('రాత్రి')
  await expect(page.getByTestId('review-sentence-1')).not.toContainText('ఉదయం')
  await page.getByTestId('med-0-name-confirm').click()
  await page.getByTestId('rx-confirm-all').click()
  await expect(page.getByTestId('med-sentence-1')).toContainText('రాత్రి')
  await page.getByTestId('rx-go-reminders').click()
  await expect(page.getByTestId('live-reminder-card')).not.toContainText('Pantoprazole')
})
