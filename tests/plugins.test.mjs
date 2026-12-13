import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { catalog } from '../src/catalog.mjs'
import { buildPlugins } from '../scripts/plugins.mjs'

const hosts = ['codex', 'antigravity']
const daily = vm.createContext({})
vm.runInContext(readFileSync(new URL('../plugins/common/suggest.js', import.meta.url), 'utf8'), daily)
const prompt = '私有输入-8390，请帮我解释 Git 分支。'
const events = {
  codex: { hook_event_name: 'UserPromptSubmit', session_id: 'primary', prompt },
  antigravity: {
    hookEventName: 'PreInvocation', invocationNum: 0, lastUserInput: prompt,
    conversationId: 'primary', rootConversationId: 'primary',
  },
}

function fixture(t, actual = false) {
  const home = mkdtempSync(join(tmpdir(), '一技 case '))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const release = join(home, 'release')
  if (!actual) for (const host of hosts) {
    const cards = Array.from({ length: host === 'codex' ? 30 : 31 }, (_, i) => ({
      id: host + '-' + i, title: host + ' 案例 ' + i, command: '/guide',
      summary: '查帮助', category: '查找', keywords: ['查询'], steps: ['打开帮助'],
      example: '示例提问', check: '返回指南', note: '首个案例', source: 'https://example.org/',
    }))
    writeFileSync(join(home, host + '.json'), JSON.stringify(cards))
  }
  buildPlugins(actual ? fileURLToPath(new URL('../content', import.meta.url)) : home, release)
  const paths = {
    codex: join(release, 'codex/plugins/agent-discovery'),
    antigravity: join(release, 'antigravity/agent-discovery'),
  }
  return { release, home, paths }
}
const json = path => JSON.parse(readFileSync(path, 'utf8'))

test('each ZIP contains one self-contained skill, the proper manifest and a native hook', t => {
  const { paths, release } = fixture(t)
  const market = json(join(release, 'codex/.agents/plugins/marketplace.json'))
  assert.equal(market.name, 'agent-discovery-local')
  assert.equal(join(release, 'codex', market.plugins[0].source.path), paths.codex)
  for (const host of hosts) {
    const archive = execFileSync('unzip', ['-Z1', join(release, host + '-mac.zip')], { encoding: 'utf8' })
    assert.match(archive, /agent-discovery\/plugin\.json/)
    if (host === 'codex') {
      assert.match(archive, /codex\/\.agents\/plugins\/marketplace\.json/)
      assert.match(archive, /agent-discovery\/\.codex-plugin\/plugin\.json/)
    }
    assert.equal(archive.split('\n').filter(s => s.endsWith('/SKILL.md')).length, 1)
    assert.equal(json(join(paths[host], 'plugin.json')).name, 'agent-discovery')
    const refs = join(paths[host], 'skills/guide/references')
    const index = readFileSync(join(refs, 'index.md'), 'utf8')
    const count = host === 'codex' ? 30 : 31
    for (let i = 0; i < count; i++) {
      const file = host + '-' + i + '.md'
      assert.ok(index.includes('(' + file + ')'))
      assert.match(readFileSync(join(refs, file), 'utf8'), /返回指南/)
    }
    assert.equal(readdirSync(refs).length, count + 1)
  }
  assert.match(json(join(paths.codex, 'hooks/hooks.json')).hooks.UserPromptSubmit[0].hooks[0].command, /PLUGIN_ROOT/)
  assert.match(json(join(paths.antigravity, 'hooks.json'))['agent-discovery-daily'].PreInvocation[0].command, /\.\/scripts/)
})

test('actual archives support guide → 分工 → host-specific example, check and source', t => {
  const { release } = fixture(t, true)
  for (const host of hosts) {
    const zip = join(release, host + '-mac.zip')
    const guide = (host === 'codex' ? 'codex/plugins/' : '') + 'agent-discovery/skills/guide/'
    const read = file => execFileSync('unzip', ['-p', zip, guide + file], { encoding: 'utf8' })
    assert.match(read('SKILL.md'), /references\/index\.md/)
    const index = read('references/index.md')
    const entry = index.split('\n').find(s => s.includes('分工')) || index.split('\n').find(s=>s.startsWith('- ['))
    const link = entry.match(/\(([a-z0-9-]+\.md)\)/)[1]
    const article = read('references/' + link)
    if(entry.includes('分工'))assert.match(article, host === 'codex' ? /子代理/ : /\/swarm/)
    assert.match(article, /## 可以这样问/)
    assert.match(article, /## 怎么验证/)
    const data = name => json(new URL('../content/' + name + '.json', import.meta.url))
    const cards = catalog({codex:data('codex'),antigravity:data('antigravity')},data('channel-v2'))[host]
    const dailyTips=JSON.parse(execFileSync('unzip',['-p',zip,(host==='codex'?'codex/plugins/':'')+'agent-discovery/scripts/tips.json'],{encoding:'utf8'}))
    assert.deepEqual(dailyTips.map(t=>t.title),cards.map(g=>g.title))
    assert.equal(index.split('\n').filter(l=>l.startsWith('- [')).length,cards.length)
    for (const card of cards) {
      assert.ok(index.includes('(' + card.id + '.md)'))
      const page = read('references/' + card.id + '.md')
      for (const part of [...card.steps, card.example, card.check, card.note, card.source]) {
        assert.ok(page.includes(part))
      }
    }
  }
})

test('calendar arithmetic wraps before and after the epoch and ignores DST', () => {
  const tips = Array.from({ length: 30 }, (_, i) => i)
  for (const [date, expected] of [['2026-12-12',29], ['2026-12-13',0], ['2027-01-12',0], ['2027-03-15',2]]) {
    assert.equal(daily.tipForDate(date, tips), expected)
  }
})

test('structured, automated, subagent and invalid requests do not qualify', () => {
  for (const host of hosts) {
    assert.ok(daily.eligible(host, events[host]))
    const field = host === 'codex' ? 'prompt' : 'lastUserInput'
    for (const text of ['', '只输出 JSON', 'Return CSV only', '严格按以下格式回答', '定时任务', '请用一技之长查一下', '/help', '请用 3 个字回答', '仅列出两个题目', '回复 OK 即可', '别再给我推荐技巧了']) {
      assert.equal(daily.eligible(host, { ...events[host], [field]: text }), false)
    }
    for (const extra of [{ source: 'automation' }, { isSubagent: true }, { agent_id: 'child' }, { automationId: 'x' }]) {
      assert.equal(daily.eligible(host, { ...events[host], ...extra }), false)
    }
  }
  for (const extra of [{ invocationNum: 1 }, { rootConversationId: null }, { conversationId: 'worker' }]) {
    assert.equal(daily.eligible('antigravity', { ...events.antigravity, ...extra }), false)
  }
})

function runHook({ paths, home }, host, input, extraEnv = {}) {
  const codex = host === 'codex'
  const root = paths[host]
  const command = codex
    ? json(join(root,'hooks/hooks.json')).hooks.UserPromptSubmit[0].hooks[0].command
    : json(join(root,'hooks.json'))['agent-discovery-daily'].PreInvocation[0].command
  return new Promise((resolve, reject) => {
    const proc = spawn('/bin/sh', ['-c', command], {
      cwd: codex ? home : root,
      env: { HOME: home, PATH: '/bin:/usr/bin', PLUGIN_ROOT: codex ? root : '', ...extraEnv },
    })
    let out = '', err = ''
    proc.stdout.on('data', part => { out += part })
    proc.stderr.on('data', part => { err += part })
    proc.on('error', reject)
    proc.on('close', code => code || err ? reject(new Error(host + ' hook failed')) : resolve(out.trim()))
    proc.stdin.end(input)
  })
}

test('macOS hooks race safely across sessions and write no prompts', { skip: process.platform !== 'darwin' }, async t => {
  const data = fixture(t)
  for (const host of hosts) {
    const input = JSON.stringify(events[host])
    assert.equal(await runHook(data, host, '{'), '{}')
    for (const extra of [{ source: 'automation' }, { isSubagent: true },
      { lastUserInput: 'JSON only', prompt: 'JSON only' }]) {
      assert.equal(await runHook(data, host, JSON.stringify({ ...events[host], ...extra })), '{}')
    }
    assert.equal(await runHook(data, host, input, { CI: 'yes' }), '{}')
    assert.equal(await runHook(data, host, input, { HOME: '/dev/null' }), '{}')
    const results = await Promise.all(Array.from({ length: 6 }, (_, i) => runHook(data, host,
      input.replaceAll('primary', 'thread' + i))))
    const messages = results.filter(x => x !== '{}')
    assert.equal(messages.length, 1)
    const result = JSON.parse(messages[0])
    const context = host === 'codex' ? result.hookSpecificOutput.additionalContext : result.injectSteps[0].systemMessage.systemMessage
    assert.match(context, /每日一技/)
    assert.ok(context.includes(host + ' 案例'))
    assert.ok(!context.includes(prompt))
    assert.equal(await runHook(data, host, input), '{}')
    const state = join(data.home, 'Library/Application Support/agent-discovery', host)
    const days = readdirSync(state)
    assert.equal(days.length, 1)
    assert.match(days[0], /^\d{4}-\d{2}-\d{2}$/)
    assert.deepEqual(readdirSync(join(state, days[0])), [])
  }
})
