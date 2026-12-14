import test from 'node:test'
import assert from 'node:assert/strict'
import {setupText,disableText,verifyText,expectedText,statusText,rulesPath} from '../src/connect.mjs'

const manager={version:'0.9.0',revision:4,sha256:'a'.repeat(64),target:'b'.repeat(64),coachSha256:'c'.repeat(64)}
for(const host of ['codex','antigravity']){
  test(host+' personal rules and weekly checks require independent opt-ins',()=>{
    const rule=host==='codex'?'~/.codex/AGENTS.md':'~/.gemini/config/AGENTS.md'
    assert.equal(rulesPath(host),rule)
    for(const weekly of [false,true]){
      const base=setupText(host,manager,weekly)
      assert(!base.includes('coach.sh'))
      assert(!base.includes(rule))
      const plus=setupText(host,manager,weekly,true)
      assert(plus.includes(rule)&&plus.includes(manager.coachSha256))
      for(const s of [base,plus]){
        assert(s.includes('install.sh '+host+' install '+(weekly?'weekly':'keep')+' '+manager.target))
        assert(s.includes('install.sh '+host+' status'))
        assert(s.includes('.manifest'))
      }
      const command=plus.indexOf('coach.sh '+host+' enable')
      assert(command>plus.indexOf('.manifest')&&command>plus.indexOf(manager.coachSha256))
    }
    const stop=disableText(host,manager)
    assert(stop.includes(rule)&&stop.includes(manager.coachSha256))
    assert(stop.includes('coach.sh '+host+' disable'))
    assert.doesNotMatch(stop,/install\.sh| enable/)
    const diagnosis=statusText(host)
    assert.doesNotMatch(diagnosis,/https:|coach\.sh|install\.sh/)
    assert(diagnosis.includes('agent-discovery/'+host+'/'))
    assert.match(diagnosis,/只读检查.*不要新建.*不能证明.*不触发推荐/)
    assert.equal(diagnosis.includes('AGENTS.override.md'),host==='codex')
    for(const coachSha256 of [null,'',manager.coachSha256+'?',manager.coachSha256.slice(1)]){
      const bad={...manager,coachSha256}
      assert.throws(()=>setupText(host,bad,false,true))
      assert.throws(()=>disableText(host,bad))
      assert.doesNotThrow(()=>setupText(host,bad,false))
    }
  })
  test(host+' verification uses goals without supplying the expected answer or imported content',()=>{
    const ids=['plan','fork','teamwork','swarm','scheduled-report','scheduled-followup','automation','schedule','other']
    for(const suffix of ids){
      const g={id:host+'-'+suffix,title:'外部标题',command:'外部命令'}
      for(const assist of [false,true]){
        const prompt=verifyText(host,g,assist)
        assert.doesNotMatch(prompt,/外部|手册|技能|一技之长|期号|yiji|Codex|Antigravity|Scheduled|\/\w/i)
        assert(prompt.includes('先别'))
      }
    }
    assert.match(verifyText(host),/周报/)
    assert.doesNotMatch(verifyText(host,null,true),/推荐|做法|省事|怎么|方法/)
    assert.match(expectedText(host),host==='codex'?/Scheduled/:/\/automation/)
  })
}

test('a guide-specific trial stays with the matching assistant',()=>{
  const g={id:'antigravity-teamwork'}
  assert.match(verifyText('antigravity',g),/接力/)
  assert.match(expectedText('antigravity',g),/\/teamwork/)
  assert.equal(verifyText('codex',g),verifyText('codex'))
})
