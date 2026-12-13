import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {catalog,maxBytes,newerChannel} from '../src/catalog.mjs'
import {verify} from '../src/core.mjs'
const json=file=>JSON.parse(readFileSync('content/'+file+'.json','utf8'))
const base={codex:json('codex'),antigravity:json('antigravity')}
verify(base)
const file='content/channel-v1.json'
const raw=readFileSync(file)
assert.ok(raw.length<=maxBytes,'实际传输文件超过 1 MiB')
const data=JSON.parse(raw)
const groups=catalog(base,data)
const ref=process.env.CHANNEL_BASE
if(ref && !/^0+$/.test(ref)){
  assert.match(ref,/^[a-f0-9]{40,64}$/)
  if(execFileSync('git',['ls-tree','--name-only',ref,'--',file],{encoding:'utf8'}).trim()){
    const prior=JSON.parse(execFileSync('git',['show',ref+':'+file],{encoding:'utf8'}))
    newerChannel(base,prior,data)
    if(prior.revision!==data.revision){
      const entries=new Map(prior.entries.map(e=>[e.id,e]))
      for(const g of data.entries){
        const previous=entries.get(g.id)
        if(!previous||JSON.stringify(previous)!==JSON.stringify(g))
          assert.equal(g.reviewed,data.published,'请更新复核日期 '+g.id)
      }
    }
  }
}
console.log('第',data.revision,'期 ·',data.published,'· Codex',groups.codex.length,'· Antigravity',groups.antigravity.length)
