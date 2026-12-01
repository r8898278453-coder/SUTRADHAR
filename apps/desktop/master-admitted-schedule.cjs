'use strict';
const {boundedCentralJson}=require('./bounded-central-json.cjs');
const fail=code=>{throw Error(code);};
const id=x=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const statuses=['DRAFT','WAITING_AUTHORIZATION','READY','CLAIMED','RUNNING','CHECKPOINTED','TEST_FAILED','SUBMITTED_FOR_REVIEW','INTEGRATING','RECONCILIATION_REQUIRED'];
const blockers=['OBSERVATION_TRUNCATED','TASK_NOT_READY','DEPENDENCY_NOT_DONE','UPSTREAM_BASELINE_REVIEW_REQUIRED',
  'LEGACY_CONTRACT_DECLARATION_UNKNOWN','UNREVOKED_TASK_LEASE','EXISTING_WORKER_BINDING','PROVIDER_ATTEMPT_RECONCILIATION_REQUIRED',
  'GIT_PUBLICATION_REVIEW_REQUIRED','CANDIDATE_QA_REVIEW_REQUIRED','REPOSITORY_SCOPE_RESERVED','REPOSITORY_CONTRACT_RESERVED',
  'SCHEDULE_WAVE_SCOPE_CONFLICT','SCHEDULE_WAVE_CONTRACT_CONFLICT','NO_UNUSED_OBSERVED_PC','OWNER_ASSIGNMENT_HELD'];
const recovery=['OWNER_RECONCILIATION_REQUIRED','PREVIOUS_LEASE_NOT_REVOKED','PROVIDER_SESSION_REVIEW','SEPARATE_GIT_RECOVERY',
  'INDEPENDENT_QA_RECOVERY','REMOTE_AND_WORKTREE_OWNER_REVIEW','EXISTING_WORKER_FAILURE_REVIEW','EXPIRED_OR_MISSING_LEASE_REVIEW'];
const flags=['automatic_assignment_allowed','automatic_execution_allowed','automatic_recovery_allowed','remote_freshness_verified',
  'semantic_discovery_verified','task_claimability_verified','hardware_capacity_verified','provider_capacity_verified'];
const keys=['schema','agent_id','project_id','epoch','observed_at_ms','items','observed_task_count','suggested_count','deferred_count',
  'observed_candidate_node_count','truncated','recovery_review_count','read_only',...flags].sort().join('|');
function validateAdmittedSchedule(r,{agentId,projectId,epoch}){
  const reject=()=>fail('ADMITTED_SCHEDULE_RESPONSE_INVALID');
  const count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  const list=(x,allowed)=>Array.isArray(x)&&x.length<=allowed.length&&x.every(v=>allowed.includes(v))&&new Set(x).size===x.length;
  if(!r||Object.keys(r).sort().join('|')!==keys||r.schema!=='SUTRADHAR_ADMITTED_SCHEDULE_V1'||
     r.agent_id!==agentId||r.project_id!==projectId||r.epoch!==epoch||r.read_only!==true||
     flags.some(k=>r[k]!==false)||!Number.isSafeInteger(r.observed_at_ms)||r.observed_at_ms<=0||
     typeof r.truncated!=='boolean'||!Array.isArray(r.items)||r.items.length>100||
     r.observed_task_count!==r.items.length||!count(r.suggested_count,100)||!count(r.deferred_count,100)||
     !count(r.recovery_review_count,100)||!count(r.observed_candidate_node_count,100))reject();
  const seen=new Set(),nodes=new Set(),agents=new Set();let suggestions=0,reviews=0;
  for(const t of r.items){
    if(!t||Object.keys(t).sort().join('|')!=='blockers|candidate_for_manual_review|dependency_count|outstanding_dependencies|recovery|risk|status|ticket_id|version'||
       !id(t.ticket_id)||seen.has(t.ticket_id.toLowerCase())||!Number.isSafeInteger(t.version)||t.version<1||
       !statuses.includes(t.status)||!['LOW','MEDIUM','HIGH','CORE'].includes(t.risk)||
       !count(t.dependency_count,30)||!count(t.outstanding_dependencies,t.dependency_count)||
       !list(t.blockers,blockers)||!list(t.recovery,recovery)||
       t.blockers.includes('OBSERVATION_TRUNCATED')!==r.truncated||
       t.blockers.includes('TASK_NOT_READY')!==(t.status!=='READY')||
       t.blockers.includes('DEPENDENCY_NOT_DONE')!==(t.outstanding_dependencies>0)||
       t.blockers.includes('UPSTREAM_BASELINE_REVIEW_REQUIRED')!==(t.dependency_count>0)||
       t.recovery.includes('OWNER_RECONCILIATION_REQUIRED')!==(t.status==='RECONCILIATION_REQUIRED'))reject();
    seen.add(t.ticket_id.toLowerCase());if(t.recovery.length)reviews++;
    const c=t.candidate_for_manual_review;
    if(c!==null){
      if(!c||Object.keys(c).sort().join('|')!=='agent_id|node_id'||!id(c.agent_id)||!id(c.node_id)||
         c.agent_id.toLowerCase()===agentId.toLowerCase()||nodes.has(c.node_id.toLowerCase())||agents.has(c.agent_id.toLowerCase())||
         t.status!=='READY'||t.blockers.length||t.recovery.length||r.truncated)reject();
      nodes.add(c.node_id.toLowerCase());agents.add(c.agent_id.toLowerCase());suggestions++;
    }else if(!t.blockers.length)reject();
  }
  if(suggestions!==r.suggested_count||r.deferred_count!==r.items.length-suggestions||
     reviews!==r.recovery_review_count||suggestions>r.observed_candidate_node_count)reject();
  return r;
}
async function inspectAdmittedSchedule({origin,agentId,projectId,signer,guard=()=>{},fetcher=fetch}){
  if(typeof origin!=='string'||!/^https:\/\/[a-z0-9.-]+(?::443)?$/i.test(origin)||!id(agentId)||!id(projectId))
    fail('ADMITTED_SCHEDULE_INPUT_INVALID');
  const request=async(method,uri,headers,body)=>{
    guard();
    const response=await fetcher(origin+uri,{method,headers:{...headers,Accept:'application/json',
      ...(method==='POST'?{'content-type':'application/json'}:{})},body,
      cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
    const data=await boundedCentralJson(response);
    if(!response.ok)fail('ADMITTED_SCHEDULE_CENTRAL_REFUSED');
    guard();return data;
  };
  const stateUri='/v7/cluster/state';
  guard();
  const cluster=await request('GET',stateUri,signer.sign({kind:'node_api',method:'GET',uri:stateUri,body:''}));
  if(cluster?.phase!=='READY'||cluster.paused!==false||cluster.master_agent_id!==agentId||
     !Number.isSafeInteger(cluster.epoch)||cluster.epoch<1)fail('ADMITTED_SCHEDULE_MASTER_NOT_READY');
  guard();
  const payload={agent_id:agentId,project_id:projectId,expected_master_epoch:cluster.epoch};
  const packet=signer.signWorkerAction({operation:'plan-batch-schedule',agent_id:agentId,payload});
  if(packet.uri!=='/v7/tasks/plan-batch/schedule'||packet.body!==JSON.stringify(payload))
    fail('ADMITTED_SCHEDULE_SIGNED_PACKET_INVALID');
  return validateAdmittedSchedule(await request('POST',packet.uri,packet.headers,packet.body),{agentId,projectId,epoch:cluster.epoch});
}
module.exports={validateAdmittedSchedule,inspectAdmittedSchedule};
