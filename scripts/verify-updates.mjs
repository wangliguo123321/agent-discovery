import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {packages,releaseURL,versionParts} from '../src/release.mjs'

// GitHub is fully simulated. Test the actual release artifact, including file:// mode.
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  const p=await browser.newPage({viewport:{width:1220,height:920},locale:'zh-CN'})
  const url=pathToFileURL(resolve('dist/index.html')).href+'#messages'
  const {version,repository}=JSON.parse(readFileSync('dist/index.html','utf8').match(/<script[^>]*id="seed"[^>]*>([^<]+)<\/script>/)[1])
  assert.ok(repository,'请使用带仓库绑定的隔离测试目录')
  const next=[...versionParts(version).slice(0,2),versionParts(version)[2]+1].join('.')
  const api=`https://api.github.com/repos/${repository}/releases/latest`
  const unexpected=[]
  let mode='new', requests=0
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>unexpected.push(e.message))
  await p.route(/^https?:/,async route=>{
    if(route.request().url()!==api){unexpected.push(route.request().url());return route.abort()}
    requests++
    if(mode==='offline') return route.abort()
    const v=mode==='current'?version:next
    const data={tag_name:'v'+v,html_url:releaseURL(repository,v),published_at:'2026-12-13T11:00:00Z',
      draft:false,prerelease:false,assets:[...packages(v),'SHA256SUMS'].map(name=>({name,state:'uploaded',size:10,digest:'sha256:'+'0'.repeat(64),browser_download_url:`https://github.com/${repository}/releases/download/v${v}/${name}`}))}
    return route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}})
  })
  await p.goto(url)
  const check=p.locator('[data-update=check]')
  const auto=p.locator('[data-update=auto]')
  const notice=p.locator('.release-tip')
  await check.waitFor()
  assert.equal(requests,0)
  await auto.click()
  await notice.waitFor()
  assert.equal(requests,1)
  assert.equal(await notice.locator('a').getAttribute('href'),releaseURL(repository,next))
  mkdirSync('artifacts',{recursive:true})
  await p.screenshot({path:'artifacts/mock-update.png'})
  await p.locator('[data-update=skip]').click()
  await p.reload()
  await check.waitFor()
  assert.equal(requests,1)
  assert.equal(await notice.count(),0)
  await check.click()
  await notice.waitFor()
  assert.equal(requests,2)
  mode='offline'
  await check.click()
  await p.getByText(/暂时无法确认新版/).waitFor()
  assert.equal(await notice.count(),0)
  mode='current'
  await check.click()
  await p.getByText(/当前手册无需更新/).waitFor()
  await auto.click()
  await p.reload()
  assert.equal(await auto.isChecked(),false)
  assert.equal(requests,4)
  assert.deepEqual(unexpected,[])
  console.log('Update UI passed · opt-in, trusted link, skip, reload, manual retry, offline, current, opt-out')
}finally{await browser.close()}
