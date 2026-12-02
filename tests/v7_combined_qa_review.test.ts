import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCombinedQaReview,parseCombinedTicketIds} from '../v7/combined_qa_review.ts';
import {qaEvidenceProposalId} from '../v7/qa_evidence.ts';
import {digest} from '../v7/rules.ts';
const projectId='project_alpha',base='a'.repeat(40);
const node=(i:number)=>'node_'+i.toString(16).padStart(32,'0');
const hash=(i:number)=>i.toString(16).padStart(64,'0');
const sha=(i:number)=>i.toString(16).padStart(40,'0');
const ticket=(i:number,patch:any={})=>({ticket_id:'ticket_'+String(i).padStart(3,'0'),project_id:projectId,status:'INTEGRATING',version:5,
  risk:'LOW',baseline_sha:base,branch_name:'ai/ticket_'+i,candidate_head_sha:sha(i+10),candidate_tree_sha:sha(i+20),
  worker_agent_id:'agent_dev_'+i,developer_node_id:node(i),scopes_json:['src/file_'+i+'.ts'],
  dependency_count:0,has_git_job:0,open_provider_attempt:false,...patch});
function fixture(n=2){
  const rows=Array.from({length:n},(_,i)=>ticket(i+1));
  const receipts=rows.map((t,i)=>({receipt_id:'12345678-1234-4123-8123-'+String(i+1).padStart(12,'0'),
    ticket_id:t.ticket_id,agent_id:'agent_qa_'+(i+1),qa_node_id:node(i+100),head_sha:t.candidate_head_sha,
    tree_sha:t.candidate_tree_sha,passed:1,evidence_sha256:hash(i+100),evidence_ref:'sha256:'+hash(i+100)}));
  const approvals=rows.map((t,i)=>{
    const q=receipts[i],proof={evidence_sha256:q.evidence_sha256,evidence_ref:q.evidence_ref,qa_agent_id:q.agent_id,
      developer_agent_id:t.worker_agent_id,node_id:q.qa_node_id,ticket_id:t.ticket_id,baseline_sha:t.baseline_sha,
      candidate_head_sha:t.candidate_head_sha,candidate_tree_sha:t.candidate_tree_sha,passed:true,
      image_sha256:hash(1000),bundle_sha256:hash(i+200),archive_sha256:hash(i+300),
      public_key_fingerprint_sha256:hash(i+400),signature_sha256:hash(i+500)};
    return {ticket_id:t.ticket_id,proposal_id:qaEvidenceProposalId(proof),kind:'QA_EVIDENCE_REVIEW',state:'APPROVED',justification:JSON.stringify(proof)};
  });
  return {projectId,repository:'owner/repo',baseBranch:'main',projectVersion:1,epoch:7,masterReady:true,
    ticketIds:rows.map(t=>t.ticket_id),rows,declarations:new Map(rows.map(t=>[t.ticket_id,[] as string[]|null])),receipts,approvals};
}
const flags=(r:any)=>{
  for(const k of ['combined_tree_verified','combined_qa_verified','baseline_remote_verified','semantic_independence_verified','automatic_execution_allowed','merge_authorized','provider_sent'])
    assert.equal(r[k],false);
  assert.equal(r.read_only,true);
};
for(const n of [2,3,4,5,6,7,8,9,10])test('exact combined QA preparation for '+n+' independently reviewed candidates',()=>{
  const x=fixture(n),r=buildCombinedQaReview(x);
  assert.equal(r.state,'PREPARATION_REVIEW_READY');assert.ok(r.manifest);
  assert.equal(r.manifest?.baseline_sha,base);assert.equal(r.manifest?.candidates.length,n);
  assert.equal(r.excluded_combined_qa_node_ids.length,n);assert.equal(r.manifest_sha256,digest(JSON.stringify(r.manifest)));flags(r);
  assert.deepEqual(buildCombinedQaReview({...x,ticketIds:[...x.ticketIds].reverse(),rows:[...x.rows].reverse(),
    receipts:[...x.receipts].reverse(),approvals:[...x.approvals].reverse()}),r);
});
for(const input of [[],['ticket_a'],Array.from({length:11},(_,i)=>'ticket_'+i),['ticket_a','ticket_a'],
  ['ticket_a','TICKET_A'],['ticket_a','a'],['ticket_a','ticket_b\n'],['ticket_a',null],null])
  test('invalid exact combined ticket selection '+JSON.stringify(input),()=>assert.throws(()=>parseCombinedTicketIds(input),/COMBINED_QA_SELECTION_INVALID/));
for(const [label,patch,reason] of [
  ['not individually approved',{status:'SUBMITTED_FOR_REVIEW'},'INDIVIDUAL_QA_NOT_COMPLETE'],
  ['candidate head missing',{candidate_head_sha:null},'CANDIDATE_IDENTITY_MISSING'],
  ['developer missing',{developer_node_id:null},'DEVELOPER_IDENTITY_MISSING'],
  ['declared dependency',{dependency_count:1},'UPSTREAM_CONTENT_REVIEW_REQUIRED'],
  ['Git job already exists',{has_git_job:1},'EXISTING_GIT_PUBLICATION_REVIEW_REQUIRED'],
  ['provider session open',{open_provider_attempt:true},'PROVIDER_SESSION_REVIEW_REQUIRED']
] as const)test('candidate deferral '+label,()=>{
  const x=fixture();x.rows[0]={...x.rows[0],...patch};const r=buildCombinedQaReview(x);
  assert.equal(r.state,'HOLD');assert.ok(r.items[0].blockers.includes(reason));assert.equal(r.manifest,null);flags(r);
});
for(const [label,patch,reason] of [
  ['different baseline',{baseline_sha:'b'.repeat(40)},'BASELINE_MISMATCH'],
  ['branch alias',{branch_name:'ai/TICKET_2'},'BRANCH_ALIAS'],
  ['duplicate head',{candidate_head_sha:sha(12)},'DUPLICATE_CANDIDATE_IDENTITY'],
  ['duplicate tree',{candidate_tree_sha:sha(22)},'DUPLICATE_CANDIDATE_IDENTITY'],
  ['path overlap',{scopes_json:['SRC']},'DECLARED_RESOURCE_CONFLICT']
] as const)test('combined review refuses '+label,()=>{
  const x=fixture();x.rows[0]={...x.rows[0],...patch};const r=buildCombinedQaReview(x);
  assert.ok(r.global_blockers.includes(reason));assert.equal(r.state,'HOLD');assert.equal(r.manifest_sha256,null);flags(r);
});
test('known shared contract hierarchy collision is explicit',()=>{
  const x=fixture();x.declarations.set(x.ticketIds[0],['api:inventory']);x.declarations.set(x.ticketIds[1],['api:inventory.read']);
  const r=buildCombinedQaReview(x);assert.deepEqual(r.conflicts,[{left:x.ticketIds[0],right:x.ticketIds[1],kind:'CONTRACT'}]);
  assert.equal(r.manifest,null);flags(r);
});
test('unknown legacy contract declaration cannot establish safe preparation',()=>{
  const x=fixture();x.declarations.set(x.ticketIds[0],null);const r=buildCombinedQaReview(x);
  assert.ok(r.items[0].blockers.includes('CONTRACT_DECLARATION_UNKNOWN'));assert.equal(r.manifest,null);flags(r);
});
test('Master recovering or paused prevents ready preparation',()=>{
  const x=fixture(),r=buildCombinedQaReview({...x,masterReady:false});assert.ok(r.global_blockers.includes('MASTER_NOT_READY'));assert.equal(r.manifest,null);
});
for(const [label,patch] of [
  ['self QA agent',{agent_id:'agent_dev_1'}],['self QA node',{qa_node_id:node(1)}],['failed receipt',{passed:0}],
  ['bad hash',{evidence_sha256:'bad'}],['bad evidence ref',{evidence_ref:'external'}],['bad receipt id',{receipt_id:'bad'}]
] as const)test('invalid individual QA '+label,()=>{
  const x=fixture();x.receipts[0]={...x.receipts[0],...patch};const r=buildCombinedQaReview(x);
  assert.ok(r.items[0].blockers.includes('INDEPENDENT_QA_RECEIPT_INVALID'));assert.equal(r.manifest,null);
});
for(const label of ['missing','duplicate','different head']){
  test('exact individual receipt required: '+label,()=>{
    const x=fixture();
    if(label==='missing')x.receipts.shift();
    else if(label==='duplicate')x.receipts.push({...x.receipts[0]});
    else x.receipts[0].head_sha='b'.repeat(40);
    const r=buildCombinedQaReview(x);assert.ok(r.items[0].blockers.includes('EXACT_INDIVIDUAL_QA_RECEIPT_REQUIRED'));
    assert.equal(r.manifest,null);
  });
}
for(const label of ['missing','denied','different proposal','different proof','duplicate','malformed']){
  test('exact Owner QA evidence required: '+label,()=>{
    const x=fixture();
    if(label==='missing')x.approvals.shift();
    else if(label==='denied')x.approvals[0].state='DENIED';
    else if(label==='different proposal')x.approvals[0].proposal_id='qaev_'+'b'.repeat(64);
    else if(label==='different proof')x.approvals[0].justification=JSON.stringify({...JSON.parse(x.approvals[0].justification),baseline_sha:'b'.repeat(40)});
    else if(label==='duplicate')x.approvals.push({...x.approvals[0]});
    else x.approvals[0].justification='{invalid';
    const r=buildCombinedQaReview(x);assert.ok(r.items[0].blockers.includes('EXACT_OWNER_QA_REVIEW_REQUIRED'));assert.equal(r.manifest,null);
  });
}
for(const patch of [{version:0},{project_id:'project_other'},{scopes_json:['../unsafe']},{dependency_count:31},{branch_name:'main'}]){
  test('malformed candidate row refuses '+JSON.stringify(patch),()=>{
    const x=fixture();x.rows[0]={...x.rows[0],...patch};
    assert.throws(()=>buildCombinedQaReview(x),/COMBINED_QA_LEDGER_INVALID/);
  });
}
test('manifest binds selected ticket versions and does not claim actual integration',()=>{
  const x=fixture(),r=buildCombinedQaReview(x);x.rows[0].version++;
  assert.notEqual(buildCombinedQaReview(x).manifest_sha256,r.manifest_sha256);
  assert.equal(JSON.stringify(r).includes('src/file_'),false);flags(r);
});

test('combined preparation binds exact original individually tested bundle, archive and image hashes',()=>{
  const x=fixture(),r=buildCombinedQaReview(x),proof=JSON.parse(x.approvals[0].justification);
  assert.equal(r.items[0].individual_qa?.bundle_sha256,proof.bundle_sha256);
  assert.equal(r.items[0].individual_qa?.archive_sha256,proof.archive_sha256);
  assert.equal(r.items[0].individual_qa?.image_sha256,proof.image_sha256);
  x.approvals[0].justification=JSON.stringify({...proof,bundle_sha256:hash(999)});
  assert.notEqual(buildCombinedQaReview(x).manifest_sha256,r.manifest_sha256);
});
