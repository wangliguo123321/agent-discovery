import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {topics,topicsFor,dailyPool} from '../src/topics.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../content/'+name+'.json',import.meta.url),'utf8'))
const edition=read('channel-v1').entries
const cards=[...read('codex'),...read('antigravity'),...edition]
const ids=guides=>guides.map(g=>g.id)

test('the original 64 guides cover every purpose in each app',()=>{
  assert.deepEqual(topics,['Agent 使用','投资研究','办公写作','开发调试','自动化','信息调研'])
  assert.equal(new Set(ids(cards)).size,64)
  for(const guide of cards){
    const labels=topicsFor(guide)
    assert.ok(labels.length && labels.every(label=>topics.includes(label)),guide.id)
    assert.deepEqual(labels,[...new Set(labels)])
  }
  for(const tool of ['codex','antigravity']){
    const guides=cards.filter(g=>g.id.startsWith(tool+'-'))
    for(const topic of topics)assert.ok(dailyPool(guides,topic).length,tool+' '+topic)
  }
})

test('different tasks using one feature can have distinct purposes',()=>{
  assert.deepEqual(topicsFor({id:'codex-browser',category:'浏览器'}),['开发调试'])
  assert.deepEqual(topicsFor({id:'codex-chrome',category:'浏览器'}),['信息调研'])
  assert.deepEqual(ids(dailyPool(cards,'投资研究')),['codex-subagents','antigravity-teamwork'])
  assert.ok(dailyPool(cards,'办公写作').some(g=>g.id==='codex-scheduled-report'))
  assert.ok(dailyPool(cards,'自动化').some(g=>g.id==='codex-scheduled-report'))
})

test('editor labels override even a known id, with safe copies and category defaults',()=>{
  const card={id:'codex-browser',category:'浏览器',topics:['办公写作','信息调研','办公写作','未知']}
  const labels=topicsFor(card)
  assert.deepEqual(labels,['办公写作','信息调研'])
  labels.pop()
  assert.equal(card.topics.length,4)
  topicsFor({id:'codex-browser'}).pop()
  assert.deepEqual(topicsFor({id:'codex-browser'}),['开发调试'])
  assert.deepEqual(topicsFor({id:'codex-new',category:'浏览器'}),['信息调研'])
  assert.deepEqual(topicsFor({category:'自动化'}),['自动化'])
  assert.deepEqual(topicsFor({category:'配置'}),['Agent 使用'])
  assert.deepEqual(topicsFor({id:'constructor',category:'未知'}),['Agent 使用'])
})

test('daily pool is a stable union with no accidental fallback to unrelated recommendations',()=>{
  const a={topics:['自动化','办公写作']},b={topics:['投资研究']},c={topics:['自动化']}
  const list=Object.freeze([a,b,c])
  assert.deepEqual(dailyPool(list,['办公写作','自动化']),[a,c])
  assert.deepEqual(dailyPool(list,'全部'),list)
  assert.deepEqual(dailyPool(list,['投资研究','全部']),list)
  for(const empty of [undefined,null,'',[],'信息调研','未知'])assert.deepEqual(dailyPool(list,empty),[])
  assert.deepEqual(dailyPool([],'全部'),[])
})
