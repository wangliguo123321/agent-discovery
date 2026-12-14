import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFile,execFileSync} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,readdirSync,rmSync,symlinkSync,realpathSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {managedBundle} from '../scripts/managed.mjs'

const {files}=managedBundle()
const skill=files['SKILL.md']
const marker=skill.split('```sh\n')[1].split('```')[0]
const run=promisify(execFile)
const mac=(name,fn)=>test(name,{skip:process.platform!=='darwin'},fn)
test('the shipped text has natural entry points and includes the exact audited daily code',()=>{
  assert.equal(marker,readFileSync('scripts/mark-day.sh','utf8'))
  assert.match(skill,/description: .*周报.*分别改稿/)
  assert.match(skill,/按目标匹配/)
  assert.doesNotMatch(skill,/平常交付成品时不附推荐/)
  for(const key of ['Scheduled','/fork','/plan','$skill-creator'])assert.ok(files['codex.md'].includes(key)&&skill.includes(key))
  for(const key of ['/automation','/swarm','/teamwork','/learn'])assert.ok(files['antigravity.md'].includes(key)&&skill.includes(key))
})
function make(t,host){
  const home=realpathSync(mkdtempSync(join(tmpdir(),'主动推荐 ')))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const dir=join(home,host==='codex'?'.agents':'.gemini/config','skills/yiji')
  mkdirSync(join(dir,'references'),{recursive:true})
  writeFileSync(join(dir,'SKILL.md'),skill)
  writeFileSync(join(dir,'.manifest'),files['manifest.txt'])
  for(const h of ['codex','antigravity'])writeFileSync(join(dir,'references',h+'.md'),files[h+'.md'])
  const env={HOME:home,PATH:'/usr/bin:/bin'}
  const switchMode=op=>execFileSync('/bin/sh',['scripts/coach.sh',host,op],{env})
  const claim=async (vars={},cwd=dir)=>(await run('/bin/sh',['-c',marker+'\nexit 0'],{cwd,env:{...env,...vars}})).stdout.trim()
  const state=join(home,'Library/Application Support/agent-discovery',host)
  return {home,state,claim,switchMode}
}
for(const host of ['codex','antigravity']){
  mac(host+' reserves one daily suggestion across conversations, without prompt or topic storage',async t=>{
    const {state,home,claim,switchMode}=make(t,host)
    assert.equal(await claim(),'')
    assert.ok(!existsSync(state))
    switchMode('enable')
    assert.equal(await claim({},home),'')
    assert.equal(await claim({CI:'1'}),'')
    assert.equal(await claim({CODEX_AUTOMATION_ID:'quiet'}),'')
    assert.equal(await claim({AGY_AUTOMATION_ID:'quiet'}),'')
    assert.ok(!existsSync(state))
    const results=await Promise.all(Array.from({length:6},()=>claim()))
    assert.equal(results.filter(x=>x==='TODAY').length,1)
    assert.equal(results.filter(x=>x==='SKIP').length,5)
    const today=execFileSync('/bin/date',['+%F'],{encoding:'utf8'}).trim()
    assert.deepEqual(readdirSync(state),[today])
    assert.deepEqual(readdirSync(join(state,today)),[])
    assert.equal(await claim(),'SKIP')
    switchMode('disable')
    assert.equal(await claim(),'')
  })
  mac(host+' shares a pre-existing daily plugin marker and avoids redirected state',async t=>{
    const {state,home,claim,switchMode}=make(t,host)
    switchMode('enable')
    const sink=join(home,'other')
    mkdirSync(sink)
    symlinkSync(sink,join(home,'Library'))
    assert.equal(await claim(),'')
    assert.deepEqual(readdirSync(sink),[])
    rmSync(join(home,'Library'))
    const today=execFileSync('/bin/date',['+%F'],{encoding:'utf8'}).trim()
    mkdirSync(join(state,today),{recursive:true})
    assert.equal(await claim(),'SKIP')
  })
}
