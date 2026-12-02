'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {compileRequirements,selectRequirementsManifest}=require('../apps/desktop/master-requirements.cjs');
const {decodePlanningJson}=require('../apps/desktop/planning-json.cjs');
const {runRequirements}=require('../scripts/ops/master-requirements.cjs');
const {reviewBulkManifest,selectBulkDraft,readBulkManifest}=require('../apps/desktop/master-bulk-desktop.cjs');
const baseline='a'.repeat(40),clone=x=>JSON.parse(JSON.stringify(x)),raw=x=>Buffer.from(JSON.stringify(x));
const unit=(i,patch={})=>({unit_id:'unit_'+i,title:'Work unit '+i,description:'Private synthetic implementation '+i,
  risk:'LOW',write_scopes:['src/unit_'+i+'.ts'],criterion_ids:['accept'],depends_on_units:[],
  external_ticket_ids:[],contract_keys:[],...patch});
const req=(i,units,patch={})=>({requirement_id:'req_'+i,title:'Private requirement '+i,
  criteria:[{criterion_id:'accept',text:'Check exact expected behavior '+i}],depends_on_requirements:[],units,...patch});
const input=(requirements=[req(1,[unit(1),unit(2)])])=>({schema:'SUTRADHAR_REQUIREMENTS_V1',plan_namespace:'release_alpha',
  baseline_sha:baseline,requirements});
const obs={project_id:'project_alpha',repository:'owner/repo',base_branch:'main',tracking_ref:'refs/remotes/origin/main',
  baseline_sha:baseline,tree_sha:'b'.repeat(40),local_tracking_ref_verified:true,remote_freshness_verified:false,
  baseline_verified:false,automatic_execution_allowed:false};
const gen=n=>input([req(1,Array.from({length:n},(_,i)=>unit(i+1)))]);
for(const n of [2,3,9,10,11,19,20,21,49,50,51,75,80,81,99,100]){
  test('compiler expands '+n+' explicit units without inventing tasks',()=>{
    const x=gen(n),before=JSON.stringify(x),c=compileRequirements(x),r=c.review;
    assert.equal(r.task_count,n);assert.equal(r.requirement_count,1);assert.equal(r.criterion_count,1);
    assert.equal(r.declared_criterion_coverage_complete,true);assert.equal(r.review_group_count,Math.ceil(n/10));
    assert.equal(new Set(c.manifest.tasks.map(t=>t.ticket_id)).size,n);
    assert.equal(new Set(c.manifest.tasks.map(t=>t.branch_name)).size,n);
    for(const trace of r.trace){
      const t=c.manifest.tasks.find(t=>t.ticket_id===trace.ticket_id),u=x.requirements[0].units.find(u=>u.unit_id===trace.unit_id);
      assert.equal(t.title,u.title);assert.equal(t.description,u.description);assert.deepEqual(t.write_scopes,u.write_scopes);
      assert.deepEqual(t.acceptance_criteria,['Check exact expected behavior 1']);
      assert.equal(t.branch_name,'ai/'+t.ticket_id);assert.equal(t.baseline_sha,baseline);
    }
    assert.equal(r.automatic_admission_allowed,false);assert.equal(r.automatic_execution_allowed,false);
    assert.equal(r.requirement_semantics_verified,false);assert.equal(r.criteria_quality_verified,false);
    assert.equal(r.provider_sent,false);assert.equal(r.source_scope_verified,false);
    assert.equal(JSON.stringify(r).includes('Private synthetic'),false);
    assert.equal(JSON.stringify(r).includes('Check exact expected'),false);assert.equal(JSON.stringify(x),before);
    assert.deepEqual(selectRequirementsManifest(x,r.review_sha256),c.manifest);
  });
}
test('criterion coverage across units preserves distinct texts and multiple links',()=>{
  const x=input([req(1,[unit(1,{criterion_ids:['a','b']}),unit(2,{criterion_ids:['b','c']})],
    {criteria:[{criterion_id:'a',text:'A test'},{criterion_id:'b',text:'B test'},{criterion_id:'c',text:'C test'}]})]);
  const c=compileRequirements(x);assert.equal(c.review.criterion_count,3);
  const trace=c.review.trace[0],t=c.manifest.tasks.find(t=>t.ticket_id===trace.ticket_id);
  assert.deepEqual(t.acceptance_criteria,['A test','B test']);
});
test('requirement prerequisite expands all units and deduplicates explicit unit dependency',()=>{
  const x=input([req(1,[unit(1),unit(2)]),req(2,[unit(3,{depends_on_units:['req_1/unit_1'],external_ticket_ids:['ticket_existing']})],
    {depends_on_requirements:['req_1']})]);
  const c=compileRequirements(x),trace=c.review.trace.find(t=>t.unit_id==='unit_3');
  assert.deepEqual(trace.internal_dependency_units,['req_1/unit_1','req_1/unit_2']);
  const t=c.manifest.tasks.find(t=>t.ticket_id===trace.ticket_id);
  assert.equal(t.dependencies.length,3);assert.ok(t.dependencies.includes('ticket_existing'));
  assert.equal(c.review.declared_dependency_waves.length,2);
  assert.equal(c.review.review_groups.find(g=>g.ticket_ids.includes(t.ticket_id)).requires_upstream_baseline_review,true);
});
test('stable IDs and canonical review across requirement, unit and criterion ordering',()=>{
  const x=input([req(1,[unit(1),unit(2)],{criteria:[{criterion_id:'accept',text:'Behavior'},{criterion_id:'other',text:'Other behavior'}],
    units:[unit(1,{criterion_ids:['accept','other']}),unit(2)]}),req(2,[unit(3)])]);
  const a=compileRequirements(x),y=clone(x);y.requirements.reverse();y.requirements[1].units.reverse();y.requirements[1].criteria.reverse();
  const b=compileRequirements(y);assert.deepEqual(a,b);
  y.requirements[1].units[0].description='Changed';const c=compileRequirements(y);
  assert.deepEqual(c.manifest.tasks.map(t=>t.ticket_id),a.manifest.tasks.map(t=>t.ticket_id));
  assert.notEqual(c.review.review_sha256,a.review.review_sha256);
  assert.throws(()=>selectRequirementsManifest(y,a.review.review_sha256),/REVIEW_CHANGED/);
});
test('namespace changes identity; baseline changes review but not identity',()=>{
  const x=input(),a=compileRequirements(x),b=compileRequirements({...x,plan_namespace:'release_beta'}),
    c=compileRequirements({...x,baseline_sha:'d'.repeat(40)});
  assert.notDeepEqual(a.manifest.tasks.map(t=>t.ticket_id),b.manifest.tasks.map(t=>t.ticket_id));
  assert.deepEqual(a.manifest.tasks.map(t=>t.ticket_id),c.manifest.tasks.map(t=>t.ticket_id));
  assert.notEqual(a.review.review_sha256,c.review.review_sha256);
});
for(const [label,mutate,pattern] of [
  ['schema',x=>x.schema='other',/INPUT_INVALID/],
  ['extra envelope',x=>x.admit=true,/INPUT_INVALID/],
  ['short namespace',x=>x.plan_namespace='a',/INPUT_INVALID/],
  ['uppercase namespace',x=>x.plan_namespace='UPPER',/INPUT_INVALID/],
  ['baseline',x=>x.baseline_sha='a'.repeat(39),/INPUT_INVALID/],
  ['zero requirements',x=>x.requirements=[],/INPUT_INVALID/],
  ['duplicate requirement',x=>x.requirements.push(clone(x.requirements[0])),/REQUIREMENT_INVALID/],
  ['requirement alias',x=>x.requirements[0].requirement_id='REQ_1',/REQUIREMENT_INVALID/],
  ['empty requirement title',x=>x.requirements[0].title=' ',/REQUIREMENT_INVALID/],
  ['extra requirement field',x=>x.requirements[0].dispatch=true,/REQUIREMENT_INVALID/],
  ['duplicate criterion ID',x=>x.requirements[0].criteria.push({criterion_id:'accept',text:'Other'}),/REQUIREMENT_INVALID/],
  ['duplicate criterion text',x=>x.requirements[0].criteria.push({criterion_id:'new',text:'Check exact expected behavior 1 '}),/REQUIREMENT_INVALID/],
  ['uncovered criterion',x=>x.requirements[0].criteria.push({criterion_id:'new',text:'Other'}),/CRITERION_UNCOVERED/],
  ['unknown criterion',x=>x.requirements[0].units[0].criterion_ids=['missing'],/UNIT_INVALID/],
  ['empty criterion links',x=>x.requirements[0].units[0].criterion_ids=[],/UNIT_INVALID/],
  ['duplicate criterion link',x=>x.requirements[0].units[0].criterion_ids=['accept','accept'],/UNIT_INVALID/],
  ['duplicate unit',x=>x.requirements[0].units[1].unit_id='unit_1',/DUPLICATE_UNIT/],
  ['unit alias',x=>x.requirements[0].units[1].unit_id='UNIT_2',/UNIT_INVALID/],
  ['unit extra',x=>x.requirements[0].units[0].branch_name='main',/UNIT_INVALID/],
  ['bad risk',x=>x.requirements[0].units[0].risk='SAFE',/UNIT_INVALID/],
  ['unsafe scope',x=>x.requirements[0].units[0].write_scopes=['../outside'],/DRAFT_INVALID/],
  ['duplicate scope',x=>x.requirements[0].units[0].write_scopes=['src/a','SRC/A'],/DUPLICATE_OR_ALIAS/],
  ['bad contract',x=>x.requirements[0].units[0].contract_keys=['unsupported'],/DRAFT_INVALID/],
  ['overlapping contract',x=>x.requirements[0].units[0].contract_keys=['api:shared','api:shared.child'],/DRAFT_INVALID/],
  ['unknown unit',x=>x.requirements[0].units[0].depends_on_units=['req_1/missing'],/DEPENDENCY_INVALID/],
  ['self unit',x=>x.requirements[0].units[0].depends_on_units=['req_1/unit_1'],/DEPENDENCY_INVALID/],
  ['unit cycle',x=>{x.requirements[0].units[0].depends_on_units=['req_1/unit_2'];x.requirements[0].units[1].depends_on_units=['req_1/unit_1'];},/DEPENDENCY_CYCLE/],
  ['unknown requirement prerequisite',x=>x.requirements[0].depends_on_requirements=['missing'],/DEPENDENCY_INVALID/],
  ['self requirement',x=>x.requirements[0].depends_on_requirements=['req_1'],/DEPENDENCY_INVALID/],
  ['external alias',x=>x.requirements[0].units[0].external_ticket_ids=[compileRequirements(x).manifest.tasks[0].ticket_id.toUpperCase()],/EXTERNAL_ALIAS/],
  ['external duplicate',x=>x.requirements[0].units[0].external_ticket_ids=['ticket_other','TICKET_OTHER'],/UNIT_INVALID/],
  ['only one unit',x=>x.requirements[0].units.pop(),/TASK_LIMIT/]
]){
  test('compiler rejects '+label,()=>{const x=input();mutate(x);assert.throws(()=>compileRequirements(x),pattern);});
}
test('compiler refuses more than 100 units',()=>assert.throws(()=>compileRequirements(input([req(1,Array.from({length:100},(_,i)=>unit(i))),req(2,[unit(101)])])),/TASK_LIMIT/));
test('expanded dependencies over 30 refused without truncation',()=>assert.throws(()=>compileRequirements(input([
  req(1,Array.from({length:31},(_,i)=>unit(i))),req(2,[unit(99)],{depends_on_requirements:['req_1']})])),/EXPANDED_DEPENDENCY_LIMIT/));
test('cross-requirement cycle rejected',()=>assert.throws(()=>compileRequirements(input([
  req(1,[unit(1)],{depends_on_requirements:['req_2']}),req(2,[unit(2)],{depends_on_requirements:['req_1']})])),/DEPENDENCY_CYCLE/));
test('unresolved conflict preserved; protected risks isolated; no automatic admission',()=>{
  const c=compileRequirements(input([req(1,[unit(1,{write_scopes:['src/shared']}),unit(2,{write_scopes:['src/shared/a.ts']}),unit(3,{risk:'HIGH'})])]));
  assert.equal(c.review.unresolved_declared_conflict_count,1);
  assert.ok(c.review.review_groups.some(g=>g.isolated_review));assert.equal(c.review.automatic_admission_allowed,false);
});
for(const [label,bytes,pattern] of [
  ['empty',Buffer.alloc(0),/SIZE/],['oversize',Buffer.alloc(524289),/SIZE/],
  ['malformed utf8',Buffer.from([0xc3,0x28]),/ENCODING/],['malformed syntax',Buffer.from('{'),/SYNTAX/],
  ['same key',Buffer.from('{"schema":"x","schema":"y"}'),/DUPLICATE_KEY/],
  ['escaped key alias',Buffer.from('{"schema":"x","\\u0073chema":"y"}'),/DUPLICATE_KEY/],
  ['nested duplicate',Buffer.from('{"a":[{"x":1,"x":2}]}'),/DUPLICATE_KEY/],
  ['proto duplicate',Buffer.from('{"__proto__":1,"__proto__":2}'),/DUPLICATE_KEY/],
  ['depth',Buffer.from('['.repeat(33)+'0'+']'.repeat(33)),/DEPTH_LIMIT/]
])test('strict JSON rejects '+label,()=>assert.throws(()=>decodePlanningJson(bytes),pattern));
test('strict decoder allows separate objects and quoted colon/brackets',()=>{
  assert.deepEqual(decodePlanningJson(Buffer.from('{"a":[{"x":"\\" : {}"},{"x":"[ ]"}]}')),{a:[{x:'" : {}'},{x:'[ ]'}]});
});
for(const d of ['','f'.repeat(63),'F'.repeat(64),'f'.repeat(65),'f'.repeat(63)+'\n'])
  test('manifest emission rejects malformed digest '+d.length,()=>assert.throws(()=>selectRequirementsManifest(input(),d),/DIGEST_INVALID/));
test('actual CLI emits compatible compact manifest only after exact digest review',()=>{
  const cli=path.resolve(__dirname,'../scripts/ops/master-requirements.cjs'),data=raw(gen(50));
  const first=spawnSync(process.execPath,[cli],{input:data,encoding:'utf8',maxBuffer:4*1024*1024});
  assert.equal(first.status,0,first.stderr);const review=JSON.parse(first.stdout);
  const result=spawnSync(process.execPath,[cli,'--emit-manifest',review.review_sha256],{input:data,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),compileRequirements(gen(50)).manifest);
  assert.equal(Buffer.byteLength(result.stdout)<=524288,true);
  const invalid=spawnSync(process.execPath,[cli,'--emit-manifest','0'.repeat(64)],{input:data,encoding:'utf8'});
  assert.equal(invalid.status,1);assert.equal(invalid.stdout,'');assert.match(invalid.stderr,/REVIEW_CHANGED/);
});
test('native requirements review imports exact eligible local group; changed original refuses',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sut-req-'));
  try{
    const file=path.join(dir,'requirements.json'),x=gen(50);fs.writeFileSync(file,raw(x));
    const bytes=readBulkManifest(file),r=reviewBulkManifest(bytes,obs,obs);
    assert.equal(r.input_schema,'SUTRADHAR_REQUIREMENTS_V1');assert.equal(r.task_count,50);
    assert.equal(r.requirements_review.trace.length,50);assert.equal(r.requirements_review.declared_criterion_coverage_complete,true);
    const group=r.review_groups[0],s=selectBulkDraft(bytes,obs,obs,r.file_sha256,r.manifest_sha256,group.group_id);
    assert.equal(s.requirements_review_sha256,r.requirements_review.review_sha256);
    assert.deepEqual(s.tasks.map(t=>t.ticket_id),group.ticket_ids);
    assert.equal(s.central_admission_performed,false);assert.equal(s.requires_fresh_central_preview,true);
    assert.deepEqual(fs.readFileSync(file),bytes);
    x.requirements[0].title='Changed requirement title';const changed=raw(x);
    assert.equal(reviewBulkManifest(changed,obs,obs).manifest_sha256,r.manifest_sha256);
    assert.throws(()=>selectBulkDraft(changed,obs,obs,r.file_sha256,r.manifest_sha256,group.group_id),/FILE_OR_MANIFEST_CHANGED/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('native requirements baseline mismatch denied',()=>{
  assert.throws(()=>reviewBulkManifest(raw({...input(),baseline_sha:'c'.repeat(40)}),obs,obs),/LOCAL_BASELINE_CHANGED/);
});
test('packaged compiler and strict decoder included in flat ASAR allowlist',()=>{
  const p=require('../apps/desktop/package.json');
  for(const f of ['master-requirements.cjs','planning-json.cjs'])assert.ok(p.build.files.includes(f));
});
