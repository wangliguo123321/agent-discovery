import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {validRepo} from '../src/release.mjs'

const file='content/channel-v2.json'
const sha=/^[0-9a-f]{40}$/
function requireThat(ok,message){ if(!ok)throw Error(message) }
function execute(bin,args,env={}){
  try{
    return execFileSync(bin,args,{encoding:'utf8',maxBuffer:4*1024*1024,
      env:{...process.env,GIT_TERMINAL_PROMPT:'0',GH_PROMPT_DISABLED:'1',GH_HOST:'github.com',...env},
      stdio:['ignore','pipe',bin==='npm'?'inherit':'pipe']})
  }catch{
    throw Error(bin+' '+args[0]+' 未通过，请在本地检查命令和权限')
  }
}

function repository(url){
  const repo=url.match(/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/\s]+\/[^/\s]+?)(?:\.git)?$/)?.[1]
  requireThat(validRepo(repo),'origin 必须只有一个公开格式的 GitHub 仓库地址，不能含凭据')
  return repo
}

export function propose(args,run=execute){
  const string={type:'string'},flag={type:'boolean'}
  const {values:opt,tokens}=parseArgs({args,tokens:true,options:{repo:string,revision:string,commit:string,push:flag,'dry-run':flag}})
  requireThat(new Set(tokens.map(t=>t.name)).size===tokens.length && !(opt.push&&opt['dry-run']),'参数重复或冲突')
  if(opt.push)requireThat(validRepo(opt.repo)&&sha.test(opt.commit)&&/^[1-9]\d*$/.test(opt.revision),
    '实际推送必须明确提供 --push --repo owner/repo --revision 期号 --commit 完整提交哈希')
  const git=(...argv)=>run('git',argv).trimEnd()
  const origin=()=>repository(git('remote','get-url','--all','origin'))
  const repo=origin()
  const commit=git('rev-parse','--verify','HEAD')
  const base=git('rev-parse','--verify','refs/remotes/origin/main')
  requireThat(!Object.hasOwn(opt,'repo')||opt.repo===repo,'origin 与确认的仓库不符')
  requireThat(sha.test(commit)&&sha.test(base)&&(!Object.hasOwn(opt,'commit')||commit===opt.commit),'提交哈希不符')
  const checkLocal=()=>{
    requireThat(origin()===repo && repository(git('remote','get-url','--push','--all','origin'))===repo,'origin 读取与推送仓库不一致')
    requireThat(git('rev-parse','--verify','refs/heads/main')===base &&
      git('rev-parse','--verify','refs/remotes/origin/main')===base &&
      git('rev-list','--parents','-n','1','HEAD')===commit+' '+base,'main、origin/main 或候选提交的唯一父提交不符')
    requireThat(!git('status','--porcelain=v1','-z','--untracked-files=all','--ignore-submodules=none'),'工作区或暂存区不干净')
    const blob=git('hash-object','--no-filters',file)
    requireThat(sha.test(blob)&&git('ls-tree',commit,'--',file)==='100644 blob '+blob+'\t'+file,'本地文件与提交不一致或文件类型异常')
  }
  checkLocal()
  requireThat(git('diff','--no-renames','--name-only','-z',base,commit,'--')===file+'\0','只允许修改 '+file)
  const content=ref=>JSON.parse(git('show',ref+':'+file))
  const prior=content(base),next=content(commit),revision=next.revision
  requireThat(prior.schema===2 && next.schema===2 && Number.isSafeInteger(revision) && revision>1 &&
    prior.revision===revision-1 && (!Object.hasOwn(opt,'revision')||String(revision)===opt.revision),'内容格式或期号不符，必须递增一期')
  run('npm',['run','content:check'],{CHANNEL_BASE:base})
  run('npm',['test'])
  checkLocal()
  const branch='content/revision-'+revision+'-'+commit.slice(0,12)
  const plan={repo,revision,commit,base,branch}
  if(!opt.push)return {...plan,status:'演练通过，未访问远端，未推送'}

  // No implicit fetch, branch update, retry, merge or release.
  const ref='refs/heads/'+branch
  const checkRemote=expected=>requireThat(git('ls-remote','--refs','origin','refs/heads/main',ref)
    .split('\n').sort().join('\n')===expected.sort().join('\n'),'远端 main 已变化或候选分支冲突')
  const main=base+'\trefs/heads/main'
  checkRemote([main])
  try{
    const out=git('-c','remote.origin.mirror=false','push','--porcelain','--no-follow-tags','--recurse-submodules=no','origin',commit+':'+ref)
    requireThat(out.split('\n').some(line=>line.startsWith('*\t'+commit+':'+ref+'\t')),'未确认新建分支')
    checkRemote([main,commit+'\t'+ref])
  }catch{
    throw Error('无法确认推送结果，未创建 PR。请核对 '+repo+' 的 '+branch+' 和 main，不要直接重试')
  }
  try{
    const url=run('gh',['pr','create','--draft','--repo','github.com/'+repo,'--base','main','--head',branch,
      '--title','一技之长 · 第 '+revision+' 期内容复核',
      '--body','仅修改 '+file+'。候选提交 '+commit+'，基线 '+base+'。请复核官方来源、适用版本及回退方案。']).trim()
    requireThat(url.startsWith('https://github.com/'+repo+'/pull/') && /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/[1-9]\d*$/.test(url),'PR 地址异常')
    return {...plan,status:'已创建草稿 PR，未合并或发布',url}
  }catch{
    throw Error('已推送 '+repo+' 的 '+branch+'，草稿 PR 状态未知。请查阅已有 PR，不要直接重试')
  }
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(JSON.stringify(propose(process.argv.slice(2)),null,2))}
  catch(error){console.error(error.message);process.exitCode=1}
}
