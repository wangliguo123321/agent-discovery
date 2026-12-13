import test from 'node:test'
import assert from 'node:assert/strict'
import {propose} from '../scripts/propose-content.mjs'

const repo='example/agent-discovery',commit='a'.repeat(40),base='b'.repeat(40),blob='c'.repeat(40)
const file='content/channel-v2.json',branch='content/revision-3-aaaaaaaaaaaa',ref='refs/heads/'+branch
const approved=['--push','--repo',repo,'--revision','3','--commit',commit]
const main=base+'\trefs/heads/main'

// Never invoke a process, touch a checkout, read credentials or contact GitHub.
function simulation(overrides={}){
  const calls=[]
  const answers={
    'remote get-url --all origin':'https://github.com/'+repo+'.git',
    'remote get-url --push --all origin':'git@github.com:'+repo+'.git',
    'rev-parse --verify HEAD':commit,
    'rev-parse --verify refs/heads/main':base,
    'rev-parse --verify refs/remotes/origin/main':base,
    'rev-list --parents -n 1 HEAD':commit+' '+base,
    'status --porcelain=v1 -z --untracked-files=all --ignore-submodules=none':'',
    ['hash-object --no-filters '+file]:blob,
    ['ls-tree '+commit+' -- '+file]:'100644 blob '+blob+'\t'+file,
    ['diff --no-renames --name-only -z '+base+' '+commit+' --']:file+'\0',
    ['show '+base+':'+file]:JSON.stringify({schema:2,revision:2}),
    ['show '+commit+':'+file]:JSON.stringify({schema:2,revision:3,title:'@unsafe close #42'}),
    'npm run content:check':'ok','npm test':'ok',
    'ls-remote':()=>calls.filter(c=>c.key==='ls-remote').length===1?main:main+'\n'+commit+'\t'+ref,
    push:'To github\n*\t'+commit+':'+ref+'\t[new branch]\nDone',
    gh:'https://github.com/'+repo+'/pull/8',
    ...overrides
  }
  const run=(bin,args,env)=>{
    const key=bin==='gh'?'gh':bin==='npm'?'npm '+args.join(' '):args.includes('push')?'push':args[0]==='ls-remote'?'ls-remote':args.join(' ')
    calls.push({key,args,env})
    assert.ok(Object.hasOwn(answers,key),'unexpected '+key)
    const v=answers[key]
    return typeof v==='function'?v():v
  }
  return {run,calls,online:()=>calls.filter(c=>['ls-remote','push','gh'].includes(c.key))}
}

test('default proposal runs checks with the expected base entirely offline',()=>{
  const sim=simulation()
  const plan=propose([],sim.run)
  assert.deepEqual([plan.repo,plan.commit,plan.revision,plan.branch],[repo,commit,3,branch])
  assert.equal(sim.calls.find(c=>c.key==='npm run content:check').env.CHANNEL_BASE,base)
  assert.ok(sim.calls.some(c=>c.key==='npm test'))
  assert.deepEqual(sim.online(),[])
})

test('pin every input and reject mismatched checkouts before any remote operation',()=>{
  for(const args of [approved.slice(0,-2),['--push'],[...approved,'--dry-run'],[...approved,'--revision','3'],
    approved.with(2,'elsewhere/repo'),approved.with(4,'5'),approved.with(6,base),approved.with(6,commit.slice(0,9))]){
    const sim=simulation()
    assert.throws(()=>propose(args,sim.run))
    assert.deepEqual(sim.online(),[])
  }
  for(const [key,value] of [
    ['remote get-url --all origin','https://github.com.example.com/'+repo],
    ['remote get-url --push --all origin','git@github.com:other/repo.git'],
    ['remote get-url --push --all origin','git@github.com:'+repo+'\ngit@github.com:extra/remote'],
    ['rev-parse --verify refs/heads/main',commit],['rev-list --parents -n 1 HEAD',commit+' '+base+' '+blob],
    ['status --porcelain=v1 -z --untracked-files=all --ignore-submodules=none','?? other.json\0'],
    ['hash-object --no-filters '+file,base],['diff --no-renames --name-only -z '+base+' '+commit+' --',file+'\0other\0'],
    ['show '+base+':'+file,'{"schema":2,"revision":1}'],['npm test',()=>{throw Error('failed')}],
    ['npm run content:check',()=>{throw Error('failed')}]
  ]){
    const sim=simulation({[key]:value})
    assert.throws(()=>propose(approved,sim.run),undefined,key)
    assert.deepEqual(sim.online(),[])
  }
})

test('simulated push pins only the candidate commit and creates one draft with no upstream text',()=>{
  const sim=simulation()
  assert.equal(propose(approved,sim.run).url,'https://github.com/'+repo+'/pull/8')
  assert.deepEqual(sim.online().map(c=>c.key),['ls-remote','push','ls-remote','gh'])
  assert.deepEqual(sim.online()[1].args,['-c','remote.origin.mirror=false','push','--porcelain','--no-follow-tags','--recurse-submodules=no','origin',commit+':'+ref])
  const args=sim.online()[3].args
  assert.deepEqual(args.slice(0,9),['pr','create','--draft','--repo','github.com/'+repo,'--base','main','--head',branch])
  assert.doesNotMatch(args.join(' '),/unsafe|close #42|merge|release/)
})

test('remote drift, occupied branch or partial failure stops without retry',()=>{
  const fail=()=>{throw Error('timeout')}
  for(const [change,reason,operations] of [
    [{'ls-remote':main+'\n'+commit+'\t'+ref},/分支冲突/,['ls-remote']],
    [{'ls-remote':blob+'\trefs/heads/main'},/远端 main/,['ls-remote']],
    [{push:fail},/无法确认推送/,['ls-remote','push']],
    [{push:'=\t'+commit+':'+ref+'\t[up to date]'},/无法确认推送/,['ls-remote','push']],
    [{'ls-remote':main},/无法确认推送/,['ls-remote','push','ls-remote']],
    [{gh:fail},/已推送.*状态未知/,['ls-remote','push','ls-remote','gh']]
  ]){
    const sim=simulation(change)
    assert.throws(()=>propose(approved,sim.run),reason)
    assert.deepEqual(sim.online().map(c=>c.key),operations)
  }
})
