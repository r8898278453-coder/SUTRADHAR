'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const {validateGrant,readCombinedGrantReview,checkCombinedGrant}=require('../apps/desktop/combined-qa-grant-check.cjs');
const hash='a'.repeat(64),now=1700000000000,agentId='agent_qa',nodeId='node_qa',identity={agentId,nodeId};
const grant={schema:'SUTRADHAR_COMBINED_QA_GRANT_V1',grant_id:'combinedqa_'+'b'.repeat(32),project_id:'project_alpha',
  ticket_ids:['ticket_a','ticket_b'],manifest_sha256:hash,proof_sha256:hash,combined_tree_sha:'c'.repeat(40),archive_sha256:hash,
  archive_size_bytes:3072,image_sha256:hash,qa_agent_id:agentId,qa_node_id:nodeId,qa_boot_id:'boot_qa',qa_key_sha256:hash,
  epoch:7,state:'AUTHORIZED',issued_at_ms:now,expires_at_ms:now+300000,start_reserved_at_ms:null,closed_at_ms:null};
const flags={manual_execution_authorized:false,automatic_execution_allowed:false,combined_qa_verified:false,merge_authorized:false};
const view=(g=grant,patch={})=>({schema:'SUTRADHAR_COMBINED_QA_GRANT_REVIEW_V1',grant:g,...flags,epoch:7,
  observed_at_ms:now+1,active:Boolean(g&&['AUTHORIZED','START_RESERVED'].includes(g.state)),expired:false,stale_epoch:false,read_only:true,...patch});
const reply=(patch={})=>({schema:'SUTRADHAR_COMBINED_QA_START_REVIEW_V1',grant,...flags,observed_at_ms:now+2,read_only:true,start_reserved:false,...patch});
test('Owner transfer is strict bounded JSON and exact QA agent/device identity',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'combined-grant-check-'));
  try{
    const p=path.join(dir,'grant.json');fs.writeFileSync(p,JSON.stringify(view()));
    assert.deepEqual(readCombinedGrantReview(p,identity),grant);
    assert.throws(()=>readCombinedGrantReview(p,{...identity,nodeId:'node_other'}),/CHECK_INVALID/);
    fs.writeFileSync(p,JSON.stringify(view(grant,{expired:true})));
    assert.throws(()=>readCombinedGrantReview(p,identity),/CHECK_INVALID/);
    fs.writeFileSync(p,'{"schema":1,"schema":2}');
    assert.throws(()=>readCombinedGrantReview(p,identity),/PLANNING_JSON_DUPLICATE_KEY/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
for(const patch of [{state:'START_RESERVED'},{qa_agent_id:'agent_other'},{qa_node_id:'node_other'},
  {ticket_ids:['ticket_b','ticket_a']},{ticket_ids:['ticket_a','TICKET_A']},{archive_size_bytes:1024},
  {archive_sha256:'bad'},{epoch:0},{start_reserved_at_ms:now},{execution_authorized:true}])
  test('Desktop rejects malformed or nonstartable grant '+Object.keys(patch)[0],()=>assert.throws(()=>validateGrant({...grant,...patch},identity),/CHECK_INVALID/));
function client(response=reply(),patch={}){
  const calls=[];
  return {calls,options:{...identity,origin:'https://central.example.com',grant,signer:{signWorkerAction:input=>{
    calls.push(input);return {uri:'/v7/combined-qa/grant/check',headers:{'x-test':'fixture'},body:JSON.stringify(input.payload)};
  }},fetcher:async(url,init)=>{
    calls.push({url,method:init.method,redirect:init.redirect,credentials:init.credentials,body:JSON.parse(init.body)});
    return new Response(JSON.stringify(response),{headers:{'content-type':'application/json'}});
  },...patch}};
}
test('Desktop signs exactly one fixed read-only check and returns no start authority',async()=>{
  const c=client(),r=await checkCombinedGrant(c.options);
  assert.equal(c.calls[0].operation,'combined-qa-grant-check');
  assert.deepEqual(c.calls[1],{url:'https://central.example.com/v7/combined-qa/grant/check',method:'POST',redirect:'error',credentials:'omit',
    body:{agent_id:agentId,archive_sha256:hash,expected_master_epoch:7,grant_id:grant.grant_id,image_sha256:hash,
      manifest_sha256:hash,project_id:grant.project_id,proof_sha256:hash}});
  assert.equal(r.archive_bytes_verified,false);assert.equal(r.start_reserved,false);
  for(const k of Object.keys(flags))assert.equal(r[k],false);
});
for(const patch of [{manual_execution_authorized:true},{automatic_execution_allowed:true},{combined_qa_verified:true},
  {merge_authorized:true},{start_reserved:true},{read_only:false},{observed_at_ms:grant.expires_at_ms},
  {grant:{...grant,qa_boot_id:'boot_other'}},{grant:{...grant,combined_tree_sha:'d'.repeat(40)}}])
  test('Desktop rejects changed or authoritative response '+Object.keys(patch)[0],async()=>{
    await assert.rejects(()=>checkCombinedGrant(client(reply(patch)).options),/CHECK_INVALID/);
  });
test('guard change after network response discards observation',async()=>{
  let n=0;await assert.rejects(()=>checkCombinedGrant(client(reply(),{guard:()=>{if(++n>1)throw Error('fenced');}}).options),/fenced/);
});
const src=fs.readFileSync(path.join(__dirname,'../v7/ui/dashboard.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../v7/ui/index.html'),'utf8');
const proof={schema:'SUTRADHAR_LOCAL_COMBINED_TREE_V1',project_id:grant.project_id,manifest_sha256:hash,archive_sha256:hash,
  proof_sha256:hash,candidates:grant.ticket_ids.map(ticket_id=>({ticket_id})),execution_authorized:false,merge_authorized:false,combined_qa_verified:false};
function ownerModel({initial=view(null),lost=false,confirmed=true}={}){
  let state=initial;const nodes=new Map(),calls=[];
  const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',checked:false,hidden:false,disabled:false,listeners:{},
    addEventListener(k,f){this.listeners[k]=f;}});return nodes.get(id);};
  const ctx=vm.createContext({$:get,key:'fixture',ownerSessionVersion:1,value:(id,v)=>{get(id).textContent=String(v);},
    assignmentId:x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/.test(x),
    confirm:()=>confirmed,crypto:{randomUUID:()=> 'd'.repeat(32)},request:async(url,options)=>{
      const body=options.body?JSON.parse(options.body):null;calls.push({url,body});
      if(!body)return state;
      const g=body.command==='AUTHORIZE_COMBINED_QA'?grant:body.command==='CANCEL_COMBINED_QA'?
        {...grant,state:'CANCELLED',closed_at_ms:now+1}:{...state.grant,state:'CLOSED',closed_at_ms:now+2};
      state=view(g);
      if(lost)throw Error('lost response');
      return {accepted:true,receipt_id:body.request_id,state:{grant:g,...flags}};
    }});
  vm.runInContext(src.slice(src.indexOf('// Explicit combined QA intent only;')),ctx);
  const inspect=()=>get('combined-grant-inspect').onclick();
  const review=()=>{get('combined-grant-agent').value=agentId;get('combined-grant-node').value=nodeId;
    get('combined-grant-image').value=hash;get('combined-grant-proof').value=JSON.stringify(proof);
    get('combined-grant-reviewed').checked=true;get('combined-grant-reviewed').listeners.change();};
  return {get,calls,inspect,review,eval:s=>vm.runInContext(s,ctx)};
}
test('Owner controls registered and authorization is explicit, readback mandatory',async()=>{
  for(const id of ['agent','node','image','proof','inspect','status','reviewed','reconciled','authorize','cancel','close'])
    assert.ok(html.includes('id="combined-grant-'+id+'"'));
  const m=ownerModel();await m.inspect();assert.equal(m.get('combined-grant-authorize').disabled,true);
  m.review();assert.equal(m.get('combined-grant-authorize').disabled,false);await m.get('combined-grant-authorize').onclick();
  assert.equal(m.calls.length,3);assert.equal(m.calls[1].body.command,'AUTHORIZE_COMBINED_QA');
  assert.deepEqual(m.calls[1].body.payload.local_proof,proof);
  assert.equal(m.get('combined-grant-authorize').disabled,true);assert.match(m.get('combined-grant-status').textContent,/AUTHORIZED/);
});
test('expired unused hold can only be cancelled',async()=>{
  const m=ownerModel({initial:view(grant,{expired:true,observed_at_ms:grant.expires_at_ms})});
  await m.inspect();m.review();assert.equal(m.get('combined-grant-authorize').disabled,true);
  await m.get('combined-grant-cancel').onclick();assert.equal(m.calls[1].body.command,'CANCEL_COMBINED_QA');
  assert.match(m.get('combined-grant-status').textContent,/CANCELLED/);
});
test('start hold requires second reconciliation consent; no cancellation or QA pass',async()=>{
  const m=ownerModel({initial:view({...grant,state:'START_RESERVED',start_reserved_at_ms:now+1})});
  await m.inspect();m.review();assert.equal(m.get('combined-grant-cancel').disabled,true);assert.equal(m.get('combined-grant-close').disabled,true);
  m.get('combined-grant-reconciled').checked=true;m.get('combined-grant-reconciled').listeners.change();
  await m.get('combined-grant-close').onclick();assert.equal(m.calls[1].body.command,'CLOSE_COMBINED_QA');
  assert.equal(m.calls[1].body.payload.local_attempt_reconciled,true);assert.match(m.get('combined-grant-status').textContent,/CLOSED/);
});
test('lost grant response never triggers automatic retry',async()=>{
  const m=ownerModel({lost:true});await m.inspect();m.review();await m.get('combined-grant-authorize').onclick();
  assert.match(m.get('combined-grant-status').textContent,/No automatic retry/);const count=m.calls.length;
  await m.get('combined-grant-authorize').onclick();assert.equal(m.calls.length,count);
});
test('Owner declines confirmation and session reset clears proof',async()=>{
  const m=ownerModel({confirmed:false});await m.inspect();m.review();await m.get('combined-grant-authorize').onclick();
  assert.equal(m.calls.length,1);m.eval("ownerSessionVersion++;resetCombinedGrant('Session changed',true)");
  assert.equal(m.get('combined-grant-proof').value,'');assert.equal(m.get('combined-grant-authorize').disabled,true);
});
