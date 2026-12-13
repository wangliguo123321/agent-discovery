import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reviewQueue} from '../scripts/review-queue.mjs'

const doc='https://antigravity.google/docs/commands/learn/'
const learn={id:'antigravity-learn',title:'保留经验',source:doc+'#steps',command:'/learn'}
const config={id:'codex-disable-skill-path',title:'停用技能',source:'https://learn.chatgpt.com/docs/build-skills',command:'[[skills.config]]'}
const source={tool:'antigravity',key:'antigravity-doc-commands-learn',title:'学习',url:doc,kind:'技能',status:'首次收录',fingerprint:'a'}
const unrelated={...source,key:'antigravity-doc-commands-learning',url:doc.slice(0,-1)+'ing/'}
const report=(date,items,errors=[])=>({date:date+'T10:00:00Z',items,missing:[],errors})

test('a direct document match ignores fragments but not different paths, is sticky and is acknowledged by review',()=>{
  const cards=[learn,config]
  const first=reviewQueue(cards,report('2026-12-13',[source,unrelated]))
  assert.deepEqual(first.tasks,[])
  const next=report('2026-12-14',[{...source,status:'变化',fingerprint:'b'},unrelated])
  const change=reviewQueue(cards,next,first.state)
  assert.deepEqual(change.tasks.map(t=>t.id),[learn.id])
  assert.equal(change.tasks[0].fresh,true)
  assert.equal(change.tasks[0].evidence[0].url,doc)
  assert.deepEqual(reviewQueue(cards,next,first.state),change,'must not mutate input')
  const repeat=reviewQueue(cards,next,JSON.parse(JSON.stringify(change.state)))
  assert.deepEqual(repeat.state,change.state)
  assert.deepEqual(repeat.tasks,[{...change.tasks[0],fresh:false}])
  const stable=report('2026-12-15',[{...source,status:'未变',fingerprint:'b'},{...unrelated,status:'变化',fingerprint:'b'}])
  assert.deepEqual(reviewQueue(cards,stable,repeat.state).tasks,repeat.tasks)
  const revised=[{...learn,reviewed:'2026-12-15'},config]
  const done=reviewQueue(revised,stable,repeat.state)
  assert.deepEqual(done.tasks,[])
  assert.deepEqual(reviewQueue(revised,stable,done.state).tasks,[])
})

test('only different complete scan dates count towards a missing page, restoration resets the streak',()=>{
  const cards=[learn,config]
  const pass=(date,items,old)=>reviewQueue(cards,report(date,items),old)
  const first=pass('2026-12-13',[source])
  const miss=pass('2026-12-14',[unrelated],first.state)
  const sameDay=pass('2026-12-14',[unrelated],miss.state)
  assert.deepEqual(sameDay,miss)
  assert.deepEqual(miss.tasks,[])
  const failure=reviewQueue(cards,report('2026-12-15',[unrelated],['网络超时']),miss.state)
  assert.deepEqual(failure,miss)
  const restored=pass('2026-12-16',[{...source,status:'新增'}],failure.state)
  assert.deepEqual(restored.tasks,[])
  const once=pass('2026-12-17',[unrelated],restored.state)
  assert.deepEqual(once.tasks,[])
  const twice=pass('2026-12-18',[unrelated],once.state)
  assert.deepEqual(twice.tasks.map(x=>x.id),[learn.id])
  assert.match(twice.tasks[0].reasons[0],/连续/)
  const again=pass('2026-12-19',[unrelated],twice.state)
  assert.equal(again.tasks[0].fresh,false)
  assert.deepEqual(reviewQueue(cards,report('2026-12-20',[],['故障']),again.state),again)
  const confirmed=[{...learn,reviewed:'2026-12-21'},config]
  const done=reviewQueue(confirmed,report('2026-12-21',[unrelated]),again.state)
  assert.deepEqual(done.tasks,[])
  assert.deepEqual(reviewQueue(confirmed,report('2026-12-22',[unrelated]),done.state).tasks,[])
})

test('exact config and plugin skill names stay in the correct product and merge into one task',()=>{
  const cards=[{...config,keywords:['notion-meeting-intelligence']},learn]
  const entry={key:'codex-config-skills',tool:'codex',kind:'配置',title:'config.toml · skills',url:'https://github.com/openai/codex/blob/main/codex-rs/core/config.schema.json',status:'变化',fingerprint:'a'}
  const skill={...entry,key:'codex-skill-notion-meeting',kind:'技能',url:'https://github.com/openai/plugins/blob/main/plugins/notion/skills/notion-meeting-intelligence/SKILL.md'}
  const noise={...entry,key:'codex-config-skills-other',title:'config.toml · skills_other'}
  const wrong={...skill,key:'antigravity-skill-notion',tool:'antigravity',url:'https://github.com/google/skills/blob/main/skills/docs/notion-meeting-intelligence/SKILL.md'}
  assert.deepEqual(reviewQueue(cards,report('2026-12-14',[wrong,noise])).tasks,[])
  const {tasks,state}=reviewQueue(cards,report('2026-12-14',[entry,skill,wrong,noise]))
  assert.equal(tasks.length,1)
  assert.equal(tasks[0].id,config.id)
  assert.equal(tasks[0].reasons.length,2)
  assert.deepEqual(tasks[0].evidence.map(e=>e.url),[entry.url,skill.url])
  const changed=reviewQueue(cards,report('2026-12-15',[{...entry,fingerprint:'b'}]),state)
  assert.equal(changed.tasks[0].fresh,true)
  assert.equal(changed.tasks[0].reasons.length,2)
})

test('only relevant release topics and surfaces after review trigger a reminder',()=>{
  const ids=['antigravity-browser','antigravity-browser-handoff','codex-browser','codex-subagents']
  const cards=ids.map(id=>({id,title:id,source:id.startsWith('codex-')?config.source:doc}))
  const app={key:'antigravity-release-hub-2-42-0',tool:'antigravity',kind:'更新',title:'Antigravity App 2.42.0',detail:'2026-12-14 · 涉及插件、浏览器。',url:'https://antigravity.google/docs/changelog/?tab=hub#rel-hub-2.42.0',status:'新增'}
  const cli={...app,key:'antigravity-release-cli-2-42-0',title:'Antigravity CLI 2.42.0'}
  const codex={...app,key:'codex-update-1',tool:'codex',url:'https://learn.chatgpt.com/docs/changelog#update-1',title:'2026-12-14 · Codex CLI Release: 1',detail:'更新记录提及协作、浏览器。核对客户端、版本和开放范围后再推荐。'}
  const old={...app,detail:'2026-12-13 · 涉及浏览器。'}
  assert.deepEqual(reviewQueue(cards,report('2026-12-14',[cli,old])).tasks,[])
  const first=reviewQueue(cards,report('2026-12-15',[cli,app,codex]))
  assert.deepEqual(first.tasks.map(t=>t.id),[ids[0],ids[1],ids[3]])
  const later=reviewQueue(cards,report('2026-12-16',[]),first.state)
  assert.deepEqual(later.tasks,first.tasks.map(t=>({...t,fresh:false})))
  const revised=cards.map(c=>({...c,reviewed:'2026-12-16'}))
  assert.deepEqual(reviewQueue(revised,report('2026-12-17',[app,codex]),later.state).tasks,[])
})

test('routine review starts after 90 full calendar days in Shanghai and never retires cards',()=>{
  const cards=[config]
  const first=reviewQueue(cards,report('2027-03-13',[]))
  assert.deepEqual(first.tasks,[])
  const day91={...report('2027-03-13',[]),date:'2027-03-13T23:17:00Z'}
  const due=reviewQueue(cards,day91,first.state)
  assert.equal(due.tasks.length,1)
  assert.match(due.tasks[0].reasons[0],/90/)
  assert.equal(due.tasks[0].reviewed,'2026-12-13')
  assert.equal(due.tasks[0].fresh,true)
  assert.equal(reviewQueue(cards,day91,due.state).tasks[0].fresh,false)
  assert.deepEqual(reviewQueue([{...config,reviewed:'2027-03-14'}],day91,due.state).tasks,[])
})
