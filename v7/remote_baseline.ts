// Independent point-in-time base ref and tree observation. Never pushes,
// fetches a local checkout, reserves a task or authorizes admission.
import {githubApiJson,type GithubApiFetcher} from './github_api_json.ts';
const sha=(s:unknown):s is string=>typeof s==='string'&&s.length===40&&/^[a-f0-9]{40}$/.test(s);
export function validBaselineRepository(x:unknown):x is string{
  return typeof x==='string'&&x.length<=190&&x.split('/').length===2&&
    x.split('/').every(p=>/^[A-Za-z0-9_.-]+$/.test(p)&&p!=='.'&&p!=='..'&&!/[\r\n]/.test(p));
}
export function validBaselineBranch(x:unknown):x is string{
  return typeof x==='string'&&x.length<=80&&/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(x)&&
    !/[\r\n]/.test(x)&&!x.includes('..')&&!x.endsWith('.')&&
    x.split('/').every(p=>p.length>0&&!p.startsWith('.')&&!p.toLowerCase().endsWith('.lock'));
}
type Input={repo:string;baseBranch:string;baseline:string;tree:string;token:string;fetcher?:GithubApiFetcher};
type Result={matched:true;commit_sha:string;tree_sha:string}|{matched:false;error_code:string};
export async function inspectRemoteBaseline(x:Input):Promise<Result>{
  const denied=(error_code:string):Result=>({matched:false,error_code});
  if(!validBaselineRepository(x.repo)||!validBaselineBranch(x.baseBranch)||!sha(x.baseline)||!sha(x.tree))
    return denied('REMOTE_BASELINE_INPUT_INVALID');
  if(typeof x.token!=='string'||!x.token.trim()||x.token.length>8192)return denied('REMOTE_BASELINE_NOT_CONFIGURED');
  const ref='refs/heads/'+x.baseBranch,origin='https://api.github.com/repos/'+x.repo;
  const endpoint='/git/ref/heads/'+x.baseBranch.split('/').map(encodeURIComponent).join('/');
  const read=(suffix:string)=>githubApiJson(origin+suffix,x.token,x.fetcher||fetch);
  const validRef=(r:any)=>r&&r.ref===ref&&r.object?.type==='commit'&&sha(r.object.sha);
  try{
    const before=await read(endpoint);
    if(!validRef(before))return denied('REMOTE_BASELINE_REF_INVALID');
    if(before.object.sha!==x.baseline)return denied('REMOTE_BASELINE_REF_MOVED');
    const commit=await read('/git/commits/'+x.baseline);
    if(commit?.sha!==x.baseline||commit?.tree?.sha!==x.tree)
      return denied('REMOTE_BASELINE_TREE_MISMATCH');
    const after=await read(endpoint);
    if(!validRef(after))return denied('REMOTE_BASELINE_REF_INVALID');
    if(after.object.sha!==x.baseline)return denied('REMOTE_BASELINE_REF_MOVED');
    return {matched:true,commit_sha:x.baseline,tree_sha:x.tree};
  }catch{return denied('REMOTE_BASELINE_READ_UNAVAILABLE');}
}
