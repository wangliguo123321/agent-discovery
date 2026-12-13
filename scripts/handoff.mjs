import {guideMarkdown} from '../src/guide.mjs'
import {instructions} from '../src/handoff-text.mjs'
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join,dirname,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {catalog} from '../src/catalog.mjs'
import {products} from '../src/core.mjs'
import {topicsFor} from '../src/topics.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=path=>readFileSync(join(root,path),'utf8')
const json=name=>JSON.parse(read('content/'+name+'.json'))
const skillPath='.agents/skills/yiji'
const issue=json('channel-v2')
const cards=catalog({codex:json('codex'),antigravity:json('antigravity')},issue)
const skill=read(skillPath+'/SKILL.md')
const weekly=json('starters')[0]
const common=instructions(skill)
const start=`# 一技之长 · 交给你正在用的 Agent

把这个文件发给 Mac 上的 Codex 或 Antigravity，说「帮我装好一技之长，试一份周报」。只有这份文件也能用。

## 给接手的 Agent

只有用户请求安装时才写文件。只想试用时，直接按下方做法完成任务。${common.scope}

1. ${common.host}
2. 若用户给了完整项目，检查 scripts/setup-yiji.sh、.agents/skills/yiji/SKILL.md 和两份参考文件的路径与类型。参考手册留到提问时按需查找，不要一次读完。核对后，在该项目目录为当前宿主运行 \`sh scripts/setup-yiji.sh codex\` 或 \`sh scripts/setup-yiji.sh antigravity\`，再在同一条命令末尾加 --check 复核。脚本遇到冲突时停止写入，不要绕过检查。仅在当前项目试用无需运行脚本。
3. 若只有这一份说明或粘贴的文字，${common.file}
4. ${common.verify}
5. 除非用户要求跳过，否则当场做一次。优先用用户提供的任务。没有任务时标明是虚构示例，按周报方法直接输出以下素材的三行结果，最后邀请他发来自己的几句工作记录。

> ${weekly.sample}

## 技能正文

${common.block}`

function reference(tool){
  const items=cards[tool]
  const title='# '+products[tool]+' · 第 '+issue.revision+' 期 · '+issue.published
  const parts=items.map(g=>[
    '## '+g.title+' · '+g.command,
    '用途　'+topicsFor(g).join('、')+'　'+g.id,
    guideMarkdown(g)
  ].join('\n'))
  let line=items.length+6
  const index=items.map((g,i)=>{
    const row='- 第 '+line+' 行　'+g.command+' · '+g.title
    line+=parts[i].split('\n').length+1
    return row
  }).join('\n')
  const doc=[title,'先在下方索引找到入口，只读对应行到下一个二级标题。操作前核对宿主、版本和授权。',index,...parts].join('\n\n')+'\n'
  return doc
}

export const handoffFiles={
  'README.md':`# 一技之长

用 Mac 上的 Codex 或 Antigravity 打开这个 yiji 文件夹，直接发送下面这句话。

> 帮我装好一技之长，试一份周报。

配好后，换个对话，像平时一样把手头的工作发给它。比如“把这段会议记录整理成谁要做什么、哪天交”。

暂时不想安装？说“只用当前项目试一份周报，别改配置”。

助手请从 [START.md](START.md) 开始。详细手册只在需要时查阅。
`,
  'START.md':start,'AGENTS.md':read('AGENTS.md'),
  [skillPath+'/SKILL.md']:skill,
  [skillPath+'/references/codex.md']:reference('codex'),
  [skillPath+'/references/antigravity.md']:reference('antigravity')
}
export function packHandoff(out){
  const dir=mkdtempSync(join(tmpdir(),'yiji-'))
  try{
    const base=join(dir,'yiji')
    for(const [name,body] of Object.entries(handoffFiles)){
      mkdirSync(dirname(join(base,name)),{recursive:true})
      writeFileSync(join(base,name),body)
    }
    mkdirSync(join(base,'scripts'))
    copyFileSync(join(root,'scripts/setup-yiji.sh'),join(base,'scripts/setup-yiji.sh'))
    writeFileSync(join(out,'START.md'),start)
    writeFileSync(join(out,'yiji-mac.zip'),execFileSync('zip',['-q','-X','-r','-','yiji'],{cwd:dir}))
  }finally{rmSync(dir,{recursive:true,force:true})}
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  for(const [name,body] of Object.entries(handoffFiles)){
    if(name!=='START.md' && !name.startsWith(skillPath+'/references/'))continue
    const path=join(root,name)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,body)
    console.log(name,Buffer.byteLength(body),'bytes')
  }
}
