export const interval = 24 * 60 * 60 * 1000
export function validRepo(value) {
  return typeof value==='string' && /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/[a-z\d_][a-z\d_.-]{0,99}$/i.test(value)
}
export function versionParts(version) {
  if (typeof version!=='string'||!/^(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(version))
    throw Error('需要稳定版数字版本号')
  return version.split('.').map(Number)
}
export function newer(a,b) {
  const left=versionParts(a), right=versionParts(b)
  for (let i=0;i<3;i++) if(left[i]!==right[i]) return left[i]>right[i]
  return false
}
export function packages(version){
  versionParts(version)
  return [`agent-discovery-mac-v${version}.zip`,'codex-mac.zip','antigravity-mac.zip']
}
export function releaseURL(repo,version) {
  if(!validRepo(repo)) throw Error('没有可信的发布仓库')
  versionParts(version)
  return `https://github.com/${repo}/releases/tag/v${version}`
}
export function inspectRelease(repo, data) {
  const version=data?.tag_name?.match(/^v(\d+\.\d+\.\d+)$/)?.[1]
  const url=releaseURL(repo,version)
  if (data.draft!==false || data.prerelease!==false || data.html_url!==url ||
      !Number.isFinite(Date.parse(data.published_at)) || !Array.isArray(data.assets))
    throw Error('没有可确认的稳定版')
  const digests={}
  for(const file of [...packages(version),'SHA256SUMS']){
    const hits=data.assets.filter(a=>a.name===file)
    const asset=hits[0]
    if(hits.length!==1 || asset.state!=='uploaded' || !(asset.size>0) ||
       !/^sha256:[0-9a-f]{64}$/.test(asset.digest) ||
       asset.browser_download_url!==`https://github.com/${repo}/releases/download/v${version}/${file}`)
      throw Error('发布附件缺失或来源异常')
    digests[file]=asset.digest.slice(7)
  }
  return {version,url,digests}
}
export function shouldCheck(enabled,last,now=Date.now()) {
  return enabled===true && (!Number.isFinite(last)||last>now||now-last>=interval)
}
export async function checkLatest(repo,fetcher=fetch) {
  if(!validRepo(repo)) throw Error('没有可信的发布仓库')
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),6000)
  try{
    const response=await fetcher(`https://api.github.com/repos/${repo}/releases/latest`,{
      credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:controller.signal
    })
    if(!response.ok)throw Error('GitHub 未返回最新正式版')
    return inspectRelease(repo,await response.json())
  }finally{clearTimeout(timer)}
}
