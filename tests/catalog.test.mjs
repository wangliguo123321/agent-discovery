import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalog,newerChannel,downloadChannel,maxBytes,channelUrl} from '../src/catalog.mjs'
import {pickDaily,product,searchIndex} from '../src/core.mjs'
import {readSource,compare} from '../scripts/scan.mjs'
import {reviewPage} from '../scripts/source-report.mjs'

const read=k=>JSON.parse(readFileSync(new URL('../content/'+k+'.json',import.meta.url),'utf8'))
const base={codex:read('codex'),antigravity:read('antigravity')}
const initial=read('channel-v1')
function update(){
  const next=structuredClone(initial)
  next.revision+=2
  next.entries[0].title='独立更新里的新标题'
  return next
}
test('highlights occupy the first local days of a new issue, one per app',()=>{
  const doc=update()
  doc.published='2029-01-05'
  const groups=catalog(base,doc)
  for(const [app,list] of Object.entries(groups)){
    const order=doc.highlights.filter(id=>id.startsWith(app+'-'))
    for(const [n,id] of order.entries())assert.equal(pickDaily(list,new Date(2029,0,5+n,23)).id,id)
    assert.equal(new Set(list.map(g=>g.id)).size,list.length)
  }
})
test('cumulative data supports skipping an issue and in-place corrections that preserve IDs',()=>{
  const doc=update()
  const g=doc.entries[0]
  const original=base[product(g)][0]
  doc.highlights=doc.highlights.map(id=>id===g.id?original.id:id)
  g.id=original.id
  const result=newerChannel(base,initial,doc)[product(g)]
  assert.equal(searchIndex(result)('独立更新里的新标题')[0].id,original.id)
  assert.notEqual(original.title,g.title)
  assert.equal(newerChannel(base,initial,structuredClone(initial)),null)
  assert.throws(()=>newerChannel(base,doc,initial))
  assert.throws(()=>newerChannel(base,initial,{...doc,revision:initial.revision}))
})
test('reject code, non-official sources, malformed data and broken references before activation',()=>{
  for(const action of [
    d=>d.url='https://example.org', d=>d.entries[0].script='alert(1)',d=>d.entries[0].title='a'.repeat(901),
    d=>d.entries[0].source='https://antigravity.google.invalid/',d=>d.entries[0].source='javascript:void(0)',
    d=>d.entries[0].source='https://antigravity.google/?next=example',d=>d.entries.push(d.entries[0]),
    d=>d.entries[0].category='<svg>',d=>d.entries[0].id='codex-foo" onload',d=>d.highlights[0]='codex-missing',
    d=>d.published='2026-02-30',d=>d.schema=2,d=>d.revision=1.5
  ]){
    const d=update()
    action(d)
    assert.throws(()=>newerChannel(base,initial,d))
  }
})
test('reader uses only the bound GitHub content path and enforces actual byte limits',async()=>{
  const repo='owner/discovery'
  assert.throws(()=>channelUrl('../evil/owner'))
  const data=await downloadChannel(repo,async(url,init)=>{
    assert.equal(url,'https://raw.githubusercontent.com/owner/discovery/main/content/channel-v1.json')
    assert.equal(init.credentials,'omit')
    assert.equal(init.redirect,'error')
    assert.equal(init.referrerPolicy,'no-referrer')
    return new Response(JSON.stringify(initial))
  })
  assert.deepEqual(data,initial)
  await assert.rejects(downloadChannel(repo,async()=>new Response(' '.repeat(maxBytes+1))))
  await assert.rejects(downloadChannel(repo,async()=>new Response('{}',{status:404})))
})
test('source comparison differentiates initial, unchanged, new, changed and missing items',async()=>{
  const item={id:'doc-a',kind:'配置',title:'示例',url:'https://antigravity.google/docs/settings/',detail:'测试'}
  const result=(rows,errors=[])=>({antigravity:{items:rows,errors}})
  const first=compare(result([item]))
  assert.equal(first.items[0].status,'首次收录')
  assert.equal(compare(result([item]),first.index).items[0].status,'未变')
  const added={...item,id:'doc-b'}
  const second=compare(result([{...item,fingerprint:'a'.repeat(64)},added]),first.index)
  assert.deepEqual(second.items.map(x=>x.status),['变化','新增'])
  assert.equal(compare(result([added]),first.index).missing.length,1)
  assert.equal(compare(result([added],['失联']),first.index).missing.length,0)
  assert.ok(compare(result([{...item,url:'https://example.org'}])).errors.length)
  await assert.rejects(readSource('https://example.org/',()=>assert.fail()),/未列入/)
  const raw=reviewPage({date:'2026-12-13',missing:[],errors:[],items:[{...item,title:'</script><img src=x onerror=alert(1)>'}]})
  assert.ok(!raw.includes('<img src=x'))
})
