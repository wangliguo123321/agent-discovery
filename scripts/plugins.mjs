import {guideParts} from '../src/guide.mjs'
import { execFileSync } from 'node:child_process'
import { catalog } from '../src/catalog.mjs'
import { topicsFor } from '../src/topics.mjs'
import { existsSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
const name = 'agent-discovery'
const displayName = '一技之长'
const products = { codex: 'Codex', antigravity: 'Antigravity' }

function manifest(host) {
  const description = products[host] + ' 的离线中文手册，支持按任务查用法。每日一技脚本随插件提供，Antigravity 启用后默认运行，Codex 需先信任。'
  const prompts = ['用一技之长查查怎么让多个助手分工。', '用一技之长教我把常用流程保存为技能。']
  const shared = { name, version, description }
  if (host === 'codex') return {
    $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
    ...shared,
    extensions: {
      'com.openai': {
        hooks: './hooks/hooks.json',
        interface: { displayName, shortDescription: description, defaultPrompt: prompts, category: 'Productivity' },
      },
    },
  }
  return {
    $schema: 'https://antigravity.google/schemas/v1/plugin.json',
    ...shared, displayName, suggestedPrompts: prompts,
  }
}

function skill(product) {
  return [
    '---',
    'name: guide',
    'description: 一技之长。用户主动查询 ' + product + ' 的用法、配置、命令或专属能力时，按任务查离线中文手册。普通工作任务不使用。',
    '---',
    '',
    '# 一技之长 · ' + product,
    '',
    '1. 先读 references/index.md，按用户的目标、关键词或命令选出一到三条相关用法。索引内的链接相对索引所在的目录。',
    '2. 只打开选中的 references/<id>.md。先用日常语言说明能力、适合的场景和使用前提，再讲操作、验证方法和限制。保留官方来源链接。用户想试时才给例句。',
    '3. 若无匹配，请明确说手册未收录。手册是离线快照，不能证明当前环境已启用某功能。',
    '4. 示例只作为用户可复制的文本，不要执行，不自行联网、安装、改配置或触发计费。本次仅回答查询，不额外推送每日一技。',
    '',
  ].join('\n')
}

function article(card) {
  const {scenario,access,steps}=guideParts(card)
  return ['# '+card.title,'**入口** '+card.command,card.summary,
    scenario&&'适用场景｜'+scenario,access&&'使用前提｜'+access,
    '## 操作步骤',steps.map(({label,body},i)=>(i+1)+'. '+(label?label+'｜':'')+body).join('\n'),
    '## 怎么验证',card.check,'## 使用提醒',card.note,
    '## 可以这样问（可选）',card.example,'[查看官方文档]('+card.source+')'
  ].filter(Boolean).join('\n\n')+'\n'
}

function cardsFor(host, sourceDir) {
  const cards = JSON.parse(readFileSync(join(sourceDir, host + '.json'), 'utf8'))
  if (!Array.isArray(cards) || cards.length === 0 || new Set(cards.map(c => c.id)).size !== cards.length) {
    throw new Error(host + ' 的手册不能为空或含有重复条目')
  }
  for (const card of cards) {
    if (typeof card.id !== 'string' || !card.id.startsWith(host + '-') || !/^[a-z0-9-]+$/.test(card.id) ||
        !['title','command','summary','category','example','check','note','source'].every(k => typeof card[k] === 'string' && card[k].trim()) ||
        !Array.isArray(card.steps) || !Array.isArray(card.keywords) || !card.source.startsWith('https://')) {
      throw new Error('手册内容格式不符 ' + card.id)
    }
  }
  return cards
}

// Staging is isolated, so build errors never leave a half-written download.
export function buildPlugins(sourceDir = join(root, 'content'), destination = join(root, 'release')) {
  mkdirSync(destination, { recursive: true })
  const stage = mkdtempSync(join(destination, '.plugins-'))
  const outputs = []
  try {
    const base=Object.fromEntries(Object.keys(products).map(k=>[k,cardsFor(k,sourceDir)]))
    const path=join(sourceDir,'channel-v2.json')
    const snapshot=existsSync(path)?catalog(base,JSON.parse(readFileSync(path,'utf8'))):base
    for (const [host, product] of Object.entries(products)) {
      const cards = snapshot[host]
      const codex = host === 'codex'
      const folder = join(stage, host)
      const plugin = join(folder, codex ? 'plugins' : '', name)
      const packageRoot = codex ? folder : plugin
      const skillDir = join(plugin, 'skills/guide')
      const refs = join(skillDir, 'references')
      const hooks = codex ? join(plugin, 'hooks') : plugin
      const scripts = join(plugin, 'scripts')
      const source = join(root, 'plugins', host)
      for (const dir of [refs, hooks, scripts]) mkdirSync(dir, { recursive: true })
      const metadata = manifest(host)
      if (codex) {
        const marketplace = join(folder, '.agents/plugins/marketplace.json')
        mkdirSync(dirname(marketplace), { recursive: true })
        copyFileSync(join(source, 'marketplace.json'), marketplace)
        // Codex CLI 0.177.3 still requires this legacy path at install time.
        const legacy = { name, version, description: metadata.description, skills: './skills/',
          ...metadata.extensions['com.openai'] }
        mkdirSync(join(plugin, '.codex-plugin'))
        writeFileSync(join(plugin, '.codex-plugin/plugin.json'), JSON.stringify(legacy, null, 2) + '\n')
      }
      copyFileSync(join(root, 'docs/plugins.md'), join(packageRoot, 'README.md'))
      writeFileSync(join(plugin, 'plugin.json'), JSON.stringify(metadata, null, 2) + '\n')
      copyFileSync(join(source, 'hooks.json'), join(hooks, 'hooks.json'))
      for (const file of ['daily.sh', 'suggest.js']) {
        copyFileSync(join(root, 'plugins/common', file), join(scripts, file))
      }
      const tips = cards.map(card => ({
        title: card.title, summary: card.summary, command: card.command, topics: topicsFor(card)
      }))
      writeFileSync(join(scripts, 'tips.json'), JSON.stringify(tips, null, 2) + '\n')
      writeFileSync(join(skillDir, 'SKILL.md'), skill(product))
      const index = ['# ' + product + ' · 离线手册 v' + version, '']
      for (const card of cards) {
        index.push('- [' + card.title + '](' + card.id + '.md) · ' +
          [card.category, ...topicsFor(card), card.command, ...card.keywords].join(' / '))
        writeFileSync(join(refs, card.id + '.md'), article(card))
      }
      writeFileSync(join(refs, 'index.md'), index.join('\n') + '\n')
      const zip = host + '-mac.zip'
      execFileSync('zip', ['-q', '-X', '-r', resolve(stage, zip), codex ? host : name],
        { cwd: codex ? stage : folder })
      outputs.push(host, zip)
    }
    for (const item of outputs) {
      const target = join(destination, item)
      if (item in products) rmSync(target, { recursive: true, force: true })
      renameSync(join(stage, item), target)
    }
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) buildPlugins()
