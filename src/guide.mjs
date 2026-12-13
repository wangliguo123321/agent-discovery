// Keep schema 2 readable for older handbooks. Headings in individual steps are optional.
export function guideParts(g){
  const parts={scenario:'',access:'',steps:[]}
  for(const text of g.steps){
    const i=text.indexOf('｜')
    const label=i>0&&i<22&&i+1<text.length?text.slice(0,i):''
    const body=label?text.slice(i+1):text
    if(label==='适用场景'&&!parts.scenario)parts.scenario=body
    else if(label==='使用前提'&&!parts.access)parts.access=body
    else parts.steps.push({label,body})
  }
  return parts
}

export const terminalOnly=g=>g.id.startsWith('antigravity-cli-')||g.id==='codex-readonly-cli'
export const isSlash=g=>/^\/[a-z][a-z0-9_-]*$/.test(g.command)
export function matchesEntry(g,entry){
  if(entry==='slash')return isSlash(g)
  if(entry==='terminal')return terminalOnly(g)
  if(entry==='other')return !isSlash(g)&&!terminalOnly(g)
  return true
}

const decisions=[
  [
    ['antigravity-subagents','主任务不变，只想找个帮手查一件事'],
    ['antigravity-swarm','几个任务可以同时开始，还要互相沟通'],
    ['antigravity-boost','只有一个难题，需要换人找反例、反复复测'],
    ['antigravity-teamwork','项目分好几阶段，每一阶段都要独立验收'],
    ['antigravity-run-workflow','同一种操作要对很多份材料重复执行']
  ],
  [
    ['antigravity-grill-me','思路还模糊，想让助手追问关键取舍'],
    ['antigravity-plan','目标清楚，想在动手前确认做法'],
    ['antigravity-goal','已有明确验收条件，需要持续做完']
  ],
  [
    ['antigravity-automation','长期按固定节奏运行的工作'],
    ['antigravity-schedule','让当前对话稍后再跟进']
  ],
  [
    ['antigravity-cli-context','想知道当前对话的空间用在哪里'],
    ['antigravity-cli-usage','想知道模型还有多少可用配额'],
    ['antigravity-cli-credits','想查账户里的 AI 点数']
  ],
  [
    ['codex-fork','沿用背景，分出一条思路'],
    ['codex-side-chat','主线进行中，顺便问一件事'],
    ['codex-new','同一工作区，重新开一个话题'],
    ['codex-compact','保留主线，给长对话腾出空间']
  ]
]
export function alternatives(g,visible){
  const group=decisions.find(rows=>rows.some(([id])=>id===g.id))||[]
  return group.filter(([id])=>visible.has(id)).map(([id,reason])=>({guide:visible.get(id),reason}))
}

export function guideMarkdown(g){
  const {scenario,access,steps}=guideParts(g)
  return [
    g.summary,
    scenario&&'适用场景　'+scenario,access&&'使用前提　'+access,
    ...steps.map(({label,body},i)=>i+1+'. '+(label?label+'　':'')+body),
    '如何确认　'+g.check,'注意　'+g.note,'可选示例　'+g.example,'来源　'+g.source
  ].filter(Boolean).join('\n')
}
