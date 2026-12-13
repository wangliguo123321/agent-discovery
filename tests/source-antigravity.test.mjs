import test from 'node:test'
import assert from 'node:assert/strict'
import {discover} from '../scripts/sources/antigravity.mjs'

const docs = 'https://antigravity.google/api/learning-index.json'
const chinese = 'https://antigravity.google/api/i18n/zh-CN/docs-index.json'
const versions = 'https://antigravity.google/api/releases.json'
const tree = 'https://api.github.com/repos/google/skills/git/trees/main?recursive=1'
const file = path=>({path,mode:'100644',type:'blob',sha:'b'.repeat(40)})
function inputs() {
  return {
    [docs]:{schemaVersion:1,docs:[
      {id:'settings',url:'/docs/settings/',title:'Settings',sha:'a'.repeat(16),section:'Antigravity App'}
    ]},
    [chinese]:{schemaVersion:1,locale:'zh-CN',pages:{settings:{title:'设置'}}},
    [versions]:{schemaVersion:1,latest:{
      hub:{date:'2026-12-01',version:'1.2.3',url:'/docs/changelog/?tab=hub#rel-hub-1.2.3',highlights:['plugin','browser']}
    }},
    [tree]:{truncated:false,tree:[
      file('plugins/sample/example/skills/demo/SKILL.md'),file('skills/sample/demo/SKILL.md'),
      file('skills/../bad/SKILL.md'),{...file('skills/sample/link/SKILL.md'),mode:'120000'}
    ]}
  }
}
const run = data=>discover(async url=>JSON.stringify(data[url]))

test('Antigravity reads only fixed indexes, localizes titles and deduplicates bundled skills',async()=>{
  const data=inputs(), calls=[]
  const {items,errors}=await discover(async url=>{calls.push(url);return JSON.stringify(data[url])})
  assert.deepEqual(calls,[docs,chinese,versions,tree])
  assert.deepEqual(errors,[])
  assert.deepEqual(items.map(i=>i.kind),['配置','更新','技能'])
  assert.equal(items[0].title,'设置')
  assert.match(items[1].detail,/插件、浏览器/)
  assert.equal(items[2].url,'https://github.com/google/skills/blob/main/skills/sample/demo/SKILL.md')
  assert.ok(items.every(i=>/^[a-z0-9-]{1,180}$/.test(i.id) && /^[a-f0-9]{64}$/.test(i.fingerprint)))
  data[docs].docs[0].sha='c'.repeat(16)
  const next=(await run(data)).items[0]
  assert.equal(next.id,items[0].id)
  assert.notEqual(next.fingerprint,items[0].fingerprint)
})

test('Antigravity keeps working indexes if translation, release URL or skill tree is unusable',async()=>{
  const data=inputs()
  data[chinese]=null
  data[versions].latest.hub.url='https://example.com/redirect'
  data[tree].truncated=true
  const {items,errors}=await run(data)
  assert.equal(errors.length,3)
  assert.deepEqual(items.map(i=>i.title),['Settings'])
  data[docs].docs[0].url='//example.com/docs/settings/'
  const invalid=await run(data)
  assert.deepEqual(invalid.items,[])
  assert.equal(invalid.errors.length,4)
})
