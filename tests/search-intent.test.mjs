import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalog} from '../src/catalog.mjs'
import {product,searchIndex} from '../src/core.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../content/'+name+'.json',import.meta.url)))
const {codex,antigravity}=catalog({codex:read('codex'),antigravity:read('antigravity')},read('channel-v2'))
const cards=Array.from({length:Math.max(codex.length,antigravity.length)},(_,i)=>[antigravity[i],codex[i]]).flat().filter(Boolean)
const search=searchIndex(cards)
const results=(q,host)=>search(q).filter(g=>!host||product(g)===host).map(g=>g.id)

test('a report question finds the actual weekly task, not example text in a migration lesson',()=>{
  for(const q of ['周报','写周报','帮我写周报','写一份周报','帮我整理这周的工作周报','怎么让 Codex 每周帮我写周报？']){
    assert.equal(results(q,'codex')[0],'codex-scheduled-report',q)
    assert(!results(q).includes('antigravity-import-codex'))
  }
  assert.deepEqual(results('怎么让 Antigravity 自动生成周报'),['antigravity-automation'])
  assert.deepEqual(results('怎么让 Codex 每周帮我写周报'),['codex-scheduled-report'])
})

test('ordinary language finds applicable desktop topics for each tool',()=>{
  for(const q of ['怎么让多个助手分工','让几个助手分头做事','多智能体协作']){
    assert.equal(results(q,'codex')[0],'codex-subagents')
    assert.equal(results(q,'antigravity')[0],'antigravity-swarm')
    assert(results(q,'antigravity').includes('antigravity-teamwork'))
  }
  for(const [q,c,a] of [
    ['新手','project','guide'],
    ['怎么安装技能','skill-scope','agy-customizations'],
    ['如何节省 Token','reasoning','compact'],
    ['怎么查聊天记录','find-chat','search']
  ]){
    assert.equal(results(q,'codex')[0],'codex-'+c,q)
    assert.equal(results(q,'antigravity')[0],'antigravity-'+a,q)
  }
  assert.equal(results('怎么用 Codex')[0],'codex-project')
  assert.equal(results('如何在 Antigravity 中安装技能')[0],'antigravity-agy-customizations')
})

test('command comparisons, single commands, keyboard shortcuts and unrelated searches stay distinct',()=>{
  assert.deepEqual(results('/plan 和 /fork','codex'),['codex-plan','codex-fork'])
  assert.deepEqual(results('Codex 的 /PLAN 和 /FORK 有什么区别？'),['codex-plan','codex-fork'])
  assert.deepEqual(results('/teamwork 和 /swarm'),['antigravity-teamwork','antigravity-swarm'])
  assert.deepEqual(results('/plan /grill-me'),['antigravity-quarter-brief'])
  assert.deepEqual(results('/SWARM'),['antigravity-swarm'])
  assert.equal(results('⌘ ⌥ S')[0],'codex-side-chat')
  assert.equal(results('$skill-creator')[0],'codex-skill-creator')
  assert.deepEqual(search('@Browser'),cards.filter(g=>g.command==='@Browser'))
  assert.deepEqual(results('周报zzzzzzzzzz'),[])
  assert.deepEqual(search('   '),cards)
})

test('intent matches follow active metadata, including replacement and withdrawal',()=>{
  const report=cards.find(g=>g.id==='codex-scheduled-report')
  const original=cards.find(g=>g.id==='antigravity-import-codex')
  const revised={...report,id:'codex-another-report',title:'另一种整理方法'}
  assert.deepEqual(searchIndex([original,revised])('帮我写周报'),[revised])
  assert.deepEqual(searchIndex([original])('帮我写周报'),[])
})
