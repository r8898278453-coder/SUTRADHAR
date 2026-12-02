import test from 'node:test';
import assert from 'node:assert/strict';
import {digest} from '../v7/rules.ts';
import {validateCombinedLocalProof,authorizeCombinedGrant,validateCombinedGrant,combinedGrantActive,combinedGrantBlocker,
  transitionCombinedGrant,assessCombinedQaDevice,COMBINED_GRANT_TTL_MS} from '../v7/combined_qa_grant.ts';
const now=1700000000000,hash=(n:number)=>n.toString(16).padStart(64,'0'),sha=(n:number)=>n.toString(16).padStart(40,'0');
const project_id='project_alpha',qa_agent_id='agent_qa',qa_node_id='node_qa',epoch=7;
const manifest={project_id,epoch,baseline_sha:sha(1),excluded_combined_qa_node_ids:['node_dev_1','node_dev_2'],
  candidates:[1,2].map(n=>({ticket_id:'ticket_'+n,candidate_head_sha:sha(n+10),candidate_tree_sha:sha(n+20),
    individual_qa:{bundle_sha256:hash(n+30)}}))};
const manifest_sha256=digest(JSON.stringify(manifest));
function proof(patch:any={}){
  const core={schema:'SUTRADHAR_LOCAL_COMBINED_TREE_V1',project_id,epoch,manifest_sha256,baseline_sha:manifest.baseline_sha,
    baseline_tree_sha:sha(2),baseline_bundle_sha256:hash(3),combined_tree_sha:sha(4),
    candidates:manifest.candidates.map(c=>({ticket_id:c.ticket_id,candidate_head_sha:c.candidate_head_sha,
      candidate_tree_sha:c.candidate_tree_sha,bundle_sha256:c.individual_qa.bundle_sha256,changed_path_count:1,delta_sha256:hash(5)})),
    changed_path_count:2,tree_entry_count:2,uncompressed_blob_bytes:12,archive_sha256:hash(6),archive_size_bytes:3072,
    archive_format:'USTAR_RAW_GIT_BLOBS_V1',excluded_combined_qa_node_ids:manifest.excluded_combined_qa_node_ids,
    local_tree_union_verified:true,central_manifest_freshness_verified:false,baseline_remote_verified:false,
    combined_qa_verified:false,semantic_independence_verified:false,execution_authorized:false,merge_authorized:false,
    git_published:false,read_only_source:true,...patch};
  return {...core,proof_sha256:digest(JSON.stringify(core))};
}
const p=proof(),intent={grant_id:'combinedqa_'+'a'.repeat(32),project_id,ticket_ids:['ticket_1','ticket_2'],
  manifest_sha256,proof_sha256:p.proof_sha256,combined_tree_sha:p.combined_tree_sha,archive_sha256:p.archive_sha256,
  archive_size_bytes:p.archive_size_bytes,image_sha256:hash(8),qa_agent_id,qa_node_id,qa_boot_id:'boot_qa',qa_key_sha256:hash(9),epoch};
const grant=()=>authorizeCombinedGrant(intent,now);
const actual=()=>({...intent,now_ms:now});
test('local proof digest and every exact candidate bind the current Central manifest',()=>{
  assert.deepEqual(validateCombinedLocalProof(p,manifest,manifest_sha256),{proof_sha256:p.proof_sha256,
    combined_tree_sha:p.combined_tree_sha,archive_sha256:p.archive_sha256,archive_size_bytes:p.archive_size_bytes});
});
for(const patch of [{archive_sha256:null},{archive_size_bytes:0},{archive_size_bytes:1025},{archive_size_bytes:1024},
  {archive_size_bytes:32*1024*1024+512},{archive_format:null},{baseline_sha:sha(7)},{manifest_sha256:hash(7)},
  {epoch:8},{project_id:'project_other'},{combined_tree_sha:sha(2)},{changed_path_count:1},{tree_entry_count:1},
  {uncompressed_blob_bytes:24*1024*1024+1},{excluded_combined_qa_node_ids:[]},{local_tree_union_verified:false},
  {central_manifest_freshness_verified:true},{baseline_remote_verified:true},{combined_qa_verified:true},
  {semantic_independence_verified:true},{execution_authorized:true},{merge_authorized:true},{git_published:true},
  {read_only_source:false},{unexpected:'extra'}])
  test('invalid local proof rejected even with recomputed digest '+Object.keys(patch)[0],()=>{
    assert.throws(()=>validateCombinedLocalProof(proof(patch),manifest,manifest_sha256),/COMBINED_QA_LOCAL_PROOF_INVALID/);
  });
for(const key of ['ticket_id','candidate_head_sha','candidate_tree_sha','bundle_sha256','delta_sha256','changed_path_count']){
  test('altered candidate evidence '+key,()=>{
    const candidates=p.candidates.map(c=>({...c}));(candidates[0] as any)[key]=key==='changed_path_count'?301:'bad';
    assert.throws(()=>validateCombinedLocalProof(proof({candidates}),manifest,manifest_sha256),/COMBINED_QA_LOCAL_PROOF_INVALID/);
  });
}
test('mismatched digest, candidate order and duplicate candidate are refused',()=>{
  assert.throws(()=>validateCombinedLocalProof({...p,proof_sha256:hash(4)},manifest,manifest_sha256),/COMBINED_QA_LOCAL_PROOF_INVALID/);
  for(const candidates of [[...p.candidates].reverse(),[p.candidates[0],p.candidates[0]]])
    assert.throws(()=>validateCombinedLocalProof(proof({candidates}),manifest,manifest_sha256),/COMBINED_QA_LOCAL_PROOF_INVALID/);
});
test('grant start can be reserved exactly once before expiry; closing is not a QA pass',()=>{
  const g=grant();assert.equal(g.expires_at_ms,now+COMBINED_GRANT_TTL_MS);assert.equal(combinedGrantActive(g),true);
  assert.equal(combinedGrantBlocker(g,actual()),null);
  const reserved=transitionCombinedGrant(g,g.grant_id,'START_RESERVED',now+100);
  assert.equal(reserved.start_reserved_at_ms,now+100);assert.equal(combinedGrantActive(reserved),true);
  assert.equal(combinedGrantBlocker(reserved,actual()),'COMBINED_QA_GRANT_NOT_STARTABLE');
  assert.throws(()=>transitionCombinedGrant(reserved,g.grant_id,'START_RESERVED',now+200),/TRANSITION_DENIED/);
  assert.throws(()=>transitionCombinedGrant(reserved,g.grant_id,'CANCELLED',now+200),/TRANSITION_DENIED/);
  const closed=transitionCombinedGrant(reserved,g.grant_id,'CLOSED',now+COMBINED_GRANT_TTL_MS+1);
  assert.equal(closed.state,'CLOSED');assert.equal(combinedGrantActive(closed),false);assert.equal(combinedGrantActive(null),false);
  assert.equal(combinedGrantBlocker(closed,actual()),'COMBINED_QA_GRANT_NOT_STARTABLE');
});
test('expired grant remains a hold until explicit exact cancellation',()=>{
  const g=grant(),expired=now+COMBINED_GRANT_TTL_MS;
  assert.equal(combinedGrantBlocker(g,{...actual(),now_ms:expired}),'COMBINED_QA_GRANT_EXPIRED');
  assert.equal(combinedGrantActive(g),true);assert.throws(()=>transitionCombinedGrant(g,g.grant_id,'START_RESERVED',expired),/TRANSITION_DENIED/);
  const cancelled=transitionCombinedGrant(g,g.grant_id,'CANCELLED',expired);
  assert.equal(combinedGrantActive(cancelled),false);assert.equal(cancelled.start_reserved_at_ms,null);
});
for(const key of ['grant_id','project_id','qa_agent_id','qa_node_id','qa_boot_id','qa_key_sha256']){
  test('foreign identity '+key,()=>assert.equal(combinedGrantBlocker(grant(),{...actual(),[key]:'different'}),'COMBINED_QA_GRANT_DEVICE_MISMATCH'));
}
for(const key of ['epoch','manifest_sha256','proof_sha256','archive_sha256','image_sha256']){
  test('stale grant binding '+key,()=>assert.equal(combinedGrantBlocker(grant(),{...actual(),[key]:'different'}),'COMBINED_QA_GRANT_STALE'));
}
for(const t of [now-1,0,now+COMBINED_GRANT_TTL_MS,NaN,Infinity]){
  test('invalid grant clock '+String(t),()=>assert.equal(combinedGrantBlocker(grant(),{...actual(),now_ms:t}),'COMBINED_QA_GRANT_EXPIRED'));
}
for(const patch of [{grant_id:'bad'},{ticket_ids:['ticket_1','TICKET_1']},{ticket_ids:['ticket_2','ticket_1']},
  {archive_size_bytes:0},{image_sha256:'bad'},{epoch:0},{qa_boot_id:'bad/id'},{expires_at_ms:now+1},
  {state:'START_RESERVED'},{start_reserved_at_ms:now},{closed_at_ms:now},{execution_authorized:true}])
  test('malformed durable grant '+Object.keys(patch)[0],()=>assert.throws(()=>validateCombinedGrant({...grant(),...patch})));
const row={agent_id:qa_agent_id,node_id:qa_node_id,project_id,agent_state:'APPROVED',node_state:'APPROVED',
  qa_eligible:1,can_qa:1,agent_age_ms:1000,node_age_ms:1000,boot_id:'boot_qa',key_sha256:hash(9),maintenance_fenced:0,status:'IDLE',node_busy:0};
const check=(patch:any={},options:any={})=>assessCombinedQaDevice({row:{...row,...patch},projectId:project_id,agentId:qa_agent_id,nodeId:qa_node_id,
  excludedNodes:manifest.excluded_combined_qa_node_ids,excludedAgents:['agent_dev_1','agent_dev_2'],leadershipNodes:['node_master','node_backup'],...options});
test('exact approved fresh independent QA device eligibility',()=>assert.deepEqual(check(),[]));
for(const [patch,reason] of [[{agent_id:'other'},'IDENTITY_MISMATCH'],[{node_id:'other'},'IDENTITY_MISMATCH'],
  [{project_id:'other'},'IDENTITY_MISMATCH'],[{agent_state:'REVOKED'},'NOT_APPROVED'],[{node_state:'PENDING'},'NOT_APPROVED'],
  [{qa_eligible:0},'NOT_APPROVED'],[{can_qa:0},'NOT_APPROVED'],[{agent_age_ms:180000},'NOT_FRESH'],
  [{node_age_ms:-1},'NOT_FRESH'],[{node_age_ms:null},'NOT_FRESH'],[{boot_id:null},'NOT_FRESH'],[{key_sha256:'bad'},'NOT_FRESH'],
  [{maintenance_fenced:1},'MAINTENANCE'],[{status:'BUSY'},'BUSY'],[{node_busy:1},'BUSY'],[{node_busy:'0'},'BUSY']] as const)
  test('QA device denies '+JSON.stringify(patch),()=>assert.ok(check(patch).includes('COMBINED_QA_DEVICE_'+reason)));
test('all contributing developer agents and PCs plus leadership PCs are excluded case-insensitively',()=>{
  assert.ok(check({}, {excludedNodes:[qa_node_id.toUpperCase()]}).includes('COMBINED_QA_DEVICE_NOT_INDEPENDENT'));
  assert.ok(check({}, {excludedAgents:[qa_agent_id.toUpperCase()]}).includes('COMBINED_QA_DEVICE_NOT_INDEPENDENT'));
  assert.ok(check({}, {leadershipNodes:[qa_node_id.toUpperCase()]}).includes('COMBINED_QA_DEVICE_LEADERSHIP_RESERVED'));
});
