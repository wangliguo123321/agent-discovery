import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,mkdtempSync,rmSync,copyFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright-core'
import {setupText,verifyText,disableText,rulesPath} from '../src/connect.mjs'
import {menuRequest} from '../src/menu-request.mjs'

const scratch=mkdtempSync(join(tmpdir(),'agent-discovery-welcome-'))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  mkdirSync('artifacts',{recursive:true})
  const p=await browser.newPage({viewport:{width:1270,height:820},locale:'zh-CN'})
  const $=sel=>p.locator(sel)
  p.setDefaultTimeout(4500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort()})
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copied=value}}}))
  // No sibling files, no login, and no internet. A single file must suffice.
  const html=join(scratch,'一技之长.html')
  copyFileSync('dist/index.html',html)
  await p.goto(pathToFileURL(html).href)
  await $('#hero').waitFor()
  await $('#back-start').click()
  await $('#welcome').waitFor()
  const seed=JSON.parse(await $('#seed').textContent())
  const body=readFileSync('.agents/skills/yiji/SKILL.md','utf8')
  assert.equal(seed.starters.length,6)
  assert.equal(await $('#install').isVisible(),true)
  assert.equal(await $('#back-start').isVisible(),false)
  assert.equal(await $('.card:visible').count(),0)
  await p.screenshot({path:'artifacts/start.png'})
  const click=act=>$('[data-start="'+act+'"]').click()
  const copied=()=>p.evaluate(()=>window.copied)
  const select=host=>$('[data-host="'+host+'"]').click()
  const current=()=>$('.host-choice [aria-pressed=true]').getAttribute('data-host')
  const weekly=$('[data-start-weekly]')
  const assist=$('[data-start-assist]')
  const menu=$('[data-start-menu]')
  const website=Boolean(seed.manager)
  const labels={antigravity:'Antigravity',codex:'Codex'}
  assert.equal(await current(),'codex')
  assert.equal(await weekly.count(),website?1:0)
  assert.equal(await assist.count(),website?1:0)
  assert.equal(await menu.count(),website?1:0)
  assert.equal(await $('[data-start=menu]').count(),website?1:0)
  assert.equal(await $('[data-start=disable]').count(),website?1:0)
  const noDemo=text=>assert(!seed.starters.some(t=>text.includes(t.sample)||text.includes(t.prompt)))
  for(const host of ['antigravity','codex']){
    await select(host)
    assert.equal(await current(),host)
    assert((await $('.send-to').textContent()).includes(labels[host]))
    if(website){
      assert.equal(await weekly.isChecked(),false)
      assert.equal(await assist.isChecked(),false)
      assert.equal(await menu.isChecked(),false)
      assert.equal(await $('[data-rules]').textContent(),rulesPath(host))
    }
    await click('setup')
    const payload=await copied()
    noDemo(payload)
    if(website){
      assert.equal(payload,setupText(host,seed.manager,false))
      assert(payload.includes(seed.manager.sha256))
      assert(!payload.includes('coach.sh'))
    }else{
      assert(payload.includes(labels[host])&&payload.includes('START.md')&&payload.includes('不联网'))
    }
    assert((await $('.welcome-intro .step-result').textContent()).includes('粘贴'))
    await click('preview')
    assert.equal((await $('.intro-copy textarea').inputValue()).trim(),payload.trim())
    await p.keyboard.press('Escape')
    await click('verify')
    assert.equal(await copied(),verifyText(host))
    assert.equal(await $('.check-prompt p').textContent(),verifyText(host))
    if(website){
      await weekly.check()
      assert.equal(await $('.welcome-intro .step-result').textContent(),'')
      await click('setup')
      const enabled=await copied()
      assert.notEqual(enabled,payload)
      assert.equal(enabled,setupText(host,seed.manager,true))
      await click('preview')
      assert.equal((await $('.intro-copy textarea').inputValue()).trim(),enabled.trim())
      await p.keyboard.press('Escape')
      await assist.check()
      assert(await $('.copy-warning').isVisible())
      await click('setup')
      const both=await copied()
      assert.equal(both,setupText(host,seed.manager,true,true))
      assert(both.includes(seed.manager.coachSha256))
      assert(both.includes('coach.sh '+host+' enable'))
      assert.equal(await $('.check-prompt p').textContent(),verifyText(host,null,true))
      await menu.check()
      assert(await $('.copy-warning').isVisible())
      assert.equal(await copied(),both)
      await click('setup')
      const combined=await copied()
      const appOnly=menuRequest(seed.manager.menuSha256)
      assert(combined.includes(both)&&combined.endsWith(appOnly))
      assert(!await $('.copy-warning').isVisible())
      await click('preview')
      assert.equal(await $('.intro-copy textarea').inputValue(),combined)
      await p.keyboard.press('Escape')
      await menu.uncheck()
      assert(await $('.copy-warning').isVisible())
      await menu.check()
      await click('menu-preview')
      assert.equal(await $('.intro-copy textarea').inputValue(),appOnly)
      assert.equal(await copied(),combined)
      await p.keyboard.press('Escape')
      await click('menu')
      assert.equal(await copied(),appOnly)
      assert(appOnly.includes(seed.manager.menuSha256))
      assert(!appOnly.includes(seed.manager.sha256)&&!appOnly.includes(seed.manager.coachSha256))
      assert(await $('.menu-only .step-result').isVisible())
      await click('disable')
      const off=await copied()
      assert.equal(off,disableText(host,seed.manager))
      assert(off.includes('coach.sh '+host+' disable'))
      assert(!off.includes('install.sh'))
    }
  }
  await select('antigravity')
  if(website)assert.equal(await weekly.isChecked(),false)
  await $('.whole-project summary').click()
  if(website){
    await click('phrase')
    const payload=await copied()
    noDemo(payload)
    assert(payload.includes('Antigravity')&&payload.includes('START.md')&&payload.includes('不联网'))
  }
  await click('lite')
  const light=await copied()
  noDemo(light)
  assert.equal(light.split('```markdown\n')[1].split('```')[0],body)
  assert(!light.includes('scripts/setup-yiji.sh'))
  await click('lite-preview')
  assert.equal((await $('.intro-copy textarea').inputValue()).trim(),light.trim())
  await p.keyboard.press('Escape')
  for(const name of ['START.md','yiji-mac.zip']){
    const [d]=await Promise.all([p.waitForEvent('download'),$('#welcome [href="./'+name+'"]').click()])
    assert.equal(d.suggestedFilename(),name)
    assert.deepEqual(readFileSync(await d.path()),readFileSync('dist/'+name))
  }

  await $('.demo-wrap summary').click()
  for(const t of seed.starters){
    await $('[data-key="'+t.id+'"]').click()
    await click('try')
    const demo=await copied()
    assert(demo.includes(t.prompt)&&demo.includes(t.sample))
    assert(!demo.includes('SKILL.md')&&!demo.includes('setup-yiji.sh'))
  }
  // After trying a sample, a fresh install request must stay separate.
  await click('setup')
  const expected=await copied()
  noDemo(expected)
  await p.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('blocked')}})
  await click('setup')
  assert.equal(await $('#dialogTitle').textContent(),'请手动复制下方文字')
  assert.equal((await $('.intro-copy textarea').inputValue()).trim(),expected.trim())
  await p.keyboard.press('Escape')
  if(website){
    await click('menu')
    assert.equal(await $('#dialogTitle').textContent(),'请手动复制下方文字')
    assert.equal(await $('.intro-copy textarea').inputValue(),menuRequest(seed.manager.menuSha256))
    await p.keyboard.press('Escape')
  }
  await $('[data-key=weekly]').click()
  for(const width of [1000,915,900,851,768,675,390,320]){
    await p.setViewportSize({width,height:850})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'start overflow '+width)
    if(width===390){
      await p.evaluate(()=>window.scrollTo(0,0))
      await p.screenshot({path:'artifacts/start-mobile.png'})
    }
  }
  await $('nav a[href="#explore"]').click()
  await $('#hero').waitFor()
  assert.equal(await $('#install').isVisible(),false)
  // Entering through a guide must use that guide's host, even when the daily card differs.
  await $('#grid a[href^="#guide/codex-"]').first().click()
  await $('dialog a[data-connect=codex]').click()
  await $('#welcome').waitFor()
  assert.equal(await current(),'codex')
  await p.keyboard.press('/')
  await $('#query').waitFor()
  assert(await $('#query').evaluate(q=>q===document.activeElement))
  assert.deepEqual(errors,[])

  const unzip=(...args)=>execFileSync('unzip',args,{encoding:'utf8'})
  const zip=resolve('dist/yiji-mac.zip')
  const names=unzip('-Z1',zip).trim().split('\n').filter(n=>!n.endsWith('/')).sort()
  const files=['AGENTS.md','README.md','START.md','scripts/setup-yiji.sh',...['SKILL.md','references/codex.md','references/antigravity.md'].map(t=>'.agents/skills/yiji/'+t)]
  assert.deepEqual(names,files.map(s=>'yiji/'+s).sort())
  unzip('-q',zip,'-d',scratch)
  const project=join(scratch,'yiji')
  const source=readFileSync(join(project,'START.md'),'utf8')
  assert(source.includes(body)&&source===readFileSync('dist/START.md','utf8'))
  for(const name of ['AGENTS.md','scripts/setup-yiji.sh','.agents/skills/yiji/SKILL.md'])
    assert.deepEqual(readFileSync(join(project,name)),readFileSync(name))
  for(const host of ['codex','antigravity']){
    const home=join(scratch,'home '+host)
    mkdirSync(home)
    const run=(...args)=>execFileSync('/bin/sh',['scripts/setup-yiji.sh',host,...args],{cwd:project,env:{HOME:home,PATH:'/usr/bin:/bin'}})
    run();run('--check')
    const installed=join(home,host==='codex'?'.agents':'.gemini/config','skills/yiji')
    assert.equal(readFileSync(join(installed,'SKILL.md'),'utf8'),body)
    for(const k of ['codex','antigravity']){
      const ref=readFileSync(join(installed,'references',k+'.md'),'utf8')
      assert(ref.includes('第 '+seed.bundled.revision+' 期'))
      assert(ref.length>1000)
    }
  }
  console.log('OK ·',website?'完整接入与更新授权':'离线接入','· 新对话验证、试用与安装分离、剪贴板受限、项目下载与双端隔离安装')
}finally{
  await browser.close()
  rmSync(scratch,{force:true,recursive:true})
}
