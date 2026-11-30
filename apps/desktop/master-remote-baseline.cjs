'use strict';
const {boundedCentralJson}=require('./bounded-central-json.cjs');
const fail=code=>{throw Error(code);};
const id=x=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x);
const sha=x=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
function validateRemoteBaselineSnapshot(r,{agentId,epoch,observed}){
  const expected='agent_id|automatic_admission_allowed|automatic_execution_allowed|base_branch|baseline_sha|baseline_verified|epoch|observed_at_ms|project_id|read_only|remote_snapshot_matches_local|repository|schema|tree_sha|upstream_changes_in_baseline_verified';
  if(!r||Object.keys(r).sort().join('|')!==expected||r.schema!=='SUTRADHAR_REMOTE_BASELINE_SNAPSHOT_V1'||
     r.agent_id!==agentId||r.epoch!==epoch||r.project_id!==observed.project_id||r.repository!==observed.repository||
     r.base_branch!==observed.base_branch||r.baseline_sha!==observed.baseline_sha||r.tree_sha!==observed.tree_sha||
     r.read_only!==true||r.remote_snapshot_matches_local!==true||r.baseline_verified!==false||
     r.upstream_changes_in_baseline_verified!==false||r.automatic_admission_allowed!==false||
     r.automatic_execution_allowed!==false||!Number.isSafeInteger(r.observed_at_ms)||r.observed_at_ms<=0)
    fail('MASTER_REMOTE_BASELINE_RESPONSE_INVALID');
  return r;
}
async function inspectMasterRemoteBaseline({origin,agentId,epoch,observed,signer,guard=()=>{},fetcher=fetch}){
  if(typeof origin!=='string'||!/^https:\/\/[a-z0-9.-]+(?::443)?$/i.test(origin)||!id(agentId)||
     !Number.isSafeInteger(epoch)||epoch<1||!observed||!id(observed.project_id)||
     observed.local_tracking_ref_verified!==true||observed.remote_freshness_verified!==false||
     observed.baseline_verified!==false||observed.automatic_execution_allowed!==false||
     !sha(observed.baseline_sha)||!sha(observed.tree_sha))
    fail('MASTER_REMOTE_BASELINE_INPUT_INVALID');
  guard();
  const payload={agent_id:agentId,expected_master_epoch:epoch,project_id:observed.project_id,
    baseline_sha:observed.baseline_sha,tree_sha:observed.tree_sha};
  const packet=signer.signWorkerAction({operation:'plan-batch-remote-baseline',agent_id:agentId,payload});
  if(packet.uri!=='/v7/tasks/plan-batch/remote-baseline'||packet.body!==JSON.stringify(payload))
    fail('MASTER_REMOTE_BASELINE_SIGNED_PACKET_INVALID');
  const response=await fetcher(origin+packet.uri,{method:'POST',headers:{...packet.headers,
    Accept:'application/json','content-type':'application/json'},body:packet.body,
    cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(65000)});
  const data=await boundedCentralJson(response);
  if(!response.ok)fail('MASTER_REMOTE_BASELINE_CENTRAL_REFUSED');
  guard();return validateRemoteBaselineSnapshot(data,{agentId,epoch,observed});
}
module.exports={inspectMasterRemoteBaseline,validateRemoteBaselineSnapshot};
