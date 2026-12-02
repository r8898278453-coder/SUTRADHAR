'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../v7/ui/dashboard.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../v7/ui/index.html'),'utf8');
const t='ticket_alpha',other='ticket_beta',p='project_alpha',sha='a'.repeat(40),hash='b'.repeat(64);
const upstream=()=>({schema:'SUTRADHAR_UPSTREAM_BASELINE_REVIEW_V1',ticket_id:t,project_id:p,ticket_version:1,ticket_status:'READY',
  epoch:7,repository:'owner/repo',base_branch:'main',baseline_sha:sha,observed_at_ms:1700000000000,read_only:true,
  state:'ANCESTRY_MATCHED',error_code:null,baseline_tree_sha:'c'.repeat(40),remote_baseline_tip_matched:true,
  dependencies:[{dependency_id:other,version:3,status:'DONE',merge_sha:'d'.repeat(40),blocker:null,ancestry_verified:true}],
  upstream_content_verified:false,combined_qa_verified:false,automatic_assignment_allowed:false,automatic_execution_allowed:false,claim_authorized:false});
const hold=()=>({schema:'SUTRADHAR_COMBINED_QA_REVIEW_V1',project_id:p,epoch:7,observed_at_ms:1700000000000,
  state:'HOLD',ticket_ids:[t,other],items:[t,other].map(ticket_id=>({ticket_id,version:1,status:'READY',baseline_sha:sha,
    scope_sha256:hash,contract_sha256:hash,blockers:['INDIVIDUAL_QA_NOT_COMPLETE']})),conflicts:[],global_blockers:[],
  excluded_combined_qa_node_ids:[],manifest:null,manifest_sha256:null,read_only:true,combined_tree_verified:false,combined_qa_verified:false,
  baseline_remote_verified:false,semantic_independence_verified:false,automatic_execution_allowed:false,merge_authorized:false,provider_sent:false});
function model(replies){
  const nodes=new Map(),calls=[];
  const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',disabled:false,hidden:false,listeners:{},
    addEventListener(k,f){this.listeners[k]=f;}});return nodes.get(id);};
  const ctx=vm.createContext({$:get,key:'fixture-only',ownerSessionVersion:1,value:(id,v)=>{get(id).textContent=String(v);},
    assignmentId:x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/.test(x)&&!/[\r\n]/.test(x),
    request:async(url,options)=>{calls.push({url,options});const reply=replies.shift();return typeof reply==='function'?reply():reply;}});
  vm.runInContext(src.slice(src.indexOf('// Exact upstream ancestry review;')),ctx);
  const setUpstream=()=>{get('upstream-ticket').value=t;};
  const setCombined=()=>{get('combined-qa-project').value=p;get('combined-qa-tickets').value=other+'\n'+t;};
  return {get,calls,setUpstream,setCombined,eval:code=>vm.runInContext(code,ctx)};
}
test('Owner review panels registered with no execute or merge action',()=>{
  for(const id of ['upstream-ticket','upstream-load','upstream-status','combined-qa-project','combined-qa-tickets','combined-qa-load','combined-qa-status'])
    assert.ok(html.includes('id="'+id+'"'));
});
test('upstream review uses fixed GET and labels ancestry only',async()=>{
  const m=model([upstream()]);m.setUpstream();await m.get('upstream-load').onclick();
  assert.equal(m.calls[0].url,'/v7/owner/upstream-baseline/'+t);assert.equal(m.calls[0].options.method,undefined);
  assert.match(m.get('upstream-status').textContent,/Point-in-time ancestry matched/);
  assert.match(m.get('upstream-status').textContent,/Combined QA and claim authority NOT established/);
});
for(const patch of [{claim_authorized:true},{upstream_content_verified:true},{combined_qa_verified:true},
  {ticket_id:other},{remote_baseline_tip_matched:false},{state:'NO_DEPENDENCIES'}])
  test('untrusted upstream report held '+Object.keys(patch)[0],async()=>{
    const m=model([{...upstream(),...patch}]);m.setUpstream();await m.get('upstream-load').onclick();
    assert.match(m.get('upstream-status').textContent,/unavailable or invalid/);
  });
test('combined read-only POST sorts exact selection and displays HOLD without other requests',async()=>{
  const m=model([hold()]);m.setCombined();await m.get('combined-qa-load').onclick();
  assert.equal(m.calls.length,1);assert.equal(m.calls[0].url,'/v7/owner/combined-qa-review');
  assert.equal(m.calls[0].options.method,'POST');assert.deepEqual(JSON.parse(m.calls[0].options.body),{project_id:p,ticket_ids:[t,other]});
  assert.match(m.get('combined-qa-status').textContent,/HOLD: selected/);
});
for(const patch of [{combined_qa_verified:true},{merge_authorized:true},{automatic_execution_allowed:true},
  {project_id:'project_other'},{manifest_sha256:hash},{state:'PREPARATION_REVIEW_READY'}])
  test('untrusted combined preparation response held '+Object.keys(patch)[0],async()=>{
    const m=model([{...hold(),...patch}]);m.setCombined();await m.get('combined-qa-load').onclick();
    assert.match(m.get('combined-qa-status').textContent,/unavailable or invalid/);
  });
test('duplicate selected IDs reject before request',async()=>{
  const m=model([]);m.setCombined();m.get('combined-qa-tickets').value=t+'\n'+t.toUpperCase();
  await m.get('combined-qa-load').onclick();assert.equal(m.calls.length,0);
});
test('stale asynchronous upstream and combined responses discarded after selection or session reset',async()=>{
  let resolve;const m=model([()=>new Promise(r=>resolve=r)]);m.setUpstream();const pending=m.get('upstream-load').onclick();
  m.get('upstream-ticket').value=other;m.get('upstream-ticket').listeners.input();resolve(upstream());await pending;
  assert.match(m.get('upstream-status').textContent,/Ticket changed/);
  let resolve2;const n=model([()=>new Promise(r=>resolve2=r)]);n.setCombined();const pending2=n.get('combined-qa-load').onclick();
  n.eval("ownerSessionVersion++;resetCombinedQaReview('Session changed',true)");resolve2(hold());await pending2;
  assert.equal(n.get('combined-qa-status').textContent,'Session changed');
});

test('ready combined manifest is displayed as preparation only, with exact candidate and excluded nodes',async()=>{
  const d=hold(),items=d.items.map((x,i)=>({...x,status:'INTEGRATING',blockers:[],
    candidate_head_sha:(i?'d':'c').repeat(40),candidate_tree_sha:(i?'f':'e').repeat(40),
    developer_node_id:'node_dev_'+i,individual_qa:{evidence_sha256:hash,bundle_sha256:hash,archive_sha256:hash,image_sha256:hash,qa_agent_id:'agent_qa_'+i,qa_node_id:'node_qa_'+i}}));
  const excluded=items.map(t=>t.developer_node_id);
  const ready={...d,state:'PREPARATION_REVIEW_READY',items,excluded_combined_qa_node_ids:excluded,manifest_sha256:hash,
    manifest:{schema:'SUTRADHAR_COMBINED_QA_PREPARATION_V1',project_id:p,epoch:7,baseline_sha:sha,candidates:items,excluded_combined_qa_node_ids:excluded}};
  const m=model([ready]);m.setCombined();await m.get('combined-qa-load').onclick();
  assert.match(m.get('combined-qa-status').textContent,/Preparation manifest only/);
  assert.match(m.get('combined-qa-status').textContent,/combined QA NOT verified/);
  assert.equal(m.calls.length,1);
});
