import {createHash} from 'node:crypto'

const hash = text => createHash('sha256').update(text).digest('hex')
const slug = key => key.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const configPath = 'openai/codex/main/codex-rs/core/config.schema.json'
const changelog = 'https://learn.chatgpt.com/docs/changelog'

// openai/skills is deprecated. A catalog entry may require a third-party plugin.
// Read only the Git tree. Never fetch, install or execute an upstream SKILL.md.
function skills(raw) {
  const {tree,truncated} = JSON.parse(raw)
  if (truncated !== false || !Array.isArray(tree)) throw Error('插件目录不完整')
  const rows = []
  for (const entry of tree) {
    const match = /^plugins\/([a-z0-9][a-z0-9._-]*)\/skills\/([a-z0-9][a-z0-9._-]*)\/SKILL\.md$/i.exec(entry.path)
    if (!match || entry.type !== 'blob' || !['100644','100755'].includes(entry.mode)) continue
    if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(entry.sha)) throw Error('技能缺少 Git 摘要')
    const [,plugin,skill] = match
    rows.push({
      id:'skill-'+slug(plugin+'-'+skill).slice(0,118)+'-'+hash(entry.path).slice(0,12),
      title:(plugin+' · '+skill).slice(0,200), kind:'技能',
      url:'https://github.com/openai/plugins/blob/main/'+entry.path,
      detail:'OpenAI 插件目录收录的技能。核对插件提供方、可用端、授权和安装条件后再编写用法。',
      fingerprint:hash(entry.sha)
    })
  }
  return rows
}

function config(raw) {
  const {title,properties} = JSON.parse(raw)
  if (title !== 'ConfigToml' || !properties || Array.isArray(properties)) throw Error('无法识别配置结构')
  // Top-level settings only. Changing nested options also changes the parent fingerprint.
  return Object.entries(properties).map(([key,value])=>{
    if (!/^[a-z][a-z0-9_]{0,120}$/.test(key) || !value || typeof value !== 'object') throw Error('配置键无效')
    const type = ['object','array','string','boolean','integer','number'].includes(value.type)
      ? '，类型为 '+value.type : ''
    return {
      id:'config-'+slug(key), title:'config.toml · '+key, kind:'配置',
      url:'https://github.com/openai/codex/blob/main/codex-rs/core/config.schema.json',
      detail:'开发分支中的顶层配置 '+key+type+'。发布前对照稳定版的配置文档，核实作用范围和默认值。',
      fingerprint:hash(JSON.stringify(value))
    }
  })
}

// This RSS feed also contains unrelated ChatGPT releases. Keep Codex entries
// and canonical anchors only. No HTML or free-form update body leaves the parser.
const topics = [
  ['技能',/\bskills?\b/i], ['插件',/\bplugins?\b/i], ['快捷键',/shortcut|hotkey/i],
  ['配置',/settings|config\.toml/i], ['代码审查',/code review|pull request/i],
  ['协作',/subagent|multi-agent/i], ['浏览器',/browser/i], ['自动化',/automation|hooks?/i]
]
function updates(raw) {
  if (!/<rss\b/.test(raw) || !/<\/rss>\s*$/.test(raw)) throw Error('更新流不完整')
  const rows = []
  for (const [,item] of raw.matchAll(/<item>(.*?)<\/item>/gs)) {
    const title = item.match(/<title>([^<]+)<\/title>/)?.[1]?.replaceAll('&amp;','&').trim()
    if (!title || !/\bCodex\b/i.test(title)) continue
    const link = item.match(/<link>([^<]+)<\/link>/)?.[1] || ''
    const anchor = /^https:\/\/(?:developers\.openai\.com\/codex|learn\.chatgpt\.com\/docs)\/changelog\/?#([a-z0-9-]{1,145})$/.exec(link)?.[1]
    const time = Date.parse(item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1])
    if (!anchor || !Number.isFinite(time)) continue
    const date = new Date(time).toISOString().slice(0,10)
    const content = item.match(/<content:encoded>(.*?)<\/content:encoded>/s)?.[1] || ''
    const labels = topics.filter(([,pattern])=>pattern.test(content)).map(([name])=>name)
    rows.push({
      id:'update-'+anchor, title:(date+' · '+title).slice(0,200), kind:'更新',
      url:changelog+'#'+anchor,
      detail:(labels.length ? '更新记录提及'+labels.join('、')+'。' : '官方更新记录。')+'核对客户端、版本和开放范围后再推荐。',
      fingerprint:hash(content || title)
    })
  }
  return rows
}

const sources = [
  ['插件目录','https://api.github.com/repos/openai/plugins/git/trees/main?recursive=1',skills],
  ['配置结构','https://raw.githubusercontent.com/'+configPath,config],
  ['更新日志',changelog+'/rss.xml',updates]
]

export async function discover(read) {
  const items = [], errors = []
  for (const [name,url,parse] of sources) {
    try {
      const rows = parse(await read(url))
      if (!rows.length || new Set(rows.map(v=>v.id)).size !== rows.length) throw Error('条目为空或标识重复')
      items.push(...rows)
    } catch (error) {
      errors.push('Codex '+name+' · '+String(error.message || error).slice(0,140))
    }
  }
  return {items,errors}
}
