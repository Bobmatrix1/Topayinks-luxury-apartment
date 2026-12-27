import { chromium } from 'playwright-core'
import path from 'node:path'

const BASE = process.env.QA_BASE || 'http://127.0.0.1:5174'
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
const errors = []
let nativeDialogs = 0
page.on('pageerror', (e) => errors.push(e.message))
page.on('dialog', (d) => { nativeDialogs++; void d.dismiss() })

const step = async (name, fn) => {
  try { await fn(); console.log('PASS', name) }
  catch (e) { console.log('FAIL', name, '->', e.message); throw e }
}

await step('Intake page loads with all 11 rooms on one page', async () => {
  await page.goto(`${BASE}/intake`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Property Information Form' }).waitFor()
  for (const room of ['Rome', 'Lisbon', 'California', 'Casablanca', 'Barcelona', 'New Jersey', 'Istanbul', 'Paris', 'New York', 'Dubai', 'Tokyo']) {
    await page.locator('#room-' + room.toLowerCase().replace(/\s+/g, '-')).waitFor()
  }
})

await step('Dropdown-style question uses a Liquid Glass option modal and accepts custom text', async () => {
  await page.getByRole('button', { name: /Expand all/ }).click()
  const row = page.locator('#f-payment_mode').locator('..')
  await row.getByRole('button', { name: /Choose from suggestions/ }).click()
  await page.getByRole('dialog', { name: /How should online bookings be charged/ }).waitFor()
  await page.getByRole('button', { name: 'Deposit now, balance before check-in', exact: true }).click()
  if ((await page.locator('#f-payment_mode').inputValue()) !== 'Deposit now, balance before check-in') {
    throw new Error('Suggestion click did not fill the field')
  }
  await row.getByRole('button', { name: /Choose from suggestions/ }).click()
  await page.getByRole('dialog').getByPlaceholder('Enter a custom answer…').fill('Custom payment arrangement - 40% deposit')
  await page.getByRole('button', { name: 'Use this answer' }).click()
  if ((await page.locator('#f-payment_mode').inputValue()) !== 'Custom payment arrangement - 40% deposit') {
    throw new Error('Custom answer not applied')
  }
})

await step('Text fields and textareas accept answers', async () => {
  await page.locator('#f-brand_name').fill('Topayinks Luxury Apartments (verified)')
  await page.locator('#f-hero_subheadline').fill('Approved hero description from management.')
})

await step('Image upload zone accepts a real photo', async () => {
  const heroBlock = page.locator('label[for="f-hero_photo"]').locator('..')
  await heroBlock.locator('input[type="file"]').setInputFiles(
    path.resolve('C:\\projects\\topayinks\\frontend\\public\\images\\room-one-a.jpg'),
  )
  await heroBlock.getByText('room-one-a.jpg').waitFor()
})

await step('Current room prices are entered in the quick table and sync to room cards', async () => {
  await page.locator('[aria-label="Paris current nightly rate"]').fill('215000')
  await page.locator('[aria-label="Rome current nightly rate"]').fill('145000')
  const parisCard = page.locator('[id="f-apt::Paris::apt_base_price"]')
  if ((await parisCard.inputValue()) !== '215000') throw new Error('Quick price did not sync to Paris room card')
})

await step('Any room can be edited on the same page', async () => {
  await page.locator('[id="f-apt::Dubai::apt_name"]').waitFor()
  await page.locator('[id="f-apt::Dubai::apt_description"]').fill('Dubai residence - verified details.')
  await page.locator('[id="f-apt::Dubai::apt_max_guests"]').fill('4')
})

await step('Confirmations use Liquid Glass modals, not browser popups', async () => {
  await page.getByRole('button', { name: /Clear draft/ }).click()
  await page.getByRole('dialog', { name: /Clear saved draft/ }).waitFor()
  await page.getByRole('button', { name: 'Keep Filling' }).click()
})

await step('Submit sends form and shows result', async () => {
  await page.getByRole('button', { name: /Submit to Telegram/ }).first().click()
  await page.getByRole('button', { name: /Submit Anyway/ }).click()
  await page.getByText(/Answers saved successfully|Submission delivered/).waitFor({ timeout: 25000 })
  const submissionText = await page.locator('.eyebrow').first().textContent()
  if (!submissionText?.startsWith('FORM-')) throw new Error('No submission reference shown')
})

await step('Admin dashboard lists the intake submission', async () => {
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const admin = await adminCtx.newPage()
  await admin.goto(`${BASE}/auth`, { waitUntil: 'networkidle' })
  await admin.getByPlaceholder('you@example.com').fill('admin@topayinks.com')
  await admin.getByPlaceholder('At least 8 characters').fill('ChangeMeAdmin#2026')
  await admin.locator('form').getByRole('button', { name: 'Sign In' }).click()
  await admin.waitForURL(/\/admin/)
  await admin.goto(`${BASE}/admin?tab=intake`, { waitUntil: 'networkidle' })
  await admin.getByText('Intake Responses').first().waitFor()
  await admin.getByRole('button', { name: /View Report/ }).first().click()
  await admin.getByText(/Topayinks Luxury Apartments \(verified\)/).waitFor()
  await admin.getByRole('button', { name: /Apply Prices to Website/ }).click()
  await admin.getByRole('dialog', { name: /Apply current prices/ }).getByRole('button', { name: 'Apply Prices' }).click()
  await admin.waitForTimeout(800)
  const livePrice = await admin.evaluate(async () => (await (await fetch('/api/apartments/paris')).json()).base_price)
  if (livePrice !== 215000) throw new Error('Applied current price not reflected on live apartment: ' + livePrice)
  await adminCtx.close()
})

if (nativeDialogs > 0) {
  console.log('FAIL Native browser popups detected:', nativeDialogs)
  process.exitCode = 1
} else if (errors.length) {
  console.log('PAGE ERRORS:', errors)
  process.exitCode = 1
} else console.log('ALL INTAKE E2E CHECKS PASSED · 0 native popups · 0 browser errors')
await browser.close()
