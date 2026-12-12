import { describe, expect, it } from 'vitest'
import { registerServiceWorker } from './registerSw'

describe('registerServiceWorker', () => {
  it('returns null cleanly in test/jsdom mode without throwing', async () => {
    await expect(registerServiceWorker()).resolves.toBeNull()
  })
})
