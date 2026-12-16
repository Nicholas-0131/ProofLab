// Run against the local site or a local project subdirectory. No model calls.
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const entry = new URL(process.env.PROOFLAB_URL || 'http://127.0.0.1:43514/')
assert(['localhost','127.0.0.1','[::1]'].includes(entry.hostname), 'Use a local ProofLab URL')
const base = new URL('./', entry)
const links = [
  ['#homepage', '舒屹扬', 'NICHOLAS SHU', '舒屹扬'],
  ['#universe', '数学宇宙', 'Universe', '数学宇宙'],
  ['about.html', '关于', 'About', '自己紹介'],
  ['research.html', '研究', 'Research', '研究'],
  ['research.html#interests', '研究方向', 'Research interests', '研究分野'],
  ['research.html#projects', '当前项目', 'Current projects', '研究テーマ'],
  ['kakeya.html', '凸 Kakeya 研究', 'Kakeya research', '凸掛谷研究'],
  ['workspace.html', '工作台', 'Workspace', 'ワークスペース'],
  [null, '证明工坊', 'ProofLab', '証明工房'],
  ['blog.html', '笔记', 'Notes', 'ノート'],
  ['cv.html', '简历', 'CV', '履歴書'],
  ['contact.html', '联系', 'Contact', '連絡先']
]

async function check(browser, width) {
  const mobile = width < 961
  const page = await browser.newPage({viewport:{width, height:850}})
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url())
    if (req.method() === 'GET' && url.pathname.endsWith('/api/prooflab/status'))
      return route.fulfill({json:{enabled:false}})
    if (url.origin !== base.origin || req.method() !== 'GET') {
      errors.push(req.method() + ' ' + url.origin + url.pathname)
      return route.abort()
    }
    return route.continue()
  })
  const $ = selector => page.locator(selector)
  const menu = $('.nav-toggle')
  const research = $('.research-toggle-nav')
  await page.goto(entry.href)
  await $('#pl-input').waitFor()
  await $('[data-act=start]:enabled').waitFor()
  assert.equal(await menu.isVisible(), mobile)
  for (const [i,lang] of ['zh','en','ja'].entries()) {
    await $('.lang-select').selectOption(lang)
    assert.equal(await $('html').getAttribute('lang'), lang)
    assert.equal(new URL(page.url()).searchParams.get('lang'), lang)
    assert.equal(await $('[data-act=start]').innerText(), ['生成证明','Generate proof','証明を生成'][i])
    const theme = await $('html').getAttribute('data-theme')
    await $('.theme-toggle').click()
    assert.equal(await $('html').getAttribute('data-theme'), theme === 'dark' ? 'light' : 'dark')
    if (mobile) {
      assert.equal(await $('#nav').isVisible(), false)
      await menu.click()
      assert.equal(await menu.getAttribute('aria-expanded'), 'true')
    }
    await research.click()
    await $('#research-menu').waitFor()
    assert.equal(await research.getAttribute('aria-expanded'), 'true')
    const items = await $('.site-header a').evaluateAll(anchors => anchors.map(a => ({
      label:a.innerText.replace(/^✧\s*/, '').trim(), href:a.href, current:a.getAttribute('aria-current')
    })))
    assert.equal(items.length, links.length)
    for (const row of links) {
      const name = row[i+1], item = items.find(x => x.label === name)
      assert(item, 'Missing header link ' + name)
      const dest = new URL(item.href)
      assert.equal(dest.search, '?lang=' + lang, item.href)
      if (row[0] === null) {
        assert.equal(item.current, 'page')
        assert.equal(dest.origin, base.origin)
        assert([base.pathname, base.pathname+'index.html'].includes(dest.pathname), item.href)
      } else {
        const target = new URL(row[0], 'https://nicholasshu.com/')
        if (dest.pathname === '/index.html') dest.pathname = '/'
        target.searchParams.set('lang', lang)
        assert.equal(dest.href, target.href, name)
      }
    }
    await page.keyboard.press('Escape')
    assert.equal(await research.getAttribute('aria-expanded'), 'false')
    if (mobile) {
      assert.equal(await menu.getAttribute('aria-expanded'), 'true')
      await page.keyboard.press('Escape')
      assert.equal(await menu.getAttribute('aria-expanded'), 'false')
    }
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth+1))
  }
  assert.deepEqual(errors, [])
  await page.close()
}

;(async()=>{
  const browser = await chromium.launch({executablePath: process.env.CHROME || undefined, headless:true})
  try {
    for (const width of [1440,375]) await check(browser, width)
    console.log('ProofLab navigation passed for desktop and mobile in all three languages at ' + entry.pathname)
  } finally { await browser.close() }
})().catch(err => { console.error(err); process.exitCode = 1 })
