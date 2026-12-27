import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--no-sandbox'] })
const p = await b.newPage()
await p.goto('http://127.0.0.1:5174/', { waitUntil: 'networkidle' })
const r = await p.evaluate(() => {
  const el = [...document.querySelectorAll('span')].find((x) => x.textContent === 'Topayinks')
  return {
    cls: el?.className,
    font: el ? getComputedStyle(el).fontFamily : 'none',
    size: el ? getComputedStyle(el).fontSize : 'none',
    oe: document.fonts.check('30px "Old English Text MT"'),
    uf: document.fonts.check('30px "UnifrakturMaguntia"'),
  }
})
console.log(r)
await b.close()
