// Build an immutable combined-QA preparation manifest from individually
// approved candidate evidence. Never constructs/executes a combined Git tree.
import {safeScope,scopesOverlap,parseContractKeys,contractReservationConflicts,validTaskBranch,digest} from './rules.ts';
import {validBaselineRepository,validBaselineBranch} from './remote_baseline.ts';
import {validatedStoredQaEvidence,qaEvidenceProposalId} from './qa_evidence.ts';
const id=(x:unknown):x is string=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const sha=(x:unknown):x is string=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const hash=(x:unknown):x is string=>typeof x==='string'&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
const positive=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
const uuid=(x:unknown):x is string=>typeof x==='string'&&x.length===36&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const sort=(a:string,b:string)=>a<b?-1:a>b?1:0;
const fail=():never=>{throw Error('COMBINED_QA_LEDGER_INVALID');};
export const COMBINED_QA_MAX=10;
export function parseCombinedTicketIds(x:unknown):string[]{
  if(!Array.isArray(x)||x.length<2||x.length>COMBINED_QA_MAX||!x.every(id)||
     new Set(x.map(v=>v.toLowerCase())).size!==x.length)throw Error('COMBINED_QA_SELECTION_INVALID');
  return [...x].sort(sort);
}
type Input={projectId:string;repository:string;baseBranch:string;projectVersion:number;epoch:number;masterReady:boolean;
  ticketIds:string[];rows:any[];declarations:Map<string,string[]|null>;receipts:any[];approvals:any[]};
export function buildCombinedQaReview(x:Input){
  const ids=parseCombinedTicketIds(x.ticketIds);
  if(!id(x.projectId)||!validBaselineRepository(x.repository)||!validBaselineBranch(x.baseBranch)||
     !positive(x.projectVersion)||!Number.isSafeInteger(x.epoch)||x.epoch<0||typeof x.masterReady!=='boolean'||
     !Array.isArray(x.rows)||x.rows.length!==ids.length||!(x.declarations instanceof Map)||
     !Array.isArray(x.receipts)||x.receipts.length>100||!Array.isArray(x.approvals)||x.approvals.length>100)fail();
  const seen=new Set<string>();
  for(const row of x.rows){
    if(!row||!ids.includes(row.ticket_id)||seen.has(row.ticket_id)||row.project_id!==x.projectId||
       !positive(row.version)||!sha(row.baseline_sha)||typeof row.status!=='string'||row.status.length>40||
       !['LOW','MEDIUM','HIGH','CORE'].includes(row.risk)||!validTaskBranch(row.branch_name)||
       !Number.isSafeInteger(row.dependency_count)||row.dependency_count<0||row.dependency_count>30||
       ![0,1,true,false].includes(row.has_git_job)||typeof row.open_provider_attempt!=='boolean')fail();
    seen.add(row.ticket_id);
  }
  for(const a of [...x.receipts,...x.approvals])if(!a||!ids.includes(a.ticket_id))fail();
  const candidates=ids.map(ticket=>{
    const row=x.rows.find(r=>r.ticket_id===ticket)!;
    let scopes:any;try{scopes=typeof row.scopes_json==='string'?JSON.parse(row.scopes_json):row.scopes_json;}catch{fail();}
    if(!Array.isArray(scopes)||!scopes.length||scopes.length>30||!scopes.every(safeScope)||
       scopes.some((s:string,i:number)=>scopes.some((t:string,j:number)=>j>i&&scopesOverlap(s,t))))fail();
    const keys=x.declarations.get(ticket);
    if(!x.declarations.has(ticket))fail();
    if(keys!==null){try{if(JSON.stringify(parseContractKeys(keys))!==JSON.stringify(keys))fail();}catch{fail();}}
    const blockers:string[]=[];
    if(row.status!=='INTEGRATING')blockers.push('INDIVIDUAL_QA_NOT_COMPLETE');
    if(!sha(row.candidate_head_sha)||!sha(row.candidate_tree_sha))blockers.push('CANDIDATE_IDENTITY_MISSING');
    if(!id(row.worker_agent_id)||!id(row.developer_node_id))blockers.push('DEVELOPER_IDENTITY_MISSING');
    if(keys===null)blockers.push('CONTRACT_DECLARATION_UNKNOWN');
    if(row.dependency_count)blockers.push('UPSTREAM_CONTENT_REVIEW_REQUIRED');
    if(row.has_git_job)blockers.push('EXISTING_GIT_PUBLICATION_REVIEW_REQUIRED');
    if(row.open_provider_attempt)blockers.push('PROVIDER_SESSION_REVIEW_REQUIRED');
    const receipts=x.receipts.filter(q=>q.ticket_id===ticket&&q.head_sha===row.candidate_head_sha&&q.tree_sha===row.candidate_tree_sha);
    let qa:null|{receipt_id:string;qa_agent_id:string;qa_node_id:string;evidence_sha256:string;review_proposal_id:string;bundle_sha256:string;archive_sha256:string;image_sha256:string}=null;
    if(receipts.length!==1)blockers.push('EXACT_INDIVIDUAL_QA_RECEIPT_REQUIRED');
    else{
      const q=receipts[0];
      if(!uuid(q.receipt_id)||!id(q.agent_id)||!id(q.qa_node_id)||q.agent_id===row.worker_agent_id||
         q.qa_node_id.toLowerCase()===String(row.developer_node_id).toLowerCase()||
         (q.passed!==1&&q.passed!==true)||!hash(q.evidence_sha256)||q.evidence_ref!=='sha256:'+q.evidence_sha256)
        blockers.push('INDEPENDENT_QA_RECEIPT_INVALID');
      else{
        const matches=x.approvals.filter(a=>a.ticket_id===ticket).filter(a=>{
          try{
            const p=validatedStoredQaEvidence(typeof a.justification==='string'?JSON.parse(a.justification):a.justification);
            return a.state==='APPROVED'&&a.kind==='QA_EVIDENCE_REVIEW'&&a.proposal_id===qaEvidenceProposalId(p)&&
              p.passed&&p.ticket_id===ticket&&p.qa_agent_id===q.agent_id&&p.node_id===q.qa_node_id&&
              p.developer_agent_id===row.worker_agent_id&&p.baseline_sha===row.baseline_sha&&
              p.candidate_head_sha===row.candidate_head_sha&&p.candidate_tree_sha===row.candidate_tree_sha&&
              p.evidence_sha256===q.evidence_sha256&&p.evidence_ref===q.evidence_ref;
          }catch{return false;}
        });
        if(matches.length!==1)blockers.push('EXACT_OWNER_QA_REVIEW_REQUIRED');
        else {
          const proof=validatedStoredQaEvidence(typeof matches[0].justification==='string'?JSON.parse(matches[0].justification):matches[0].justification);
          qa={receipt_id:q.receipt_id,qa_agent_id:q.agent_id,qa_node_id:q.qa_node_id,
            evidence_sha256:q.evidence_sha256,review_proposal_id:matches[0].proposal_id,
            bundle_sha256:proof.bundle_sha256,archive_sha256:proof.archive_sha256,image_sha256:proof.image_sha256};
        }
      }
    }
    return {ticket_id:ticket,version:row.version,status:row.status,risk:row.risk,
      baseline_sha:row.baseline_sha,branch_name:row.branch_name,
      candidate_head_sha:sha(row.candidate_head_sha)?row.candidate_head_sha:null,
      candidate_tree_sha:sha(row.candidate_tree_sha)?row.candidate_tree_sha:null,
      developer_agent_id:id(row.worker_agent_id)?row.worker_agent_id:null,
      developer_node_id:id(row.developer_node_id)?row.developer_node_id:null,
      individual_qa:qa,blockers,scopes:[...scopes].sort(sort) as string[],keys:keys??null};
  });
  const global:string[]=[];
  if(!x.masterReady)global.push('MASTER_NOT_READY');
  if(new Set(candidates.map(t=>t.baseline_sha)).size!==1)global.push('BASELINE_MISMATCH');
  if(new Set(candidates.map(t=>t.branch_name.toLowerCase())).size!==candidates.length)global.push('BRANCH_ALIAS');
  const heads=candidates.map(t=>t.candidate_head_sha).filter(Boolean),trees=candidates.map(t=>t.candidate_tree_sha).filter(Boolean);
  if(new Set(heads).size!==heads.length||new Set(trees).size!==trees.length)global.push('DUPLICATE_CANDIDATE_IDENTITY');
  const conflicts:{left:string;right:string;kind:'PATH'|'CONTRACT'}[]=[];
  for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
    const a=candidates[i],b=candidates[j];
    if(a.scopes.some(s=>b.scopes.some(t=>scopesOverlap(s,t))))conflicts.push({left:a.ticket_id,right:b.ticket_id,kind:'PATH'});
    if(contractReservationConflicts(a.keys,b.keys))conflicts.push({left:a.ticket_id,right:b.ticket_id,kind:'CONTRACT'});
  }
  if(conflicts.length)global.push('DECLARED_RESOURCE_CONFLICT');
  const items=candidates.map(({scopes,keys,...row})=>({...row,scope_sha256:digest(JSON.stringify(scopes)),
    contract_sha256:keys===null?null:digest(JSON.stringify(keys))}));
  const excluded=[...new Set(candidates.map(t=>t.developer_node_id).filter((n):n is string=>n!==null))].sort(sort);
  const ready=!global.length&&items.every(t=>!t.blockers.length);
  const manifest=ready?{schema:'SUTRADHAR_COMBINED_QA_PREPARATION_V1',project_id:x.projectId,
    repository:x.repository,base_branch:x.baseBranch,project_version:x.projectVersion,epoch:x.epoch,
    baseline_sha:candidates[0].baseline_sha,candidates:items,excluded_combined_qa_node_ids:excluded}:null;
  return {state:ready?'PREPARATION_REVIEW_READY':'HOLD',ticket_ids:ids,items,conflicts,global_blockers:global,
    excluded_combined_qa_node_ids:excluded,manifest,manifest_sha256:manifest?digest(JSON.stringify(manifest)):null,
    read_only:true,combined_tree_verified:false,combined_qa_verified:false,baseline_remote_verified:false,
    semantic_independence_verified:false,automatic_execution_allowed:false,merge_authorized:false,provider_sent:false};
}
