import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalog} from '../src/catalog.mjs'
import {guideParts,guideMarkdown,alternatives,matchesEntry,isSlash,terminalOnly} from '../src/guide.mjs'
import {topicsFor} from '../src/topics.mjs'
import {handoffFiles} from '../scripts/handoff.mjs'

const read=key=>JSON.parse(readFileSync(new URL('../content/'+key+'.json',import.meta.url),'utf8'))
const base={codex:read('codex'),antigravity:read('antigravity')}
const published=read('channel-v2')
const groups=catalog(base,published)
const guides=Object.values(groups).flat()
const visible=new Map(guides.map(g=>[g.id,g]))

test('each stand-alone slash command includes a purpose, conditions, actions and a way to verify',()=>{
  const commands=guides.filter(isSlash)
  assert.ok(commands.length>=40)
  for(const g of commands){
    const {scenario,access,steps}=guideParts(g)
    assert.ok(scenario&&access&&steps.length>=3&&steps.every(s=>s.body&&s.label),g.id)
    assert.ok(g.check!==g.example&&g.note!==g.example&&g.source.startsWith('https://'),g.id)
    assert.ok(topicsFor(g).includes('Agent 使用'),g.id)
    const text=guideMarkdown(g)
    assert(text.includes(g.summary)&&text.includes(scenario)&&text.lastIndexOf(g.example)>text.indexOf(g.check),g.id)
  }
  assert(!isSlash({command:'/plan /grill-me'}))
  assert(terminalOnly(visible.get('antigravity-cli-usage')))
  assert(!matchesEntry(visible.get('antigravity-teamwork'),'terminal'))
})
test('legacy steps, headings and version-specific replacements stay usable',()=>{
  const old=guideParts({steps:['普通步骤','｜旧内容','第二步｜说明｜后半段']})
  assert.deepEqual(old.steps.map(s=>s.body),['普通步骤','｜旧内容','说明｜后半段'])
  const variant=catalog(base,published,{'antigravity-app':'2.25.0'}).antigravity.find(g=>g.id==='antigravity-grill-me')
  const rule=published.lifecycle.find(r=>r.id===variant.id)
  assert.equal(guideParts(variant).steps.length,rule.older.steps.length)
  assert.equal(variant.note,rule.older.note)
})
test('comparison skips unavailable tools and links to each distinct visible alternative',()=>{
  const current=visible.get('antigravity-teamwork')
  const full=alternatives(current,visible)
  assert(full.some(row=>row.guide.command==='/swarm'))
  assert(full.some(row=>row.guide.command==='/boost'))
  const limited=new Map(visible)
  limited.delete('antigravity-boost')
  assert(!alternatives(current,limited).some(row=>row.guide.command==='/boost'))
  assert.equal(new Set(full.map(row=>row.guide.id)).size,full.length)
})
test('offline agent reference index points exactly to the right explanation',()=>{
  for(const [product,items] of Object.entries(groups)){
    const lines=handoffFiles['.agents/skills/yiji/references/'+product+'.md'].split('\n')
    const rows=lines.filter(l=>l.startsWith('- 第 '))
    assert.equal(rows.length,items.length)
    items.forEach((g,i)=>{
      const line=Number(rows[i].match(/第 (\d+) 行/)[1])
      assert.equal(lines[line-1],'## '+g.title+' · '+g.command)
      assert.equal(lines[line+1],g.summary)
    })
  }
})
