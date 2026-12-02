'use strict';
// Fixed, read-only signed check of an Owner-transferred grant. Does not
// open an archive, reserve a start, execute Docker or submit QA evidence.
const {boundedCentralJson}=require('./bounded-central-json.cjs');
const {readEvidenceBytes}=require('./local-evidence-file.cjs');
const {decodePlanningJson}=require('./planning-json.cjs');
const id=x=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const hash=x=>typeof x==='string'&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.split('|').sort().join('|');
const noAuthority=x=>x&&['manual_execution_authorized','automatic_execution_allowed','combined_qa_verified','merge_authorized'].every(k=>x[k]===false);
const refuse=()=>{throw Error('COMBINED_QA_GRANT_CHECK_INVALID');};
function validateGrant(g,{agentId,nodeId}){
  if(!exact(g,'grant_id|project_id|ticket_ids|manifest_sha256|proof_sha256|combined_tree_sha|archive_sha256|archive_size_bytes|image_sha256|qa_agent_id|qa_node_id|qa_boot_id|qa_key_sha256|epoch|schema|state|issued_at_ms|expires_at_ms|start_reserved_at_ms|closed_at_ms')||
     g.schema!=='SUTRADHAR_COMBINED_QA_GRANT_V1'||g.state!=='AUTHORIZED'||g.qa_agent_id!==agentId||g.qa_node_id!==nodeId||
     !id(agentId)||!id(nodeId)||!id(g.project_id)||!id(g.qa_boot_id)||
     typeof g.grant_id!=='string'||g.grant_id.length!==43||!/^combinedqa_[a-f0-9]{32}$/.test(g.grant_id)||
     !positive(g.epoch)||!positive(g.issued_at_ms)||!positive(g.expires_at_ms)||g.expires_at_ms-g.issued_at_ms!==300000||
     g.start_reserved_at_ms!==null||g.closed_at_ms!==null||
     ![g.manifest_sha256,g.proof_sha256,g.archive_sha256,g.image_sha256,g.qa_key_sha256].every(hash)||
     typeof g.combined_tree_sha!=='string'||g.combined_tree_sha.length!==40||!/^[a-f0-9]{40}$/.test(g.combined_tree_sha)||
     !positive(g.archive_size_bytes)||g.archive_size_bytes<1536||g.archive_size_bytes>32*1024*1024||g.archive_size_bytes%512!==0||
     !Array.isArray(g.ticket_ids)||g.ticket_ids.length<2||g.ticket_ids.length>10||!g.ticket_ids.every(id)||
     new Set(g.ticket_ids.map(x=>x.toLowerCase())).size!==g.ticket_ids.length||
     JSON.stringify(g.ticket_ids)!==JSON.stringify([...g.ticket_ids].sort()))refuse();
  return g;
}
function readCombinedGrantReview(file,identity){
  const r=decodePlanningJson(readEvidenceBytes(file,{minBytes:1,maxBytes:16000}),16000);
  if(!exact(r,'schema|grant|manual_execution_authorized|automatic_execution_allowed|combined_qa_verified|merge_authorized|epoch|observed_at_ms|active|expired|stale_epoch|read_only')||
     r.schema!=='SUTRADHAR_COMBINED_QA_GRANT_REVIEW_V1'||!noAuthority(r)||r.read_only!==true||
     r.active!==true||r.expired!==false||r.stale_epoch!==false||!positive(r.observed_at_ms))refuse();
  const g=validateGrant(r.grant,identity);
  if(r.epoch!==g.epoch||r.observed_at_ms<g.issued_at_ms||r.observed_at_ms>=g.expires_at_ms)refuse();
  return g;
}
async function checkCombinedGrant({origin,agentId,nodeId,grant,signer,guard=()=>{},fetcher=fetch}){
  if(typeof origin!=='string'||!/^https:\/\/[a-z0-9.-]+(?::443)?$/i.test(origin))refuse();
  const g=validateGrant(grant,{agentId,nodeId});
  const payload={agent_id:agentId,archive_sha256:g.archive_sha256,expected_master_epoch:g.epoch,
    grant_id:g.grant_id,image_sha256:g.image_sha256,manifest_sha256:g.manifest_sha256,project_id:g.project_id,proof_sha256:g.proof_sha256};
  guard();
  const packet=signer.signWorkerAction({operation:'combined-qa-grant-check',agent_id:agentId,payload});
  if(packet.uri!=='/v7/combined-qa/grant/check'||packet.body!==JSON.stringify(payload))refuse();
  const response=await fetcher(origin+packet.uri,{method:'POST',headers:{...packet.headers,Accept:'application/json','content-type':'application/json'},
    body:packet.body,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
  const result=await boundedCentralJson(response);
  guard();
  if(!response.ok||!exact(result,'schema|grant|manual_execution_authorized|automatic_execution_allowed|combined_qa_verified|merge_authorized|observed_at_ms|read_only|start_reserved')||
     result.schema!=='SUTRADHAR_COMBINED_QA_START_REVIEW_V1'||!noAuthority(result)||result.read_only!==true||result.start_reserved!==false||
     !positive(result.observed_at_ms)||result.observed_at_ms<g.issued_at_ms||result.observed_at_ms>=g.expires_at_ms)
    refuse();
  const current=validateGrant(result.grant,{agentId,nodeId});
  if(Object.keys(g).some(k=>JSON.stringify(g[k])!==JSON.stringify(current[k])))refuse();
  return {schema:'SUTRADHAR_DESKTOP_COMBINED_QA_GRANT_CHECK_V1',grant_id:g.grant_id,project_id:g.project_id,
    qa_agent_id:agentId,qa_node_id:nodeId,epoch:g.epoch,manifest_sha256:g.manifest_sha256,proof_sha256:g.proof_sha256,
    combined_tree_sha:g.combined_tree_sha,archive_sha256:g.archive_sha256,image_sha256:g.image_sha256,
    observed_at_ms:result.observed_at_ms,expires_at_ms:g.expires_at_ms,read_only:true,
    archive_bytes_verified:false,manual_execution_authorized:false,automatic_execution_allowed:false,
    combined_qa_verified:false,merge_authorized:false,start_reserved:false};
}
module.exports={validateGrant,readCombinedGrantReview,checkCombinedGrant};
