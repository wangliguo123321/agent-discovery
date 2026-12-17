import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {rssUrl} from '../src/official.mjs'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:390,height:590},locale:'zh-CN'})
  p.setDefaultTimeout(3500)
  p.on('pageerror',e=>errors.push(e.message))
  let calls=0
  const xml='<rss><channel><item><title>A new experience for Mac</title><link>https://developers.openai.com/codex/changelog/#codex-2026-12-16-test</link><pubDate>Wed, 16 Dec 2026 00:00:00 GMT</pubDate><content:encoded>New desktop feature.</content:encoded></item></channel></rss>'
  await p.route(/^https?:/,r=>{
    if(r.request().url()!==rssUrl){errors.push(r.request().url());return r.abort()}
    calls++
    return r.fulfill({body:xml,contentType:'application/xml',headers:{'access-control-allow-origin':'*'}})
  })
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copied=value}}}))
  await p.clock.setFixedTime(new Date(2026,11,16,13))
  const button=k=>p.locator('[data-day="'+k+'"]')
  const local=path=>pathToFileURL(resolve(path)).href
  await p.goto(local('artifacts/today/today.html'))
  await button('demo').click()
  assert.match(await p.locator('.yj-caption').innerText(),/没有改动/)
  await p.screenshot({path:'artifacts/today/preview.png'})
  await button('demo').click()
  assert.match(await p.locator('.yj-caption').innerText(),/换了位置/)
  await button('lesson').click()
  await button('copy').click()
  assert.match(await p.evaluate(()=>window.copied),/圈出/)
  await button('back').click()
  assert.equal(calls,0)
  await button('settings').click()
  const download=p.getByRole('link',{name:/获取 Mac 菜单栏应用/})
  assert.equal(await download.getAttribute('href'),'https://github.com/wangliguo123321/agent-discovery/releases/latest')
  assert.equal(await download.getAttribute('rel'),'noopener noreferrer')
  assert.equal(calls,0)
  await p.getByText(/v0\.10 需要手动升级一次/).waitFor()
  await p.locator('input').check()
  await p.getByText(/上次同步/).waitFor()
  await p.reload()
  await button('demo').waitFor()
  assert.equal(calls,1)
  await p.clock.setFixedTime(new Date(2026,11,17,9))
  await p.evaluate(()=>window.dailyOpened())
  await p.getByText('A new experience for Mac').waitFor()
  await p.waitForFunction(()=>!document.querySelector('[role=status]'))
  assert.equal(calls,2)
  await button('skip').click()
  assert(!await p.getByText('A new experience for Mac').count())
  await p.reload()
  assert(!await p.getByText('A new experience for Mac').count())
  assert.equal(calls,2)
  await p.evaluate(()=>localStorage.removeItem("yiji.discovery.1"))
  await p.clock.setFixedTime(new Date(2026,11,16,13))
  await p.goto(local('dist/index.html')+'#today')
  for(const width of [320,375,390,768,1280]){
    await p.setViewportSize({width,height:680})
    await button('demo').click()
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth&&document.querySelector('.yj-box').scrollWidth<=document.querySelector('#panel').clientWidth))
  }
  await button('close').click()
  await p.locator('#featured [data-act=today]').click()
  await button('lesson').click()
  await button('close').click()
  await p.locator('#query').fill('Skydive')
  await p.locator('#grid [href="#guide/codex-skydive"]').click()
  assert.match(await p.locator('.lesson').innerText(),/Business Premium/)
  await p.keyboard.press('Escape')
  assert.equal(calls,2)
  assert.deepEqual(errors,[])
  console.log('PASS · 离线互动、复制、授权更新、隔日优先、同日去重、跳过记忆、5 档页面宽度与搜索')
}finally{await browser.close()}
