import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {checkBuild, checkOutput, publishChannel} from '../scripts/pages.mjs'

function dir(t) {
  const folder=mkdtempSync(join(tmpdir(),'guide-pages-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  return folder
}

test('only main can deploy a static, unbound handbook', t=>{
  const root=dir(t)
  const prod={CF_PAGES:'1',CF_PAGES_BRANCH:'main'}
  checkBuild(prod,root)
  assert.throws(()=>checkBuild({...prod,CF_PAGES_BRANCH:'preview'},root))
  assert.throws(()=>checkBuild({CF_PAGES:'1'},root))
  assert.throws(()=>checkBuild({...prod,AGENT_DISCOVERY_REPOSITORY:'private/repo'},root))
  mkdirSync(join(root,'functions'))
  assert.throws(()=>checkBuild(prod,root))
})

test('the public content download contains exactly the bundled issue and has a checksum',t=>{
  const root=dir(t)
  const bytes=Buffer.from('{"revision":4}')
  const seed={contentDownload:true,bundled:JSON.parse(bytes)}
  assert.throws(()=>publishChannel(root,seed,Buffer.from('{"revision":3}')))
  assert.throws(()=>publishChannel(root,{...seed,contentDownload:false},bytes))
  publishChannel(root,seed,bytes)
  assert.deepEqual(readFileSync(join(root,'channel-v2.json')),bytes)
  assert.match(readFileSync(join(root,'SHA256SUMS'),'utf8'),/^[0-9a-f]{64}  channel-v2\.json\n$/)
})

test('the Pages directory rejects extra files, missing downloads, private bindings and symlinks',t=>{
  const root=dir(t)
  const put=(name,content='sample')=>writeFileSync(join(root,name),content)
  const page=repo=>put('index.html','<script id="seed">'+JSON.stringify({repository:repo})+'</script>')
  for (const name of ['plugins.md','example.json','feed.json','llms.txt','START.md','codex-mac.zip',
    'antigravity-mac.zip','yiji-mac.zip','SHA256SUMS']) put(name)
  page('')
  checkOutput(root)
  put('.env')
  assert.throws(()=>checkOutput(root))
  rmSync(join(root,'.env'))
  page('private/repo')
  assert.throws(()=>checkOutput(root))
  page('')
  rmSync(join(root,'feed.json'))
  assert.throws(()=>checkOutput(root))
  symlinkSync('example.json',join(root,'feed.json'))
  assert.throws(()=>checkOutput(root))
})
