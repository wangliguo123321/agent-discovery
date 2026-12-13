import MiniSearch from 'minisearch'

export const products = {codex:'Codex', antigravity:'Antigravity'}
export const product = g => g.id.split('-')[0]
export const categories = ['技能','效率','协作','浏览器','配置','自动化','扩展']
export const feedVersion = 'https://jsonfeed.org/version/1.1'
export const dayNumber = (d = new Date()) =>
  Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026,11,13)) / 86400000)
export function pickDaily(entries, d) {
  const n = entries.length
  return entries[((dayNumber(d) % n) + n) % n]
}

export function verify(groups) {
  const ids = new Set()
  for (const key of Object.keys(products)) {
    if (!groups[key]?.length) throw Error('缺少手册 ' + key)
    for (const g of groups[key]) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(g.id) || product(g)!==key || ids.has(g.id)) throw Error('条目标识错误或重复 '+g.id)
      ids.add(g.id)
      if (!categories.includes(g.category)) throw Error(g.id + ' 分类异常')
      for (const k of ['title','summary','command','example','note','check','source']) {
        if(typeof g[k]!=='string' || !g[k].trim()) throw Error(g.id+' 缺少 '+ k)
      }
      for (const k of ['keywords','steps']) {
        if(!Array.isArray(g[k]) || !g[k].length || !g[k].every(e=>typeof e==='string'&&e.trim())) throw Error(g.id+' 缺少 '+k)
      }
      const u = new URL(g.source)
      const sites = key === 'codex' ? ['learn.chatgpt.com','help.openai.com','developers.openai.com','openai.com','platform.openai.com'] : ['antigravity.google','developers.google.com','codelabs.developers.google.com']
      if (u.protocol!=='https:' || u.username || u.password || !sites.includes(u.hostname)) throw Error(g.id+' 非官方来源 '+u.href)
    }
  }
  return ids
}

const tokens = s => {
  const result = []
  for(const part of s.toLowerCase().match(/[\p{Script=Han}]+|[a-z0-9]+|[⌥⌘⇧⌃]/gu) || []) {
    if(!/[\p{Script=Han}]/u.test(part) || part.length<2) result.push(part)
    else {
      for(let i=1;i<part.length;i++) result.push(part.slice(i-1,i+1))
      result.push(...part)
    }
  }
  return result
}

// Match common questions against the current edition's own keywords. A sample
// mentioning a weekly report is not necessarily a lesson about weekly reports.
const taskTerms = [
  [/^(?:每周|每星期|定时)?(?:自动)?(?:帮我)?(?:写|生成|整理|做|汇总)?(?:一?[份篇个])?(?:本周|这周|上周)?的?(?:工作|项目)?周报$/, ['周报']],
  [/^(?:多个|几个|一组|多位|多)(?:助手|代理|智能体|agents?)(?:一起|同时)?(?:分工|分工合作|协作|分头做事|并行|并行工作|合作)?$/, ['多智能体','团队协作','后台分工']],
  [/^(?:新手|小白|入门|新手入门|新手教程|新手怎么用|能做什么|怎么用|如何使用)$/, ['使用指南','切换项目','技能列表','规划模式']],
  [/^(?:安装|配置|添加)(?:一个)?(?:技能|skills?)$|^技能安装$/, ['技能目录','用户级','官方技能','安装插件','插件市场']],
  [/^(?:省|节省|减少|降低)tokens?(?:消耗|用量)?$|^tokens?太贵了?$/, ['思考深度','压缩会话','精简对话']],
  [/^(?:查找?|找回?|搜索)?(?:历史|以前的|之前的)?(?:聊天|对话)记录$/, ['查找聊天','旧聊天','恢复对话']]
]
function taskMatches(list,query) {
  const hostPattern=/\b(?:antigravity|codex)\b/g
  const hosts=query.match(hostPattern)||[]
  const task=query.replace(hostPattern,'').replace(/\s+/g,'')
  const phrase=hosts.length&&/^(?:怎么|如何)?(?:用|使用)$/.test(task)?'入门':task
    .replace(/^(?:在|让|用|给|中|里|帮我|怎么|如何)+/,'')
  const applicable=g=>!hosts.length||hosts.includes(product(g))
  const slash=/\/[a-z][a-z0-9_-]*/g
  const commands=phrase.match(slash)
  if(commands?.length>1 && /^[\p{Script=Han}、，,]*$/u.test(phrase.replace(slash,''))){
    // A compound exercise can itself have a literal command like "/plan /grill-me".
    const exact=list.filter(g=>g.command.toLowerCase()===query)
    if(exact.length)return exact
    return list.filter(g=>applicable(g)&&commands.includes(g.command.toLowerCase()))
  }
  const aliases=taskTerms.find(([pattern])=>pattern.test(phrase))?.[1]
  if(!aliases)return null
  const terms=[phrase,...aliases]
  const rank=g=>terms.findIndex(term=>g.title===term||g.command===term||g.keywords.includes(term))
  return list.filter(g=>applicable(g)&&rank(g)>=0)
    .sort((a,b)=>rank(a)-rank(b))
}
export function searchIndex(list) {
  const idx = new MiniSearch({fields:['title','command','terms','summary','body'], tokenize:tokens})
  const data = list.map(g=>({...g, terms:[...g.keywords,g.category,product(g)].join(' '), body:g.steps.join(' ')+' '+g.example}))
  idx.addAll(data)
  return (query) => {
    const raw = query.trim().toLowerCase()
    const q = raw.replace(/^(我想知道|我想|如何|怎么|请问|能不能|请帮我|帮我)+/,'').replace(/[？?。]+$/,'').replace(/这[个次]/g,'') || raw
    if (!q) return list
    if(Object.hasOwn(products,q))return list.filter(g=>product(g)===q)
    const matches=taskMatches(list,q)
    if(matches)return matches
    if(/^[\/$@]/.test(q))return list.filter(g=>[g.command,...g.keywords].some(v=>v.toLowerCase().startsWith(q)))
    const literal = list.filter(g=>[g.title,g.command,...g.keywords,g.summary,g.category,g.example,...g.steps].some(v=>v.toLowerCase().includes(q)))
    const scores = new Map(idx.search(q, {prefix:t=>/^[a-z]/.test(t),boost:{command:7,title:4,terms:3}}).map(m=>[m.id,m.score]))
    const parts=tokens(q)
    const latin=parts.filter(x=>/^[a-z0-9]+$/.test(x))
    const chars = new Set(parts.filter(x=>x.length===1))
    const weight = g=>{
      const c = g.command.toLowerCase()
      const t = [g.title,c,g.terms,g.summary,g.category,g.body].join(' ').toLowerCase()
      if(latin.some(k=>!t.includes(k)))return 0
      if(c===q || c==='/'+q) return 1e8
      if(t.includes(q)) return 1e4 + (scores.get(g.id)||0)
      if(literal.length || (chars.size===2 && ![...chars].every(k=>t.includes(k))))return 0
      if(chars.size>2 && [...chars].filter(k=>t.includes(k)).length < chars.size*0.6) return 0
      if(chars.size>=2 && !parts.some(k=>k.length>1 && t.includes(k)))return 0
      return scores.get(g.id)||0
    }
    return data.map((g,i)=>[list[i],weight(g)]).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).map(([g])=>g)
  }
}

// 外部消息只允许纯文本。链接、HTML、附件和第三方动作均不传递到 UI。
export function parseFeed(doc, local=false) {
  function valid(v,n) {return typeof v==='string' && v.trim().length>0 && v.length<=n}
  if(doc?.version!==feedVersion || !valid(doc.title,80) || !Array.isArray(doc.items) || !doc.items.length || doc.items.length>100)
    throw Error('请提供 JSON Feed 1.1 文件，包含 1 至 100 条消息')
  const ids = new Set()
  return doc.items.map(it=>{
    if(!it || !valid(it.id,180) || ids.has(it.id) || !valid(it.title,160) || !valid(it.content_text,3000) ||
       !valid(it.date_published,40) || !Number.isFinite(Date.parse(it.date_published)))
      throw Error('请检查消息的唯一 ID、标题、文本和发布日期')
    ids.add(it.id)
    return {id:JSON.stringify([local?'import':'built-in',doc.title,it.id]), from:doc.title,
      title:it.title.trim(), text:it.content_text.trim(), date:it.date_published,
      guide:local?undefined:it._guide, kind:local?'本地导入':'手册更新'}
  })
}
