import { config } from 'dotenv'

export default async function globalSetup() {
  config({ path: '.env.local' })
  process.env.TEST_ENV = 'e2e'
  console.log('Playwright global setup complete')
}
