import { expect, test, type Page } from '@playwright/test'

// Symptom-AI layer, with the AI server mocked. Real model calls are covered by `npm run eval`, not by e2e.

async function boot(page: Page) {
  await page.addInitScript(() => {
    ;(window as Window & { __SV_FAKE_SPEECH__?: unknown }).__SV_FAKE_SPEECH__ = { supported: false, voice: false }
  })
  await page.goto('/')
}

async function toDescribe(page: Page) {
  await page.getByTestId('consent-no').click()
  await page.getByTestId('patient-self').click()
}

interface AiMock {
  understand?: unknown | 'fail'
  explain?: string | 'fail'
  understandCalls?: string[]
}

async function mockAi(page: Page, mock: AiMock) {
  await page.route('**/ai/health', (r) => r.fulfill({ json: { ai: true, provider: 'gemini', model: 'mock' } }))
  await page.route('**/ai/understand', (r) => {
    mock.understandCalls?.push(String((r.request().postDataJSON() as { transcript?: string }).transcript))
    return mock.understand === 'fail' ? r.fulfill({ status: 502, json: { error: 'api_error' } }) : r.fulfill({ json: mock.understand ?? { symptoms: [] } })
  })
  await page.route('**/ai/explain', (r) =>
    mock.explain === 'fail' ? r.fulfill({ status: 502, json: { error: 'blocked' } }) : r.fulfill({ json: { text: mock.explain ?? '' } }),
  )
}

test('AI off: the header says "rules only" and nothing changes', async ({ page }) => {
  await boot(page)
  await expect(page.getByTestId('ai-status')).toHaveAttribute('data-ai', 'off')
  await toDescribe(page)
  await expect(page.getByTestId('ai-note')).toHaveCount(0)
})

test('AI on: an everyday description the word list misses reaches Emergency, with an AI explanation', async ({ page }) => {
  await mockAi(page, { understand: { symptoms: ['chest_pain'] }, explain: 'ఛాతీ మీద బరువు ప్రమాద సూచన కావచ్చు. వెంటనే 108కి కాల్ చేయండి.' })
  await boot(page)
  await expect(page.getByTestId('ai-status')).toHaveAttribute('data-ai', 'on')
  await expect(page.getByTestId('ai-status')).toContainText('Gemini')
  await toDescribe(page)
  await expect(page.getByTestId('ai-note')).toContainText('Google Gemini')
  await page.getByTestId('transcript').fill('ఛాతీ మీద ఏనుగు కూర్చున్నట్టు ఉంది')
  await page.getByTestId('submit-transcript').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
  await expect(page.getByTestId('explanation-text')).toContainText('108')
  await expect(page.getByTestId('explanation')).toContainText('స్థిర భద్రతా నియమాలే')
})

test('AI on: AI-understood symptoms are tagged on the confirm screen and can be removed', async ({ page }) => {
  await mockAi(page, { understand: { symptoms: ['fever', 'weakness'] }, explain: 'Rest and drink fluids. See a doctor if it gets worse.' })
  await boot(page)
  await toDescribe(page)
  await page.getByTestId('transcript').fill('జ్వరం, ఒంట్లో అసలు సత్తువ లేదు')
  await page.getByTestId('submit-transcript').click()
  await expect(page.getByTestId('ai-chip-weakness')).toBeVisible()
  await expect(page.getByTestId('ai-chip-fever')).toHaveCount(0)
  await page.getByRole('button', { name: /తీసివేయండి: నీరసం/ }).click()
  await expect(page.getByTestId('ai-chip-weakness')).toHaveCount(0)
})

test('AI on: an emergency the rules already know is not sent to the AI first', async ({ page }) => {
  const calls: string[] = []
  await mockAi(page, { understandCalls: calls, explain: 'Call 108 now.' })
  await boot(page)
  await toDescribe(page)
  await page.getByTestId('transcript').fill('పాము కాటు వేసింది')
  await page.getByTestId('submit-transcript').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
  expect(calls).toEqual([])
})

test('AI failure: the rules take over with a visible notice, and the explanation says it is unavailable', async ({ page }) => {
  await mockAi(page, { understand: 'fail', explain: 'fail' })
  await boot(page)
  await toDescribe(page)
  await page.getByTestId('transcript').fill('రెండు రోజులుగా దగ్గు')
  await page.getByTestId('submit-transcript').click()
  await expect(page.getByTestId('notice')).toContainText('AI అందుబాటులో లేదు')
  await expect(page.getByTestId('readback')).toContainText('దగ్గు')
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await page.getByTestId('answer-severity-mild').click()
  await expect(page.getByTestId('tier-nonurgent')).toBeVisible()
  await expect(page.getByTestId('explanation')).toContainText('AI వివరణ అందుబాటులో లేదు')
})

test('AI demo scenario reaches Emergency through the AI layer', async ({ page }) => {
  await mockAi(page, { understand: { symptoms: ['chest_pain'] }, explain: 'Call 108 now.' })
  await boot(page)
  await page.getByTestId('demo-cta').click()
  await page.getByTestId('demo-ai').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
})
