import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,mkdtempSync,rmSync,copyFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright-core'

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
  assert.equal(await $('#install').isVisible(),false)
  assert.equal(await $('.card:visible').count(),0)
  await p.screenshot({path:'artifacts/start.png'})
  const click=act=>$('[data-start="'+act+'"]').click()
  const copied=()=>p.evaluate(()=>window.copied)
  for(const t of seed.starters){
    await $('[data-key="'+t.id+'"]').click()
    await click('setup')
    const payload=await copied()
    assert(payload.includes(t.sample)&&payload.includes(t.prompt)&&payload.includes(body))
    assert.equal(payload.split('```markdown\n')[1].split('```')[0],body)
    assert(!payload.includes('scripts/setup-yiji.sh'))
    assert((await $('.step-result').textContent()).includes('粘贴'))
    await click('preview')
    assert.equal((await $('.intro-copy textarea').inputValue()).trim(),payload.trim())
    await p.keyboard.press('Escape')
    await click('try')
    assert((await copied()).includes(t.prompt))
    assert(!(await copied()).includes('SKILL.md'))
  }
  await $('.whole-project summary').click()
  await click('phrase')
  assert.equal(await copied(),'帮我装好一技之长，试一份周报。')
  for(const name of ['START.md','yiji-mac.zip']){
    const [d]=await Promise.all([p.waitForEvent('download'),$('#welcome [href="./'+name+'"]').click()])
    assert.equal(d.suggestedFilename(),name)
    assert.deepEqual(readFileSync(await d.path()),readFileSync('dist/'+name))
  }
  await p.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('blocked')}})
  await click('setup')
  assert.equal(await $('#dialogTitle').textContent(),'请手动复制下方文字')
  assert((await $('.intro-copy textarea').inputValue()).includes(body))
  await p.keyboard.press('Escape')
  await $('[data-key=weekly]').click()
  await $('.whole-project summary').click()
  for(const width of [1000,915,900,768,675,390,320]){
    await p.setViewportSize({width,height:850})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'start overflow '+width)
    if(width===390)await p.screenshot({path:'artifacts/start-mobile.png'})
  }
  await $('nav a[href="#explore"]').click()
  await $('#hero').waitFor()
  await $('#back-start').click()
  await $('#welcome').waitFor()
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
  console.log('OK · 单文件接入、六个任务、无安装试用、剪贴板受限、离线项目与双端隔离安装')
}finally{
  await browser.close()
  rmSync(scratch,{force:true,recursive:true})
}
