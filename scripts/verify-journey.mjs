// Black-box journey tests. Clipboard and conversations are simulated, no assistant receives a message.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'

const url=pathToFileURL(resolve('dist/index.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
mkdirSync('artifacts',{recursive:true})
try{
  const p=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN',reducedMotion:'reduce'})
  p.setDefaultTimeout(4000)
  p.on('pageerror',err=>errors.push(err.message))
  await p.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort()})
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
    if(window.refuse)throw Error('disabled')
    window.last=text
  }}}))
  const $=s=>p.locator(s)
  const host=k=>$('[data-start=host][data-host='+k+']')
  const choose=async k=>{await host(k).click();assert.equal(await host(k).getAttribute('aria-pressed'),'true')}
  const copy=async k=>{
    await $('[data-start='+k+']').click()
    assert.equal(await $('.step-result:not(:empty)').count(),1)
    assert(await $('[data-start='+k+']').locator('xpath=ancestor::*[@data-copy-zone][1]').locator('.step-result').isVisible())
    return p.evaluate(()=>window.last)
  }
  const checkHost=async name=>{
    await p.reload()
    await $('#welcome').waitFor()
    assert.equal(await host(name).getAttribute('aria-pressed'),'true')
    assert.match(await copy('verify'),name==='codex'?/^\$yiji /:/^\/yiji /)
  }
  await p.goto(url+'#start')
  await choose('codex')
  assert.match(await copy('quick'),/只试一次，不创建定时任务/)
  const diagnosis=await copy('status')
  assert.match(diagnosis,/只读检查.*Codex/)
  assert.match(diagnosis,/不联网，不执行脚本/)
  assert.doesNotMatch(diagnosis,/install\.sh|https:\/\//)
  const setup=await copy('setup')
  assert.match(setup,/Codex/)
  if(await $('[data-start-weekly]').count()){
    assert.match(setup,/install\.sh codex install keep [a-f0-9]{64}/)
    assert.doesNotMatch(setup,/reminders manual/)
    await $('[data-start-weekly]').check()
    assert.equal(await copy('status'),diagnosis)
    assert.equal(await $('[data-start=preview]').innerText(),'预览安装请求')
    await $('[data-start=preview]').click()
    assert.equal(await $('#dialogTitle').innerText(),'安装请求预览')
    assert.match(await $('.intro-copy textarea').inputValue(),/install weekly/)
    assert.equal(await p.evaluate(()=>window.last),diagnosis)
    await p.keyboard.press('Escape')
    assert.match(await copy('setup'),/install\.sh codex install weekly [a-f0-9]{64}/)
    const warning=$('.copy-warning')
    await $('[data-start-weekly]').uncheck()
    assert(await warning.isVisible())
    assert.match(await p.evaluate(()=>window.last),/install weekly/)
    await choose('antigravity')
    await choose('codex')
    assert(await warning.isVisible())
    await p.reload()
    await warning.waitFor()
    assert.match(await copy('setup'),/install keep/)
    assert(!await warning.isVisible())
  }
  await checkHost('codex')
  await $('nav a[href="#explore"]').click()
  await $('.products [data-id=codex]').click()
  for(const term of ['周报','写周报','写一份周报','怎么让 Codex 每周帮我写周报']){
    await $('#query').fill(term)
    assert.equal(await $('.card').first().getAttribute('data-guide'),'codex-scheduled-report')
  }
  await $('#query').press('Enter')
  await $('.card .try-tag').first().waitFor()
  await $('.card h3 a').first().click()
  await $('dialog [data-act=trial]').click()
  const sample=await p.evaluate(()=>window.last)
  assert.match(sample,/只试一次，不创建定时任务/)
  assert(!sample.includes('install.sh'))
  await $('dialog .example summary').click()
  assert.match(await $('dialog .example summary').innerText(),/消耗/)
  await $('dialog [data-act=copy]').click()
  assert.match(await p.evaluate(()=>window.last),/创建独立定时任务/)
  await $('dialog .connect-guide').click()
  await $('#welcome').waitFor()
  await checkHost('codex')
  const actions=['single','setup','verify','setup','single']
  for(const act of actions){
    const result=await copy(act)
    if(act==='single')assert.equal(result,sample)
    if(act==='setup'){assert.match(result,/安装/);assert.doesNotMatch(result,/周报|虚构记录/)}
    if(act==='verify')assert.match(result,/每周自动整理项目进展/)
  }
  await p.evaluate(()=>{window.refuse=true})
  await $('[data-start=setup]').click()
  await $('.intro-copy textarea').waitFor()
  assert.equal(await $('.step-result:not(:empty)').count(),0)
  assert.match(await $('.intro-copy').innerText(),/请勿直接粘贴旧内容/)
  assert.match(await $('.intro-copy textarea').inputValue(),/Codex/)
  await p.keyboard.press('Escape')
  await choose('antigravity')
  await checkHost('antigravity')
  assert(!(await $('.return-guide').isVisible()))
  await choose('codex')
  await checkHost('codex')
  assert.match(await $('.check-prompt p').innerText(),/每周自动整理项目进展/)
  await $('nav a[href="#explore"]').click()
  await $('.products [data-id=codex]').click()
  await $('#query').fill('/teamwork')
  await $('[data-act=broaden]').click()
  assert.equal(await $('#query').inputValue(),'/teamwork')
  assert.equal(await $('.card').first().getAttribute('data-guide'),'antigravity-teamwork')
  await $('#query').fill('noKeyword123456')
  await $('[data-act=suggest]').first().click()
  assert(await $('.card').count()>0)
  await $('#meta [data-act=reset]').click()
  // Back returns to the comparison or feedback origin, not an unrelated page.
  await $('nav [href="#messages"]').click()
  const item=$('.feed a[href="#guide/antigravity-teamwork"]').first()
  await item.scrollIntoViewIfNeeded()
  const y=await p.evaluate(()=>window.scrollY)
  assert(y>100)
  await item.click()
  await $('[data-act=compare-options]').click()
  const scroll=()=>$('dialog').evaluate(node=>node.scrollTop)
  const comparisonY=await scroll()
  assert(comparisonY>100)
  await $('.options-guide [href="#guide/antigravity-swarm"]').click()
  await p.goBack()
  await $('dialog .guide-entry code').filter({hasText:'/teamwork'}).waitFor()
  assert(Math.abs(await scroll()-comparisonY)<4,'对比区位置变化')
  await $('dialog [data-act=feedback]').click()
  await $('.fb-target').waitFor()
  await p.goBack()
  await $('dialog .guide-entry code').filter({hasText:'/teamwork'}).waitFor()
  assert(await scroll()>100)
  await p.goBack()
  await $('dialog').waitFor({state:'hidden'})
  await item.waitFor()
  assert(Math.abs(await p.evaluate(()=>window.scrollY)-y)<4,'消息阅读位置变化')
  await $('nav [href="#explore"]').click()
  for(const width of [320,360,390,670,768,920,1280]){
    await p.setViewportSize({width,height:844})
    for(let i=0;i<2;i++){
      await $('.cycle button').click()
      assert(await p.evaluate(()=>{
        const box=s=>document.querySelector(s).getBoundingClientRect()
        return box('.cta').right<box('.cycle').left&&document.body.scrollWidth<=innerWidth
      }),'每日切换遮挡，宽度 '+width)
    }
  }
  assert.deepEqual(errors,[])
  console.log('OK · 周报自然语言检索、试用与定时任务分离、复制提示、跨助手刷新、搜索恢复与窄屏切换')
}finally{await browser.close()}
