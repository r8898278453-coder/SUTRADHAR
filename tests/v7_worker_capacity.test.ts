import test from 'node:test';
import assert from 'node:assert/strict';
import {assessProjectCapacity} from '../v7/worker_capacity.ts';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {validateCapacity,inspectProjectCapacity}=require('../apps/desktop/master-capacity.cjs');
const master='agent_master',projectId='project_alpha',epoch=5;
const row=(patch:any={})=>({agent_id:'agent_worker',node_id:'node_alpha',agent_state:'APPROVED',node_state:'APPROVED',
  status:'IDLE',can_develop:1,maintenance_fenced:0,has_live_work_lease:0,has_active_task:0,
  has_unreconciled_git_job:0,agent_age_ms:1000,node_age_ms:1000,...patch});
const assess=(rows:any[],backups:(string|null)[]=['agent_backup1','agent_backup2'])=>assessProjectCapacity({rows,master,backups});
const response=(rows:any[])=>({schema:'SUTRADHAR_PROJECT_CAPACITY_V1',read_only:true,agent_id:master,project_id:projectId,epoch,
  observed_at_ms:Date.now(),...assess(rows)});
const validate=(r:any)=>validateCapacity(r,{agentId:master,projectId,epoch});
for(const [field,value,blocker] of [
  ['can_develop',0,'PROJECT_DEVELOPMENT_NOT_GRANTED'],['agent_state','PENDING','AGENT_NOT_APPROVED'],
  ['agent_state','REVOKED','AGENT_NOT_APPROVED'],['node_state','PENDING','NODE_NOT_APPROVED'],
  ['node_state','REVOKED','NODE_NOT_APPROVED'],['maintenance_fenced',1,'NODE_MAINTENANCE_FENCED'],
  ['agent_age_ms',null,'AGENT_HEARTBEAT_NOT_FRESH'],['agent_age_ms',-1,'AGENT_HEARTBEAT_NOT_FRESH'],
  ['agent_age_ms',180000,'AGENT_HEARTBEAT_NOT_FRESH'],['agent_age_ms',180001,'AGENT_HEARTBEAT_NOT_FRESH'],
  ['node_age_ms',null,'NODE_HEARTBEAT_NOT_FRESH'],['node_age_ms',-1,'NODE_HEARTBEAT_NOT_FRESH'],
  ['node_age_ms',180000,'NODE_HEARTBEAT_NOT_FRESH'],['node_age_ms',180001,'NODE_HEARTBEAT_NOT_FRESH'],
  ['status','BUSY','AGENT_NOT_IDLE'],['status','BLOCKED','AGENT_NOT_IDLE'],['status','ONLINE','AGENT_NOT_IDLE'],
  ['status','UNKNOWN','AGENT_NOT_IDLE'],['has_live_work_lease',1,'LIVE_WORK_LEASE'],
  ['has_active_task',1,'ACTIVE_TASK_LEDGER'],['has_unreconciled_git_job',1,'UNRECONCILED_GIT_JOB'],
  ['agent_id',master,'LEADERSHIP_RESERVED'],['agent_id','agent_backup1','LEADERSHIP_RESERVED'],
  ['agent_id','agent_backup2','LEADERSHIP_RESERVED'],['agent_id','AGENT_MASTER','LEADERSHIP_RESERVED']
] as const){
  test('capacity blocker '+field+' '+String(value),()=>{
    const r=response([row({[field]:value})]);
    assert.deepEqual(r.workers[0].blockers,[blocker]);assert.equal(r.observed_candidate_count,0);
    assert.equal(validate(r),r);
  });
}
for(const age of [0,1,60000,179999])test('fresh heartbeat boundary '+age,()=>{
  const r=response([row({agent_age_ms:age,node_age_ms:age})]);assert.equal(r.observed_candidate_count,1);
  assert.equal(validate(r),r);assert.equal(r.automatic_assignment_allowed,false);
});
for(const [field,value] of [['can_develop',2],['maintenance_fenced',null],['has_live_work_lease','0'],
  ['has_active_task',undefined],['has_unreconciled_git_job',-1],['agent_age_ms',1.5],['node_age_ms','10'],
  ['agent_state','UNKNOWN'],['node_state','UNKNOWN'],['agent_id','../bad'],['node_id','bad\n']] as const){
  test('malformed DB row '+field,()=>assert.throws(()=>assess([row({[field]:value})]),/CAPACITY_LEDGER_INVALID/));
}
test('same node is counted once without assuming hardware slots',()=>{
  const r=response([row(),row({agent_id:'agent_other'}),row({agent_id:'agent_third',node_id:'node_beta'})]);
  assert.equal(r.observed_candidate_count,3);assert.equal(r.observed_candidate_node_count,2);
  assert.equal(r.hardware_capacity_verified,false);assert.equal(validate(r),r);
});
test('empty and capped reports are explicit',()=>{
  const empty=response([]);assert.equal(empty.observed_candidate_count,0);assert.equal(validate(empty),empty);
  const r=response(Array.from({length:101},(_,i)=>row({agent_id:'agent_'+i})));
  assert.equal(r.observed_agent_count,100);assert.equal(r.truncated,true);assert.equal(validate(r),r);
});
test('duplicate case aliases and leadership role overlap refused',()=>{
  assert.throws(()=>assess([row(),row({agent_id:'AGENT_WORKER'})]),/CAPACITY_LEDGER_INVALID/);
  assert.throws(()=>assess([],['AGENT_MASTER',null]),/CAPACITY_LEDGER_INVALID/);
});
for(const [key,value] of Object.entries({agent_id:'agent_other',project_id:'project_other',epoch:6,read_only:false,
  automatic_assignment_allowed:true,automatic_execution_allowed:true,hardware_capacity_verified:true,
  provider_capacity_verified:true,task_claimability_verified:true,observed_candidate_count:2,
  observed_agent_count:2,observed_candidate_node_count:2,truncated:true,observed_at_ms:0,extra:true})){
  test('Desktop rejects incorrect '+key,()=>assert.throws(()=>validate({...response([row()]),[key]:value}),/RESPONSE_INVALID/));
}
test('Desktop rejects optimistic stale candidate',()=>{
  const r=response([row()]);r.workers[0].agent_heartbeat_age_ms=180000;
  assert.throws(()=>validate(r),/RESPONSE_INVALID/);
});
test('Desktop rejects unrecognized or duplicate blocker',()=>{
  for(const blockers of [['INVENTED'],['LIVE_WORK_LEASE','LIVE_WORK_LEASE']]){
    const r=response([row()]);Object.assign(r.workers[0],{blockers,candidate_for_manual_review:false});
    assert.throws(()=>validate(r),/RESPONSE_INVALID/);
  }
});
test('signed capacity client uses fixed read-only routes and no credentials',async()=>{
  const calls:any[]=[];
  const signer={sign:()=>({'x-test':'state'}),signWorkerAction:({payload}:any)=>({uri:'/v7/tasks/plan-batch/capacity',headers:{'x-test':'capacity'},body:JSON.stringify(payload)})};
  const fetcher=async(url:string,init:any)=>{calls.push({url,init});return new Response(JSON.stringify(calls.length===1?
    {phase:'READY',paused:false,master_agent_id:master,epoch}:response([row()])),{headers:{'content-type':'application/json'}});};
  const r=await inspectProjectCapacity({origin:'https://central.example.com',agentId:master,projectId,signer,fetcher});
  assert.equal(r.observed_candidate_count,1);assert.equal(calls.length,2);
  assert.deepEqual(calls.map(c=>[c.url,c.init.method,c.init.credentials,c.init.redirect]),[
    ['https://central.example.com/v7/cluster/state','GET','omit','error'],
    ['https://central.example.com/v7/tasks/plan-batch/capacity','POST','omit','error']]);
});

const {buildWorkerMatchingReview}=require('../apps/desktop/master-capacity.cjs');
const baseline='a'.repeat(40);
const makeTask=(n:number,patch:any={})=>({ticket_id:'ticket_match_'+n,baseline_sha:baseline,
  branch_name:'ai/match_'+n,title:'Match task '+n,description:'Review matching '+n,risk:'LOW',
  write_scopes:['src/match_'+n+'.ts'],acceptance_criteria:['verify '+n],dependencies:[],contract_keys:[],...patch});
const prepare=(tasks:any[],pending:string[]=[])=>({
  body:{agent_id:master,project_id:projectId,request_id:'request_match',expected_master_epoch:epoch,tasks},
  review:{project_id:projectId,request_id:'request_match',epoch,preview_sha256:'b'.repeat(64),
    plan_order:tasks.map(t=>t.ticket_id),tickets:tasks.map(t=>({ticket_id:t.ticket_id,version:1,
      status:pending.includes(t.ticket_id)?'WAITING_AUTHORIZATION':'READY',owner_approval_required:pending.includes(t.ticket_id)})),
    automatic_execution_allowed:false,semantic_discovery_verified:false,baseline_verified:false}
});
const pool=(n:number)=>Array.from({length:n},(_,i)=>row({agent_id:'agent_match_'+String(i).padStart(3,'0'),node_id:'node_match_'+i}));
const matching=(tasks:any[],workers:any[],pending:string[]=[])=>buildWorkerMatchingReview({
  prepared:prepare(tasks,pending),capacity:response(workers),baselineSha:baseline});
for(const taskCount of [2,3,5,8,10])for(const workerCount of [0,1,2,5,10]){
  test('matching bounded distinct PC review '+taskCount+' tasks '+workerCount+' PCs',()=>{
    const tasks=Array.from({length:taskCount},(_,i)=>makeTask(i));
    const result=matching(tasks,pool(workerCount));
    assert.equal(result.suggested_count,Math.min(taskCount,workerCount));
    assert.equal(result.deferred_count,taskCount-result.suggested_count);
    assert.equal(result.automatic_assignment_allowed,false);
    assert.equal(result.automatic_admission_allowed,false);
    assert.equal(result.automatic_execution_allowed,false);
    assert.equal(result.task_claimability_verified,false);
    assert.equal(result.semantic_discovery_verified,false);
    const matches=result.items.filter((t:any)=>t.candidate_for_manual_review);
    assert.equal(new Set(matches.map((t:any)=>t.candidate_for_manual_review.node_id)).size,matches.length);
    assert.ok(result.items.filter((t:any)=>!t.candidate_for_manual_review).every((t:any)=>t.blockers.includes('NO_UNUSED_OBSERVED_CANDIDATE_PC')));
    assert.equal(JSON.stringify(result).includes('Review matching'),false);
  });
}
test('matching excludes duplicate physical-node suggestions and observed leadership PC',()=>{
  const workers=[row({agent_id:master,node_id:'node_reserved'}),
    row({agent_id:'agent_sibling',node_id:'node_reserved'}),
    row({agent_id:'agent_first',node_id:'node_shared'}),
    row({agent_id:'agent_second',node_id:'NODE_SHARED'}),row({agent_id:'agent_third',node_id:'node_other'})];
  const result=matching([makeTask(0),makeTask(1),makeTask(2)],workers);
  assert.equal(result.suggested_count,2);
  assert.deepEqual(result.items.map((t:any)=>t.candidate_for_manual_review?.agent_id??null),['agent_first','agent_third',null]);
  assert.equal(result.leadership_node_isolation_verified,false);
});
for(const [name,patch,pending,reason] of [
  ['high',{risk:'HIGH'},[],'OWNER_OR_PROTECTED_REVIEW_REQUIRED'],
  ['core',{risk:'CORE'},[],'OWNER_OR_PROTECTED_REVIEW_REQUIRED'],
  ['contract',{contract_keys:['api:shared']},[],'OWNER_OR_PROTECTED_REVIEW_REQUIRED'],
  ['central approval',{},['ticket_match_0'],'OWNER_OR_PROTECTED_REVIEW_REQUIRED'],
  ['external dependency',{dependencies:['ticket_external']},[],'DEPENDENCY_OR_UPSTREAM_BASELINE_REVIEW_REQUIRED'],
  ['internal dependency',{dependencies:['ticket_match_1']},[],'DEPENDENCY_OR_UPSTREAM_BASELINE_REVIEW_REQUIRED'],
  ['path conflict',{write_scopes:['src/match_1.ts']},[],'UNRESOLVED_DECLARED_CONFLICT']
] as const){
  test('matching defers '+name,()=>{
    const r=matching([makeTask(0,patch),makeTask(1)],pool(3),[...pending]);
    assert.equal(r.items[0].candidate_for_manual_review,null);assert.ok(r.items[0].blockers.includes(reason));
    if(name==='path conflict')assert.equal(r.suggested_count,0);
  });
}
test('truncated capacity never yields matching suggestions',()=>{
  const r=matching([makeTask(0),makeTask(1)],pool(101));
  assert.equal(r.suggested_count,0);assert.equal(r.capacity_truncated,true);
  assert.ok(r.items.every((t:any)=>t.blockers.includes('CAPACITY_SNAPSHOT_TRUNCATED')));
});
test('matching deterministic with unordered worker report',()=>{
  const tasks=[makeTask(0),makeTask(1)],workers=pool(3);
  assert.deepEqual(matching(tasks,workers).items,matching(tasks,[...workers].reverse()).items);
});
for(const [field,value] of Object.entries({epoch:epoch+1,project_id:'project_other',request_id:'request_other',
  preview_sha256:'bad',automatic_execution_allowed:true,semantic_discovery_verified:true,baseline_verified:true,
  plan_order:['ticket_match_0','ticket_match_0'],tickets:[]})){
  test('matching rejects preview mismatch '+field,()=>{
    const prepared=prepare([makeTask(0),makeTask(1)]);
    Object.assign(prepared.review,{[field]:value});
    assert.throws(()=>buildWorkerMatchingReview({prepared,capacity:response(pool(2)),baselineSha:baseline}),/MATCHING_REVIEW_INVALID/);
  });
}
test('matching rejects baseline mismatch and wrong capacity epoch',()=>{
  const prepared=prepare([makeTask(0),makeTask(1)]);
  assert.throws(()=>buildWorkerMatchingReview({prepared,capacity:response(pool(2)),baselineSha:'c'.repeat(40)}),/MATCHING_REVIEW_INVALID/);
  assert.throws(()=>buildWorkerMatchingReview({prepared,capacity:{...response(pool(2)),epoch:epoch+1},baselineSha:baseline}),/CAPACITY_RESPONSE_INVALID/);
});
