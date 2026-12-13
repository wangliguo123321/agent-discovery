import {createHash} from 'node:crypto'

// Google lists the JSON indexes in https://antigravity.google/llms.txt.
// Read metadata only. No skill instructions, scripts or remote links are followed.
const site = 'https://antigravity.google'
const treeURL = 'https://api.github.com/repos/google/skills/git/trees/main?recursive=1'
const surfaces = {hub:'App', cli:'CLI', ide:'IDE'}
const text = value => typeof value==='string' ? value.replace(/\s+/g,' ').trim() : ''
const hash = value => createHash('sha256').update(value).digest('hex')

async function index(read, path) {
  const data = JSON.parse(await read(site+'/api/'+path+'.json'))
  if(data?.schemaVersion!==1) throw Error('无法识别的索引版本')
  return data
}

function guides({docs}, pages) {
  const items = []
  for(const doc of docs) {
    if(!['Antigravity App','Antigravity CLI','Antigravity for IDEs','Migration'].includes(doc?.section)
      && doc?.id!=='cheatsheet') continue
    if(typeof doc.id!=='string' || doc.id.length>170 || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(doc.id) || doc.url!=='/docs/'+doc.id+'/' ||
      !/^[0-9a-f]{16,64}$/.test(doc.sha)) throw Error('文档路径或摘要异常')
    const title = text(pages[doc.id]?.title) || text(doc.title)
    if(!title || title.length>200) throw Error('文档标题异常')
    const kind = /skills|commands\/learn$/.test(doc.id) ? '技能'
      : /settings|customization|rules|permissions|plugins|hooks|sandbox|mcp|statusline|cli\/using|cli\/title|sidecars/.test(doc.id) ? '配置' : '用法'
    const area = doc.section==='Migration' ? '迁移指南' : doc.section
    items.push({id:'doc-'+doc.id.replaceAll('/','-'),title,kind,url:site+doc.url,
      detail:area+' · 核对适用版本、入口和使用限制，再补充一个可复现的例子。',fingerprint:hash(doc.sha)})
  }
  return items
}

function releases({latest}) {
  const items = []
  for(const [key,label] of Object.entries(surfaces)) {
    const release = latest?.[key]
    if(!release) continue
    const {version,date,url,highlights} = release
    if(!/^\d+\.\d+\.\d+$/.test(version) || !/^\d{4}-\d\d-\d\d$/.test(date)
      || url!=='/docs/changelog/?tab='+key+'#rel-'+key+'-'+version) throw Error('版本或变更记录链接异常')
    const terms = {skill:'技能',customization:'自定义',plugin:'插件',setting:'设置',browser:'浏览器',command:'命令',workflow:'工作流',permission:'权限',agent:'智能体',mcp:'MCP'}
    const topics = Object.keys(terms).filter(word=>Array.isArray(highlights) && highlights.some(line=>text(line).toLowerCase().includes(word)))
    const detail = date+' · 核对本次更新对既有用法的影响。'+(topics.length ? '涉及'+topics.map(word=>terms[word]).join('、')+'。' : '')
    items.push({id:'release-'+key+'-'+version.replaceAll('.','-'),title:'Antigravity '+label+' '+version,kind:'更新',url:site+url,detail,
      fingerprint:hash(JSON.stringify([version,date,highlights]))})
  }
  return items
}

function skills({tree,truncated}) {
  if(truncated!==false) throw Error('GitHub 未返回完整技能目录')
  const seen = new Set(), items = []
  // Prefer the standalone copy when the same Google skill is also packaged in plugins.
  const files = tree.filter(f=>f?.type==='blob' && ['100644','100755'].includes(f.mode) && f.path?.endsWith('/SKILL.md'))
  files.sort((a,b)=>Number(a.path.startsWith('plugins/'))-Number(b.path.startsWith('plugins/')))
  for(const {path,sha} of files) {
    if(!/^(?:plugins\/[a-z0-9][a-z0-9_.-]*\/[a-z0-9][a-z0-9_.-]*\/skills|skills\/[a-z0-9][a-z0-9_.-]*)\/[a-z0-9][a-z0-9_.-]*\/SKILL\.md$/i.test(path)
      || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sha) || path.length>300) continue
    const parts = path.split('/'), title = parts.at(-2)
    if(seen.has(title+':'+sha)) continue
    seen.add(title+':'+sha)
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,118)
    items.push({id:'skill-'+slug+'-'+hash(path).slice(0,12),title:title.slice(0,200),kind:'技能',
      url:'https://github.com/google/skills/blob/main/'+path,fingerprint:hash(sha),
      detail:'Google 官方技能库 · '+parts[1].slice(0,90)+'。需另行安装，请核对适用工具和授权要求。'})
  }
  return items
}

export async function discover(read) {
  const items = [], errors = []
  async function collect(name,run) {
    try {
      const result = await run()
      if(!result.length) throw Error('无有效条目')
      items.push(...result)
    } catch(e) {errors.push(name+' · '+e.message)}
  }
  await collect('Antigravity 文档',async()=>{
    const data = await index(read,'learning-index')
    let pages = {}
    try {
      const zh = await index(read,'i18n/zh-CN/docs-index')
      if(zh.locale!=='zh-CN' || !zh.pages || typeof zh.pages!=='object') throw Error('中文索引格式异常')
      pages = zh.pages
    } catch(e) {errors.push('Antigravity 中文标题不可用，回退到英文 · '+e.message)}
    return guides(data,pages)
  })
  await collect('Antigravity 版本',async()=>releases(await index(read,'releases')))
  await collect('Google 技能库',async()=>skills(JSON.parse(await read(treeURL))))
  return {items,errors}
}
