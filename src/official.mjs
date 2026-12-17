// This feed combines CLI, mobile, web and desktop. A desktop feature can
// ship under the ChatGPT brand, and several announcements can share a date.
export const rssUrl='https://learn.chatgpt.com/docs/changelog/rss.xml'
export const maxFeed=8*1024*1024
const safe=s=>s.replace(/&(?:amp|lt|gt|quot|apos|#39);/g,m=>({
  '&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"
}[m])).replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/g,' ').trim()

export function officialItems(raw){
  if(typeof raw!=='string'||raw.length>maxFeed||!/<rss\b/.test(raw)||!/<\/rss>\s*$/.test(raw))throw Error('更新流不完整')
  const entries=[]
  for(const [,item] of raw.matchAll(/<item>(.*?)<\/item>/gs)){
    const title=safe(item.match(/<title>([^<]+)<\/title>/)?.[1]||'')
    const link=item.match(/<link>([^<]+)<\/link>/)?.[1]||''
    const anchor=/^https:\/\/(?:developers\.openai\.com\/codex|learn\.chatgpt\.com\/docs)\/changelog\/?#([a-z0-9-]{1,145})$/.exec(link)?.[1]
    const time=Date.parse(item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1])
    if(!title||!anchor||!Number.isFinite(time))continue
    const content=item.match(/<content:encoded>(.*?)<\/content:encoded>/s)?.[1]||''
    const desktop=/\b(?:macOS|Mac|desktop app)\b/i
    if(!/\bCodex\b/i.test(title)&&!desktop.test(title)&&
        !(/\/codex\/features\//.test(content)&&desktop.test(content)))continue
    entries.push({title,anchor,date:new Date(time).toISOString().slice(0,10),content})
  }
  return entries
}

export function briefs(raw){
  const entries=officialItems(raw)
  if(!entries.length)throw Error('无法识别更新流')
  const rows=new Map()
  for(const {title,anchor,date,content} of entries){
    if(!anchor.startsWith('codex-')||/\b(?:CLI|iOS|Android|windows.only|retiring|deprecat\w*|sunset)\b/i.test(title))continue
    const lines=content.split(/\r?\n/).map(s=>s.trim())
    const feature=lines.findIndex(s=>/^#+ (?:New features|What's new)\b/i.test(s))
    const generic=/^(?:Codex|ChatGPT)(?: desktop)? app(?: update)?$/i.test(title)
    if(generic&&feature<0)continue
    const start=feature+1
    const end=lines.findIndex((s,i)=>i>=start&&/^##+ /.test(s))
    const body=lines.slice(start,end<0?undefined:end).filter(s=>s&&!s.startsWith('#')).join(' ').slice(0,1200)
    const summary=safe(body.replace(/^[-*] /,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*_`]/g,''))
    if(!summary||/<[a-z!\/]/i.test(title+summary))continue
    rows.set(anchor,{anchor,date,title:title.slice(0,100),summary:summary.length>220?summary.slice(0,217)+'…':summary})
  }
  return [...rows.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,32)
}
