import test from 'node:test'
import assert from 'node:assert/strict'
import {discover} from '../scripts/sources/codex.mjs'

const entry = {path:'plugins/example/skills/quick-copy/SKILL.md',mode:'100644',type:'blob',sha:'a'.repeat(40)}
const tree = JSON.stringify({truncated:false,tree:[
  entry,
  {...entry,path:'.agents/skills/internal/SKILL.md'},
  {...entry,path:'plugins/demo/skills/test/fixtures/SKILL.md'},
  {...entry,path:'plugins/demo/skills/link/SKILL.md',mode:'120000'},
  {...entry,path:'plugins/../skills/copy/SKILL.md'}
]})
const config = JSON.stringify({title:'ConfigToml',properties:{check_for_update_on_startup:{type:'boolean'}}})
const news = '<item><title>Codex app</title><link>https://developers.openai.com/codex/changelog/#codex-2026-12-10-app</link>'+
  '<pubDate>Thu, 10 Dec 2026 00:00:00 GMT</pubDate><content:encoded>New skills. &lt;script&gt;</content:encoded></item>'
const rss = '<rss version="2.0"><channel>'+news+news.replace('Codex app','ChatGPT for iOS')+
  news.replace('developers.openai.com','other.example')+'</channel></rss>'

function fixture(overrides={}) {
  const data = {
    'https://api.github.com/repos/openai/plugins/git/trees/main?recursive=1':tree,
    'https://raw.githubusercontent.com/openai/codex/main/codex-rs/core/config.schema.json':config,
    'https://learn.chatgpt.com/docs/changelog/rss.xml':rss,
    ...overrides
  }
  return async url => {assert.ok(Object.hasOwn(data,url)); return data[url]}
}

test('Codex recognizes only direct skill files, top-level config and official Codex updates',async()=>{
  const {items,errors}=await discover(fixture())
  assert.deepEqual(errors,[])
  assert.deepEqual(items.map(x=>x.kind),['技能','配置','更新'])
  assert.equal(items[0].url,'https://github.com/openai/plugins/blob/main/'+entry.path)
  assert.ok(items[1].title.includes('check_for_update_on_startup'))
  assert.equal(items[2].url,'https://learn.chatgpt.com/docs/changelog#codex-2026-12-10-app')
  assert.ok(items[2].detail.includes('技能'))
  assert.ok(!JSON.stringify(items).includes('script'))
  for(const item of items)assert.match(item.fingerprint,/^[a-f0-9]{64}$/)
})

test('Codex preserves the same candidate ID and detects source revisions',async()=>{
  const before=await discover(fixture())
  const after=await discover(async url=>(await fixture()(url)).replace(entry.sha,'b'.repeat(40)).replace('boolean','string').replace('New skills','New browser'))
  assert.deepEqual(after.errors,[])
  for (const [index,row] of before.items.entries()){
    assert.equal(row.id,after.items[index].id)
    assert.notEqual(row.fingerprint,after.items[index].fingerprint)
  }
})

test('Codex reports changed schemas, incomplete trees and network errors independently',async()=>{
  const partial=await discover(async url=>{
    if(url.includes('api.github.com'))return tree.replace('false','true')
    if(url.includes('raw.githubusercontent')) throw Error('offline')
    return rss
  })
  assert.deepEqual(partial.items.map(x=>x.kind),['更新'])
  assert.equal(partial.errors.length,2)
  const bad=await discover(async()=>'<html>not data</html>')
  assert.equal(bad.items.length,0)
  assert.equal(bad.errors.length,3)
})
