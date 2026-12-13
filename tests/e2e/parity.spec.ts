import { expect, test } from '@playwright/test'
import { boot, say, toDescribe } from './helpers'

test('home: offers exactly two things, both visible without scrolling', async ({ page }) => {
  await boot(page)
  for (const id of ['start-check', 'start-rx']) await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 })
  await page.getByTestId('start-rx').click()
  await expect(page.getByTestId('rx-camera-btn')).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('rx-upload-btn')).toBeInViewport({ ratio: 1 })
})

test('parity: completes triage purely by tapping', async ({ page }) => {
  await boot(page)
  await toDescribe(page)
  await page.getByTestId('icon-grid').getByRole('button', { name: /జ్వరం/ }).click()
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await page.getByTestId('answer-duration-today').click()
  await page.getByTestId('answer-severity-mild').click()
  await expect(page.getByTestId('tier-nonurgent')).toBeVisible()
  await expect(page.getByTestId('warning-signs')).toContainText('108')
  await expect(page.getByTestId('disclaimer')).toContainText('ఇది రోగ నిర్ధారణ కాదు')
})

test('parity: completes triage by voice after one mic tap', async ({ page }) => {
  await boot(page, {
    supported: true,
    voice: false,
    results: [{ final: 'పిల్లలకు' }, { final: 'రెండు రోజులుగా జ్వరం' }, { final: 'అవును' }, { final: 'లేదు' }, { final: 'లేదు' }, { final: 'మధ్యస్థం' }],
  })
  await page.getByTestId('start-check').click()
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('tier-urgent')).toBeVisible()
})

test('emergency: 108 is offered at once, and a misheard one can be undone', async ({ page }) => {
  await boot(page)
  await toDescribe(page)
  await say(page, 'నాకు ఛాతీలో నొప్పిగా ఉంది, ఊపిరి ఆడటం లేదు')
  await expect(page.getByTestId('tier-emergency').locator('a[href="tel:108"]')).toBeInViewport({ ratio: 1 })
  await page.getByTestId('misheard').click()
  await expect(page.getByTestId('transcript')).toBeVisible()
})

test('the symptom check stores nothing on the phone', async ({ page }) => {
  await boot(page)
  await toDescribe(page)
  await say(page, 'పాము కాటు వేసింది')
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }))
  expect(stored).not.toMatch(/snake|పాము|history|emergency/)
})

test('navigation: prescription and back', async ({ page }) => {
  await boot(page)
  await page.getByTestId('nav-prescription').click()
  await expect(page.getByTestId('prescription-workspace')).toBeVisible()
  await page.getByTestId('nav-symptom').click()
  await expect(page.getByTestId('start-check')).toBeVisible()
})
