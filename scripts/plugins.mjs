import {guideParts} from '../src/guide.mjs'
import { archive } from './archive.mjs'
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
  const prompts = ['每周五都要整理项目进展，有什么省事办法？', '我想让多个助手分工，怎么安排？']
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
    'description: 用户想每周整理进展、复用会议待办流程、并行分工、先规划再动手或沿用背景分开试两种方案时，按目标匹配 ' + product + ' 的一项实用能力。也用于查询用法、配置和命令。',
    '---',
    '',
    '# 一技之长 · ' + product,
    '',
    '1. 用户只说目标也能用。先读 references/index.md，按目标选择最相关的一项，比较多种做法时按需多选。只打开选中的 references/<id>.md。',
    '2. 优先交付用户要的结果。能省事时用一两句说明对应功能的入口和如何确认生效。无匹配、只要成品、拒绝建议或限定输出时不附加。无需提产品品牌或要求用户说口令。',
    '3. 直接问用法时讲清前提、步骤和限制，保留官方出处。若未收录就如实说明。离线资料不能证明当前环境已启用某功能。不要自行执行示例、联网、安装、改配置、安排任务或触发计费。',
    '4. 收到每日一技提示时与本轮相关建议合并，优先贴合用户目标，不重复展示。没有每日提示仍可按目标提供具体做法。',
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
        id: card.id, title: card.title, summary: card.summary, command: card.command, topics: topicsFor(card)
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
      writeFileSync(join(stage, zip), archive(codex ? stage : folder, [codex ? host : name]))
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
