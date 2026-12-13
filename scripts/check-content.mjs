import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
import {catalog,maxBytes,newerChannel} from '../src/catalog.mjs'
import {verify} from '../src/core.mjs'
const json=file=>JSON.parse(readFileSync('content/'+file+'.json','utf8'))
const base={codex:json('codex'),antigravity:json('antigravity')}
verify(base)
const file='content/channel-v2.json'
const {values:{draft}}=parseArgs({options:{draft:{type:'string'}}})
const raw=readFileSync(draft||file)
assert.ok(raw.length<=maxBytes,'实际传输文件超过 1 MiB')
const data=JSON.parse(raw)
const groups=catalog(base,data)
const ref=process.env.CHANNEL_BASE
let prior=draft?json('channel-v2'):null
if(!draft && ref && !/^0+$/.test(ref)){
  assert.match(ref,/^[a-f0-9]{40,64}$/)
  if(execFileSync('git',['ls-tree','--name-only',ref,'--',file],{encoding:'utf8'}).trim())
    prior=JSON.parse(execFileSync('git',['show',ref+':'+file],{encoding:'utf8'}))
}
if(prior){
  newerChannel(base,prior,data)
  if(draft || prior.revision!==data.revision){
    assert.equal(data.revision,prior.revision+1,'一次提交只增加一期')
    const rules=new Map(prior.lifecycle.map(r=>[r.id,r]))
    const entries=new Map(prior.entries.map(e=>[e.id,e]))
    for(const rule of data.lifecycle){
      if(JSON.stringify(rules.get(rule.id))!==JSON.stringify(rule)){
        assert.equal(rule.reviewed,data.published,'请确认适用范围的依据和日期 '+rule.id)
        console.log('复核',rule.id,rule.status)
      }
    }
    for(const g of data.entries){
      const previous=entries.get(g.id)
      if(!previous||JSON.stringify(previous)!==JSON.stringify(g)){
        assert.equal(g.reviewed,data.published,'请更新复核日期 '+g.id)
        console.log('更新正文',g.id)
      }
    }
  }
}
console.log('第',data.revision,'期 ·',data.published,'· Codex',groups.codex.length,'· Antigravity',groups.antigravity.length)
