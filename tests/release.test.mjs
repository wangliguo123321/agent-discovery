import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkLatest,inspectRelease,interval,newer,packages,releaseURL,shouldCheck,validRepo,versionParts} from '../src/release.mjs'
const repo='example/agent-discovery'
const payload=(v='0.10.0')=>({
  tag_name:'v'+v,html_url:releaseURL(repo,v),draft:false,prerelease:false,published_at:'2026-12-13T06:30:00Z',
  assets:[...packages(v),'SHA256SUMS'].map(name=>({name,size:128,digest:'sha256:'+'a'.repeat(64),state:'uploaded',
    browser_download_url:`https://github.com/${repo}/releases/download/v${v}/${name}`}))
})
test('stable versions are compared numerically, never downgrade or promote previews',()=>{
  assert.ok(newer('0.10.0','0.9.9'))
  assert.ok(!newer('1.1.1','1.1.1'))
  assert.ok(!newer('1.0.1','1.10.0'))
  for(const v of ['01.0.0','1.2.0-beta.1','v1.2.3','../../main','1.2','0.1.0+dev'])assert.throws(()=>versionParts(v))
  for(const repository of [null,'../foo','user/repo/latest','user/repo?auth=true','a/../','//example.com'])assert.equal(validRepo(repository),false)
})
test('check frequency is opt-in with a 24-hour interval',()=>{
  const today=1800000000000
  assert.equal(shouldCheck(false,undefined,today),false)
  assert.equal(shouldCheck(true,undefined,today),true)
  assert.equal(shouldCheck(true,today-interval+1,today),false)
  assert.equal(shouldCheck(true,today-interval,today),true)
})
test('ignore untrusted releases, drafts, incomplete uploads, origin drift and invalid digests',()=>{
  assert.equal(inspectRelease(repo,payload()).version,'0.10.0')
  for(const invalid of [{draft:true},{prerelease:true},{published_at:null},{tag_name:'v1.2.3-rc.1'},
    {html_url:'https://github.com/other/repo/releases/tag/v0.10.0'}, {assets:payload().assets.slice(0,-1)}]){
    assert.throws(()=>inspectRelease(repo,{...payload(),...invalid}))
  }
  for(const invalid of [{digest:null},{state:'open'},{size:0},{browser_download_url:'https://example.org/file.zip'}]){
    const release=payload()
    Object.assign(release.assets[1],invalid)
    assert.throws(()=>inspectRelease(repo,release))
  }
})
test('the only request goes to the bound public release, without user data or credentials',async()=>{
  const info=await checkLatest(repo,async(url,opt)=>{
    assert.equal(url,'https://api.github.com/repos/example/agent-discovery/releases/latest')
    assert.equal(opt.credentials,'omit')
    assert.equal(opt.referrerPolicy,'no-referrer')
    assert.equal(opt.redirect,'error')
    assert.equal(opt.body,undefined)
    return {ok:true,json:async()=>payload()}
  })
  assert.equal(info.url,'https://github.com/example/agent-discovery/releases/tag/v0.10.0')
  await assert.rejects(checkLatest(repo,async()=>({ok:false,status:403})))
  await assert.rejects(checkLatest(repo,async()=>{throw Error('offline')}))
})
