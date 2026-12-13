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
export function searchIndex(list) {
  const idx = new MiniSearch({fields:['title','command','terms','summary','body'], tokenize:tokens})
  const data = list.map(g=>({...g, terms:[...g.keywords,g.category,product(g)].join(' '), body:g.steps.join(' ')+' '+g.example}))
  idx.addAll(data)
  return (query) => {
    const raw = query.trim().toLowerCase()
    const q = raw.replace(/^(我想知道|我想|如何|怎么|请问|能不能|请帮我|帮我)+/,'').replace(/[？?。]+$/,'').replace(/这[个次]/g,'') || raw
    if (!q) return list
    if(Object.hasOwn(products,q))return list.filter(g=>product(g)===q)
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
