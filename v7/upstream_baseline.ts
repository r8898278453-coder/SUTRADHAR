// Upstream dependency ancestry observation. Never marks a dependency DONE,
// modifies a task baseline, runs Git, grants a claim or replaces integration QA.
import {githubApiJson,type GithubApiFetcher} from './github_api_json.ts';
import {validBaselineRepository,validBaselineBranch} from './remote_baseline.ts';
const id=(x:unknown):x is string=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const sha=(x:unknown):x is string=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const positive=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
export const UPSTREAM_LIMIT=10;
export type UpstreamEvidence={dependency_id:string;version:number|null;status:string|null;merge_sha:string|null;blocker:string|null};
export function collectUpstreamEvidence(projectId:string,repo:string,rows:any[]):UpstreamEvidence[]{
  if(!id(projectId)||!validBaselineRepository(repo)||!Array.isArray(rows)||rows.length>UPSTREAM_LIMIT)
    throw Error('UPSTREAM_LEDGER_INVALID');
  const seen=new Set<string>();
  return rows.map(r=>{
    if(!r||!id(r.dependency_id)||seen.has(r.dependency_id.toLowerCase()))throw Error('UPSTREAM_LEDGER_INVALID');
    seen.add(r.dependency_id.toLowerCase());
    const out:UpstreamEvidence={dependency_id:r.dependency_id,version:null,status:null,merge_sha:null,blocker:null};
    if(r.ticket_id!==r.dependency_id||r.project_id!==projectId)
      return {...out,blocker:'DEPENDENCY_IDENTITY_MISMATCH'};
    if(!positive(r.version)||typeof r.status!=='string'||r.status.length>40)throw Error('UPSTREAM_LEDGER_INVALID');
    out.version=r.version;out.status=r.status;
    if(r.status!=='DONE')return {...out,blocker:'DEPENDENCY_NOT_DONE'};
    if(!sha(r.candidate_head_sha)||!sha(r.candidate_tree_sha)||typeof r.branch_name!=='string'||
       r.branch_name.length>120||r.job_state!=='CONFIRMED'||r.remote_head_sha!==r.candidate_head_sha||
       r.remote_tree_sha!==r.candidate_tree_sha||!positive(r.pr_number)||r.pr_url!=='https://github.com/'+repo+'/pull/'+r.pr_number)
      return {...out,blocker:'DEPENDENCY_GIT_JOB_EVIDENCE_MISSING'};
    if(r.qa_passed!==1&&r.qa_passed!==true)return {...out,blocker:'DEPENDENCY_QA_EVIDENCE_MISSING'};
    let receipt:any;try{receipt=typeof r.receipt_json==='string'?JSON.parse(r.receipt_json):r.receipt_json;}catch{return {...out,blocker:'DEPENDENCY_MERGE_RECEIPT_INVALID'};}
    if(!receipt||typeof receipt!=='object'||Array.isArray(receipt)||
       Object.keys(receipt).sort().join('|')!=='branch|headSha|mergeSha|prNumber|repo|treeSha|verified'||
       receipt.verified!==true||receipt.repo!==repo||receipt.branch!==r.branch_name||receipt.prNumber!==r.pr_number||
       receipt.headSha!==r.candidate_head_sha||receipt.treeSha!==r.candidate_tree_sha||!sha(receipt.mergeSha))
      return {...out,blocker:'DEPENDENCY_MERGE_RECEIPT_INVALID'};
    return {...out,merge_sha:receipt.mergeSha};
  }).sort((a,b)=>a.dependency_id<b.dependency_id?-1:a.dependency_id>b.dependency_id?1:0);
}
type Input={repo:string;branch:string;baseline:string;evidence:UpstreamEvidence[];token:string;fetcher?:GithubApiFetcher};
export type UpstreamObservation={state:'NO_DEPENDENCIES'|'BLOCKED'|'ANCESTRY_MATCHED';error_code:string|null;
  baseline_tree_sha:string|null;dependencies:(UpstreamEvidence&{ancestry_verified:boolean})[];
  remote_baseline_tip_matched:boolean;upstream_content_verified:false;combined_qa_verified:false;
  automatic_assignment_allowed:false;automatic_execution_allowed:false;claim_authorized:false};
export async function observeUpstreamBaseline(x:Input):Promise<UpstreamObservation>{
  if(!validBaselineRepository(x.repo)||!validBaselineBranch(x.branch)||!sha(x.baseline)||
     !Array.isArray(x.evidence)||x.evidence.length>UPSTREAM_LIMIT||
     x.evidence.some(e=>!id(e.dependency_id)||(e.blocker===null&&(!sha(e.merge_sha)||e.status!=='DONE'||!positive(e.version))))||
     new Set(x.evidence.map(e=>e.dependency_id.toLowerCase())).size!==x.evidence.length)
    throw Error('UPSTREAM_OBSERVATION_INVALID');
  const result=(state:UpstreamObservation['state'],error_code:string|null,tree:string|null=null,matched=false,
    verified=new Set<string>()):UpstreamObservation=>({state,error_code,baseline_tree_sha:tree,
      dependencies:x.evidence.map(e=>({...e,ancestry_verified:verified.has(e.dependency_id)})),
      remote_baseline_tip_matched:matched,upstream_content_verified:false,combined_qa_verified:false,
      automatic_assignment_allowed:false,automatic_execution_allowed:false,claim_authorized:false});
  if(!x.evidence.length)return result('NO_DEPENDENCIES',null);
  if(x.evidence.some(e=>e.blocker!==null))return result('BLOCKED','UPSTREAM_LEDGER_REVIEW_REQUIRED');
  if(typeof x.token!=='string'||!x.token.trim()||x.token.length>8192)return result('BLOCKED','UPSTREAM_READ_TOKEN_NOT_CONFIGURED');
  const origin='https://api.github.com/repos/'+x.repo,ref='refs/heads/'+x.branch,
    endpoint='/git/ref/heads/'+x.branch.split('/').map(encodeURIComponent).join('/');
  const read=(p:string)=>githubApiJson(origin+p,x.token,x.fetcher||fetch);
  const exactRef=(r:any)=>r?.ref===ref&&r?.object?.type==='commit'&&r.object.sha===x.baseline;
  try{
    if(!exactRef(await read(endpoint)))return result('BLOCKED','UPSTREAM_BASELINE_NOT_REMOTE_TIP');
    const commit=await read('/git/commits/'+x.baseline);
    if(commit?.sha!==x.baseline||!sha(commit?.tree?.sha))return result('BLOCKED','UPSTREAM_BASELINE_TREE_INVALID');
    const tree=commit.tree.sha as string;
    const merges=[...new Set(x.evidence.map(e=>e.merge_sha!))];
    const verified=new Set<string>();
    // Bounded batches of at most four parallel reads. Equality needs no compare.
    for(let i=0;i<merges.length;i+=4){
      const batch=merges.slice(i,i+4);
      const matches=await Promise.all(batch.map(async merge=>{
        if(merge===x.baseline)return true;
        const c=await read('/compare/'+merge+'...'+x.baseline+'?per_page=1&page=1');
        return c?.status==='ahead'&&c?.base_commit?.sha===merge&&c?.merge_base_commit?.sha===merge&&
          positive(c?.ahead_by)&&c?.behind_by===0;
      }));
      for(let j=0;j<batch.length;j++)if(matches[j])
        for(const e of x.evidence)if(e.merge_sha===batch[j])verified.add(e.dependency_id);
    }
    // Discard partial positive evidence if the observed tip moved.
    if(!exactRef(await read(endpoint)))return result('BLOCKED','UPSTREAM_BASELINE_NOT_REMOTE_TIP');
    if(verified.size!==x.evidence.length)return result('BLOCKED','UPSTREAM_ANCESTRY_NOT_ESTABLISHED',tree,true,verified);
    return result('ANCESTRY_MATCHED',null,tree,true,verified);
  }catch{return result('BLOCKED','UPSTREAM_REMOTE_READ_UNAVAILABLE');}
}
