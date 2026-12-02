import test from 'node:test';
import assert from 'node:assert/strict';
import {collectUpstreamEvidence,observeUpstreamBaseline,UPSTREAM_LIMIT} from '../v7/upstream_baseline.ts';
const projectId='project_alpha',repo='owner/repo',branch='main',baseline='a'.repeat(40),tree='b'.repeat(40),head='c'.repeat(40),merge='d'.repeat(40);
const row=(i=1,patch:any={})=>({dependency_id:'ticket_dep_'+i,ticket_id:'ticket_dep_'+i,project_id:projectId,version:3,
  status:'DONE',branch_name:'ai/dependency_'+i,candidate_head_sha:head,candidate_tree_sha:tree,
  job_state:'CONFIRMED',remote_head_sha:head,remote_tree_sha:tree,pr_number:i,pr_url:'https://github.com/'+repo+'/pull/'+i,
  qa_passed:1,receipt_json:{verified:true,repo,prNumber:i,branch:'ai/dependency_'+i,headSha:head,mergeSha:merge,treeSha:tree},...patch});
const evidence=(...rows:any[])=>collectUpstreamEvidence(projectId,repo,rows);
test('completed dependency needs exact independently verified merge and QA receipts',()=>{
  assert.deepEqual(evidence(row()),[{dependency_id:'ticket_dep_1',version:3,status:'DONE',merge_sha:merge,blocker:null}]);
  assert.deepEqual(evidence(row(1,{receipt_json:JSON.stringify(row().receipt_json)})),evidence(row()));
});
for(const [patch,blocker] of [
  [{ticket_id:'TICKET_DEP_1'},'DEPENDENCY_IDENTITY_MISMATCH'],[{project_id:'project_other'},'DEPENDENCY_IDENTITY_MISMATCH'],
  [{status:'READY'},'DEPENDENCY_NOT_DONE'],[{status:'CANCELLED'},'DEPENDENCY_NOT_DONE'],
  [{job_state:'RUNNING'},'DEPENDENCY_GIT_JOB_EVIDENCE_MISSING'],[{remote_head_sha:merge},'DEPENDENCY_GIT_JOB_EVIDENCE_MISSING'],
  [{remote_tree_sha:merge},'DEPENDENCY_GIT_JOB_EVIDENCE_MISSING'],[{pr_url:'https://github.com/other/repo/pull/1'},'DEPENDENCY_GIT_JOB_EVIDENCE_MISSING'],
  [{pr_number:0},'DEPENDENCY_GIT_JOB_EVIDENCE_MISSING'],[{qa_passed:0},'DEPENDENCY_QA_EVIDENCE_MISSING'],
  [{qa_passed:'1'},'DEPENDENCY_QA_EVIDENCE_MISSING'],[{receipt_json:null},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:'{invalid'},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:{...row().receipt_json,verified:false}},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:{...row().receipt_json,repo:'other/repo'}},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:{...row().receipt_json,headSha:merge}},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:{...row().receipt_json,treeSha:merge}},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:{...row().receipt_json,prNumber:2}},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:{...row().receipt_json,branch:'ai/other'}},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:{...row().receipt_json,mergeSha:'bad'}},'DEPENDENCY_MERGE_RECEIPT_INVALID'],
  [{receipt_json:{...row().receipt_json,approved:true}},'DEPENDENCY_MERGE_RECEIPT_INVALID']
] as const)test('ledger holds '+JSON.stringify(patch),()=>{
  const x=evidence(row(1,patch))[0];assert.equal(x.blocker,blocker);assert.equal(x.merge_sha,null);
});
for(const rows of [[row(),row()], [row(),row(2,{dependency_id:'TICKET_DEP_1'})],
  [row(1,{dependency_id:'x'})], [row(1,{version:0})],Array.from({length:UPSTREAM_LIMIT+1},(_,i)=>row(i+1))])
  test('malformed or over-limit evidence refused '+rows.length+' '+JSON.stringify(rows[0]),()=>assert.throws(()=>evidence(...rows),/UPSTREAM_LEDGER_INVALID/));
test('ledger evidence sorted by exact dependency identity',()=>assert.deepEqual(evidence(row(2),row(1)).map(x=>x.dependency_id),['ticket_dep_1','ticket_dep_2']));
const ref={ref:'refs/heads/main',object:{type:'commit',sha:baseline}},commit={sha:baseline,tree:{sha:tree}},
  compare={status:'ahead',base_commit:{sha:merge},merge_base_commit:{sha:merge},ahead_by:2,behind_by:0};
const json=(x:any)=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
function fixture(pages:any[],calls:any[]=[]){
  return async(url:string,init?:RequestInit)=>{
    calls.push({url,method:init?.method,redirect:init?.redirect,credentials:init?.credentials});
    const p=pages.shift();if(p instanceof Error)throw p;return json(p);
  };
}
const input={repo,branch,baseline,evidence:evidence(row()),token:'fixture-read-only'};
const flags=(r:any)=>{
  assert.equal(r.claim_authorized,false);assert.equal(r.upstream_content_verified,false);
  assert.equal(r.combined_qa_verified,false);assert.equal(r.automatic_assignment_allowed,false);
  assert.equal(r.automatic_execution_allowed,false);
};
test('independent remote ancestor verification checks branch before and after exact immutable SHA compare',async()=>{
  const calls:any[]=[];
  const r=await observeUpstreamBaseline({...input,fetcher:fixture([ref,commit,compare,ref],calls)});
  assert.equal(r.state,'ANCESTRY_MATCHED');assert.equal(r.remote_baseline_tip_matched,true);
  assert.equal(r.baseline_tree_sha,tree);assert.equal(r.dependencies[0].ancestry_verified,true);flags(r);
  assert.deepEqual(calls.map(c=>c.url),[
    'https://api.github.com/repos/'+repo+'/git/ref/heads/main',
    'https://api.github.com/repos/'+repo+'/git/commits/'+baseline,
    'https://api.github.com/repos/'+repo+'/compare/'+merge+'...'+baseline+'?per_page=1&page=1',
    'https://api.github.com/repos/'+repo+'/git/ref/heads/main']);
  assert.ok(calls.every(c=>c.method==='GET'&&c.redirect==='error'&&c.credentials==='omit'));
});
test('equal baseline merge requires no compare; same merge reused for two dependencies',async()=>{
  const r=await observeUpstreamBaseline({...input,evidence:evidence(row(1,{receipt_json:{...row().receipt_json,mergeSha:baseline}}),
    row(2,{receipt_json:{...row(2).receipt_json,mergeSha:baseline}})),fetcher:fixture([ref,commit,ref])});
  assert.equal(r.state,'ANCESTRY_MATCHED');assert.ok(r.dependencies.every(d=>d.ancestry_verified));flags(r);
});
test('duplicate merge comparisons are deduplicated',async()=>{
  const calls:any[]=[];
  const r=await observeUpstreamBaseline({...input,evidence:evidence(row(),row(2)),fetcher:fixture([ref,commit,compare,ref],calls)});
  assert.equal(r.state,'ANCESTRY_MATCHED');assert.equal(calls.length,4);assert.equal(r.dependencies.length,2);
});
for(const [label,patch,state,error] of [
  ['no dependencies',{evidence:[]},'NO_DEPENDENCIES',null],
  ['missing token',{token:''},'BLOCKED','UPSTREAM_READ_TOKEN_NOT_CONFIGURED'],
  ['incomplete task',{evidence:evidence(row(1,{status:'READY'}))},'BLOCKED','UPSTREAM_LEDGER_REVIEW_REQUIRED']
] as const)test('no network for '+label,async()=>{
  let calls=0;const r=await observeUpstreamBaseline({...input,...patch,fetcher:async()=>{calls++;throw Error('unexpected');}});
  assert.equal(calls,0);assert.equal(r.state,state);assert.equal(r.error_code,error);flags(r);
});
for(const [label,pages,code] of [
  ['moved before',[{...ref,object:{type:'commit',sha:merge}}],'UPSTREAM_BASELINE_NOT_REMOTE_TIP'],
  ['moved after',[ref,commit,compare,{...ref,object:{type:'commit',sha:merge}}],'UPSTREAM_BASELINE_NOT_REMOTE_TIP'],
  ['invalid ref type',[{...ref,object:{type:'tag',sha:baseline}}],'UPSTREAM_BASELINE_NOT_REMOTE_TIP'],
  ['wrong commit',[ref,{...commit,sha:merge}],'UPSTREAM_BASELINE_TREE_INVALID'],
  ['missing tree',[ref,{sha:baseline}],'UPSTREAM_BASELINE_TREE_INVALID'],
  ['network failure',[new Error('secret fixture')],'UPSTREAM_REMOTE_READ_UNAVAILABLE']
] as const)test('remote proof fail closed '+label,async()=>{
  const r=await observeUpstreamBaseline({...input,fetcher:fixture([...pages])});
  assert.equal(r.state,'BLOCKED');assert.equal(r.error_code,code);assert.equal(r.remote_baseline_tip_matched,false);
  assert.equal(r.dependencies[0].ancestry_verified,false);assert.equal(r.baseline_tree_sha,null);flags(r);
});
for(const patch of [{status:'diverged'},{status:'behind'},{status:'identical'},{ahead_by:0},{behind_by:1},
  {base_commit:{sha:head}},{merge_base_commit:{sha:head}},{behind_by:'0'}])
  test('untrusted compare does not establish ancestry '+JSON.stringify(patch),async()=>{
    const r=await observeUpstreamBaseline({...input,fetcher:fixture([ref,commit,{...compare,...patch},ref])});
    assert.equal(r.state,'BLOCKED');assert.equal(r.error_code,'UPSTREAM_ANCESTRY_NOT_ESTABLISHED');
    assert.equal(r.remote_baseline_tip_matched,true);assert.equal(r.dependencies[0].ancestry_verified,false);flags(r);
  });
test('partial positive ancestry cannot claim full proof',async()=>{
  const other='e'.repeat(40);
  const r=await observeUpstreamBaseline({...input,evidence:evidence(row(),row(2,{receipt_json:{...row(2).receipt_json,mergeSha:other}})),
    fetcher:fixture([ref,commit,compare,{...compare,status:'diverged'},ref])});
  assert.equal(r.state,'BLOCKED');assert.deepEqual(r.dependencies.map(d=>d.ancestry_verified),[true,false]);flags(r);
});
for(const patch of [{repo:'../repo'},{branch:'../main'},{baseline:'a'.repeat(39)},
  {evidence:[{...evidence(row())[0],merge_sha:'bad'}]}])
  test('invalid remote inputs refused '+JSON.stringify(patch),async()=>{
    await assert.rejects(()=>observeUpstreamBaseline({...input,...patch,fetcher:async()=>{throw Error('unexpected');}}),/UPSTREAM_OBSERVATION_INVALID/);
  });
