import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildAdmittedSchedule} from '../v7/admitted_schedule.ts';
import {assessProjectCapacity} from '../v7/worker_capacity.ts';
const require=createRequire(import.meta.url);
const {validateAdmittedSchedule,inspectAdmittedSchedule}=require('../apps/desktop/master-admitted-schedule.cjs');
const projectId='project_alpha',agentId='agent_master',epoch=7;
const ticket=(i:number,patch:any={})=>({ticket_id:'ticket_'+String(i).padStart(3,'0'),project_id:projectId,version:1,status:'READY',
  risk:'LOW',baseline_sha:'a'.repeat(40),worker_agent_id:null,scopes_json:['src/file_'+i+'.ts'],
  dependency_count:0,outstanding_dependencies:0,live_lease:0,unrevoked_lease:0,has_git_job:0,has_candidate:0,
  has_qa_evidence:0,open_provider_attempt:false,...patch});
const worker=(i:number,patch:any={})=>({agent_id:'agent_worker_'+String(i).padStart(3,'0'),node_id:'node_'+String(i).padStart(3,'0'),
  agent_state:'APPROVED',node_state:'APPROVED',status:'IDLE',can_develop:1,maintenance_fenced:0,has_live_work_lease:0,
  has_active_task:0,has_unreconciled_git_job:0,agent_age_ms:1000,node_age_ms:1000,...patch});
const capacity=(n:number)=>assessProjectCapacity({rows:Array.from({length:n},(_,i)=>worker(i)),master:agentId,backups:[null,null]});
function build(rows:any[],n=10,patch:any={}){
  return buildAdmittedSchedule({projectId,rows,reservations:[],declarations:new Map(rows.map(t=>[t.ticket_id,[]])),
    capacity:capacity(n),leadershipNodes:['node_master'],busyNodes:[],nodeEvidenceTruncated:false,...patch});
}
const response=(r:any)=>({schema:'SUTRADHAR_ADMITTED_SCHEDULE_V1',agent_id:agentId,project_id:projectId,epoch,observed_at_ms:Date.now(),...r});
for(const n of [0,1,2,8,10,50,100])for(const pcs of [0,1,5,10]){
  test('schedule '+n+' admitted tickets across '+pcs+' observed PCs',()=>{
    const r=build(Array.from({length:n},(_,i)=>ticket(i)),pcs);
    assert.equal(r.suggested_count,Math.min(n,pcs));assert.equal(r.deferred_count,n-r.suggested_count);
    assert.equal(r.automatic_assignment_allowed,false);assert.equal(r.automatic_recovery_allowed,false);
    assert.equal(r.automatic_execution_allowed,false);assert.equal(r.task_claimability_verified,false);
    assert.equal(validateAdmittedSchedule(response(r),{agentId,projectId,epoch}).suggested_count,r.suggested_count);
  });
}
for(const [label,patch,blocker] of [
  ['waiting authorization',{status:'WAITING_AUTHORIZATION'},'TASK_NOT_READY'],
  ['dependency',{dependency_count:1,outstanding_dependencies:1},'DEPENDENCY_NOT_DONE'],
  ['done dependency',{dependency_count:1},'UPSTREAM_BASELINE_REVIEW_REQUIRED'],
  ['unrevoked lease',{unrevoked_lease:1},'UNREVOKED_TASK_LEASE'],
  ['existing worker',{worker_agent_id:'agent_old'},'EXISTING_WORKER_BINDING'],
  ['provider attempt',{open_provider_attempt:true},'PROVIDER_ATTEMPT_RECONCILIATION_REQUIRED'],
  ['git job',{has_git_job:1},'GIT_PUBLICATION_REVIEW_REQUIRED'],
  ['candidate',{has_candidate:1},'CANDIDATE_QA_REVIEW_REQUIRED'],
  ['qa',{has_qa_evidence:1},'CANDIDATE_QA_REVIEW_REQUIRED']
] as const)test('schedule defers '+label,()=>{
  const r=build([ticket(0,patch)]);assert.equal(r.suggested_count,0);
  assert.ok(r.items[0].blockers.includes(blocker));assert.equal(r.items[0].candidate_for_manual_review,null);
});
test('legacy unknown contract is deferred',()=>{
  const t=ticket(1),r=build([t],10,{declarations:new Map([[t.ticket_id,null]])});
  assert.deepEqual(r.items[0].blockers,['LEGACY_CONTRACT_DECLARATION_UNKNOWN']);
});
test('cross-project repository scope and semantic reservation checks remain conservative',()=>{
  const t=ticket(1,{scopes_json:['src/component']});
  const r=build([t],10,{reservations:[{ticket_id:'ticket_other',scope:'SRC/component/a.ts'}],
    declarations:new Map([[t.ticket_id,['api:items.read']],['ticket_other',['api:items']]])});
  assert.ok(r.items[0].blockers.includes('REPOSITORY_SCOPE_RESERVED'));
  assert.ok(r.items[0].blockers.includes('REPOSITORY_CONTRACT_RESERVED'));
});
test('simultaneous suggestions avoid mutually overlapping paths and contract keys',()=>{
  const rows=[ticket(1,{scopes_json:['src/shared']}),ticket(2,{scopes_json:['SRC/shared/a.ts']}),ticket(3),ticket(4)];
  const r=build(rows,10,{declarations:new Map(rows.map(t=>[t.ticket_id,t.ticket_id==='ticket_001'?['api:shared']:t.ticket_id==='ticket_003'?['api:shared.detail']:[]]))});
  assert.equal(r.suggested_count,2);assert.ok(r.items[1].blockers.includes('SCHEDULE_WAVE_SCOPE_CONFLICT'));
  assert.ok(r.items[2].blockers.includes('SCHEDULE_WAVE_CONTRACT_CONFLICT'));
});
test('whole-node leadership, active siblings and duplicate candidate PCs excluded',()=>{
  const cap=assessProjectCapacity({rows:[worker(0),worker(1,{node_id:'node_000'}),worker(2),worker(3),worker(4)],master:agentId,backups:[null,null]});
  const r=build([ticket(1),ticket(2),ticket(3)],10,{capacity:cap,leadershipNodes:['node_002'],busyNodes:['node_003']});
  assert.equal(r.suggested_count,2);assert.deepEqual(r.items.slice(0,2).map(t=>t.candidate_for_manual_review?.node_id),['node_000','node_004']);
});
for(const [label,patch,reason] of [
  ['clean reconciliation',{},'REMOTE_AND_WORKTREE_OWNER_REVIEW'],
  ['lease',{unrevoked_lease:1},'PREVIOUS_LEASE_NOT_REVOKED'],
  ['provider',{open_provider_attempt:true},'PROVIDER_SESSION_REVIEW'],
  ['git',{has_git_job:1},'SEPARATE_GIT_RECOVERY'],
  ['candidate',{has_candidate:1},'INDEPENDENT_QA_RECOVERY'],
  ['qa',{has_qa_evidence:1},'INDEPENDENT_QA_RECOVERY']
] as const)test('recovery classification '+label,()=>{
  const r=build([ticket(1,{status:'RECONCILIATION_REQUIRED',...patch})]);
  assert.equal(r.suggested_count,0);assert.equal(r.recovery_review_count,1);
  assert.ok(r.items[0].recovery.includes('OWNER_RECONCILIATION_REQUIRED'));assert.ok(r.items[0].recovery.includes(reason));
});
test('test failure remains with existing worker; expired running lease needs review',()=>{
  const r=build([ticket(1,{status:'TEST_FAILED'}),ticket(2,{status:'RUNNING'})]);
  assert.deepEqual(r.items.map(t=>t.recovery),[['EXISTING_WORKER_FAILURE_REVIEW'],['EXPIRED_OR_MISSING_LEASE_REVIEW']]);
});
for(const [label,patch] of [
  ['worker observation',{capacity:capacity(101)}],['node evidence',{nodeEvidenceTruncated:true}],
  ['task observation',{}]
] as const)test('truncation prevents all suggestions: '+label,()=>{
  const r=build(Array.from({length:label==='task observation'?101:2},(_,i)=>ticket(i)),10,patch);
  assert.equal(r.truncated,true);assert.equal(r.suggested_count,0);
  assert.ok(r.items.every(t=>t.blockers.includes('OBSERVATION_TRUNCATED')));
});
for(const patch of [{version:0},{version:'1'},{dependency_count:31},{dependency_count:0,outstanding_dependencies:1},
  {live_lease:1,unrevoked_lease:0},{status:'UNKNOWN'},{scopes_json:['../bad']},{project_id:'other_project'},{open_provider_attempt:'false'}])
  test('malformed durable row refuses '+JSON.stringify(patch),()=>assert.throws(()=>build([ticket(1,patch)]),/SCHEDULE_LEDGER_INVALID/));
for(const patch of [{automatic_assignment_allowed:true},{automatic_recovery_allowed:true},{automatic_execution_allowed:true},
  {suggested_count:2},{recovery_review_count:1},{project_id:'other_project'},{epoch:epoch+1},{truncated:true}])
  test('Desktop denies altered schedule '+JSON.stringify(patch),()=>assert.throws(()=>validateAdmittedSchedule({...response(build([ticket(1)])),...patch},{agentId,projectId,epoch}),/RESPONSE_INVALID/));
test('Desktop denies duplicate PC suggestions',()=>{
  const r=response(build([ticket(1),ticket(2)]));r.items[1].candidate_for_manual_review.node_id=r.items[0].candidate_for_manual_review.node_id;
  assert.throws(()=>validateAdmittedSchedule(r,{agentId,projectId,epoch}),/RESPONSE_INVALID/);
});
test('signed scheduler client uses only fixed read routes',async()=>{
  const calls:any[]=[];
  const signer={sign:()=>({'x-test':'state'}),signWorkerAction:({payload}:any)=>({uri:'/v7/tasks/plan-batch/schedule',headers:{'x-test':'schedule'},body:JSON.stringify(payload)})};
  const r=await inspectAdmittedSchedule({origin:'https://central.example.com',agentId,projectId,signer,
    fetcher:async(url:string,init:any)=>{calls.push([url,init.method,init.credentials,init.redirect]);
      return new Response(JSON.stringify(calls.length===1?{phase:'READY',paused:false,master_agent_id:agentId,epoch}:response(build([ticket(1)]))),{headers:{'content-type':'application/json'}});}});
  assert.equal(r.suggested_count,1);assert.deepEqual(calls,[
    ['https://central.example.com/v7/cluster/state','GET','omit','error'],
    ['https://central.example.com/v7/tasks/plan-batch/schedule','POST','omit','error']]);
});

test('an authorized or stale Owner assignment hold never becomes another suggestion',()=>{
  const r=build([ticket(1,{assignment_held:true}),ticket(2)],10);
  assert.equal(r.suggested_count,1);assert.equal(r.items[0].candidate_for_manual_review,null);
  assert.deepEqual(r.items[0].blockers,['OWNER_ASSIGNMENT_HELD']);
  assert.equal(validateAdmittedSchedule(response(r),{agentId,projectId,epoch}).suggested_count,1);
});
