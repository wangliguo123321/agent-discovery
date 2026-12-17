import {catalog} from '../src/catalog.mjs'
import {chromium} from 'playwright-core'
import {mkdirSync, readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

mkdirSync('artifacts',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const failures=[]
try {
  const p=await browser.newPage({viewport:{width:1420,height:990},locale:'zh-CN'})
  const $=s=>p.locator(s)
  p.on('pageerror',e=>failures.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())})
  p.setDefaultTimeout(3500)
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copied=value}}}))
  await p.goto(pathToFileURL(resolve('dist/index.html')).href+'#explore')
  const seed=JSON.parse(await $('#seed').textContent())
  const active=catalog(seed.groups,seed.bundled)
  const size=k=>active[k].length
  assert.ok(size('codex')>0 && size('antigravity')>0)
  assert.equal(await $('.card').count(),size('codex')+size('antigravity'))
  // The first screenshot on a hosted Mac can exceed the interaction timeout.
  const capture = name=>p.screenshot({path:'artifacts/'+name+'.png',timeout:15000})
  await capture('desktop')
  const h=await $('#featured h1').textContent()
  await $('.cycle button').last().click()
  assert.notEqual(h,await $('#featured h1').textContent())
  await $('.products [data-id=codex]').click()
  assert.equal(await $('.card').count(),size('codex'))
  await $('#cat').selectOption('浏览器')
  assert.equal(await $('.card').count(),active.codex.filter(g=>g.category==='浏览器').length)
  await $('[data-act=reset]').click()
  const indexed=new Map(Object.values(active).flat().map(g=>[g.id,g]))
  const [start,other]=seed.pairs.find(([a,b])=>indexed.has(a)&&indexed.has(b))||[active.antigravity[0].id]
  const selected=indexed.get(start)
  await $('#query').fill(selected.command==='/learn'?'/learn':selected.title)
  const article=$('.card').filter({has:$('a[href="#guide/'+start+'"]')})
  await article.locator('.save').click()
  await article.locator('h3 a').click()
  await $('#dialogTitle').waitFor()
  await capture('detail')
  await $('dialog .example summary').click()
  await $('[data-act=copy]').click()
  await p.waitForFunction(()=>document.querySelector('[data-act=copy]').textContent==='已复制')
  assert.equal(await p.evaluate(()=>window.copied),selected.example)
  await $('[data-act=learn]').click()
  if(other){await $('.compare a').click();assert.ok(p.url().endsWith(other))}
  await p.keyboard.press('Escape')
  await $('dialog').waitFor({state:'hidden'})
  await $('a[href="#favorites"]').click()
  await p.reload()
  assert.equal(await $('.card').count(),1)
  assert.equal(await $('.mastered').count(),1)
  await $('a[href="#messages"]').click()
  await $('[data-act=read-all]').click()
  await $('#importFeed').setInputFiles('dist/example.json')
  await $('[data-act=import-ok]').click()
  const sample=JSON.parse(readFileSync('dist/example.json','utf8'))
  assert.equal(await $('.feed').count(),seed.news.items.length+sample.items.length)
  assert.equal(await $('.feed:not(.read)').count(),sample.items.length)
  await capture('messages')
  await $('[data-act=read-all]').click()
  await $('#importFeed').setInputFiles('dist/example.json')
  await $('[data-act=import-ok]').click()
  assert.equal(await $('.feed:not(.read)').count(),0)
  const malicious=structuredClone(sample)
  malicious.items[0].title='<img src=x onerror=alert(1)>'
  await $('#importFeed').setInputFiles({name:'input.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(malicious))})
  await $('[data-act=import-ok]').click()
  assert.equal(await $('.feed img').count(),0)
  await $('#back-start').click()
  await $('#install').click()
  assert.equal(await $('dialog a[download]').count(),3)
  for(const a of await $('dialog a[download]').all()){
    const [d]=await Promise.all([p.waitForEvent('download'),a.click()])
    assert.equal(await d.failure(),null)
    assert.deepEqual(readFileSync(await d.path()),readFileSync('dist/'+d.suggestedFilename()))
  }
  await p.keyboard.press('Escape')
  await $('nav a[href="#explore"]').click()
  await $('#hero').waitFor()
  for(const width of [1040,840,768,670,390,360,320]){
    await p.setViewportSize({width,height:844})
    const fit=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)
    assert.ok(fit,'页面横向溢出 '+width)
    if(width===390)await capture('mobile')
  }
  await $('.cta .black').click()
  await $('#dialogTitle').waitFor()
  assert.ok(await $('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
  assert.deepEqual(failures,[])
  console.log('Chrome offline UI passed · filters, favorites, detail, comparison, feed, downloads, 7 widths')
} finally { await browser.close() }
