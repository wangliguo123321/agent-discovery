import test from 'node:test'
import assert from 'node:assert/strict'
import {feedbackLog,startFeedback} from '../src/feedback.mjs'

const version='0.5.0', guide='codex-side-chat'
const titleFor=id=>id===guide?'<内部标题 & 演示>':undefined
const config={version,titleFor}

test('manual feedback groups only matching tool, guide and code and survives a local reload',()=>{
  const log=feedbackLog(config)
  for(let i=0;i<2;i++)assert.ok(log.add('codex',guide,'missing'))
  for(const [tool,id,code] of [['codex',guide,'steps'],['codex','','missing'],['antigravity','','missing']])
    assert.ok(log.add(tool,id,code))
  const rows=log.rows()
  assert.equal(rows.length,4)
  assert.deepEqual(rows.map(row=>row.count),[2,1,1,1])
  assert.deepEqual(feedbackLog({...config,stored:rows}).rows(),rows)
  const key='codex:'+guide+':missing'
  assert.equal(log.change(key,'reopen'),false)
  assert.ok(log.change(key,'process'))
  log.add('codex',guide,'missing')
  assert.equal(log.rows()[0].status,'processing')
  assert.ok(log.change(key,'resolve'))
  assert.equal(log.rows().at(-1).status,'resolved')
  assert.ok(log.change(key,'reopen'))
  assert.equal(log.rows()[0].status,'open')
  assert.ok(log.change(key,'resolve'))
  log.add('codex',guide,'missing')
  assert.equal(log.rows()[0].status,'open')
  assert.equal(log.rows()[0].count,4)
})

test('automatic faults use a per-code one-minute throttle and local calendar dates',()=>{
  let now=+new Date(2026,11,13,23,59,20)
  const log=feedbackLog({...config,now:()=>now})
  for(const code of ['content-sync','content-import','version-check','message-import','storage']){
    assert.ok(log.report(code))
    assert.equal(log.report(code),false)
  }
  assert.ok(log.change('app::content-sync','resolve'))
  assert.ok(log.report('content-sync'))
  const recurrence=log.rows().find(r=>r.code==='content-sync')
  assert.equal(recurrence.status,'open')
  assert.equal(recurrence.count,1)
  now+=59999
  assert.equal(log.report('content-sync'),false)
  now++
  assert.ok(log.report('content-sync'))
  assert.deepEqual(log.rows()[0],{tool:'app',id:'',code:'content-sync',count:2,version,status:'open',first:'2026-12-13',last:'2026-12-14'})
  assert.equal(log.rows().length,5)
})

test('reject arbitrary inputs and strip unexpected fields before persistence, export or copy',()=>{
  const log=feedbackLog(config)
  for(const bad of ['missing','__proto__','toString',new Error('private data'),['storage'],'https://example.com'])
    assert.equal(log.report(bad),false)
  for(const [tool,id,code] of [
    ['codex','codex-secret','missing'],['codex','../private','steps'],['antigravity',guide,'steps'],
    ['app','','content-sync'],['app','','private'],['unknown','','source']
  ])assert.equal(log.add(tool,id,code),false)
  assert.equal(log.rows().length,0)
  log.add('codex',guide,'version')
  const valid=log.rows()[0]
  const stored=[null,'private',{...valid,account:'private',raw:'private',url:'https://example.com'},
    ...[{version:'private'},{tool:'private'},{code:'private'},{status:'private'},{id:'codex-secret'},
      {count:-1},{first:'2026-02-30'},{last:'private'},{count:1.8}].map(bad=>({...valid,...bad}))]
  const restored=feedbackLog({...config,stored})
  assert.deepEqual(restored.rows(),[valid])
  assert.ok(restored.summary().includes(guide))
  assert.doesNotMatch(restored.summary(),/private|secret|内部标题|https:/)
})

test('feedback page renders escaped card names, uses a trusted issue link and degrades when storage fails',t=>{
  function stub(key,value){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{
      if(previous)Object.defineProperty(globalThis,key,previous)
      else delete globalThis[key]
    })
  }
  stub('document',{addEventListener(){},querySelector:()=>null})
  stub('localStorage',{getItem(){throw Error('private')}})
  const setup={...config,repository:'example/discovery',render(){},toast(){}}
  const ui=startFeedback(setup)
  ui.focus(guide)
  assert.match(ui.html(),/&lt;内部标题 &amp; 演示&gt;/)
  assert.match(ui.html(),/https:\/\/github.com\/example\/discovery\/issues\/new\/choose/)
  assert.match(ui.html(),/data-code="storage"/)
  assert.equal(ui.report('content-import'),true)
  assert.match(ui.html(),/data-code="content-import"/)
  ui.focus('codex-secret')
  assert.doesNotMatch(ui.html(),/private|codex-secret|内部标题/)
  const offline=startFeedback({...setup,repository:'../example/invalid'})
  assert.doesNotMatch(offline.html(),/github.com/)
})
