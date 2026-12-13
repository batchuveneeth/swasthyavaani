import { expect, test, type Page } from '@playwright/test'
import { boot, openSampleRx, toDescribe } from './helpers'

async function saveSample(page: Page) {
  await openSampleRx(page)
  await page.getByTestId('med-0-name-confirm').click()
  await page.getByTestId('rx-confirm-all').click()
  await expect(page.getByTestId('rx-confirmed-screen')).toBeVisible()
}

const png = { name: 'rx.png', mimeType: 'image/png', buffer: Buffer.from('x') }
const mockPreprocess = (page: Page) =>
  page.route('**/api/prescriptions/preprocess', (r) =>
    r.fulfill({ json: { pages: [{ page_index: 0, quality_score: 0.9, retake_reasons: [], width: 8, height: 8, preview_data_url: '' }] } }),
  )

test('camera: Back closes it, Back again leaves the prescription tab', async ({ page }) => {
  await page.addInitScript(() => {
    const stream = () => Promise.resolve(document.createElement('canvas').captureStream())
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: stream }, configurable: true })
  })
  await boot(page)
  await page.getByTestId('start-rx').click()
  await page.getByTestId('rx-camera-btn').click()
  await expect(page.getByTestId('rx-capture-photo')).toBeVisible()
  await page.getByTestId('back').click()
  await expect(page.getByTestId('rx-camera-btn')).toBeVisible()
  // The phone's own Back button does the same
  await page.getByTestId('rx-camera-btn').click()
  await expect(page.getByTestId('rx-capture-photo')).toBeVisible()
  await page.goBack()
  await expect(page.getByTestId('rx-camera-btn')).toBeVisible()
  await page.goBack()
  await expect(page.getByTestId('start-check')).toBeVisible()
})

test('photo chosen: Back returns to the first step', async ({ page }) => {
  await mockPreprocess(page)
  await boot(page)
  await page.getByTestId('start-rx').click()
  await page.getByTestId('rx-file-input').setInputFiles(png)
  await expect(page.getByTestId('rx-extract-btn')).toBeEnabled()
  await page.getByTestId('back').click()
  await expect(page.getByTestId('rx-camera-btn')).toBeVisible()
})

test('symptoms: the phone Back button goes one screen back', async ({ page }) => {
  await boot(page)
  await toDescribe(page)
  await page.goBack()
  await expect(page.getByTestId('patient-self')).toBeVisible()
  await page.goBack()
  await expect(page.getByTestId('start-check')).toBeVisible()
})

test('consent: no photo can be added until the user agrees, and it is remembered', async ({ page }) => {
  await boot(page, undefined, false)
  await page.getByTestId('start-rx').click()
  await expect(page.getByTestId('rx-camera-btn')).toBeDisabled()
  await expect(page.getByTestId('rx-upload-btn')).toBeDisabled()
  await page.getByTestId('rx-consent-store').check()
  await expect(page.getByTestId('rx-camera-btn')).toBeEnabled()
  await page.reload()
  await expect(page.getByTestId('rx-consent-store')).toBeChecked()
})

test('consent can be given by voice', async ({ page }) => {
  await boot(page, { supported: true, voice: true, results: [{ final: 'అవును' }] }, false)
  await page.getByTestId('start-rx').click()
  await expect(page.getByTestId('rx-camera-btn')).toBeEnabled()
})

test('library: a saved prescription survives a reload, opens, and can be deleted', async ({ page }) => {
  await page.route('**/api/prescriptions', (r) => r.fulfill({ json: { prescriptions: [] } }))
  await boot(page)
  await saveSample(page)
  await page.goto('/')
  await page.getByTestId('start-rx').click()
  await page.getByTestId('subtab-library').click()
  await expect(page.getByTestId('lib-item-0')).toContainText('Paracetamol')
  await page.getByTestId('lib-open-0').click()
  await expect(page.getByTestId('rx-confirmed-screen')).toBeVisible()
  await page.getByTestId('back').click()
  await page.getByTestId('lib-delete-0').click()
  await page.getByTestId('lib-delete-yes').click()
  await expect(page.getByTestId('lib-item-0')).toHaveCount(0)
})

test('library: when the server cannot delete, the prescription stays and the user is told', async ({ page }) => {
  const med = { id: 'm', name: 'Dolo', strength: '650mg', form: 'Tab', dose: '1 Tab', frequency: '1-0-1', parsed_schedule: { kind: 'slots', morning: 1, afternoon: 0, night: 1, bedtime: 0 }, food_timing: 'after_food', duration_days: '3', confirmed: true }
  await page.route('**/api/prescriptions', (r) => r.fulfill({ json: { prescriptions: [{ id: 'rx_1', doctor: 'Dr. A', clinic: '', date: '', status: 'active', medicines: [med] }] } }))
  await page.route('**/api/prescriptions/rx_1', (r) => r.fulfill({ status: 500, json: {} }))
  await boot(page)
  await page.getByTestId('start-rx').click()
  await page.getByTestId('subtab-library').click()
  await page.getByTestId('lib-delete-0').click()
  await page.getByTestId('lib-delete-yes').click()
  await expect(page.getByTestId('rx-delete-error')).toBeVisible()
  await expect(page.getByTestId('lib-item-0')).toContainText('Dolo')
})

test('questions: timing is answered offline; others go to Gemini only after a yes', async ({ page }) => {
  const sent: string[] = []
  await page.route('**/api/prescriptions/ask', (r) => {
    sent.push(r.request().postData() ?? '')
    return r.fulfill({ json: { kind: 'answer', answer: 'కొందరికి కడుపులో ఇబ్బంది రావచ్చు.' } })
  })
  await boot(page)
  await saveSample(page)
  await page.getByTestId('rx-go-ask').click()
  await page.getByTestId('rxAskWhen').click()
  await expect(page.getByTestId('rx-answer-0')).toContainText('Paracetamol')
  expect(sent).toHaveLength(0)

  await page.getByTestId('rx-ask-input').fill('సైడ్ ఎఫెక్ట్స్ ఏమిటి?')
  await page.getByTestId('rx-ask-send').click()
  await expect(page.getByTestId('rx-ask-consent')).toBeVisible()
  expect(sent).toHaveLength(0)
  await page.getByTestId('rx-ask-allow').click()
  await expect(page.getByTestId('rx-answer-1')).toContainText('కడుపులో ఇబ్బంది')
  expect(sent).toHaveLength(1)
  expect(sent[0]).not.toMatch(/Ramesh|Sita|doctor|patient/)

  await page.getByTestId('rx-ask-input').fill('నాకు ఊపిరి ఆడటం లేదు')
  await page.getByTestId('rx-ask-send').click()
  await expect(page.getByTestId('rx-answer-2')).toHaveAttribute('data-kind', 'emergency')
  expect(sent).toHaveLength(1)
})

test('questions: asked and answered by voice', async ({ page }) => {
  await boot(page, { supported: true, voice: true, results: [{ final: 'అవును' }, { final: 'అవును' }, { final: 'ప్రశ్న' }, { final: 'ఎప్పుడు వేసుకోవాలి' }] })
  await openSampleRx(page)
  await expect(page.getByTestId('rx-answer-0')).toContainText('Paracetamol')
})

test('questions: when Gemini is down the user is told to ask the doctor', async ({ page }) => {
  await page.route('**/api/prescriptions/ask', (r) => r.fulfill({ status: 502, json: {} }))
  await boot(page)
  await saveSample(page)
  await page.getByTestId('rx-go-ask').click()
  await page.getByTestId('rx-ask-input').fill('సైడ్ ఎఫెక్ట్స్ ఏమిటి?')
  await page.getByTestId('rx-ask-send').click()
  await page.getByTestId('rx-ask-allow').click()
  await expect(page.getByTestId('rx-answer-0')).toContainText('డాక్టర్')
})

test('prescription: when sound is blocked the screen says so', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('swasthyavaani.rx_consent.v2', 'test'))
  await page.addInitScript(() => {
    ;(window as Window & { __SV_FAKE_SPEECH__?: unknown }).__SV_FAKE_SPEECH__ = { supported: true, voice: true, blockSpeech: true }
  })
  await page.goto('/prescriptions')
  await expect(page.getByTestId('rx-voice-message')).toContainText('ధ్వని రాలేదు')
})

test('saved prescription: says what each medicine is for and reads the written problem, never guesses one', async ({ page }) => {
  await boot(page)
  await saveSample(page)
  await expect(page.getByTestId('med-use-0')).toContainText('జ్వరం')
  await expect(page.getByTestId('med-use-1')).toContainText('ఎసిడిటీ')
  await expect(page.getByTestId('rx-summary')).toContainText(/డాక్టర్/)
})

test('questions: asked directly on an opened prescription are answered, not refused', async ({ page }) => {
  await boot(page, { supported: true, voice: true, results: [{ final: 'అవును' }, { final: 'అవును' }, { final: 'ఈ మందులు ఎప్పుడు వేసుకోవాలి' }] })
  await openSampleRx(page)
  await expect(page.getByTestId('rx-answer-0')).toContainText('Paracetamol')
})

test('upload by voice: one touch anywhere opens the photo picker', async ({ page }) => {
  await mockPreprocess(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { value: { isActive: false, hasBeenActive: true } }))
  await boot(page, { supported: true, voice: true, results: [{ final: 'అప్‌లోడ్' }] })
  await page.getByTestId('start-rx').click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByTestId('rx-pick-overlay').click()
  await (await chooser).setFiles(png)
  await expect(page.getByTestId('rx-extract-btn')).toBeEnabled()
  await expect(page.getByTestId('rx-pick-overlay')).toHaveCount(0)
})
