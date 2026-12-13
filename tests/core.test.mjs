import {test} from 'node:test'
import {allCards,catalog} from '../src/catalog.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {categories, verify, pickDaily, parseFeed, searchIndex} from '../src/core.mjs'
const read = name=>JSON.parse(readFileSync(new URL('../content/'+name+'.json',import.meta.url),'utf8'))
const groups={antigravity:read('antigravity'),codex:read('codex')}
const items=Object.values(groups).flat()
const ids=verify(groups)
test('entries, product links and comparisons are complete',()=>{
  for(const group of Object.values(groups)){
    assert.ok(group.length>=30)
    assert.deepEqual(new Set(group.map(m=>m.category)),new Set(categories))
    for(const m of group)assert.ok(m.steps.length>=2)
  }
  const paired = new Set()
  for(const [a,b,label] of read('pairs')){
    assert.ok(ids.has(a)&&ids.has(b)&&a.startsWith('antigravity-')&&b.startsWith('codex-')&&label.length>5)
    assert.ok(!paired.has(a)&&!paired.has(b))
    paired.add(a);paired.add(b)
  }
})
test('news links resolve against the complete, validated edition, including archived guides',()=>{
  const edition=read('channel-v2')
  catalog(groups,edition)
  const known=allCards(groups,edition)
  const feed=parseFeed(read('updates'))
  assert.ok(feed.some(m=>m.guide&&!ids.has(m.guide)))
  for(const message of feed)if(message.guide)assert.ok(known.has(message.guide),message.guide)
})
test('only official URLs can be rendered as external sources',()=>{
  for(const url of ['javascript:alert(0)','https://learn.chatgpt.com.example.org/search','https://x:y@learn.chatgpt.com/']){
    const tampered=structuredClone(groups)
    tampered.codex[0].source=url
    assert.throws(()=>verify(tampered))
  }
})
test('the same local calendar rule works before the epoch, across daylight changes and across a month',()=>{
  const group=groups.codex
  assert.equal(pickDaily(group,new Date(2026,11,13,23,59)),group[0])
  assert.equal(pickDaily(group,new Date(2026,11,12)),group.at(-1))
  assert.equal(pickDaily(group,new Date(2026,11,13+group.length)),group[0])
  assert.equal(pickDaily(group,new Date(2027,2,15)),group[92%group.length])
})
test('search ranks concrete operations, slash commands and common Chinese prompts',()=>{
  const search=searchIndex(items)
  assert.equal(search('/learn')[0].id,'antigravity-learn')
  assert.equal(search('我想知道如何保存这次经验？')[0].id,'antigravity-learn')
  assert.equal(search('侧聊')[0].id,'codex-side-chat')
  assert.equal(search('手机网页')[0].id,'codex-browser')
  assert.equal(search('Antigravity').length,groups.antigravity.length)
  assert.equal(search('完全没有这个词xxxxxxxx').length,0)
  assert.equal(search('/SWARM').length,1)
  assert.ok(search('并行').some(x=>x.id==='codex-subagents'))
})
test('import accepts only a bounded snapshot, strips actions and separates the source ID space',()=>{
  const feed=read('example')
  const imported=parseFeed(feed,true)
  assert.notEqual(imported[0].id,parseFeed(feed)[0].id)
  const obj={...feed.items[0],url:'https://example.org',_guide:'codex-fork', content_html:'<img>', title:'<b>普通文本</b>'}
  const [one]=parseFeed({...feed,items:[obj]},true)
  assert.ok(!one.guide&&!one.url&&!one.content_html)
  assert.equal(one.title,obj.title)
  for(const invalid of [null,[],[obj,obj],[{}],[{...obj,date_published:'invalid'}],Array(101).fill(obj)]) {
    assert.throws(()=>parseFeed({...feed,items:invalid},true))
  }
})
