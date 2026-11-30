'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {readBulkManifest,parseManifest,requireBulkLocalBaseline,reviewBulkManifest,selectBulkDraft}=require('../apps/desktop/master-bulk-desktop.cjs');
const baseline='a'.repeat(40);
const observation={project_id:'project_alpha',repository:'owner/repo',base_branch:'main',tracking_ref:'refs/remotes/origin/main',
  baseline_sha:baseline,tree_sha:'b'.repeat(40),local_tracking_ref_verified:true,remote_freshness_verified:false,
  baseline_verified:false,automatic_execution_allowed:false};
const task=(n,patch={})=>{const id='ticket_'+String(n).padStart(3,'0');return {
  ticket_id:id,baseline_sha:baseline,branch_name:'ai/'+id,title:'Task '+n,description:'Synthetic private description '+n,
  risk:'LOW',write_scopes:['src/'+id+'.ts'],acceptance_criteria:['Verify '+id],dependencies:[],contract_keys:[],...patch};};
const tasks=n=>Array.from({length:n},(_,i)=>task(i+1));
const wrap=t=>Buffer.from(JSON.stringify({schema:'SUTRADHAR_BULK_DECLARATIONS_V1',tasks:t}));
const review=raw=>reviewBulkManifest(raw,observation,observation);
const select=(raw,r,groupId='review_001')=>selectBulkDraft(raw,observation,observation,r.file_sha256,r.manifest_sha256,groupId);
const fixture=fn=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sutradhar-bulk-desktop-'));try{return fn(dir);}finally{fs.rmSync(dir,{recursive:true,force:true});}};
for(const n of [2,3,9,10,11,12,19,20,21,49,50,51,79,80,81,99,100]){
  test('Desktop review partitions and imports local-only group from '+n+' tasks',()=>{
    const t=tasks(n),raw=wrap(t),r=review(raw);
    assert.equal(r.task_count,n);
    assert.equal(r.review_group_count,Math.ceil(n/10));
    assert.equal(r.local_tracking_ref_verified,true);
    assert.equal(r.remote_freshness_verified,false);
    assert.equal(r.automatic_admission_allowed,false);
    assert.equal(r.automatic_execution_allowed,false);
    assert.equal(r.provider_sent,false);
    assert.equal(JSON.stringify(r).includes('Synthetic private description'),false);
    const s=select(raw,r);
    assert.deepEqual(s.tasks,t.slice(0,10));
    assert.equal(s.local_draft_only,true);
    assert.equal(s.central_admission_performed,false);
    assert.equal(s.requires_fresh_central_preview,true);
    assert.equal(s.secret_scan_verified,false);
    assert.equal(s.automatic_execution_allowed,false);
  });
}
for(const n of [11,21,51,81]){
  test('singleton remainder cannot enter multi-task draft '+n,()=>{
    const raw=wrap(tasks(n)),r=review(raw),g=r.review_groups.at(-1);
    assert.deepEqual(g.local_draft_import_blockers,['OUTSIDE_EXISTING_BATCH_LIMITS']);
    assert.throws(()=>select(raw,r,g.group_id),/REQUIRES_SEPARATE_REVIEW/);
  });
}
for(const risk of ['HIGH','CORE']){
  test('protected risk group is visible but cannot import '+risk,()=>{
    const raw=wrap([task(1,{risk}),task(2),task(3)]),r=review(raw);
    const g=r.review_groups.find(x=>x.ticket_ids.includes('ticket_001'));
    assert.equal(g.local_draft_import_allowed,false);
    assert.ok(g.local_draft_import_blockers.includes('ISOLATED_REVIEW_REQUIRED'));
    assert.throws(()=>select(raw,r,g.group_id),/REQUIRES_SEPARATE_REVIEW/);
  });
}
for(const [field,values] of [['write_scopes',[['src/a'],['src/a/b.ts']]],['contract_keys',[['api:shared'],['api:shared.detail']]]]){
  test('unresolved '+field+' conflict blocks both groups',()=>{
    const raw=wrap([task(1,{[field]:values[0]}),task(2,{[field]:values[1]}),task(3),task(4)]),r=review(raw);
    for(const id of ['ticket_001','ticket_002']){
      const g=r.review_groups.find(x=>x.ticket_ids.includes(id));
      assert.ok(g.local_draft_import_blockers.includes('UNRESOLVED_DECLARED_CONFLICT'));
      assert.throws(()=>select(raw,r,g.group_id),/REQUIRES_SEPARATE_REVIEW/);
    }
  });
}
test('unverified external dependency blocks import',()=>{
  const raw=wrap([task(1,{dependencies:['outside_001']}),task(2),task(3)]),r=review(raw);
  const g=r.review_groups.find(x=>x.ticket_ids.includes('ticket_001'));
  assert.ok(g.local_draft_import_blockers.includes('EXTERNAL_DEPENDENCY_UNVERIFIED'));
  assert.throws(()=>select(raw,r,g.group_id),/REQUIRES_SEPARATE_REVIEW/);
});
test('downstream group with two tasks still requires a fresh upstream baseline',()=>{
  const raw=wrap([task(1),task(2),task(3,{dependencies:['ticket_001']}),task(4,{dependencies:['ticket_002']})]),r=review(raw);
  const g=r.review_groups[1];
  assert.equal(g.within_existing_batch_limits,true);
  assert.deepEqual(g.local_draft_import_blockers,['UPSTREAM_BASELINE_REVIEW_REQUIRED']);
  assert.throws(()=>select(raw,r,g.group_id),/REQUIRES_SEPARATE_REVIEW/);
});
for(const [field,value] of Object.entries({project_id:'project_other',repository:'other/repo',base_branch:'develop',
  tracking_ref:'refs/remotes/origin/develop',baseline_sha:'f'.repeat(40),tree_sha:'f'.repeat(40),
  local_tracking_ref_verified:false,remote_freshness_verified:true,baseline_verified:true,automatic_execution_allowed:true})){
  test('changed local observation denied '+field,()=>{
    const raw=wrap(tasks(2)),r=review(raw),fresh={...observation,[field]:value};
    assert.throws(()=>reviewBulkManifest(raw,observation,fresh),/LOCAL_BASELINE_CHANGED/);
    assert.throws(()=>selectBulkDraft(raw,observation,fresh,r.file_sha256,r.manifest_sha256,'review_001'),/LOCAL_BASELINE_CHANGED/);
  });
}
for(const field of ['local_tracking_ref_verified','remote_freshness_verified','baseline_verified','automatic_execution_allowed','baseline_sha']){
  test('even matching observations lacking valid '+field+' are denied',()=>{
    const bad={...observation};delete bad[field];
    assert.throws(()=>requireBulkLocalBaseline({baseline_sha:baseline},bad,bad),/LOCAL_BASELINE_CHANGED/);
  });
}
test('manifest baseline differs from local tracking ref',()=>{
  const raw=wrap(tasks(2).map(t=>({...t,baseline_sha:'d'.repeat(40)})));
  assert.throws(()=>review(raw),/LOCAL_BASELINE_CHANGED/);
});
test('raw file formatting change invalidates a selected review even with same canonical digest',()=>{
  const raw=wrap(tasks(2)),r=review(raw);
  const changed=Buffer.from(JSON.stringify(JSON.parse(raw),null,2));
  assert.equal(review(changed).manifest_sha256,r.manifest_sha256);
  assert.throws(()=>select(changed,r),/FILE_OR_MANIFEST_CHANGED/);
});
test('any changed declaration invalidates an earlier review',()=>{
  const raw=wrap(tasks(12)),r=review(raw);
  const t=tasks(12);t[11].title='changed';
  assert.throws(()=>select(wrap(t),r),/FILE_OR_MANIFEST_CHANGED/);
});
for(const bad of [null,'','a'.repeat(63),'a'.repeat(65),'A'.repeat(64),'a'.repeat(63)+'\n']){
  test('invalid exact file and manifest digests '+JSON.stringify(bad),()=>{
    const raw=wrap(tasks(2)),r=review(raw);
    assert.throws(()=>selectBulkDraft(raw,observation,observation,bad,r.manifest_sha256,'review_001'),/SELECTION_INVALID/);
    assert.throws(()=>selectBulkDraft(raw,observation,observation,r.file_sha256,bad,'review_001'),/SELECTION_INVALID/);
  });
}
for(const [label,raw,pattern] of [
  ['empty',Buffer.alloc(0),/SIZE/],
  ['over limit',Buffer.alloc(524289),/SIZE/],
  ['non-buffer','{}',/SIZE/],
  ['malformed UTF8',Buffer.from([0xc3,0x28]),/ENCODING/],
  ['malformed JSON',Buffer.from('{'),/ENCODING/],
  ['null',Buffer.from('null'),/SCHEMA/],
  ['array',Buffer.from('[]'),/SCHEMA/],
  ['wrong schema',Buffer.from(JSON.stringify({schema:'other',tasks:tasks(2)})),/SCHEMA/],
  ['authority injection',Buffer.from(JSON.stringify({schema:'SUTRADHAR_BULK_DECLARATIONS_V1',tasks:tasks(2),admit:true})),/SCHEMA/],
  ['too many tasks',wrap(tasks(101)),/DRAFT_INVALID/]
]){
  test('invalid bulk input '+label,()=>assert.throws(()=>parseManifest(raw),pattern));
}
test('real local file read returns exact bytes and remains read-only',()=>fixture(dir=>{
  const file=path.join(dir,'backlog.json'),raw=wrap(tasks(50));fs.writeFileSync(file,raw);
  const first=readBulkManifest(file);assert.deepEqual(first,raw);
  assert.equal(review(first).task_count,50);assert.deepEqual(fs.readFileSync(file),raw);
}));
for(const kind of ['empty','oversized','directory','missing','relative']){
  test('native selected file denies '+kind,()=>fixture(dir=>{
    let file=path.join(dir,'input.json');
    if(kind==='empty')fs.writeFileSync(file,'');
    if(kind==='oversized')fs.writeFileSync(file,Buffer.alloc(524289));
    if(kind==='directory')fs.mkdirSync(file);
    if(kind==='relative')file='input.json';
    assert.throws(()=>readBulkManifest(file),/BULK_FILE_/);
  }));
}
test('native reader refuses symbolic links',{skip:process.platform==='win32'},()=>fixture(dir=>{
  const file=path.join(dir,'input.json'),alias=path.join(dir,'alias.json');
  fs.writeFileSync(file,wrap(tasks(2)));fs.symlinkSync(file,alias);
  assert.throws(()=>readBulkManifest(alias),/FILE_UNSAFE/);
}));
test('short descriptor read fails and closes descriptor',()=>fixture(dir=>{
  const file=path.join(dir,'input.json');fs.writeFileSync(file,wrap(tasks(2)));
  let closed=0;
  const io={...fs,readSync:()=>0,closeSync:fd=>{closed++;fs.closeSync(fd);}};
  assert.throws(()=>readBulkManifest(file,{io}),/SHORT_READ/);assert.equal(closed,1);
}));
test('descriptor identity changes are refused and descriptor closed',()=>fixture(dir=>{
  const file=path.join(dir,'input.json');fs.writeFileSync(file,wrap(tasks(2)));
  let closed=0,reads=0;
  const io={...fs,fstatSync:fd=>{const st=fs.fstatSync(fd);if(++reads===2){st.ino=st.ino===0?1:0;}return st;},
    closeSync:fd=>{closed++;fs.closeSync(fd);}};
  assert.throws(()=>readBulkManifest(file,{io}),/FILE_CHANGED/);assert.equal(closed,1);
}));
test('Desktop IPC is fixed, signed-project fenced, native-only and included in package',()=>{
  const dir=path.resolve(__dirname,'../apps/desktop');
  const main=fs.readFileSync(path.join(dir,'main.cjs'),'utf8');
  const preload=fs.readFileSync(path.join(dir,'preload.cjs'),'utf8');
  const html=fs.readFileSync(path.join(dir,'setup.html'),'utf8');
  const setup=fs.readFileSync(path.join(dir,'setup.js'),'utf8');
  const pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
  assert.ok(pkg.build.files.includes('master-bulk-desktop.cjs'));
  assert.match(preload,/inspectMasterBulkManifest:\(agentId,projectId\)=>ipcRenderer.invoke/);
  assert.match(preload,/selectMasterBulkDraft:\(agentId,projectId,fileDigest,manifestDigest,groupId\)=>ipcRenderer.invoke/);
  assert.match(main,/async function bulkBaselineCurrent[\s\S]*?await lookupMasterProject[\s\S]*?inspectMasterBaseline/);
  assert.match(main,/ipcMain.handle\('sutradhar:inspectMasterBulkManifest'[\s\S]*?dialog.showOpenDialog[\s\S]*?readBulkManifest\(file\)/);
  assert.match(main,/ipcMain.handle\('sutradhar:selectMasterBulkDraft'[\s\S]*?masterBulkReview=null[\s\S]*?readBulkManifest\(saved.file\)/);
  assert.match(html,/id="masterBulkReport"[^>]*readonly/);
  assert.match(setup,/get\('masterBulkImport'\).addEventListener[\s\S]*?confirm\([\s\S]*?api.selectMasterBulkDraft[\s\S]*?get\('masterRequest'\).value=''/);
  assert.match(setup,/function invalidateMasterReview[\s\S]*?clearMasterBulkReview\(\)/);
});

// Exercise actual renderer event handlers with a minimal DOM model. This
// does not constitute physical Electron or live Central acceptance.
function rendererModel(){
  const vm=require('node:vm');
  const source=fs.readFileSync(path.resolve(__dirname,'../apps/desktop/setup.js'),'utf8');
  const start=source.indexOf('// Local form draft only;');
  const end=source.indexOf('function collectMasterDraft(){',start);
  assert.ok(start>=0&&end>start);
  const nodes=new Map();
  const element=()=>({value:'',textContent:'',disabled:false,checked:false,children:[],
    listeners:{},addEventListener(type,fn){this.listeners[type]=fn;},
    replaceChildren(){this.children=[];this.value='';},
    append(node){this.children.push(node);}});
  const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  const callCount={inspect:0,select:0,confirm:0};
  let accept=true,inspectReply=null,selectReply=null,capacityReply=null,matchingReply=null,remoteBaselineReply=null,scheduleReply=null;
  const ctx=vm.createContext({get,TextEncoder,JSON,loadStatus:async()=>{},
    document:{createElement:element},confirm:()=>{callCount.confirm++;return accept;},
    api:{inspectAdmittedSchedule:async()=>typeof scheduleReply==='function'?scheduleReply():scheduleReply,
      inspectMasterRemoteBaseline:async()=>typeof remoteBaselineReply==='function'?remoteBaselineReply():remoteBaselineReply,
      inspectProjectCapacity:async()=>typeof capacityReply==='function'?capacityReply():capacityReply,
      inspectWorkerMatching:async()=>typeof matchingReply==='function'?matchingReply():matchingReply,
      inspectMasterBulkManifest:async()=>{callCount.inspect++;return typeof inspectReply==='function'?inspectReply():inspectReply;},
      selectMasterBulkDraft:async()=>{callCount.select++;return typeof selectReply==='function'?selectReply():selectReply;}}});
  vm.runInContext(source.slice(start,end),ctx);
  get('workerAgent').value='agent_alpha';get('masterProject').value='project_alpha';get('masterRequest').value='request_original';
  vm.runInContext("masterAvailable=true;masterLocalBaseline={agent:'agent_alpha',project:'project_alpha',sha:'"+baseline+"'};updateMasterControls();",ctx);
  return {get,callCount,eval:code=>vm.runInContext(code,ctx),
    setSchedule:r=>{scheduleReply=r;},setRemoteBaseline:r=>{remoteBaselineReply=r;},setCapacity:r=>{capacityReply=r;},setMatching:r=>{matchingReply=r;},
    setInspect:r=>{inspectReply=r;},setSelect:r=>{selectReply=r;},setConfirm:v=>{accept=v;},
    fire:async(id,event='click')=>{await get(id).listeners[event]();}};
}
test('renderer displays report and imports exact group without admission, then clears consent',async()=>{
  const m=rendererModel(),raw=wrap(tasks(12)),r=review(raw);
  m.setInspect(r);m.setSelect(select(raw,r,'review_002'));
  await m.fire('masterBulkInspect');
  assert.equal(m.get('masterBulkReport').value.includes('Synthetic private description'),false);
  assert.equal(m.get('masterBulkImport').disabled,true);
  m.get('masterBulkGroup').value='review_002';await m.fire('masterBulkGroup','change');
  assert.equal(m.get('masterBulkImport').disabled,false);
  m.get('masterReviewed').checked=true;m.get('masterDigest').value='d'.repeat(64);
  await m.fire('masterBulkImport');
  assert.deepEqual(JSON.parse(m.get('masterDraft').value),tasks(12).slice(10));
  assert.equal(m.get('masterRequest').value,'');
  assert.equal(m.get('masterDigest').value,'');
  assert.equal(m.get('masterReviewed').checked,false);
  assert.equal(m.get('masterPreview').disabled,true);
  assert.equal(m.get('masterBulkImport').disabled,true);
  assert.equal(m.callCount.select,1);
});
test('renderer shows blockers and refuses dependent group before IPC',async()=>{
  const m=rendererModel(),raw=wrap([task(1),task(2),task(3,{dependencies:['ticket_001']}),task(4,{dependencies:['ticket_002']})]),r=review(raw);
  m.setInspect(r);await m.fire('masterBulkInspect');
  m.get('masterBulkGroup').value='review_002';await m.fire('masterBulkGroup','change');
  assert.match(m.get('masterBulkGroupStatus').textContent,/UPSTREAM_BASELINE_REVIEW_REQUIRED/);
  assert.equal(m.get('masterBulkImport').disabled,true);
  await m.fire('masterBulkImport');assert.equal(m.callCount.select,0);
});
test('renderer cancellation never replaces local draft',async()=>{
  const m=rendererModel(),raw=wrap(tasks(2)),r=review(raw);
  m.setInspect(r);m.setSelect(select(raw,r));m.setConfirm(false);
  await m.fire('masterBulkInspect');m.get('masterBulkGroup').value='review_001';
  await m.fire('masterBulkImport');
  assert.equal(m.callCount.confirm,1);assert.equal(m.callCount.select,0);
  assert.equal(m.get('masterRequest').value,'request_original');
});
test('renderer rejects delayed review after selection or revision changes',async()=>{
  const m=rendererModel();let resolve;
  m.setInspect(()=>new Promise(r=>{resolve=r;}));
  const pending=m.fire('masterBulkInspect');
  m.get('masterProject').value='project_other';await m.fire('masterProject','input');
  resolve(review(wrap(tasks(2))));await pending;
  assert.equal(m.get('masterBulkReport').value,'');assert.equal(m.get('masterBulkImport').disabled,true);
});
test('renderer refuses delayed group response after local draft edit',async()=>{
  const m=rendererModel(),raw=wrap(tasks(2)),r=review(raw);let resolve;
  m.setInspect(r);await m.fire('masterBulkInspect');
  m.get('masterBulkGroup').value='review_001';
  m.setSelect(()=>new Promise(r=>{resolve=r;}));
  const pending=m.fire('masterBulkImport');
  m.get('masterTitle').value='local edit';await m.fire('masterTitle','input');
  resolve(select(raw,r));await pending;
  assert.equal(m.get('masterDraft').value,'');
  assert.equal(m.get('masterRequest').value,'request_original');
});
test('renderer rejects malformed response claiming admission permission',async()=>{
  const m=rendererModel(),raw=wrap(tasks(2));
  m.setInspect({...review(raw),automatic_admission_allowed:true});
  await m.fire('masterBulkInspect');
  assert.equal(m.get('masterBulkReport').value,'');assert.equal(m.get('masterBulkImport').disabled,true);
});
test('renderer native chooser cancel leaves no reviewed state',async()=>{
  const m=rendererModel();m.setInspect({canceled:true});
  await m.fire('masterBulkInspect');
  assert.match(m.get('masterBulkStatus').textContent,/Canceled/);
  assert.equal(m.get('masterBulkGroup').disabled,true);
});
test('renderer denies wrong group response and retains prior request',async()=>{
  const m=rendererModel(),raw=wrap(tasks(12)),r=review(raw);
  m.setInspect(r);await m.fire('masterBulkInspect');
  m.get('masterBulkGroup').value='review_002';m.setSelect(select(raw,r,'review_001'));
  await m.fire('masterBulkImport');
  assert.equal(m.get('masterDraft').value,'');assert.equal(m.get('masterRequest').value,'request_original');
});

const sampleCapacity=()=>({schema:'SUTRADHAR_PROJECT_CAPACITY_V1',agent_id:'agent_alpha',project_id:'project_alpha',
  epoch:2,observed_at_ms:1700000000000,read_only:true,truncated:false,observed_agent_count:1,
  observed_candidate_count:1,observed_candidate_node_count:1,workers:[{agent_id:'agent_worker',node_id:'node_worker',
    candidate_for_manual_review:true,blockers:[],agent_heartbeat_age_ms:1000,node_heartbeat_age_ms:1000}],
  automatic_assignment_allowed:false,automatic_execution_allowed:false,hardware_capacity_verified:false,
  provider_capacity_verified:false,task_claimability_verified:false});
function matchFixture(m){
  const t=tasks(2);m.eval('masterDraft='+JSON.stringify(t)+';renderMasterDraft();');
  return {schema:'SUTRADHAR_WORKER_MATCHING_REVIEW_V1',agent_id:'agent_alpha',project_id:'project_alpha',
    request_id:'request_original',epoch:2,baseline_sha:baseline,preview_sha256:'e'.repeat(64),
    capacity_observed_at_ms:1700000000000,capacity_truncated:false,task_count:2,suggested_count:1,deferred_count:1,
    items:[{ticket_id:t[0].ticket_id,preview_status:'READY',candidate_for_manual_review:{agent_id:'agent_worker',node_id:'node_worker'},blockers:[]},
      {ticket_id:t[1].ticket_id,preview_status:'READY',candidate_for_manual_review:null,blockers:['NO_UNUSED_OBSERVED_CANDIDATE_PC']}],
    read_only:true,one_suggestion_per_observed_pc:true,leadership_node_isolation_verified:false,
    remote_freshness_verified:false,semantic_discovery_verified:false,provider_capacity_verified:false,
    hardware_capacity_verified:false,task_claimability_verified:false,automatic_assignment_allowed:false,
    automatic_admission_allowed:false,automatic_execution_allowed:false};
}
test('capacity renderer displays exact report without altering draft, request or consent',async()=>{
  const m=rendererModel();m.setCapacity(sampleCapacity());
  m.get('masterReviewed').checked=true;m.get('masterDigest').value='d'.repeat(64);
  await m.fire('masterCapacityInspect');
  assert.deepEqual(JSON.parse(m.get('masterCapacityReport').value),sampleCapacity());
  assert.match(m.get('masterCapacityStatus').textContent,/not available worker slots/);
  assert.equal(m.get('masterRequest').value,'request_original');
  assert.equal(m.get('masterReviewed').checked,true);assert.equal(m.get('masterDigest').value,'d'.repeat(64));
});
test('capacity renderer clears on project selection change',async()=>{
  const m=rendererModel();m.setCapacity(sampleCapacity());await m.fire('masterCapacityInspect');
  m.get('masterProject').value='project_other';await m.fire('masterProject','input');
  assert.equal(m.get('masterCapacityReport').value,'');
});
test('capacity renderer ignores stale async report',async()=>{
  const m=rendererModel();let resolve;
  m.setCapacity(()=>new Promise(r=>{resolve=r;}));const pending=m.fire('masterCapacityInspect');
  m.get('masterProject').value='project_other';await m.fire('masterProject','input');
  resolve(sampleCapacity());await pending;assert.equal(m.get('masterCapacityReport').value,'');
});
test('matching renderer shows candidates but cannot grant preview consent',async()=>{
  const m=rendererModel(),r=matchFixture(m);m.setMatching(r);
  await m.fire('masterMatchingInspect');
  assert.deepEqual(JSON.parse(m.get('masterMatchingReport').value),r);
  assert.equal(m.get('masterDigest').value,'');assert.equal(m.get('masterReviewed').checked,false);
  assert.equal(m.get('masterCommit').disabled,true);
  assert.match(m.get('masterMatchingStatus').textContent,/No assignment, admission, lease or execution authorized/);
});
test('matching renderer clears reports after draft modification',async()=>{
  const m=rendererModel(),r=matchFixture(m);m.setMatching(r);await m.fire('masterMatchingInspect');
  m.get('masterTitle').value='changed';await m.fire('masterTitle','input');
  assert.equal(m.get('masterMatchingReport').value,'');assert.equal(m.get('masterMatchingInspect').disabled,true);
});
test('matching renderer rejects delayed response after draft edit',async()=>{
  const m=rendererModel(),r=matchFixture(m);let resolve;
  m.setMatching(()=>new Promise(x=>{resolve=x;}));const pending=m.fire('masterMatchingInspect');
  m.get('masterTitle').value='changed';await m.fire('masterTitle','input');
  resolve(r);await pending;assert.equal(m.get('masterMatchingReport').value,'');
});
for(const field of ['automatic_assignment_allowed','automatic_admission_allowed','automatic_execution_allowed','hardware_capacity_verified','task_claimability_verified']){
  test('matching renderer denies authority flag '+field,async()=>{
    const m=rendererModel(),r=matchFixture(m);m.setMatching({...r,[field]:true});
    await m.fire('masterMatchingInspect');assert.equal(m.get('masterMatchingReport').value,'');
  });
}
test('capacity display rejects expired, future, stale or mismatched heartbeat epoch',()=>{
  const m=rendererModel();const good={acknowledgedNow:true,phase:'READY',recoveryBlocked:false,masterAgentId:'agent_alpha',epoch:2};
  m.eval('masterCapacityReview={agent:"agent_alpha",epoch:2,receivedAt:1000};');
  const current=(receipt,now)=>m.eval('capacityDisplayCurrent(masterCapacityReview,'+JSON.stringify(receipt)+','+now+')');
  assert.equal(current(good,1000),true);assert.equal(current(good,60999),true);
  assert.equal(current(good,61000),false);assert.equal(current(good,999),false);
  for(const patch of [{epoch:3},{epoch:null},{phase:'RECOVERING'},{recoveryBlocked:true},{acknowledgedNow:false},{masterAgentId:'agent_other'}])
    assert.equal(current({...good,...patch},1001),false);
});

function requirementFixture(n=2){
  return {schema:'SUTRADHAR_REQUIREMENTS_V1',plan_namespace:'desktop_review',baseline_sha:baseline,
    requirements:[{requirement_id:'req_inventory',title:'Synthetic private requirement',
      criteria:[{criterion_id:'accept',text:'Synthetic private criterion'}],depends_on_requirements:[],
      units:Array.from({length:n},(_,i)=>({unit_id:'unit_'+i,title:'Unit '+i,description:'Synthetic private implementation',
        risk:'LOW',write_scopes:['src/unit_'+i+'.ts'],criterion_ids:['accept'],depends_on_units:[],
        external_ticket_ids:[],contract_keys:[]}))}]};
}
test('renderer reviews requirement trace and loads exact generated draft only',async()=>{
  const m=rendererModel(),raw=Buffer.from(JSON.stringify(requirementFixture(50))),r=review(raw);
  m.setInspect(r);m.setSelect(select(raw,r));
  await m.fire('masterBulkInspect');
  assert.match(m.get('masterBulkStatus').textContent,/1 requirements \/ 1 linked criteria/);
  assert.match(m.get('masterBulkStatus').textContent,/50 declared tasks/);
  assert.equal(m.get('masterBulkReport').value.includes('Synthetic private criterion'),false);
  m.get('masterBulkGroup').value='review_001';await m.fire('masterBulkGroup','change');
  await m.fire('masterBulkImport');
  assert.deepEqual(JSON.parse(m.get('masterDraft').value).map(t=>t.ticket_id),r.review_groups[0].ticket_ids);
  assert.equal(m.get('masterRequest').value,'');assert.equal(m.get('masterCommit').disabled,true);
});
for(const patch of [
  {declared_criterion_coverage_complete:false},{requirement_semantics_verified:true},
  {criteria_quality_verified:true},{source_scope_verified:true},{secret_scan_verified:true},
  {review_sha256:'invalid'},{trace:[]}
]){
  test('renderer rejects invalid requirement trace '+Object.keys(patch)[0],async()=>{
    const m=rendererModel(),r=review(Buffer.from(JSON.stringify(requirementFixture())));
    m.setInspect({...r,requirements_review:{...r.requirements_review,...patch}});
    await m.fire('masterBulkInspect');
    assert.equal(m.get('masterBulkReport').value,'');assert.equal(m.get('masterBulkImport').disabled,true);
  });
}
test('renderer rejects selected requirement group with changed source-review digest',async()=>{
  const m=rendererModel(),raw=Buffer.from(JSON.stringify(requirementFixture())),r=review(raw);
  m.setInspect(r);m.setSelect({...select(raw,r),requirements_review_sha256:'f'.repeat(64)});
  await m.fire('masterBulkInspect');m.get('masterBulkGroup').value='review_001';
  await m.fire('masterBulkImport');
  assert.equal(m.get('masterDraft').value,'');assert.equal(m.get('masterRequest').value,'request_original');
});
test('native bulk reader denies duplicate JSON keys instead of silently replacing declarations',()=>{
  const raw=Buffer.from('{"schema":"other","schema":"SUTRADHAR_BULK_DECLARATIONS_V1","tasks":'+JSON.stringify(tasks(2))+'}');
  assert.throws(()=>parseManifest(raw),/INVALID_JSON_OR_ENCODING/);
});

function remoteBaselineFixture(m){
  m.eval("masterLocalBaseline={agent:'agent_alpha',project:'project_alpha',sha:'"+baseline+"',tree:'"+'b'.repeat(40)+"',repository:'owner/repo',baseBranch:'main'};updateMasterControls();");
  return {schema:'SUTRADHAR_REMOTE_BASELINE_SNAPSHOT_V1',read_only:true,agent_id:'agent_alpha',project_id:'project_alpha',
    epoch:2,repository:'owner/repo',base_branch:'main',baseline_sha:baseline,tree_sha:'b'.repeat(40),observed_at_ms:1700000000000,
    remote_snapshot_matches_local:true,baseline_verified:false,upstream_changes_in_baseline_verified:false,
    automatic_admission_allowed:false,automatic_execution_allowed:false};
}
test('renderer remote observation is separate from Central admission consent',async()=>{
  const m=rendererModel(),r=remoteBaselineFixture(m);m.setRemoteBaseline(r);
  await m.fire('masterRemoteBaselineInspect');
  assert.match(m.get('masterRemoteBaselineStatus').textContent,/Snapshot only/);
  assert.equal(m.get('masterDigest').value,'');assert.equal(m.get('masterReviewed').checked,false);
  assert.equal(m.get('masterCommit').disabled,true);
  m.get('masterProject').value='project_other';await m.fire('masterProject','input');
  assert.match(m.get('masterRemoteBaselineStatus').textContent,/No independent remote observation/);
  assert.equal(m.get('masterRemoteBaselineInspect').disabled,true);
});
for(const patch of [
  {automatic_admission_allowed:true},{automatic_execution_allowed:true},{baseline_verified:true},
  {upstream_changes_in_baseline_verified:true},{tree_sha:'d'.repeat(40)},{repository:'other/repo'},
  {base_branch:'other'},{project_id:'project_other'},{remote_snapshot_matches_local:false}
]){
  test('remote renderer denies mismatched '+Object.keys(patch)[0],async()=>{
    const m=rendererModel(),r=remoteBaselineFixture(m);m.setRemoteBaseline({...r,...patch});
    await m.fire('masterRemoteBaselineInspect');
    assert.match(m.get('masterRemoteBaselineStatus').textContent,/unavailable or mismatched/);
    assert.equal(m.get('masterCommit').disabled,true);
  });
}
test('remote renderer ignores delayed report after project selection changed',async()=>{
  const m=rendererModel(),r=remoteBaselineFixture(m);let resolve;
  m.setRemoteBaseline(()=>new Promise(x=>{resolve=x;}));const p=m.fire('masterRemoteBaselineInspect');
  m.get('masterProject').value='project_other';await m.fire('masterProject','input');
  resolve(r);await p;assert.match(m.get('masterRemoteBaselineStatus').textContent,/No independent remote observation/);
});

const admittedScheduleFixture=()=>({schema:'SUTRADHAR_ADMITTED_SCHEDULE_V1',agent_id:'agent_alpha',project_id:'project_alpha',epoch:2,
  observed_at_ms:1700000000000,observed_task_count:2,suggested_count:1,deferred_count:1,observed_candidate_node_count:1,
  truncated:false,recovery_review_count:1,read_only:true,automatic_assignment_allowed:false,automatic_execution_allowed:false,
  automatic_recovery_allowed:false,remote_freshness_verified:false,semantic_discovery_verified:false,task_claimability_verified:false,
  hardware_capacity_verified:false,provider_capacity_verified:false,
  items:[{ticket_id:'ticket_first',status:'READY',version:1,risk:'LOW',dependency_count:0,outstanding_dependencies:0,blockers:[],recovery:[],
    candidate_for_manual_review:{agent_id:'agent_worker',node_id:'node_worker'}},
    {ticket_id:'ticket_second',status:'RECONCILIATION_REQUIRED',version:3,risk:'LOW',dependency_count:0,outstanding_dependencies:0,
      blockers:['TASK_NOT_READY'],recovery:['OWNER_RECONCILIATION_REQUIRED','REMOTE_AND_WORKTREE_OWNER_REVIEW'],candidate_for_manual_review:null}]});
test('admitted scheduling report is visible without changing draft or admission authority',async()=>{
  const m=rendererModel(),r=admittedScheduleFixture();m.setSchedule(r);
  await m.fire('masterScheduleInspect');
  assert.deepEqual(JSON.parse(m.get('masterScheduleReport').value),r);
  assert.match(m.get('masterScheduleStatus').textContent,/1 recovery review/);
  assert.match(m.get('masterScheduleStatus').textContent,/No assignment, claim, execution or retry authorized/);
  assert.equal(m.get('masterCommit').disabled,true);assert.equal(m.get('masterDigest').value,'');
  m.get('masterProject').value='project_other';await m.fire('masterProject','input');
  assert.equal(m.get('masterScheduleReport').value,'');
});
for(const patch of [{automatic_assignment_allowed:true},{automatic_execution_allowed:true},{automatic_recovery_allowed:true},
  {task_claimability_verified:true},{suggested_count:2},{recovery_review_count:0},{truncated:true},{project_id:'other_project'}]){
  test('admitted scheduling renderer rejects '+Object.keys(patch)[0],async()=>{
    const m=rendererModel();m.setSchedule({...admittedScheduleFixture(),...patch});await m.fire('masterScheduleInspect');
    assert.equal(m.get('masterScheduleReport').value,'');assert.match(m.get('masterScheduleStatus').textContent,/blocked/);
  });
}
test('admitted schedule stale async result discarded',async()=>{
  const m=rendererModel();let resolve;
  m.setSchedule(()=>new Promise(x=>{resolve=x;}));const p=m.fire('masterScheduleInspect');
  m.get('masterProject').value='project_other';await m.fire('masterProject','input');
  resolve(admittedScheduleFixture());await p;assert.equal(m.get('masterScheduleReport').value,'');
});
