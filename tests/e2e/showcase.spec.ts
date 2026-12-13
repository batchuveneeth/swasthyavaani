import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1440, height: 790 }, isMobile: false, hasTouch: false })

test('laptop: the working app runs inside the phone', async ({ page }) => {
  await page.goto('/')
  const app = page.frameLocator('[data-testid="phone-app"]')
  await app.getByTestId('start-check').click()
  await expect(app.getByTestId('patient-self')).toBeVisible()
  await expect(app.getByTestId('phone-app')).toHaveCount(0) // no phone inside the phone
  await expect(app.getByTestId('nav-prescription')).toBeVisible() // phone layout, not the desktop one
})
