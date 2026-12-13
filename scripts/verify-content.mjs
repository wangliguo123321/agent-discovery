import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {catalog,channelUrl} from '../src/catalog.mjs'

const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  const p=await browser.newPage({viewport:{width:1230,height:924},locale:'zh-CN'})
  const path=resolve('dist/index.html')
  const seed=JSON.parse(readFileSync(path,'utf8').match(/<script[^>]*id="seed"[^>]*>([^<]+)<\/script>/)[1])
  const {bundled,repository}=seed
  const next=structuredClone(bundled)
  next.revision++
  const candidates=Object.values(catalog(seed.groups,bundled)).flat()
  const first=candidates.find(g=>next.lifecycle.some(r=>r.id===g.id&&!r.replacement))||candidates[0]
  const card={...first,reviewed:next.published,id:first.id.split('-')[0]+'-mock-recommendation',title:'测试跨期更新用法'}
  next.entries.unshift(card)
  next.highlights=[card.id]
  const errors=[]
  let requests=0,response=next
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(4500)
  await p.route(/^https?:/,route=>{
    if(!repository || route.request().url()!==channelUrl(repository)){errors.push(route.request().url());return route.abort()}
    requests++
    if(!response)return route.abort()
    return route.fulfill({json:response,headers:{'access-control-allow-origin':'*'}})
  })
  const $=sel=>p.locator(sel)
  const setFile=data=>$('#contentFile').setInputFiles({name:'channel.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  const status='.catalog-box [role=status]'
  const update=act=>$('[data-content='+act+']')
  const hasNext=()=>p.getByRole('link',{name:/测试跨期更新用法/}).first().waitFor()
  await p.goto(pathToFileURL(path).href+'#explore')
  await $('.cycle button').last().click()
  const preferred=await $('#featured h1').textContent()
  await p.reload()
  assert.equal(await $('#featured h1').textContent(),preferred)
  const saved=$('#grid .save[data-id=\"'+first.id+'\"]').first()
  await saved.click()
  await $('a[href="#messages"]').click()
  await $('.catalog-box').waitFor()
  mkdirSync('artifacts',{recursive:true})
  await p.screenshot({path:'artifacts/content-preview.png',style:'#toast{display:none!important}'})
  for(const width of [390,320,1220]){
    await p.setViewportSize({width,height:920})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'内容中心溢出 '+width)
  }
  assert.equal(requests,0)
  const profile=$('input[name="antigravity-app"]')
  if(await profile.count()){
    await profile.fill('bad')
    await $('#tool-versions button[type=submit]').click()
    await $('#version-feedback').filter({hasText:'数字版本号'}).waitFor()
    await profile.fill('2.25.0')
    await $('#tool-versions button[type=submit]').click()
    await p.reload()
    assert.equal(await profile.inputValue(),'2.25.0')
    await p.screenshot({path:'artifacts/compatibility.png'})
    if(bundled.revision===2){
      assert.equal(await $('.edition-links a[href="#guide/antigravity-quota-indicator"]').count(),0)
      await $('.review-line a[href="#guide/antigravity-quota-indicator"]').first().click()
      await $('.compat').filter({hasText:'版本不符'}).waitFor()
      assert.equal(await $('dialog [data-act=copy]').count(),0)
      await p.keyboard.press('Escape')
      await $('.edition-links a[href="#guide/antigravity-grill-me"]').click()
      await $('.compat').filter({hasText:'旧版步骤'}).waitFor()
      await p.keyboard.press('Escape')
    }
    await update('latest').click()
    assert.equal(await profile.inputValue(),'')
  }
  const savedId=await saved.getAttribute('data-id')
  const withdrawn=next.lifecycle.find(r=>r.id===savedId)
  if(withdrawn){
    withdrawn.status='retired'
    withdrawn.reason='本期已停用，改用新的说明。'
    withdrawn.replacement=card.id
  }
  await setFile({...next,script:'foo()'})
  await $(status).filter({hasText:'无法导入'}).waitFor()
  assert.equal(await update('accept').count(),0)
  if(repository){
    await update('auto').check()
    await hasNext()
    assert.equal(requests,1)
    assert.equal(await $('[data-update=auto]').isChecked(),false)
  }else{
    assert.equal(await update('auto').count(),0)
    await setFile(next)
    await update('accept').click()
    await hasNext()
  }
  await p.reload()
  await hasNext()
  assert.equal(requests,repository?1:0)
  if(repository){
    for(const bad of [bundled,null,{...next,revision:next.revision+1,highlights:['codex-missing']}]){
      response=bad
      await update('sync').click()
      await $(status).filter({hasText:'已保留'}).waitFor()
      await hasNext()
    }
  }
  await $('nav a[href="#explore"]').click()
  await $('#query').fill('测试跨期更新用法')
  assert.equal(await $('.card').count(),1)
  await $('.card h3 a').click()
  assert.equal(await $('#dialogTitle').textContent(),card.title)
  await p.keyboard.press('Escape')
  await $('nav a[href="#favorites"]').click()
  await $('#heading').filter({hasText:'我的收藏'}).waitFor()
  if(withdrawn){
    await $('#archived a').waitFor()
    assert.equal(await $('.card').count(),0)
    await $('#archived a').click()
    await $('.compat').filter({hasText:'已下架'}).waitFor()
    assert.equal(await $('dialog [data-act=copy]').count(),0)
    await $('.compat a[href^="#guide/"]').click()
    assert.equal(await $('#dialogTitle').textContent(),card.title)
    await p.keyboard.press('Escape')
  }else assert.equal(await $('.card').count(),1)
  await $('nav a[href="#messages"]').click()
  p.once('dialog',d=>d.accept())
  await update('restore').click()
  await p.reload()
  await $('.catalog-box').waitFor()
  assert.equal(await update('restore').count(),0)
  if(repository)assert.equal(await update('auto').isChecked(),false)
  assert.deepEqual(errors,[])
  console.log('内容同步浏览器测试通过',repository?'绑定仓库 · 模拟 GitHub':'无仓库 · 离线导入','· 收藏、索引、刷新、恢复')
}finally{await browser.close()}
