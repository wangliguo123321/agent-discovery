import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {catalog} from '../src/catalog.mjs'
import {isSlash} from '../src/guide.mjs'
import {topicsFor} from '../src/topics.mjs'

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  mkdirSync('artifacts',{recursive:true})
  const p=await browser.newPage({viewport:{width:1280,height:980},locale:'zh-CN',reducedMotion:'reduce'})
  const errors=[]
  const $=s=>p.locator(s)
  const shot=name=>p.screenshot({path:'artifacts/'+name+'.png',animations:'disabled'})
  p.on('pageerror',err=>errors.push(err.message))
  await p.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort()})
  p.setDefaultTimeout(4000)
  const url=pathToFileURL(resolve('dist/index.html')).href
  await p.goto(url)
  const seed=JSON.parse(await $('#seed').textContent())
  const groups=catalog(seed.groups,seed.bundled)
  const all=Object.values(groups).flat()
  await $('#hero').waitFor()
  assert(!await $('#welcome').isVisible())
  assert.equal(await $('.card').count(),all.length)
  await shot('handbook')
  await $('.products [data-id="antigravity"]').click()
  await $('#interests [data-id="Agent 使用"]').click()
  await $('#entry').selectOption('slash')
  const active=groups.antigravity.filter(g=>isSlash(g)&&topicsFor(g).includes('Agent 使用'))
  const list=()=>$('#grid .card').evaluateAll(nodes=>nodes.map(n=>n.dataset.guide))
  assert.deepEqual(await list(),active.map(g=>g.id))
  await p.mouse.move(2,2)
  await shot('filters')
  await $('#cat').selectOption('协作')
  assert.deepEqual(await list(),active.filter(g=>g.category==='协作').map(g=>g.id))
  await $('#query').fill('/teamwork')
  assert.deepEqual(await list(),['antigravity-teamwork'])
  await $('#grid .card h3 a').click()
  await $('#dialogTitle').waitFor()
  assert(!await $('dialog .example p').isVisible())
  assert((await $('dialog .access').textContent()).includes('付费'))
  assert.equal(await $('dialog .lesson li strong').count(),5)
  assert((await $('dialog .scenario').textContent()).includes('阶段'))
  await shot('teamwork')
  await $('[data-act=compare-options]').click()
  await shot('compare-options')
  await $('dialog .options-guide a[href="#guide/antigravity-swarm"]').click()
  assert.equal(await $('.guide-entry code').innerText(),'/swarm')
  await p.keyboard.press('Escape')
  await $('dialog').waitFor({state:'hidden'})
  assert.equal(await $('#query').inputValue(),'/teamwork')
  await $('#meta [data-act=reset]').click()
  assert.equal(await $('.card').count(),all.length)
  assert.equal(await $('#entry').inputValue(),'all')
  await $('#entry').selectOption('terminal')
  assert(await $('.card').count()>=12)
  assert.equal(await $('.card .category').filter({hasText:'仅终端'}).count(),await $('.card').count())
  await $('#meta [data-act=reset]').click()
  for(const width of [1250,975,965,840,768,675,600,390,360,320]){
    await p.setViewportSize({width,height:935})
    const check=await p.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      return {fits:document.body.scrollWidth<=innerWidth,
        order:box('#interests').top>=box('.products').bottom,
        aligned:Math.abs(box('.products button').left-box('#interests button').left)<=2,
        touch:box('#featured .cta').right<box('.cycle').left}
    })
    for(const [key,ok] of Object.entries(check))assert(ok,'layout '+width+' '+key)
    if(width===390)await shot('mobile-handbook')
  }
  await p.goto(url+'#guide/antigravity-teamwork')
  await $('#dialogTitle').waitFor()
  assert(await $('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
  await p.setViewportSize({width:1280,height:980})
  await p.goto(url+'#explore')
  await $('dialog').waitFor({state:'hidden'})
  for(const g of all.filter(isSlash)){
    await p.goto(url+'#guide/'+g.id)
    await p.waitForFunction(title=>document.querySelector('#dialogTitle')?.textContent===title,g.title)
    assert.equal(await $('dialog .guide-entry code').innerText(),g.command)
    assert(!await $('dialog .example p').isVisible())
    assert.equal(await $('dialog .source a').getAttribute('href'),g.source)
    assert(await $('dialog .scenario').isVisible())
  }
  assert.deepEqual(errors,[])
  console.log('OK · 首页、四重筛选、相似能力、窄屏、版本兼容与 '+all.filter(isSlash).length+' 篇命令讲解')
}finally{await browser.close()}
