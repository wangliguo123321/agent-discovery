// macOS JavaScript for Automation (Foundation only, no app control).
function eligible(host, event) {
  if (!event || typeof event !== 'object') return false;
  if (event.agent_id || event.agent_type || event.parent_thread_id ||
      event.isSubagent || event.parentConversationId || event.automationId ||
      event.automation_id || event.isAutomation || event.is_automation ||
      event.isHeadless || event.non_interactive || event.output_schema || event.response_format ||
      event.isScheduled || event.is_automated || event.scheduledTaskId || event.subagent_id) return false;
  if (/subagent|automati|scheduled|cron|headless|non.?interactive|exec|heartbeat/i.test(
    JSON.stringify([event.source, event.origin, event.trigger, event.session_source, event.invocationSource])
  )) return false;

  var prompt;
  if (host === 'codex') {
    if (event.hook_event_name !== 'UserPromptSubmit' || !event.session_id) return false;
    prompt = event.prompt;
  } else if (host === 'antigravity') {
    // Require App 2.38+ or CLI 1.5.22+ so the parent ID is available.
    if (event.hookEventName !== 'PreInvocation' || event.invocationNum !== 0 ||
        !event.conversationId || event.rootConversationId !== event.conversationId) return false;
    prompt = event.lastUserInput;
  } else return false;

  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 6000) return false;
  // No transcript reads. These checks can only detect signals in this one event.
  var structured = /^\s*[\[<{/$]|json|yaml|toml|xml|csv|tsv|schema|strict|automatic|automation|scheduled|heartbeat|headless|non-interactive|background task|cron\b|\bonly\b|nothing else|exact(ly)?\b|no (extra|explanation|commentary|prose|markdown|tips)|format\b/i;
  var constrained = /自动任务|后台任务|无人值守|心跳|格式|严格|[只仅].{0,5}(给|要|输出|答|返回|说|回|写|提供|保留)|原样|逐字|不要|请勿|不需要|别加|简答|一句话|代码块|一技之长|每日一技|agent-discovery|\bguide\b/i;
  var brief = /仅列|只列|[0-9一二两三四五六七八九十百]+\s*(个)?(字|词|行|句)|[回答复].{0,25}即可|别.{0,10}(推荐|提示|技巧)|不想.{0,8}(推荐|提示)|停止推荐|no suggestions/i;
  // Distinguish a person asking how to schedule work from a scheduled invocation.
  if (/定时|自动化|计划任务|子代理|子智能体/.test(prompt) &&
      !/怎么|如何|能不能|有没有|什么办法|可以吗/.test(prompt)) return false;
  // A request not to execute anything can still ask for advice.
  var instructions = prompt.replace(/(?:不要|请勿|不需要)(?:替我|帮我|实际|直接)?(?:运行|执行|启动|创建|安排|改动|发送)/g, '');
  if (host === 'codex') instructions = instructions.replace(/(?:不要|请勿)(?:点击|修改表格|操作电脑)/g, '');
  return !structured.test(prompt) && !constrained.test(instructions) && !brief.test(prompt);
}

// JXA runs independently of the site. A parity test checks this allowlist.
var allowedTopics = ['Agent 使用', '投资研究', '办公写作', '开发调试', '自动化', '信息调研'];

// Only local, curated card IDs may influence the output. Never interpolate input.
var macHelp = /\bskydive\b|(?:说话|语音|打字|文字|口头|边说边).{0,12}(?:操作|操控|控制|指挥|切换).{0,10}(?:电脑|Mac|应用|软件)|(?:屏幕|桌面)上?.{0,8}(?:圈出|标出|指出).{0,20}(?:按钮|入口|位置|点哪里)|(?:跨应用|几个应用|多个软件).{0,12}(?:操作|来回切换|边做边改)|操作\s*(?:电脑|Mac).{0,12}(?:随时纠正|边做边改)/i;
var goals = [
  [macHelp, 'skydive', null],
  [/周报|定期整理|定时任务|(?:每周|每星期|每天).{0,12}(整理|汇总|检查|提醒|生成|总结)/, 'scheduled-report', null],
  [/周报|每周|每星期|定期整理|定时任务|每天.{0,12}(整理|汇总|检查|提醒)/, null, 'automation'],
  [/稍后检查|过一会|等.{0,10}(跑完|结束|完成)|定时回访|轮询/, 'scheduled-followup', 'schedule'],
  [/分部收入|内部交易|分部报告/, 'report-restatement', 'segment-check'],
  [/财报|年报|季度报告|重述|可比口径/, 'report-restatement', 'quarter-brief'],
  [/分阶段.{0,10}(验收|交付)|多角色协作/, 'subagents', 'teamwork'],
  [/反例|交叉验证|多轮验证|故障排查/, 'subagents', 'boost'],
  [/分工|并行|多个助手|各自核对|同时.{0,10}(核查|核对|检查)/, 'subagents', 'swarm'],
  [/对话分叉|分支对话|互相干扰|各自反复改|不用.{0,8}重.{0,5}(背景|交代)|两种方案/, 'fork', 'fork'],
  [/先规划|先讨论|需求.{0,10}(不清|没定|澄清)|开工前|再开工|先别改|再动手/, 'plan', 'plan'],
  [/会议纪要|会议记录|会议待办|复用流程|反复整理/, 'skill-creator', 'learn'],
  [/代码审查|代码评审|审查改动/, 'review', 'review-turn'],
  [/网页验收|测试网页|手机.{0,8}(网页|布局)|页面测试/, 'browser', 'browser'],
  [/长对话|上下文.{0,6}(太长|满了|不够)|压缩对话/, 'compact', 'compact']
];

function tipForDate(stamp, tips, topic, host, prompt) {
  if (topic !== undefined && topic !== '全部') {
    if (allowedTopics.indexOf(topic) < 0) return;
    tips = tips.filter(function (tip) {
      return Array.isArray(tip.topics) && tip.topics.indexOf(topic) >= 0;
    });
  }
  if (!tips.length) return;
  if (prompt && (host === 'codex' || host === 'antigravity')) {
    for (var i = 0; i < goals.length; i++) {
      if (!goals[i][0].test(prompt)) continue;
      var key = goals[i][host === 'codex' ? 1 : 2];
      if (!key) continue;
      var id = host + '-' + key;
      for (var j = 0; j < tips.length; j++) {
        if (tips[j].id === id) return tips[j];
      }
    }
    // Keep the opportunity for a later, relevant prompt in any Codex chat.
    if (host === 'codex') return;
  }
  var date = stamp.split('-').map(Number);
  var days = Math.floor((Date.UTC(date[0], date[1] - 1, date[2]) - Date.UTC(2026, 11, 13)) / 86400000);
  return tips[((days % tips.length) + tips.length) % tips.length];
}

function suggestion(host, stamp, tips, topic, prompt) {
  if (host === 'codex' && !prompt) return {};
  var tip = tipForDate(stamp, tips, topic, host, prompt);
  if (!tip || !tip.title || !tip.summary || !tip.command) return {};
  if (host === 'codex') {
    var advice = '优先完成用户当前任务。仅当确实省事时，在已有的进度说明或相关答复中自然带出一句具体做法和入口。' +
      '与已有建议合并为一条，不加标题、标签或独立消息。无关、只要结果、格式受限、拒绝建议、自动任务和子任务均省略。不要重复或擅自执行。\n' +
      tip.title + '｜' + tip.summary + ' 入口「' + tip.command + '」。';
    if (tip.id === 'codex-skydive') {
      advice += '入口在 Mac 版 ChatGPT 左下角头像旁，当前账号可能尚未开放。使用会共享屏幕、消耗额度。不要声称已启用或能直接从 Codex 启动。';
    }
    return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: advice } };
  }
  var text = stamp + '。优先交付结果。本轮普通回复末尾可附一条简短提示，正文已有相关建议时合并为一条，以当前目标为准。' +
    '子任务、自动任务、格式受限、简答或用户不希望时省略。后续轮次勿重复，勿执行示例。' +
    '\n每日一技 · ' + tip.title + '｜' + tip.summary + ' 入口「' + tip.command + '」。';
  return { injectSteps: [{ systemMessage: { systemMessage: text } }] };
}

function run(argv) {
  try {
    ObjC.import('Foundation');
    var bytes = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
    var input = ObjC.unwrap($.NSString.alloc.initWithDataEncoding(bytes, $.NSUTF8StringEncoding));
    var event = JSON.parse(input);
    if (!eligible(argv[0], event)) return '{}';
    var file = $.NSData.dataWithContentsOfFile(argv[2]);
    var tips = JSON.parse(ObjC.unwrap($.NSString.alloc.initWithDataEncoding(file, $.NSUTF8StringEncoding)));
    var topic;
    if (argv[3]) {
      var handle = $.NSFileHandle.fileHandleForReadingAtPath(argv[3]);
      var raw = handle.readDataOfLength(65);
      handle.closeFile;
      if (raw.length > 64) return '{}';
      var value = ObjC.unwrap($.NSString.alloc.initWithDataEncoding(raw, $.NSUTF8StringEncoding));
      if (typeof value !== 'string') return '{}';
      topic = value.replace(/\r?\n$/, '');
    }
    var prompt = argv[0] === 'codex' ? event.prompt : event.lastUserInput;
    return JSON.stringify(suggestion(argv[0], argv[1], tips, topic, prompt));
  } catch (_) {
    return '{}';
  }
}
