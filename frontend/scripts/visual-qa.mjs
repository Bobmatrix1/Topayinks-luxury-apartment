import { chromium } from 'playwright-core'
import fs from 'node:fs'

const BASE = process.env.QA_BASE || 'http://127.0.0.1:5174'
const OUT = 'C:\\Users\\DELL\\AppData\\Local\\Temp\\opencode\\screens'
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})

const routes = ['/', '/apartments', '/apartments/paris', '/contact', '/about', '/auth', '/intake']
const viewports = [
  { name: 'mobile', width: 390, height: 844, isMobile: true },
  { name: 'tablet', width: 820, height: 1180, isMobile: false },
  { name: 'desktop', width: 1440, height: 900, isMobile: false },
]

let issues = 0
for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const route of routes) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    const overflow = metrics.scrollWidth - metrics.innerWidth
    const slug = route === '/' ? 'home' : route.replaceAll('/', '-').replace(/^-/, '')
    await page.screenshot({ path: `${OUT}\\${vp.name}-${slug}.png`, fullPage: false })
    if (overflow > 2 || errors.length) {
      issues++
      console.log(`ISSUE ${vp.name} ${route}: overflow=${overflow}px errors=${errors.join(' | ')}`)
    } else {
      console.log(`OK    ${vp.name} ${route}`)
    }
    errors.length = 0
  }
  await ctx.close()
}
await browser.close()
console.log(`Total issues: ${issues}`)
