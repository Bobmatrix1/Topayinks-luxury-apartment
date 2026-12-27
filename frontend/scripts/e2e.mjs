import { chromium } from 'playwright-core'

const BASE = process.env.QA_BASE || 'http://127.0.0.1:5174'
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

const step = async (name, fn) => {
  try { await fn(); console.log('PASS', name) }
  catch (e) { console.log('FAIL', name, '->', e.message); throw e }
}

const email = `e2e.${Date.now()}@example.com`

await step('Home loads with official headline and rates', async () => {
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: /Your Comfort\. Your Space\. Your Stay\./ }).waitFor()
  await page.getByText('₦170,000').first().waitFor()
  await page.getByText('₦120,000').first().waitFor()
})

await step('Search availability navigates to filtered apartments', async () => {
  await page.getByRole('button', { name: /Search Availability/ }).click()
  await page.waitForURL(/\/apartments\?/)
  await page.getByRole('heading', { name: 'Find your space.' }).waitFor()
})

await step('Register a guest account', async () => {
  await page.goto(`${BASE}/auth?mode=register`, { waitUntil: 'networkidle' })
  await page.getByPlaceholder('Adaeze Okonkwo').fill('E2E Guest')
  await page.getByPlaceholder('+234 801 234 5678').fill('+2348012345678')
  await page.getByPlaceholder('you@example.com').fill(email)
  await page.getByPlaceholder('At least 8 characters').fill('StrongPass#2026')
  await page.locator('form').getByRole('button', { name: 'Create Account' }).click()
  await page.waitForURL(/\/dashboard/)
})

await step('Guest cannot open admin console', async () => {
  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' })
  await page.waitForURL(/\/dashboard/)
})

await step('Reserve an apartment and complete sandbox payment', async () => {
  const start = new Date(Date.now() + (180 + Math.floor(Math.random() * 120)) * 86400000)
  const end = new Date(start.getTime() + 2 * 86400000)
  const ci = start.toISOString().slice(0, 10)
  const co = end.toISOString().slice(0, 10)
  await page.goto(`${BASE}/apartments/paris?check_in=${ci}&check_out=${co}&guests=2`, { waitUntil: 'networkidle' })
  await page.locator('#reserve-panel').getByRole('button', { name: /Reserve Now/ }).click()
  await page.waitForURL(/\/checkout\/TPY-/)
  await page.getByRole('button', { name: /Pay ₦.* & Confirm/ }).click()
  await page.waitForURL(/\/payment\/sandbox/)
  await page.getByRole('button', { name: /Simulate Success/ }).click()
  await page.waitForURL(/\/payment\/callback/)
  await page.getByText('Your stay is confirmed.').waitFor({ timeout: 20000 })
})

await step('Dashboard shows confirmed booking and receipt', async () => {
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  await page.getByText('Paris').first().waitFor()
  await page.getByRole('button', { name: /Details/ }).first().click()
  await page.getByRole('button', { name: /Download Receipt/ }).click()
})

await step('Admin console shows booking and processes check-in', async () => {
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const admin = await adminCtx.newPage()
  admin.on('pageerror', (e) => errors.push(e.message))
  await admin.goto(`${BASE}/auth`, { waitUntil: 'networkidle' })
  await admin.getByPlaceholder('you@example.com').fill('admin@topayinks.com')
  await admin.getByPlaceholder('At least 8 characters').fill('ChangeMeAdmin#2026')
  await admin.locator('form').getByRole('button', { name: 'Sign In' }).click()
  await admin.waitForURL(/\/admin/)
  await admin.getByText('Total Reservations').waitFor()
  await admin.goto(`${BASE}/admin?tab=bookings`, { waitUntil: 'networkidle' })
  await admin.getByPlaceholder('TPY-… or email').fill(email)
  await admin.getByRole('button', { name: 'Manage' }).first().click()
  await admin.getByRole('button', { name: /Check In/ }).click()
  await admin.getByText('checked_in').first().waitFor({ timeout: 10000 })
  await adminCtx.close()
})

await step('Contact form submits successfully', async () => {
  await page.goto(`${BASE}/contact`, { waitUntil: 'networkidle' })
  await page.getByPlaceholder('Your full name').fill('E2E Guest')
  await page.getByPlaceholder('you@example.com').fill(email)
  await page.getByPlaceholder('How can we help?').fill('Airport pickup')
  await page.getByPlaceholder('Tell us about your enquiry…').fill('Do you arrange airport transfers?')
  await page.getByRole('button', { name: /Send Inquiry/ }).click()
  await page.getByText(/Thank you/).waitFor()
})

if (errors.length) {
  console.log('PAGE ERRORS:', errors)
  process.exitCode = 1
} else {
  console.log('ALL E2E CHECKS PASSED · 0 browser errors')
}
await browser.close()
