import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizeAssignment,parseAssignmentIntent,validateAssignmentRecord,assignmentClaimBlocker,transitionAssignment,ASSIGNMENT_TTL_MS} from '../v7/worker_assignment.ts';
const now=1700000000000;
const intent={assignment_id:'assignment_'+'a'.repeat(32),ticket_id:'ticket_alpha',project_id:'project_alpha',
  agent_id:'agent_worker',node_id:'node_worker',epoch:7,ticket_version:3,baseline_sha:'a'.repeat(40)};
const record=()=>authorizeAssignment(intent,now);
const actual=()=>({ticket_id:intent.ticket_id,project_id:intent.project_id,agent_id:intent.agent_id,node_id:intent.node_id,
  epoch:intent.epoch,ticket_version:intent.ticket_version,baseline_sha:intent.baseline_sha,now_ms:now});
test('authorization is exact and expires after five minutes without creating a lease',()=>{
  const r=record();assert.deepEqual(r,{...intent,schema:'SUTRADHAR_OWNER_ASSIGNMENT_V1',issued_at_ms:now,
    expires_at_ms:now+ASSIGNMENT_TTL_MS,state:'AUTHORIZED'});
  assert.equal(assignmentClaimBlocker(r,actual()),null);
  assert.equal(assignmentClaimBlocker(r,{...actual(),now_ms:now+ASSIGNMENT_TTL_MS-1}),null);
  assert.equal(assignmentClaimBlocker(r,{...actual(),now_ms:now+ASSIGNMENT_TTL_MS}),'ASSIGNMENT_EXPIRED_OWNER_REVIEW_REQUIRED');
});
for(const t of [now-1,0,-1,now+ASSIGNMENT_TTL_MS+1,Infinity,NaN,now+0.5]){
  test('invalid or expired clock refuses held claim '+String(t),()=>{
    assert.equal(assignmentClaimBlocker(record(),{...actual(),now_ms:t}),'ASSIGNMENT_EXPIRED_OWNER_REVIEW_REQUIRED');
  });
}
for(const [field,value] of Object.entries({ticket_id:'ticket_other',project_id:'project_other',
  ticket_version:4,epoch:8,baseline_sha:'b'.repeat(40)})){
  test('stale assignment identity '+field,()=>assert.equal(assignmentClaimBlocker(record(),{...actual(),[field]:value}),'ASSIGNMENT_STALE_OWNER_REVIEW_REQUIRED'));
}
for(const [field,value] of Object.entries({agent_id:'agent_other',node_id:'node_other',})){
  test('assignment does not authorize another '+field,()=>assert.equal(assignmentClaimBlocker(record(),{...actual(),[field]:value}),'ASSIGNMENT_BOUND_TO_OTHER_WORKER'));
}
for(const [field,value] of Object.entries({assignment_id:'assignment_'+ 'A'.repeat(32),ticket_id:'ticket\n',project_id:'p',
  agent_id:'agent/other',node_id:null,epoch:'7',ticket_version:0,baseline_sha:'a'.repeat(39),
  unexpected:true})){
  test('malformed exact intent '+field,()=>assert.throws(()=>parseAssignmentIntent({...intent,[field]:value}),/ASSIGNMENT_LEDGER_INVALID/));
}
for(const [field,value] of Object.entries({schema:'other',state:'READY',issued_at_ms:0,expires_at_ms:now+600000,
  ticket_version:'3',lease_granted:true,automatic_execution_allowed:true,assignment_id:'assignment_'+'a'.repeat(31)+'\n'})){
  test('malformed durable assignment '+field,()=>assert.throws(()=>validateAssignmentRecord({...record(),[field]:value}),/ASSIGNMENT_LEDGER_INVALID/));
}
for(const state of ['CANCELLED','CONSUMED'] as const){
  test('exact terminal transition '+state+' preserves original evidence',()=>{
    const r=record(),before=JSON.stringify(r),terminal=transitionAssignment(r,r.assignment_id,state);
    assert.deepEqual(terminal,{...r,state});assert.equal(JSON.stringify(r),before);
    assert.equal(assignmentClaimBlocker(terminal,{...actual(),now_ms:now+ASSIGNMENT_TTL_MS}),null);
    assert.throws(()=>transitionAssignment(terminal,terminal.assignment_id,state),/ASSIGNMENT_LEDGER_INVALID/);
  });
}
test('wrong assignment cannot cancel or consume existing authorization',()=>{
  for(const state of ['CANCELLED','CONSUMED'] as const)
    assert.throws(()=>transitionAssignment(record(),'assignment_'+'f'.repeat(32),state),/ASSIGNMENT_LEDGER_INVALID/);
});
test('absence of grant does not silently disable ordinary claim protocol',()=>assert.equal(assignmentClaimBlocker(null,actual()),null));
test('new expiry cannot overflow safe integer time',()=>assert.throws(()=>authorizeAssignment(intent,Number.MAX_SAFE_INTEGER),/ASSIGNMENT_LEDGER_INVALID/));
