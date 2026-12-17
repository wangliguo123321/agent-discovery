import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readArchive } from '../scripts/archive.mjs'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { catalog } from '../src/catalog.mjs'
import { dailyPool, topics, topicsFor } from '../src/topics.mjs'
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
    const archive = Object.keys(readArchive(readFileSync(join(release, host + '-mac.zip')))).join('\n')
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
    const contents = readArchive(readFileSync(zip))
    const read = file => contents[guide + file].toString('utf8')
    assert.match(read('SKILL.md'), /references\/index\.md/)
    assert.match(read('SKILL.md'), /按目标匹配/)
    assert.doesNotMatch(read('SKILL.md'), /普通工作任务不使用/)
    const index = read('references/index.md')
    const entry = index.split('\n').find(s => s.includes('分工')) || index.split('\n').find(s=>s.startsWith('- ['))
    const link = entry.match(/\(([a-z0-9-]+\.md)\)/)[1]
    const article = read('references/' + link)
    if(entry.includes('分工'))assert.match(article, host === 'codex' ? /子代理/ : /\/swarm/)
    assert.match(article, /## 可以这样问/)
    assert.match(article, /## 怎么验证/)
    const data = name => json(new URL('../content/' + name + '.json', import.meta.url))
    const cards = catalog({codex:data('codex'),antigravity:data('antigravity')},data('channel-v2'))[host]
    const dailyTips=JSON.parse(contents[(host==='codex'?'codex/plugins/':'')+'agent-discovery/scripts/tips.json'])
    assert.deepEqual(dailyTips.map(t=>t.id),cards.map(g=>g.id))
    assert.deepEqual(dailyTips.map(t=>t.title),cards.map(g=>g.title))
    assert.deepEqual(dailyTips.map(t=>t.topics),cards.map(topicsFor))
    for (const topic of topics) {
      const matches = dailyPool(cards, topic)
      for (const date of ['2026-12-12','2026-12-13','2027-03-15']) {
        const expected = daily.tipForDate(date, matches)
        assert.equal(daily.tipForDate(date, dailyTips, topic)?.title, expected?.title)
      }
    }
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

test('natural goals select a live host guide, respecting topic limits and retired guides', t => {
  const data = fixture(t, true)
  const stamp = '2026-12-14'
  const examples = [
    ['每周五都要整理项目进展，先帮我写好，再告诉我以后怎么省事。', 'scheduled-report', 'automation'],
    ['项目进展怎么设个定时任务？', 'scheduled-report', 'automation'],
    ['不要替我运行，怎么让多个助手分工？', 'subagents', 'swarm'],
    ['同一段背景分别写两个版本，各自反复改，但又不想互相干扰。', 'fork', 'fork'],
    ['需求还没定，想先把事情拆清楚再开工。', 'plan', 'plan'],
    ['能帮我把会议纪要整理成待办吗？', 'skill-creator', 'learn'],
    ['帮我核对年报里上期重述的数据。', 'report-restatement', 'quarter-brief'],
  ]
  for (const host of hosts) {
    const field = host === 'codex' ? 'prompt' : 'lastUserInput'
    const tips = json(join(data.paths[host], 'scripts/tips.json'))
    for (const [goal, codex, ag] of examples) {
      const text = '私有资料-8390。'+goal
      assert.ok(daily.eligible(host, { ...events[host], [field]: text }), goal)
      const expected = host + '-' + (host === 'codex' ? codex : ag)
      const tip = daily.tipForDate(stamp, tips, undefined, host, text)
      assert.equal(tip.id, expected, goal)
      const context = JSON.stringify(daily.suggestion(host, stamp, tips, undefined, text))
      assert.ok(context.includes(tip.title))
      assert.doesNotMatch(context, /私有资料|8390|一技之长/)
      assert.match(context, /合并为一条/)
      if (host === 'codex') {
        assert.match(context, /已有的进度说明或相关答复/)
        assert.doesNotMatch(context, /每日一技|末尾/)
      } else {
        assert.match(context, /每日一技/)
      }
    }
    const select = (pool, topic) => daily.tipForDate(stamp, pool, topic, host, '每周五整理周报')
    const fallback = (pool, topic) => host === 'codex' ? undefined : daily.tipForDate(stamp, pool, topic)
    assert.equal(select(tips, '投资研究'), fallback(tips, '投资研究'))
    assert.equal(select(tips, '办公写作').id, host === 'codex' ? 'codex-scheduled-report' : 'antigravity-automation')
    assert.equal(select(tips, '无效'), undefined)
    const retired = tips.filter(tip => tip !== select(tips))
    assert.equal(select(retired), fallback(retired))
    assert.equal(daily.tipForDate(stamp, tips, undefined, host, prompt), fallback(tips))
    assert.equal(daily.tipForDate(stamp, tips, undefined, host), daily.tipForDate(stamp, tips))
  }
})

test('Codex matches Mac assistance without assuming access or passing through user data', () => {
  const stamp = '2026-12-16'
  const card = { id: 'codex-skydive', title: '一起操作电脑', command: 'Skydive', summary: '用语音指挥 Mac', topics: ['Agent 使用'] }
  const other = { ...card, id: 'codex-plan', title: '先讨论', command: '/plan' }
  const tips = [other, card]
  const prompts = ['我想用语音指挥 Mac 切换应用', '在屏幕上圈出该点的按钮', '能跨应用操作吗？', '操作电脑时我能随时纠正吗？', 'Skydive 怎么用？']
  for (const goal of prompts) {
    const text = '隐私-8390。' + goal
    assert.ok(daily.eligible('codex', { ...events.codex, prompt: text }))
    const { additionalContext } = daily.suggestion('codex', stamp, tips, 'Agent 使用', text).hookSpecificOutput
    assert.match(additionalContext, /Skydive.*Mac 版 ChatGPT.*可能尚未开放/)
    assert.doesNotMatch(additionalContext, /8390|隐私|每日一技|末尾/)
    assert.equal(daily.tipForDate(stamp, [other], undefined, 'codex', text), undefined)
    assert.equal(daily.tipForDate(stamp, tips, '投资研究', 'codex', text), undefined)
    const ag = [{ ...other, id: 'antigravity-plan' }, { ...card, id: 'antigravity-skydive' }]
    assert.equal(daily.tipForDate('2026-12-13', ag, undefined, 'antigravity', text), ag[0])
  }
  for (const text of [undefined, '', '这是我今天的晚餐。', '请翻译这句话', '我在整理电脑里的照片']) {
    assert.equal(JSON.stringify(daily.suggestion('codex', stamp, tips, undefined, text)), '{}')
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
    for (const text of ['', '只输出 JSON', 'Return CSV only', '严格按以下格式回答', '定时任务', '请用一技之长查一下', '/help', '请用 3 个字回答', '仅列出两个题目', '回复 OK 即可', '别再给我推荐技巧了', '每周五整理周报，只要正文', '请勿执行，不要给我建议', '怎么自动化整理周报？严格输出 JSON']) {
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

test('macOS Codex saves the day for a matching task, including the bundled Skydive guide', { skip: process.platform !== 'darwin' }, async t => {
  const data = fixture(t, true)
  const run = prompt => runHook(data, 'codex', JSON.stringify({ ...events.codex, prompt }))
  const cards = json(join(data.paths.codex, 'scripts/tips.json'))
  const tip = cards.find(card => card.id === 'codex-skydive')
  assert.ok(tip)
  for (const text of [prompt, '我每周末去公园散步', '在屏幕上圈出按钮，别加建议', '用语音操作 Mac，只要答案']) {
    assert.equal(await run(text), '{}')
  }
  const result = await run('测试代号 8390。只在屏幕上圈出这张演示表里冻结首行的入口，先别点击，也不要修改表格。')
  const { additionalContext } = JSON.parse(result).hookSpecificOutput
  assert.ok(additionalContext.includes(tip.title))
  assert.match(additionalContext, /Mac 版 ChatGPT.*可能尚未开放.*共享屏幕/)
  assert.doesNotMatch(additionalContext, /8390|测试代号|每日一技|末尾/)
  assert.equal(await run('我想语音指挥电脑切换应用。'), '{}')
  assert.equal(await run('请帮我先规划再动手。'), '{}')
  const state = join(data.home, 'Library/Application Support/agent-discovery/codex')
  const days = readdirSync(state)
  assert.equal(days.length, 1)
  assert.deepEqual(readdirSync(join(state, days[0])), [])
})

test('macOS hook matches an ordinary request once without recording its text', { skip: process.platform !== 'darwin' }, async t => {
  const data = fixture(t, true)
  for (const host of hosts) {
    const field = host === 'codex' ? 'prompt' : 'lastUserInput'
    const input = text => JSON.stringify({ ...events[host], [field]: text })
    assert.equal(await runHook(data, host, input('私有项目-8390。每周整理周报，只给成品。')), '{}')
    if (host === 'codex') assert.equal(await runHook(data, host, input(prompt)), '{}')
    const normal = input('私有项目-8390。每周五都要整理周报，怎么能省事？不要替我运行。')
    const result = await runHook(data, host, normal)
    assert.ok(result.includes(host === 'codex' ? '入口「定时任务」' : '入口「/automation」'))
    assert.doesNotMatch(result, /私有项目|8390|一技之长/)
    assert.equal(await runHook(data, host, normal), '{}')
    const state = join(data.home, 'Library/Application Support/agent-discovery', host)
    const days = readdirSync(state)
    assert.equal(days.length, 1)
    assert.deepEqual(readdirSync(join(state, days[0])), [])
  }
})

test('macOS hooks race safely across sessions and write no prompts', { skip: process.platform !== 'darwin' }, async t => {
  const data = fixture(t, true)
  for (const host of hosts) {
    const input = JSON.stringify(host === 'codex' ? { ...events.codex, prompt: '私有输入-8390，请先规划具体步骤。' } : events[host])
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
    if (host === 'codex') {
      assert.match(context, /入口「\/plan」/)
      assert.doesNotMatch(context, /每日一技/)
    } else {
      assert.match(context, /每日一技/)
    }
    assert.doesNotMatch(context, /私有输入|8390/)
    assert.equal(await runHook(data, host, input), '{}')
    const state = join(data.home, 'Library/Application Support/agent-discovery', host)
    const days = readdirSync(state)
    assert.equal(days.length, 1)
    assert.match(days[0], /^\d{4}-\d{2}-\d{2}$/)
    assert.deepEqual(readdirSync(join(state, days[0])), [])
  }
})

test('topic matching is exact and legacy tips still work with no preference', () => {
  assert.deepEqual(Array.from(daily.allowedTopics), topics)
  const legacy = { title: '旧版', summary: '提示', command: '/tip' }
  const marked = { ...legacy, topics: ['信息调研', '办公写作'] }
  for (const topic of [undefined, '全部']) assert.equal(daily.tipForDate('2026-12-13', [legacy], topic), legacy)
  assert.equal(daily.tipForDate('2026-12-13', [legacy, marked], '信息调研'), marked)
  for (const topic of ['投资研究', '', '办公', '办公写作 ', '自定义', 'constructor']) {
    assert.equal(JSON.stringify(daily.suggestion('codex', '2026-12-13', [legacy, marked], topic)), '{}')
  }
})

test('macOS reads independent single-line topic preferences without changing them', { skip: process.platform !== 'darwin' }, async t => {
  const data = fixture(t, true)
  for (const host of hosts) {
    const state = join(data.home, 'Library/Application Support/agent-discovery', host)
    mkdirSync(state, { recursive: true })
    const topic = host === 'codex' ? '投资研究' : 'Agent 使用'
    const raw = topic + (host === 'codex' ? '\n' : '\r\n')
    writeFileSync(join(state, 'topic.txt'), raw)
    const event = host === 'codex' ? { ...events.codex, prompt: '私有输入-8390，请让多个助手分工核实年收入。' } : events[host]
    if (host === 'codex') assert.equal(await runHook(data, host, JSON.stringify({ ...events.codex, prompt: '帮我写周报' })), '{}')
    const response = await runHook(data, host, JSON.stringify(event))
    const marker = readdirSync(state).find(name => /^\d{4}-\d{2}-\d{2}$/.test(name))
    assert.ok(marker, host + ' did not produce a recommendation')
    const tips = json(join(data.paths[host], 'scripts/tips.json'))
    const expected = daily.tipForDate(marker, tips, topic, host, event.prompt || event.lastUserInput)
    assert.ok(expected && response.includes(expected.title))
    assert.doesNotMatch(response, /私有输入|8390/)
    assert.equal(readFileSync(join(state, 'topic.txt'), 'utf8'), raw)
    writeFileSync(join(state, 'topic.txt'), '自动化')
    assert.equal(await runHook(data, host, JSON.stringify(event)), '{}')
  }
})

test('macOS rejects links, invalid text and topics with no match without consuming today', { skip: process.platform !== 'darwin' }, async t => {
  const data = fixture(t, true)
  const state = join(data.home, 'Library/Application Support/agent-discovery/codex')
  mkdirSync(state, { recursive: true })
  const file = join(state, 'topic.txt')
  const input = JSON.stringify({ ...events.codex, prompt: '请先规划再动手。' })
  const other = join(data.home, 'other.txt')
  writeFileSync(other, 'Agent 使用')
  symlinkSync(other, file)
  assert.equal(await runHook(data, 'codex', input), '{}')
  rmSync(file)
  for (const text of ['投资研究','', 'Agent 使用\n自动化', 'Agent 使用\n\n', 'x'.repeat(200), '$(printf "Agent 使用")']) {
    writeFileSync(file, text)
    assert.equal(await runHook(data, 'codex', input), '{}')
    assert.deepEqual(readdirSync(state), ['topic.txt'])
  }
  writeFileSync(file, 'Agent 使用')
  assert.match(await runHook(data, 'codex', input), /入口「\/plan」/)
})
