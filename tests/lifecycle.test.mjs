import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {allCards,catalog,newerChannel} from '../src/catalog.mjs'
import {availability,normalizeVersion,validateVersions} from '../src/lifecycle.mjs'
import {pickDaily,searchIndex} from '../src/core.mjs'

const read = key=>JSON.parse(readFileSync(new URL('../content/'+key+'.json',import.meta.url),'utf8'))
const base = {codex:read('codex'),antigravity:read('antigravity')}
const seed = JSON.parse(readFileSync(new URL('./fixtures/version-ranges.json',import.meta.url),'utf8'))
const quota='antigravity-quota-indicator', grill='antigravity-grill-me', panel='antigravity-overview'
const rule = (doc,id)=>doc.lifecycle.find(r=>r.id===id)
const card = (list,id)=>list.find(g=>g.id===id)
function issue(previous=seed, jump=1){
  const doc=structuredClone(previous)
  doc.revision+=jump
  doc.published=new Date(Date.parse(previous.published)+jump*86400000).toISOString().slice(0,10)
  return doc
}
function withdraw(doc,id,status){
  doc.highlights=doc.highlights.filter(k=>k!==id)
  Object.assign(rule(doc,id),{status,reviewed:doc.published,reason:'入口待重新核对'})
}

test('numeric version ranges use the exact client, never another tool or surface',()=>{
  assert.equal(normalizeVersion('26.1209'),'26.1209.0')
  assert.equal(normalizeVersion('2.10.9'),'2.10.9')
  for(const version of ['2','2.01','v2.3','2.1.0-beta','2...3',2.3,null])
    assert.throws(()=>validateVersions({'antigravity-app':version}))
  assert.throws(()=>validateVersions({'unknown-app':'1.2'}))
  const r={status:'active',client:'antigravity-app',since:'2.10'}
  const mixed={'antigravity-cli':'3.1','antigravity-ide':'3.2','codex-app':'26.1209'}
  assert.equal(availability(r,{...mixed,'antigravity-app':'2.9.99'}),'unsupported')
  assert.equal(availability(r,{'antigravity-app':'2.10.0'}),'active')
  assert.equal(availability({...r,client:'antigravity-cli'},{...mixed,'antigravity-app':'2.9'}),'active')
  assert.equal(availability(rule(seed,quota),{'antigravity-cli':'1.2'}),'active')
  const groups=catalog(base,seed,{'antigravity-app':'2.37.99','antigravity-cli':'3.0'})
  assert.equal(card(groups.antigravity,quota),undefined)
  assert.ok(card(catalog(base,seed,{'antigravity-app':'2.38'}).antigravity,quota))
})

test('older instructions override only steps and note, leaving the current edition intact',()=>{
  const versions={'antigravity-app':'2.25.9','codex-app':'26.999'}
  const old=catalog(base,seed,versions)
  for(const [key,id] of [['antigravity',grill],['codex','codex-worktree']]){
    const r=rule(seed,id), current=card(seed.entries,id)
    assert.equal(availability(r,versions),'older')
    assert.deepEqual(card(old[key],id),{...current,...r.older})
    assert.deepEqual(card(catalog(base,seed,{[r.client]:r.since})[key],id),current)
    assert.notDeepEqual(current.steps,r.older.steps)
  }
})

test('before is an exclusive upper bound and hides legacy cards when the client version is unknown',()=>{
  const doc=issue()
  doc.highlights=doc.highlights.filter(id=>id!==grill)
  const r=rule(doc,grill)
  r.before='2.40'
  for(const [version,status] of [['2.25','older'],['2.26','active'],['2.39.99','active'],['2.40.0','legacy'],['2.41','legacy'],[null,'legacy']]){
    const versions=version ? {'antigravity-app':version} : {'antigravity-cli':'2.37'}
    assert.equal(availability(r,versions),status)
    assert.equal(Boolean(card(catalog(base,doc,versions).antigravity,grill)),status!=='legacy')
  }
  doc.highlights.push(grill)
  assert.throws(()=>catalog(base,doc))
  doc.highlights.pop()
  for(const bound of ['2.26','2.25']){
    r.before=bound
    assert.throws(()=>catalog(base,doc))
  }
})

test('withdrawn cards remain archived, never falling back to bundled copies in search or daily tips',()=>{
  const doc=issue()
  withdraw(doc,grill,'paused')
  withdraw(doc,panel,'retired')
  const ids=[grill,panel]
  const archive=allCards(base,doc)
  for(const id of ids){
    assert.ok(card(base.antigravity,id))
    assert.equal(archive.get(id),card(doc.entries,id))
    const promoted=structuredClone(doc)
    promoted.highlights.push(id)
    assert.throws(()=>catalog(base,promoted))
  }
  for(const version of ['2.10','2.40']){
    const list=newerChannel(base,seed,doc,{'antigravity-app':version}).antigravity
    const search=searchIndex(list)
    for(const id of ids){
      assert.equal(card(list,id),undefined)
      assert.equal(card(search(archive.get(id).command),id),undefined)
    }
    for(let i=0;i<list.length;i++) assert.ok(!ids.includes(pickDaily(list,new Date(2030,0,1+i)).id))
  }
})

test('reject untrusted evidence, malformed legacy instructions and unusable replacement chains',()=>{
  for(const change of [
    r=>r.client='codex-app',r=>r.source='https://antigravity.google.evil.example/docs/',
    r=>r.source='https://antigravity.google/docs/?redirect=outside',
    r=>r.reviewed='2026-02-30',r=>r.reason='',r=>r.older.steps=['only one step'],
    r=>r.older.command='/unexpected',r=>delete r.since,
    r=>r.replacement=r.id,r=>r.replacement='codex-worktree',r=>r.replacement='antigravity-missing',
    (r,d)=>withdraw(d,panel,'paused'),(r,d)=>withdraw(d,panel,'retired'),
    (r,d)=>rule(d,panel).before='2.30',(r,d)=>rule(d,panel).replacement='antigravity-fork',
    (r,d)=>rule(d,panel).replacement=grill,(r,d)=>d.lifecycle.push({...r})
  ]){
    const doc=issue()
    withdraw(doc,grill,'retired')
    const r=rule(doc,grill)
    r.replacement=panel
    change(r,doc)
    assert.throws(()=>catalog(base,doc),String(change))
  }
  const doc=issue()
  withdraw(doc,grill,'retired')
  rule(doc,grill).replacement=panel
  assert.ok(card(catalog(base,doc).antigravity,panel))
})

test('skipped issues cannot drop an old card, lose its withdrawal or roll back its review date',()=>{
  const previous=issue()
  withdraw(previous,panel,'retired')
  const next=issue(previous,3)
  assert.equal(card(newerChannel(base,previous,next).antigravity,panel),undefined)
  for(const change of [
    d=>d.entries=d.entries.filter(g=>g.id!==panel),
    d=>d.lifecycle=d.lifecycle.filter(r=>r.id!==panel),
    d=>rule(d,panel).reviewed=seed.published
  ]){
    const broken=structuredClone(next)
    change(broken)
    assert.throws(()=>newerChannel(base,previous,broken))
  }
})

test('restoring a paused or retired card requires current reviews of both text and evidence with a new reason',()=>{
  for(const status of ['paused','retired']){
    const previous=issue()
    withdraw(previous,panel,status)
    const next=issue(previous)
    const r=rule(next,panel), g=card(next.entries,panel)
    r.status='active'
    assert.throws(()=>newerChannel(base,previous,next))
    r.reviewed=next.published
    r.reason='已核对不同界面布局下的入口'
    assert.throws(()=>newerChannel(base,previous,next))
    g.reviewed=next.published
    g.note='已复核并更新了两种布局的说明。'
    assert.deepEqual(card(newerChannel(base,previous,next).antigravity,panel),g)
    const later=issue(next)
    assert.deepEqual(card(newerChannel(base,previous,later).antigravity,panel),g)
    r.reviewed=previous.published
    assert.throws(()=>newerChannel(base,previous,next))
    r.reviewed=next.published
    r.reason=rule(previous,panel).reason
    assert.throws(()=>newerChannel(base,previous,next))
  }
})

test('loosening minimum version or changing the target client also requires evidence',()=>{
  for(const action of [
    r=>r.since='2.37',
    r=>delete r.since,
    r=>r.older={steps:['确认版本','使用旧版入口'],note:'旧版用法'},
    r=>r.client='antigravity-cli'
  ]){
    const next=issue()
    action(rule(next,quota))
    assert.throws(()=>newerChannel(base,seed,next))
  }
})

test('removing or extending an upper bound requires a new review even when status remains active',()=>{
  const previous=issue()
  rule(previous,panel).before='2.40'
  const versions={'antigravity-app':'2.40.0'}
  assert.equal(card(catalog(base,previous,versions).antigravity,panel),undefined)
  for(const before of [null,'2.41']){
    const next=issue(previous,2)
    const r=rule(next,panel), g=card(next.entries,panel)
    if(before) r.before=before
    else delete r.before
    assert.throws(()=>newerChannel(base,previous,next,versions))
    r.reviewed=g.reviewed=next.published
    r.reason='已在新版本复核概览面板'
    g.note='已验证新版入口。'
    assert.equal(card(newerChannel(base,previous,next,versions).antigravity,panel),g)
  }
  const equivalent=issue(previous)
  rule(equivalent,panel).before='2.40.0'
  assert.equal(card(newerChannel(base,previous,equivalent,versions).antigravity,panel),undefined)
})
