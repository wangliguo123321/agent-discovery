import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,rmSync,writeFileSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {feedbackLog} from '../src/feedback.mjs'

const command=fileURLToPath(new URL('../scripts/feedback-summary.mjs',import.meta.url))
const log=feedbackLog({version:'0.5.0',titleFor:id=>id==='codex-side-chat',now:()=>+new Date(2026,11,13)})
log.add('codex','codex-side-chat','missing')
log.report('storage')
const [card,storage]=log.rows()
const snapshot=issues=>JSON.stringify({schema:1,issues})

function sandbox(t){
  const cwd=mkdtempSync(join(tmpdir(),'discovery-summary-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const dir=join(cwd,'artifacts/feedback')
  function run(...args){
    const result=spawnSync(process.execPath,[command,...args],{cwd,encoding:'utf8'})
    assert.doesNotMatch(result.stdout+result.stderr,/secret|example\.org|private|<\/script>/i)
    return result
  }
  return {cwd,dir,run,put:(name,data)=>writeFileSync(join(dir,name),data),json:()=>{
    const result=run('--json')
    assert.equal(result.status,0,result.stderr)
    return JSON.parse(result.stdout)
  }}
}

test('empty inbox is harmless, reordered duplicates and later cumulative counts are not added together',t=>{
  const {dir,json,put,run}=sandbox(t)
  assert.deepEqual(json().issues,[])
  mkdirSync(dir,{recursive:true})
  put('a.json',snapshot([card,storage]))
  put('a-copy.json',snapshot([storage,card]))
  put('b.json',snapshot([{...card,count:5,last:'2026-12-19',status:'processing',version:'0.5.1'},storage]))
  put('c.json',snapshot([{...card,count:5,status:'resolved'},{...card,code:'steps',status:'resolved'}]))
  const report=json()
  assert.equal(report.snapshots,3)
  assert.equal(report.duplicates,1)
  assert.equal(report.rejected,0)
  assert.deepEqual(report.issues.map(r=>[r.code,r.maxCount,r.alsoResolved]),[['missing',5,true],['storage',1,false]])
  assert.equal(report.issues[0].last,'2026-12-19')
  assert.equal(report.issues[0].version,'0.5.1')
  const message=run().stdout
  assert.match(message,/峰值 5 次/)
  assert.match(message,/无法推断独立用户数/)
  assert.match(message,/另有已解决记录/)
})

test('read only bounded regular JSON, never include submitted text, filenames, links or unknown IDs',t=>{
  const {cwd,dir,json,put}=sandbox(t)
  mkdirSync(dir,{recursive:true})
  put('secret.json',snapshot([{...card,account:'private',details:'</script>',url:'https://example.org'},
    {...card,id:'codex-secret'},{...card,status:'secret'},{...storage,code:'secret'},
    {...storage,count:-5},{...storage,version:'secret'},{...storage,first:'2026-12-99'}]))
  put('private.json','not JSON private')
  put('oversize.json',snapshot([storage])+' '.repeat(1024*1024))
  put('wrong-schema.json',JSON.stringify({schema:2,issues:[storage]}))
  put('ignored.txt',snapshot([storage]))
  const other=join(cwd,'other.json')
  writeFileSync(other,snapshot([storage]))
  symlinkSync(other,join(dir,'link.json'))
  const report=json()
  assert.equal(report.snapshots,1)
  assert.equal(report.rejected,4)
  assert.equal(report.filtered,6)
  assert.deepEqual(report.issues.map(r=>r.code),['missing'])
})

test('refuse symlinked input directories and excessive file counts without logging paths',t=>{
  const {cwd,dir,run}=sandbox(t)
  const other=join(cwd,'private')
  mkdirSync(other)
  mkdirSync(join(cwd,'artifacts'))
  symlinkSync(other,dir)
  assert.equal(run().status,1)
  const second=sandbox(t)
  mkdirSync(second.dir,{recursive:true})
  for(let i=0;i<=100;i++)second.put('secret-'+i+'.json',snapshot([storage]))
  assert.equal(second.run().status,1)
})
