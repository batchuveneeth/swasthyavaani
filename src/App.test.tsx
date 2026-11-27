import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('renders the app name and the prototype banner', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('స్వాస్థ్యవాణి')
    expect(screen.getByText(/వైద్య సలహా కాదు/)).toBeTruthy()
  })
})
