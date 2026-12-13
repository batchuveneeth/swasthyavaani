import { expect, test, type Page } from '@playwright/test'
import { boot, say, toDescribe } from './helpers'

// Triage AI with the backend mocked. Real model calls are covered by `npm run eval`, not by e2e.

interface AiMock {
  understand?: unknown | 'fail'
  assess?: { tier: string; message: string | null } | 'fail'
  calls?: string[]
}

async function mockAi(page: Page, mock: AiMock) {
  await page.route('**/api/triage/status', (r) => r.fulfill({ json: { enabled: true } }))
  await page.route('**/api/triage/understand', (r) => {
    mock.calls?.push('understand')
    return mock.understand === 'fail' ? r.fulfill({ status: 502, json: {} }) : r.fulfill({ json: mock.understand ?? { symptoms: [] } })
  })
  await page.route('**/api/triage/assess', (r) => {
    mock.calls?.push('assess')
    return mock.assess === 'fail' ? r.fulfill({ status: 502, json: {} }) : r.fulfill({ json: mock.assess ?? { tier: 'nonurgent', message: null } })
  })
}

async function bootWithAi(page: Page, mock: AiMock) {
  await mockAi(page, mock)
  const status = page.waitForResponse('**/api/triage/status')
  await boot(page)
  await status
  await toDescribe(page)
}

async function answerMildCough(page: Page) {
  await say(page, 'రెండు రోజులుగా దగ్గు')
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await page.getByTestId('answer-severity-mild').click()
}

test('AI on: its guidance is shown in the normal result', async ({ page }) => {
  await bootWithAi(page, { assess: { tier: 'nonurgent', message: 'గోరువెచ్చని నీళ్లు తాగుతూ విశ్రాంతి తీసుకోండి.' } })
  await answerMildCough(page)
  await expect(page.getByTestId('tier-nonurgent')).toContainText('గోరువెచ్చని నీళ్లు')
})

test('AI on: it can raise the pathway above the rules', async ({ page }) => {
  await bootWithAi(page, { assess: { tier: 'urgent', message: 'ఈరోజే దగ్గరలోని డాక్టర్‌ని కలవండి.' } })
  await answerMildCough(page)
  await expect(page.getByTestId('tier-urgent')).toContainText('ఈరోజే')
})

test('AI on: it can never lower the pathway below the rules', async ({ page }) => {
  await bootWithAi(page, { assess: { tier: 'nonurgent', message: 'ఇంట్లో విశ్రాంతి తీసుకోండి.' } })
  await say(page, 'నాలుగు రోజులుగా జ్వరం')
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await page.getByTestId('answer-severity-severe').click()
  await expect(page.getByTestId('tier-urgent')).toBeVisible()
  await expect(page.getByTestId('tier-urgent')).not.toContainText('ఇంట్లో విశ్రాంతి')
})

test('AI on: it understands an emergency the word list misses', async ({ page }) => {
  await bootWithAi(page, { understand: { symptoms: ['chest_pain'] } })
  await say(page, 'ఛాతీ మీద ఏనుగు కూర్చున్నట్టు ఉంది')
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
})

test('an emergency the rules recognise never waits for the AI', async ({ page }) => {
  const calls: string[] = []
  await bootWithAi(page, { calls })
  await say(page, 'పాము కాటు వేసింది')
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
  expect(calls).toEqual([])
})

test('AI failing and AI off give the same rules result on the same screen', async ({ page }) => {
  await bootWithAi(page, { understand: 'fail', assess: 'fail' })
  await answerMildCough(page)
  const failed = await page.getByTestId('tier-nonurgent').innerText()
  await expect(page.getByTestId('notice')).toHaveCount(0)

  await page.unrouteAll()
  await page.route('**/api/triage/status', (r) => r.fulfill({ json: { enabled: false } }))
  await page.goto('/')
  await toDescribe(page)
  await answerMildCough(page)
  expect(await page.getByTestId('tier-nonurgent').innerText()).toBe(failed)
})
