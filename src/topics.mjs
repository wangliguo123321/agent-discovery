export const topics = ['Agent 使用','投资研究','办公写作','开发调试','自动化','信息调研']

// Use the task taught in each example. The original category describes the
// feature, so a browser guide can teach either debugging or research.
const byId = {
  'codex-side-chat':['Agent 使用'],
  // Check table totals against figures quoted in the report.
  'codex-subagents':['信息调研','投资研究','Agent 使用'],
  'codex-skill-creator':['办公写作','Agent 使用'],
  'codex-project-rules':['Agent 使用'],
  'codex-browser':['开发调试'],
  'codex-scheduled-report':['自动化','办公写作'],
  'codex-approval-mode':['Agent 使用'],
  'codex-mcp':['信息调研','开发调试','Agent 使用'],
  'codex-record-skill':['自动化','Agent 使用'],
  'codex-invoke-skill':['Agent 使用'],
  'codex-skill-scope':['Agent 使用'],
  'codex-manual-skill':['Agent 使用'],
  'codex-custom-agent':['办公写作','Agent 使用'],
  'codex-appshot':['开发调试'],
  'codex-browser-annotation':['开发调试'],
  'codex-chrome':['信息调研'],
  'codex-plan':['Agent 使用','办公写作'],
  'codex-fork':['Agent 使用','办公写作'],
  'codex-goal':['自动化','Agent 使用'],
  'codex-compact':['Agent 使用'],
  'codex-find-chat':['Agent 使用'],
  'codex-plugin':['信息调研','Agent 使用'],
  'codex-scheduled-followup':['自动化','开发调试'],
  'codex-worktree':['开发调试'],
  'codex-review':['开发调试'],
  'codex-inline-comment':['开发调试'],
  'codex-local-action':['开发调试','自动化'],
  'codex-nested-rules':['办公写作','Agent 使用'],
  'codex-readonly-cli':['开发调试','Agent 使用'],
  'codex-prompt-link':['Agent 使用'],
  'codex-discover-skills':['Agent 使用','信息调研'],
  'codex-disable-skill-path':['Agent 使用'],

  'antigravity-learn':['Agent 使用','办公写作'],
  'antigravity-swarm':['信息调研','Agent 使用'],
  'antigravity-generative-ui':['办公写作'],
  'antigravity-browser':['开发调试','信息调研'],
  'antigravity-guide':['Agent 使用','信息调研'],
  'antigravity-automation':['自动化','办公写作'],
  'antigravity-built-in-skills':['Agent 使用'],
  'antigravity-agy-customizations':['Agent 使用'],
  'antigravity-project-skill':['Agent 使用','办公写作'],
  'antigravity-import-codex':['Agent 使用'],
  'antigravity-grill-me':['办公写作','Agent 使用'],
  'antigravity-plan':['Agent 使用','办公写作'],
  'antigravity-btw':['Agent 使用','信息调研'],
  'antigravity-compact':['Agent 使用'],
  'antigravity-schedule':['自动化'],
  'antigravity-goal':['自动化','Agent 使用'],
  'antigravity-boost':['开发调试'],
  // Review the operating assumptions, cost projections and risks of a project.
  'antigravity-teamwork':['信息调研','投资研究','办公写作'],
  'antigravity-run-workflow':['自动化','办公写作','信息调研'],
  'antigravity-mention-files':['办公写作','信息调研'],
  'antigravity-mention-history':['Agent 使用','办公写作'],
  'antigravity-fork':['Agent 使用','办公写作'],
  'antigravity-search':['Agent 使用'],
  'antigravity-overview':['Agent 使用'],
  'antigravity-project-permissions':['Agent 使用'],
  'antigravity-project-rules':['办公写作','Agent 使用'],
  'antigravity-browser-handoff':['Agent 使用','信息调研'],
  'antigravity-marketplace':['Agent 使用'],
  'antigravity-mcp':['信息调研','Agent 使用'],
  'antigravity-dictation':['办公写作'],
  'antigravity-quota-indicator':['Agent 使用'],
  'antigravity-mcp-app-development':['开发调试','Agent 使用']
}

export function topicsFor(g){
  // Editors can replace any old classification without changing the app.
  if(Array.isArray(g.topics))return [...new Set(g.topics.filter(name=>topics.includes(name)))]
  const marked=topics.filter(t=>g.keywords?.includes('用途/'+t))
  if(marked.length)return marked
  if(Object.hasOwn(byId,g.id))return [...byId[g.id]]
  if(g.category==='浏览器')return ['信息调研']
  if(topics.includes(g.category))return [g.category]
  return ['Agent 使用']
}

// Preserve the order of the daily rotation, even if a card matches twice.
export function dailyPool(cards,topic){
  const wanted=new Set(Array.isArray(topic)?topic:[topic])
  if(wanted.has('全部'))return cards.slice()
  return cards.filter(g=>topicsFor(g).some(name=>wanted.has(name)))
}
