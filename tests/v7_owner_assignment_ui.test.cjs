'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../v7/ui/dashboard.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../v7/ui/index.html'),'utf8');
const t='ticket_alpha',p='project_alpha',a='agent_worker',n='node_worker',sha='a'.repeat(40),id='assignment_'+'b'.repeat(32);
const grant={schema:'SUTRADHAR_OWNER_ASSIGNMENT_V1',assignment_id:id,ticket_id:t,project_id:p,agent_id:a,node_id:n,
  baseline_sha:sha,ticket_version:3,epoch:7,issued_at_ms:1700000000000,expires_at_ms:1700000300000,state:'AUTHORIZED'};
const snapshot=(assignment=null,patch={})=>({schema:'SUTRADHAR_OWNER_ASSIGNMENT_REVIEW_V1',ticket_id:t,project_id:p,
  baseline_sha:sha,ticket_version:3,ticket_status:'READY',epoch:7,assignment,expired:false,stale:false,
  read_only:true,automatic_execution_allowed:false,lease_granted:false,...patch});
function browser({initial=snapshot(),lost=false,confirm=true,readback=null}={}){
  const nodes=new Map(),calls=[];let state=initial,accept=confirm;
  const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',disabled:false,checked:false,hidden:false,listeners:{},
    addEventListener(k,f){this.listeners[k]=f;}});return nodes.get(id);};
  const context=vm.createContext({$:get,key:'fixture-only',ownerSessionVersion:1,value:(id,v)=>{get(id).textContent=String(v);},
    confirm:()=>accept,crypto:{randomUUID:()=> 'c'.repeat(32)},request:async(url,options)=>{
      const body=options.body?JSON.parse(options.body):null;calls.push({url,body});
      if(!body)return state;
      const next=body.command==='CANCEL_WORKER_ASSIGNMENT'?{...grant,state:'CANCELLED'}:grant;
      state=readback||snapshot(next);
      if(lost)throw Error('response lost');
      return {accepted:true,receipt_id:body.request_id,state:{...next,automatic_execution_allowed:false,lease_granted:false}};
    }});
  vm.runInContext(src.slice(src.indexOf('// Exact worker assignment review;')),context);
  return {get,calls,setState:v=>{state=v;},async inspect(){get('assignment-ticket').value=t;await get('assignment-load').onclick();},
    review(){get('assignment-agent').value=a;get('assignment-node').value=n;get('assignment-reviewed').checked=true;
      get('assignment-reviewed').listeners.change();},
    eval:code=>vm.runInContext(code,context)};
}
test('Owner assignment controls are registered and initial read never mutates',async()=>{
  for(const id of ['assignment-ticket','assignment-agent','assignment-node','assignment-load','assignment-reviewed','assignment-authorize','assignment-cancel','assignment-status'])
    assert.ok(html.includes('id="'+id+'"'));
  const b=browser();await b.inspect();assert.equal(b.calls.length,1);assert.equal(b.calls[0].body,null);
  assert.equal(b.get('assignment-authorize').disabled,true);assert.equal(b.get('assignment-cancel').disabled,true);
});
test('Owner explicitly authorizes exact candidate and reads back durable state',async()=>{
  const b=browser();await b.inspect();b.review();assert.equal(b.get('assignment-authorize').disabled,false);
  await b.get('assignment-authorize').onclick();assert.equal(b.calls.length,3);
  const body=b.calls[1].body;
  assert.equal(body.command,'AUTHORIZE_WORKER_ASSIGNMENT');
  assert.deepEqual(body.payload,{ticket_id:t,project_id:p,baseline_sha:sha,ticket_version:3,epoch:7,agent_id:a,node_id:n,
    evidence_reviewed:true,no_execution_confirmed:true});
  assert.equal(b.get('assignment-authorize').disabled,true);assert.match(b.get('assignment-status').textContent,/AUTHORIZED/);
});
test('expired hold requires exact explicit cancellation, never new authorization',async()=>{
  const b=browser({initial:snapshot(grant,{expired:true})});await b.inspect();b.review();
  assert.equal(b.get('assignment-authorize').disabled,true);assert.equal(b.get('assignment-cancel').disabled,false);
  await b.get('assignment-cancel').onclick();assert.equal(b.calls[1].body.command,'CANCEL_WORKER_ASSIGNMENT');
  assert.deepEqual(b.calls[1].body.payload,{ticket_id:t,assignment_id:id,evidence_reviewed:true});
  assert.match(b.get('assignment-status').textContent,/CANCELLED/);
});
for(const patch of [{lease_granted:true},{automatic_execution_allowed:true},{ticket_id:'ticket_other'},{epoch:'7'},{read_only:false}])
  test('invalid assignment read refuses '+Object.keys(patch)[0],async()=>{
    const b=browser({initial:snapshot(null,patch)});await b.inspect();b.review();
    assert.equal(b.get('assignment-authorize').disabled,true);assert.match(b.get('assignment-status').textContent,/HOLD/);
  });
test('declining confirmation makes no POST',async()=>{
  const b=browser({confirm:false});await b.inspect();b.review();await b.get('assignment-authorize').onclick();assert.equal(b.calls.length,1);
});
for(const options of [{lost:true},{readback:snapshot(null)}])
  test('lost or inconsistent response requires fresh read, no retry '+JSON.stringify(options),async()=>{
    const b=browser(options);await b.inspect();b.review();await b.get('assignment-authorize').onclick();
    assert.match(b.get('assignment-status').textContent,/not verified/);assert.equal(b.get('assignment-authorize').disabled,true);
    const count=b.calls.length;await b.get('assignment-authorize').onclick();assert.equal(b.calls.length,count);
  });
test('session reset clears selected assignment and consent',async()=>{
  const b=browser();await b.inspect();b.review();
  b.eval("ownerSessionVersion++;resetAssignment('Session changed',true)");
  assert.equal(b.get('assignment-ticket').value,'');assert.equal(b.get('assignment-reviewed').checked,false);
  assert.equal(b.get('assignment-authorize').disabled,true);
});
