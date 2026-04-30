import '@testing-library/jest-dom'
import { configureAxe, toHaveNoViolations } from 'jest-axe'
import { server } from './mswServer.js'

expect.extend(toHaveNoViolations)

// default axe config used by all unit accessibility tests
export const axe = configureAxe({
  rules: {
    // skip color-contrast in jsdom — it can't compute CSS values
    'color-contrast': { enabled: false },
  },
})

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
