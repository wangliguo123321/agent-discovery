import test from 'node:test'
import assert from 'node:assert/strict'
import {briefs,officialItems,maxFeed} from '../src/official.mjs'
import {choose,dailyService,stamp} from '../src/daily.mjs'
const date=day=>new Date(2026,11,day,12)
const guides=[{id:'codex-plan'},{id:'codex-help'},{id:'codex-skydive'},{id:'codex-fork'}]
const row=(title,id,content='Try it.')=>`<item><title>${title}</title><link>https://developers.openai.com/codex/changelog/#${id}</link><pubDate>Mon, 14 Dec 2026 00:00:00 GMT</pubDate><content:encoded>${content}</content:encoded></item>`
const xml=items=>'<rss><channel>'+items+'</channel></rss>'
const sky=row('Skydive in the ChatGPT desktop app for Mac','codex-2026-12-14-skydive','Use [Skydive](/codex/features/skydive) on your Mac.')
const feature=row('Codex app','codex-2026-12-14-app','# Codex app\n### New features\n- Choose **New** on your Mac.')
test('same-day desktop features beyond the first item, no unrelated releases or untrusted links',()=>{
  const raw=xml(row('ChatGPT for iOS','codex-mobile')+sky+feature+sky+
    row('Codex CLI Release','github-release-12')+row('Codex app','codex-fix','### Bug fixes')+
    row('Retiring a model in Codex','codex-old')+feature.replace('developers.openai.com','developers.openai.com.evil.example')+
    row('Codex desktop','codex-attack','&lt;img src=x&gt;'))
  const items=briefs(raw)
  assert.deepEqual(items.map(r=>r.anchor),['codex-2026-12-14-skydive','codex-2026-12-14-app'])
  assert.equal(items[0].summary,'Use Skydive on your Mac.')
  assert.equal(items[1].summary,'Choose New on your Mac.')
  assert(officialItems(raw).some(x=>x.title.includes('CLI')))
  for(const bad of ['<rss>',xml(''),xml('a'.repeat(maxFeed))])assert.throws(()=>briefs(bad))
})
test('next local day and seven-day expiry, prefer reviewed card, pin once engaged, respect skip and retirement',()=>{
  const feed=briefs(xml(feature+sky))
  const pick=(n,state={})=>choose(guides,{feed,...state},date(n))
  assert(!pick(14).date)
  assert.equal(choose([guides[2]],{feed:[]},date(14)),undefined)
  assert.equal(pick(15).id,'codex-skydive')
  assert.equal(pick(15,{seen:['codex-skydive']}).news,true)
  assert.equal(pick(15,{skip:['codex-skydive']}).source,'https://learn.chatgpt.com/docs/changelog#codex-2026-12-14-app')
  assert.equal(pick(15,{day:stamp(date(15)),id:'codex-plan'}).id,'codex-plan')
  assert.equal(pick(21).date,'2026-12-14')
  assert(!pick(22).date)
  assert.equal(choose([],{feed:briefs(xml(sky))},date(15)),undefined)
  assert.equal(choose(guides,{feed},date(15),new Set(['codex-skydive'])).news,true)
  assert(!pick(15,{feed:[{...feed[0],anchor:'javascript:bad'}],seen:['codex-skydive']}).news)
})
test('default offline, one refresh on activation, failed response preserves local content, late response after opt-out ignored',t=>{
  const storage=new Map(),events=[]
  global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  t.after(()=>delete global.localStorage)
  let status
  const start=()=>dailyService({guides:()=>guides,bridge:{postMessage:k=>events.push(k)},onChange:(_,s)=>{status=s}})
  const d=start()
  d.open()
  const old=d.current.id
  assert.deepEqual(events,['unread'])
  d.configure(true)
  d.open()
  d.receive('')
  assert(status.failed)
  assert.equal(d.current.id,old)
  d.touch()
  assert.equal(events.at(-1),'read')
  const second=start()
  second.open()
  assert(status.read&&status.failed)
  assert.equal(events.filter(e=>e==='refresh').length,1)
  storage.clear()
  const third=start()
  third.configure(true)
  third.configure(false)
  third.receive(xml(feature))
  assert(!status.enabled&&!status.last)
})
