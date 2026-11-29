import { expect, test, type Page } from '@playwright/test'

type FakeResult = { final: string; confidence?: number } | { error: string } | { silence: true }
interface FakeConfig {
  supported: boolean
  voice: boolean
  blockSpeech?: boolean
  results?: FakeResult[]
}

/** Load the app with the scripted speech adapter (real speech can't be automated). */
async function boot(page: Page, fake: FakeConfig = { supported: false, voice: false }) {
  await page.addInitScript((cfg) => {
    ;(window as Window & { __SV_FAKE_SPEECH__?: unknown }).__SV_FAKE_SPEECH__ = cfg
  }, fake)
  await page.goto('/')
}

async function toDescribe(page: Page, patient = 'self') {
  await page.getByTestId('consent-no').click()
  await page.getByTestId(`patient-${patient}`).click()
}

test('shows the prototype banner, a 108 link and the Telugu greeting', async ({ page }) => {
  await boot(page)
  await expect(page.getByRole('note')).toContainText('ప్రోటోటైప్ – వైద్య సలహా కాదు')
  await expect(page.getByRole('note')).toContainText('SIMULATED')
  await expect(page.locator('a[href="tel:108"]').first()).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toContainText('నమస్కారం')
})

test('the welcome screen explains the value and offers a prominent demo entry', async ({ page }) => {
  await boot(page)
  await expect(page.getByTestId('demo-cta')).toBeVisible()
  await expect(page.getByText('ఒక స్పష్టమైన తదుపరి అడుగు')).toBeVisible()
  await page.getByTestId('demo-cta').click()
  await expect(page.getByTestId('demo-emergency')).toBeVisible()
})

test('tap-and-type journey: child with fever for two days → Urgent with reasons', async ({ page }) => {
  await boot(page)
  await toDescribe(page, 'child')
  await page.getByTestId('transcript').fill('రెండు రోజులుగా జ్వరం')
  await page.getByTestId('submit-transcript').click()
  await expect(page.getByTestId('readback')).toContainText('జ్వరం, 2–3 రోజులు')
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await page.getByTestId('answer-severity-moderate').click()
  await expect(page.getByTestId('tier-urgent')).toBeVisible()
  await expect(page.getByTestId('disclaimer')).toHaveText('ఇది రోగ నిర్ధారణ కాదు.')
  await page.getByTestId('why').locator('summary').click()
  await expect(page.getByTestId('why')).toContainText('పిల్లలకు లేదా గర్భిణీకి జ్వరం')
  await expect(page.getByTestId('summary')).toContainText('పిల్లలకు')
  await expect(page.getByText('నమూనా PHC – ఎ (కల్పితం)')).toBeVisible()
  await expect(page.getByText('వెళ్లే ముందు ఇవి సిద్ధంగా ఉంచండి')).toBeVisible()
})

test('demo mode in English reaches every pathway, including the negation check', async ({ page }) => {
  await boot(page)
  await page.getByRole('button', { name: 'Switch to English' }).click()

  await page.getByRole('button', { name: /Demo/ }).click()
  await page.getByTestId('demo-emergency').click()
  await expect(page.getByTestId('tier-emergency')).toContainText('Emergency')
  await expect(page.getByRole('link', { name: 'Call 108' }).last()).toBeVisible()
  await page.getByTestId('restart').click()

  await page.getByRole('button', { name: /Demo/ }).click()
  await page.getByTestId('demo-blood').click()
  await expect(page.getByTestId('tier-emergency')).toContainText('Emergency')
  await page.getByTestId('why').locator('summary').click()
  await expect(page.getByTestId('why')).toContainText('Blood in vomit')
  await expect(page.getByRole('link', { name: 'Call 108' }).last()).toBeVisible()
  await page.getByTestId('restart').click()

  await page.getByRole('button', { name: /Demo/ }).click()
  await page.getByTestId('demo-negation').click()
  await expect(page.getByTestId('readback')).toContainText('Fever')
  await expect(page.getByTestId('readback')).not.toContainText('Chest')
  await expect(page.getByTestId('negated')).toContainText('Chest pain')
  await page.getByTestId('confirm-yes').click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Is it hard to breathe?')
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await page.getByTestId('answer-duration-today').click()
  await page.getByTestId('answer-severity-mild').click()
  await expect(page.getByTestId('tier-nonurgent')).toBeVisible()
  await page.getByTestId('restart').click()

  await page.getByRole('button', { name: /Demo/ }).click()
  await page.getByTestId('demo-urgent').click()
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await page.getByTestId('answer-severity-moderate').click()
  await expect(page.getByTestId('tier-urgent')).toContainText('See a doctor soon')
  await page.getByTestId('restart').click()

  await page.getByRole('button', { name: /Demo/ }).click()
  await page.getByTestId('demo-nonurgent').click()
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await expect(page.getByTestId('tier-nonurgent')).toContainText('Not an emergency')
})

test('"don\'t know" on the chest question is treated as an emergency', async ({ page }) => {
  await boot(page)
  await toDescribe(page)
  await page.getByTestId('transcript').fill('దగ్గు')
  await page.getByTestId('submit-transcript').click()
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-unknown').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
})

test('a browser without speech recognition explains it and offers the icon grid', async ({ page }) => {
  await boot(page, { supported: false, voice: false })
  await toDescribe(page)
  await expect(page.getByTestId('notice')).toContainText('మాట గుర్తింపు లేదు')
  await expect(page.getByTestId('mic')).toHaveCount(0)
  await page.getByTestId('icon-grid').getByRole('button', { name: /దగ్గు/ }).click()
  await expect(page.getByTestId('readback')).toContainText('దగ్గు')
})

test('full voice journey with scripted recognition (Telugu + "don\'t know")', async ({ page }) => {
  await boot(page, {
    supported: true,
    voice: false,
    results: [
      { final: 'అవును' },
      { final: 'మా అమ్మకి' },
      { final: 'నాలుగు రోజులుగా జ్వరం' },
      { final: 'అవును' },
      { final: 'లేదు' },
      { final: 'లేదు' },
      { final: 'తెలియదు' },
    ],
  })
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('tier-urgent')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('summary')).toContainText('పెద్దవారికి')
  await expect(page.getByTestId('summary')).toContainText('3 రోజులకు పైగా')
})

test('two silences in a row stop listening and show tap options', async ({ page }) => {
  await boot(page, { supported: true, voice: false, results: [{ silence: true }, { silence: true }] })
  await toDescribe(page)
  await expect(page.getByTestId('icon-grid')).toHaveCount(0)
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('icon-grid')).toBeVisible()
  // After the second silence the app no longer claims to be listening
  await expect(page.getByTestId('notice')).toContainText('తెరపై ఉన్న బటన్ నొక్కండి')
})

test('noisy or failed recognition asks to repeat and offers a retry button', async ({ page }) => {
  await boot(page, { supported: true, voice: false, results: [{ error: 'no-match' }, { final: 'దగ్గు' }] })
  await toDescribe(page)
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('notice')).toContainText('శబ్దం ఎక్కువగా ఉంది')
  await page.getByTestId('retry-listen').click()
  await expect(page.getByTestId('readback')).toContainText('దగ్గు')
})

test('a network error keeps the mic available for another try', async ({ page }) => {
  await boot(page, { supported: true, voice: false, results: [{ error: 'network' }, { final: 'దగ్గు' }] })
  await toDescribe(page)
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('notice')).toContainText('ఇంటర్నెట్ లేదు')
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('readback')).toContainText('దగ్గు')
})

test('"bleeding won\'t stop" is an emergency, not dropped by "లేదు"', async ({ page }) => {
  await boot(page)
  await toDescribe(page)
  await page.getByTestId('transcript').fill('దెబ్బ తగిలింది, రక్తస్రావం ఆగడం లేదు')
  await page.getByTestId('submit-transcript').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
})

test('spoken "can\'t breathe" answer to the breathing question is a YES', async ({ page }) => {
  await boot(page, {
    supported: true,
    voice: false,
    results: [{ final: 'వద్దు' }, { final: 'నాకు' }, { final: 'దగ్గు' }, { final: 'అవును' }, { final: 'ఊపిరి ఆడటం లేదు' }],
  })
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible({ timeout: 15_000 })
})

test('thoughts of self-harm show 108 and Tele-MANAS 14416', async ({ page }) => {
  await boot(page)
  await toDescribe(page)
  await page.getByTestId('transcript').fill('చనిపోవాలని ఉంది')
  await page.getByTestId('submit-transcript').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
  await expect(page.getByTestId('tele-manas')).toHaveAttribute('href', 'tel:14416')
})

test('when the browser blocks audio, a "Listen" button appears', async ({ page }) => {
  await boot(page, { supported: true, voice: true, blockSpeech: true } as FakeConfig)
  await expect(page.getByTestId('audio-blocked')).toBeVisible()
})

test('an emergency heard by mistake can be corrected', async ({ page }) => {
  await boot(page)
  await toDescribe(page)
  await page.getByTestId('transcript').fill('ఛాతీ నొప్పి')
  await page.getByTestId('submit-transcript').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
  await page.getByRole('button', { name: 'నేను అలా చెప్పలేదు' }).click()
  await expect(page.getByTestId('transcript')).toBeVisible()
})

test('with consent a session is saved; "Delete my data" removes it', async ({ page }) => {
  await boot(page)
  await page.getByTestId('consent-yes').click()
  await page.getByRole('button', { name: /డెమో/ }).click()
  await page.getByTestId('demo-nonurgent').click()
  await page.getByTestId('confirm-yes').click()
  await page.getByTestId('answer-breathing-no').click()
  await page.getByTestId('answer-chestOrDizzy-no').click()
  await expect(page.getByTestId('tier-nonurgent')).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('swasthyavaani.history.v1') ?? '[]') as unknown[])
  expect(saved).toHaveLength(1)
  expect(JSON.stringify(saved)).not.toContain('జలుబు') // raw transcript is not stored
  await page.getByTestId('delete-data').click()
  await expect(page.getByTestId('notice')).toContainText('మీ వివరాలు తొలగించాం')
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('swasthyavaani.')))
  expect(keys).toEqual([])
})

test('without consent nothing is stored', async ({ page }) => {
  await boot(page)
  await page.getByTestId('consent-no').click()
  await page.getByRole('button', { name: /డెమో/ }).click()
  await page.getByTestId('demo-emergency').click()
  await expect(page.getByTestId('tier-emergency')).toBeVisible()
  const keys = await page.evaluate(() => Object.keys(localStorage))
  expect(keys).toEqual([])
})

test('the app makes no requests to other origins', async ({ page, baseURL }) => {
  const external: string[] = []
  page.on('request', (req) => {
    if (!req.url().startsWith(baseURL ?? 'http://localhost')) external.push(req.url())
  })
  await boot(page)
  await page.getByRole('button', { name: /డెమో/ }).click()
  await page.getByTestId('demo-urgent').click()
  await page.getByTestId('confirm-yes').click()
  await expect(page.getByTestId('answer-breathing-no')).toBeVisible()
  expect(external).toEqual([])
})
