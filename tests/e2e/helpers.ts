import type { Page } from '@playwright/test'

export type FakeResult = { final: string; confidence?: number } | { error: string } | { silence: true }

export async function boot(page: Page, fake: { supported: boolean; voice: boolean; results?: FakeResult[] } = { supported: false, voice: false }, consent = true) {
  await page.addInitScript((cfg) => {
    ;(window as Window & { __SV_FAKE_SPEECH__?: unknown }).__SV_FAKE_SPEECH__ = cfg
  }, fake)
  if (consent) await page.addInitScript(() => localStorage.setItem('swasthyavaani.rx_consent.v1', 'test'))
  await page.goto('/')
}

export async function toDescribe(page: Page, patient = 'self') {
  await page.getByTestId('start-check').click()
  await page.getByTestId(`patient-${patient}`).click()
}

export async function say(page: Page, text: string) {
  await page.getByTestId('transcript').fill(text)
  await page.getByTestId('submit-transcript').click()
}

/** The sample prescription, offline, from the Demo panel. */
export async function openSampleRx(page: Page) {
  await page.getByTestId('demo-cta').click()
  await page.getByTestId('demo-rx-story').click()
}
