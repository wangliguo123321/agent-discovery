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
  var constrained = /定时|自动化|自动任务|计划任务|后台任务|无人值守|心跳|子代理|子智能体|格式|严格|[只仅].{0,5}(给|要|输出|答|返回|说|回|写|提供|保留)|原样|逐字|不要|请勿|不需要|别加|简答|一句话|代码块|一技之长|每日一技|agent-discovery|\bguide\b/i;
  var brief = /仅列|只列|[0-9一二两三四五六七八九十百]+\s*(个)?(字|词|行|句)|[回答复].{0,25}即可|别.{0,10}(推荐|提示|技巧)|不想.{0,8}(推荐|提示)|停止推荐|no suggestions/i;
  return !structured.test(prompt) && !constrained.test(prompt) && !brief.test(prompt);
}

// JXA runs independently of the site. A parity test checks this allowlist.
var allowedTopics = ['Agent 使用', '投资研究', '办公写作', '开发调试', '自动化', '信息调研'];

function tipForDate(stamp, tips, topic) {
  if (topic !== undefined && topic !== '全部') {
    if (allowedTopics.indexOf(topic) < 0) return;
    tips = tips.filter(function (tip) {
      return Array.isArray(tip.topics) && tip.topics.indexOf(topic) >= 0;
    });
  }
  if (!tips.length) return;
  var date = stamp.split('-').map(Number);
  var days = Math.floor((Date.UTC(date[0], date[1] - 1, date[2]) - Date.UTC(2026, 11, 13)) / 86400000);
  return tips[((days % tips.length) + tips.length) % tips.length];
}

function suggestion(host, stamp, tips, topic) {
  var tip = tipForDate(stamp, tips, topic);
  if (!tip || !tip.title || !tip.summary || !tip.command) return {};
  var text = '一技之长 · ' + stamp + '。本轮普通回复完成后，可在末尾另起一行附一次提示。' +
    '子任务、自动任务、格式受限、简答或用户不希望时省略。后续轮次勿重复，勿执行示例。' +
    '\n每日一技 · ' + tip.title + '｜' + tip.summary + ' 入口「' + tip.command + '」。追问「用一技之长展开讲」可查看步骤。';
  if (host === 'codex') {
    return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: text } };
  }
  return { injectSteps: [{ systemMessage: { systemMessage: text } }] };
}

function run(argv) {
  try {
    ObjC.import('Foundation');
    var bytes = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
    var input = ObjC.unwrap($.NSString.alloc.initWithDataEncoding(bytes, $.NSUTF8StringEncoding));
    if (!eligible(argv[0], JSON.parse(input))) return '{}';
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
    return JSON.stringify(suggestion(argv[0], argv[1], tips, topic));
  } catch (_) {
    return '{}';
  }
}
