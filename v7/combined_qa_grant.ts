// Owner-reviewed combined-QA intent and one-shot start reservation.
// No Docker execution, signed QA result or merge authority is minted here.
import {digest} from './rules.ts';
import {parseCombinedTicketIds} from './combined_qa_review.ts';
const id=(x:unknown):x is string=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const sha=(x:unknown):x is string=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const hash=(x:unknown):x is string=>typeof x==='string'&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
const positive=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
const bounded=(x:unknown,max:number)=>positive(x)&&x<=max;
const exact=(x:any,keys:string)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.split('|').sort().join('|');
const fail=(code='COMBINED_QA_GRANT_INVALID'):never=>{throw Error(code);};
export const COMBINED_GRANT_TTL_MS=300000;
export const COMBINED_GRANT_RESOURCE='combined_qa_cluster';
const proofKeys='schema|project_id|epoch|manifest_sha256|baseline_sha|baseline_tree_sha|baseline_bundle_sha256|combined_tree_sha|candidates|changed_path_count|tree_entry_count|uncompressed_blob_bytes|archive_sha256|archive_size_bytes|archive_format|excluded_combined_qa_node_ids|local_tree_union_verified|central_manifest_freshness_verified|baseline_remote_verified|combined_qa_verified|semantic_independence_verified|execution_authorized|merge_authorized|git_published|read_only_source|proof_sha256';
export function validateCombinedLocalProof(proof:any,manifest:any,manifestDigest:string){
  if(!exact(proof,proofKeys)||!manifest||!hash(manifestDigest)||digest(JSON.stringify(manifest))!==manifestDigest||
     proof.schema!=='SUTRADHAR_LOCAL_COMBINED_TREE_V1'||proof.project_id!==manifest.project_id||
     proof.epoch!==manifest.epoch||proof.manifest_sha256!==manifestDigest||proof.baseline_sha!==manifest.baseline_sha||
     !sha(proof.baseline_tree_sha)||!hash(proof.baseline_bundle_sha256)||!sha(proof.combined_tree_sha)||
     proof.combined_tree_sha===proof.baseline_tree_sha||!hash(proof.archive_sha256)||
     !bounded(proof.archive_size_bytes,32*1024*1024)||proof.archive_size_bytes<1536||proof.archive_size_bytes%512!==0||
     proof.archive_format!=='USTAR_RAW_GIT_BLOBS_V1'||!bounded(proof.changed_path_count,3000)||
     !bounded(proof.tree_entry_count,5000)||proof.changed_path_count>proof.tree_entry_count||
     !Number.isSafeInteger(proof.uncompressed_blob_bytes)||proof.uncompressed_blob_bytes<0||proof.uncompressed_blob_bytes>24*1024*1024||
     proof.archive_size_bytes<proof.uncompressed_blob_bytes+512*proof.tree_entry_count+1024||
     JSON.stringify(proof.excluded_combined_qa_node_ids)!==JSON.stringify(manifest.excluded_combined_qa_node_ids)||
     proof.local_tree_union_verified!==true||proof.read_only_source!==true||
     ['central_manifest_freshness_verified','baseline_remote_verified','combined_qa_verified','semantic_independence_verified',
       'execution_authorized','merge_authorized','git_published'].some(k=>proof[k]!==false)||
     !hash(proof.proof_sha256)||!Array.isArray(proof.candidates)||!Array.isArray(manifest.candidates)||
     proof.candidates.length!==manifest.candidates.length)fail('COMBINED_QA_LOCAL_PROOF_INVALID');
  const {proof_sha256,...core}=proof;
  if(digest(JSON.stringify(core))!==proof_sha256)fail('COMBINED_QA_LOCAL_PROOF_INVALID');
  let count=0;
  for(let i=0;i<proof.candidates.length;i++){
    const p=proof.candidates[i],m=manifest.candidates[i];
    if(!exact(p,'ticket_id|candidate_head_sha|candidate_tree_sha|bundle_sha256|changed_path_count|delta_sha256')||
       p.ticket_id!==m.ticket_id||p.candidate_head_sha!==m.candidate_head_sha||p.candidate_tree_sha!==m.candidate_tree_sha||
       p.bundle_sha256!==m.individual_qa?.bundle_sha256||!bounded(p.changed_path_count,300)||!hash(p.delta_sha256))
      fail('COMBINED_QA_LOCAL_PROOF_INVALID');
    count+=p.changed_path_count;
  }
  if(count!==proof.changed_path_count)fail('COMBINED_QA_LOCAL_PROOF_INVALID');
  return {proof_sha256,combined_tree_sha:proof.combined_tree_sha as string,archive_sha256:proof.archive_sha256 as string,
    archive_size_bytes:proof.archive_size_bytes as number};
}
export type CombinedGrantIntent={
  grant_id:string;project_id:string;ticket_ids:string[];manifest_sha256:string;proof_sha256:string;
  combined_tree_sha:string;archive_sha256:string;archive_size_bytes:number;image_sha256:string;
  qa_agent_id:string;qa_node_id:string;qa_boot_id:string;qa_key_sha256:string;epoch:number;
};
export type CombinedGrant=CombinedGrantIntent&{
  schema:'SUTRADHAR_COMBINED_QA_GRANT_V1';state:'AUTHORIZED'|'START_RESERVED'|'CANCELLED'|'CLOSED';
  issued_at_ms:number;expires_at_ms:number;start_reserved_at_ms:number|null;closed_at_ms:number|null;
};
const intentKeys='grant_id|project_id|ticket_ids|manifest_sha256|proof_sha256|combined_tree_sha|archive_sha256|archive_size_bytes|image_sha256|qa_agent_id|qa_node_id|qa_boot_id|qa_key_sha256|epoch';
const recordKeys=intentKeys+'|schema|state|issued_at_ms|expires_at_ms|start_reserved_at_ms|closed_at_ms';
function validateIntent(x:any){
  if(!id(x.grant_id)||x.grant_id.length!==43||!/^combinedqa_[a-f0-9]{32}$/.test(x.grant_id)||
     !id(x.project_id)||!id(x.qa_agent_id)||!id(x.qa_node_id)||!id(x.qa_boot_id)||!positive(x.epoch)||
     !hash(x.manifest_sha256)||!hash(x.proof_sha256)||!sha(x.combined_tree_sha)||
     !hash(x.archive_sha256)||!bounded(x.archive_size_bytes,32*1024*1024)||x.archive_size_bytes<1536||x.archive_size_bytes%512!==0||
     !hash(x.image_sha256)||!hash(x.qa_key_sha256)||
     JSON.stringify(parseCombinedTicketIds(x.ticket_ids))!==JSON.stringify(x.ticket_ids))fail();
}
export function validateCombinedGrant(x:unknown):CombinedGrant{
  if(!exact(x,recordKeys))return fail();
  const v=x as CombinedGrant;
  validateIntent(v);
  if(v.schema!=='SUTRADHAR_COMBINED_QA_GRANT_V1'||!positive(v.issued_at_ms)||!positive(v.expires_at_ms)||
     v.expires_at_ms-v.issued_at_ms!==COMBINED_GRANT_TTL_MS||
     !['AUTHORIZED','START_RESERVED','CANCELLED','CLOSED'].includes(v.state))fail();
  const started=v.state==='START_RESERVED'||v.state==='CLOSED';
  const closed=v.state==='CANCELLED'||v.state==='CLOSED';
  if(started?(!positive(v.start_reserved_at_ms)||v.start_reserved_at_ms<v.issued_at_ms||v.start_reserved_at_ms>=v.expires_at_ms):v.start_reserved_at_ms!==null)fail();
  if(closed?(!positive(v.closed_at_ms)||v.closed_at_ms<(v.start_reserved_at_ms??v.issued_at_ms)):v.closed_at_ms!==null)fail();
  return v;
}
export function authorizeCombinedGrant(intent:CombinedGrantIntent,now:number):CombinedGrant{
  if(!exact(intent,intentKeys))return fail();
  return validateCombinedGrant({...intent,schema:'SUTRADHAR_COMBINED_QA_GRANT_V1',state:'AUTHORIZED',
    issued_at_ms:now,expires_at_ms:now+COMBINED_GRANT_TTL_MS,start_reserved_at_ms:null,closed_at_ms:null});
}
export function combinedGrantActive(r:CombinedGrant|null){
  return r!==null&&['AUTHORIZED','START_RESERVED'].includes(validateCombinedGrant(r).state);
}
export function combinedGrantBlocker(r:CombinedGrant,actual:{
  grant_id:string;project_id:string;qa_agent_id:string;qa_node_id:string;qa_boot_id:string;qa_key_sha256:string;
  epoch:number;manifest_sha256:string;proof_sha256:string;archive_sha256:string;image_sha256:string;now_ms:number
}):string|null{
  validateCombinedGrant(r);
  if(r.state!=='AUTHORIZED')return 'COMBINED_QA_GRANT_NOT_STARTABLE';
  if(!positive(actual.now_ms)||actual.now_ms<r.issued_at_ms||actual.now_ms>=r.expires_at_ms)return 'COMBINED_QA_GRANT_EXPIRED';
  if(r.grant_id!==actual.grant_id||r.project_id!==actual.project_id||r.qa_agent_id!==actual.qa_agent_id||
     r.qa_node_id!==actual.qa_node_id||r.qa_boot_id!==actual.qa_boot_id||r.qa_key_sha256!==actual.qa_key_sha256)
    return 'COMBINED_QA_GRANT_DEVICE_MISMATCH';
  if(r.epoch!==actual.epoch||r.manifest_sha256!==actual.manifest_sha256||r.proof_sha256!==actual.proof_sha256||
     r.archive_sha256!==actual.archive_sha256||r.image_sha256!==actual.image_sha256)return 'COMBINED_QA_GRANT_STALE';
  return null;
}
export function transitionCombinedGrant(r:CombinedGrant,expectedId:string,to:'START_RESERVED'|'CANCELLED'|'CLOSED',now:number):CombinedGrant{
  validateCombinedGrant(r);
  if(r.grant_id!==expectedId||!positive(now)||now<r.issued_at_ms)fail();
  if(to==='START_RESERVED'&&r.state==='AUTHORIZED'&&now<r.expires_at_ms)
    return validateCombinedGrant({...r,state:to,start_reserved_at_ms:now});
  if(to==='CANCELLED'&&r.state==='AUTHORIZED')
    return validateCombinedGrant({...r,state:to,closed_at_ms:now});
  if(to==='CLOSED'&&r.state==='START_RESERVED'&&now>=r.start_reserved_at_ms!)
    return validateCombinedGrant({...r,state:to,closed_at_ms:now});
  return fail('COMBINED_QA_GRANT_TRANSITION_DENIED');
}
export function assessCombinedQaDevice({row,projectId,agentId,nodeId,excludedNodes,excludedAgents,leadershipNodes}:{
  row:any;projectId:string;agentId:string;nodeId:string;excludedNodes:string[];excludedAgents:string[];leadershipNodes:string[]
}){
  const bit=(v:any)=>v===1||v===true,zero=(v:any)=>v===0||v===false;
  const fresh=(v:any)=>Number.isSafeInteger(v)&&v>=0&&v<180000;
  const blocked:string[]=[];
  if(!row||row.agent_id!==agentId||row.node_id!==nodeId||row.project_id!==projectId) return ['COMBINED_QA_DEVICE_IDENTITY_MISMATCH'];
  if(row.agent_state!=='APPROVED'||row.node_state!=='APPROVED'||!bit(row.qa_eligible)||!bit(row.can_qa))
    blocked.push('COMBINED_QA_DEVICE_NOT_APPROVED');
  if(!fresh(row.agent_age_ms)||!fresh(row.node_age_ms)||!id(row.boot_id)||!hash(row.key_sha256))blocked.push('COMBINED_QA_DEVICE_NOT_FRESH');
  if(!zero(row.maintenance_fenced))blocked.push('COMBINED_QA_DEVICE_MAINTENANCE');
  if(row.status!=='IDLE'||!zero(row.node_busy))blocked.push('COMBINED_QA_DEVICE_BUSY');
  if(excludedNodes.some(n=>n.toLowerCase()===nodeId.toLowerCase())||
     excludedAgents.some(a=>a.toLowerCase()===agentId.toLowerCase()))blocked.push('COMBINED_QA_DEVICE_NOT_INDEPENDENT');
  if(leadershipNodes.some(n=>n.toLowerCase()===nodeId.toLowerCase()))blocked.push('COMBINED_QA_DEVICE_LEADERSHIP_RESERVED');
  return blocked;
}
