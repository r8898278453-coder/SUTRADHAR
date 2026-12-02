'use strict';
// Deterministic expansion of explicit, human-authored work units. No source
// inference, provider request, task admission, lease or Git operation.
const crypto=require('node:crypto');
const {analyzeBulkPlanningDraft}=require('./worker-claim.cjs');
const MAX_BYTES=524288,MAX_TASKS=100;
const SCHEMA='SUTRADHAR_REQUIREMENTS_V1';
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
const fail=code=>{throw Error(code);};
const order=(a,b)=>a<b?-1:a>b?1:0;
const key=x=>typeof x==='string'&&x.length>=1&&x.length<=40&&/^[a-z0-9][a-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const id=x=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const sha=x=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const text=(x,max)=>typeof x==='string'&&x.length<=max&&!!x.trim()&&!/[\uD800-\uDFFF\u0000]/u.test(x);
const shape=(x,fields)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===fields;
const distinct=(xs,fn=x=>x)=>new Set(xs.map(fn)).size===xs.length;
const list=(x,min,max,fn)=>Array.isArray(x)&&x.length>=min&&x.length<=max&&x.every(fn);
const unitRef=x=>typeof x==='string'&&x.split('/').length===2&&x.split('/').every(key);
const byteLength=x=>Buffer.byteLength(JSON.stringify(x),'utf8');
function compileRequirements(input){
  if(!shape(input,'baseline_sha|plan_namespace|requirements|schema')||input.schema!==SCHEMA||
     typeof input.plan_namespace!=='string'||input.plan_namespace.length<3||input.plan_namespace.length>32||
     !key(input.plan_namespace)||!sha(input.baseline_sha)||
     !list(input.requirements,1,MAX_TASKS,x=>!!x)||byteLength(input)>MAX_BYTES)
    fail('REQUIREMENTS_INPUT_INVALID');
  const requirements=new Map(),units=new Map(),canonical=[];
  for(const req of input.requirements){
    if(!shape(req,'criteria|depends_on_requirements|requirement_id|title|units')||!key(req.requirement_id)||
       requirements.has(req.requirement_id)||!text(req.title,220)||
       !list(req.criteria,1,30,c=>shape(c,'criterion_id|text')&&key(c.criterion_id)&&text(c.text,500))||
       !distinct(req.criteria,c=>c.criterion_id)||!distinct(req.criteria,c=>c.text.trim())||
       !list(req.depends_on_requirements,0,30,key)||!distinct(req.depends_on_requirements)||
       !list(req.units,1,MAX_TASKS,u=>!!u))
      fail('REQUIREMENTS_REQUIREMENT_INVALID');
    const criteria=new Map(req.criteria.map(c=>[c.criterion_id,c.text]));
    const covered=new Set(),reqUnits=[];
    for(const u of req.units){
      if(!shape(u,'contract_keys|criterion_ids|depends_on_units|description|external_ticket_ids|risk|title|unit_id|write_scopes')||
         !key(u.unit_id)||!text(u.title,220)||!text(u.description,10000)||
         !['LOW','MEDIUM','HIGH','CORE'].includes(u.risk)||
         !list(u.write_scopes,1,30,x=>text(x,450))||
         !list(u.criterion_ids,1,30,key)||!distinct(u.criterion_ids)||u.criterion_ids.some(c=>!criteria.has(c))||
         !list(u.depends_on_units,0,30,unitRef)||!distinct(u.depends_on_units)||
         !list(u.external_ticket_ids,0,30,id)||!distinct(u.external_ticket_ids,x=>x.toLowerCase())||
         !list(u.contract_keys,0,12,x=>text(x,96)))
        fail('REQUIREMENTS_UNIT_INVALID');
      const ref=req.requirement_id+'/'+u.unit_id;
      if(units.has(ref))fail('REQUIREMENTS_DUPLICATE_UNIT');
      if(units.size>=MAX_TASKS)fail('REQUIREMENTS_TASK_LIMIT');
      const ticket_id='ticket_'+input.plan_namespace+'_'+hash([input.plan_namespace,ref]).slice(0,32);
      const normalized={unit_id:u.unit_id,title:u.title,description:u.description,risk:u.risk,
        write_scopes:[...u.write_scopes],criterion_ids:[...u.criterion_ids],
        depends_on_units:[...u.depends_on_units].sort(order),external_ticket_ids:[...u.external_ticket_ids].sort(order),
        contract_keys:[...u.contract_keys]};
      for(const c of u.criterion_ids)covered.add(c);
      units.set(ref,{ref,reqId:req.requirement_id,unit:normalized,criteria,ticket_id});
      reqUnits.push(normalized);
    }
    if(covered.size!==criteria.size)fail('REQUIREMENTS_CRITERION_UNCOVERED');
    const normalized={requirement_id:req.requirement_id,title:req.title,
      criteria:[...req.criteria].sort((a,b)=>order(a.criterion_id,b.criterion_id)).map(c=>({criterion_id:c.criterion_id,text:c.text})),
      depends_on_requirements:[...req.depends_on_requirements].sort(order),
      units:reqUnits.sort((a,b)=>order(a.unit_id,b.unit_id))};
    requirements.set(req.requirement_id,normalized);canonical.push(normalized);
  }
  if(units.size<2)fail('REQUIREMENTS_TASK_LIMIT');
  const ticketAliases=new Set([...units.values()].map(u=>u.ticket_id.toLowerCase()));
  if(ticketAliases.size!==units.size)fail('REQUIREMENTS_GENERATED_ID_COLLISION');
  const trace=[],tasks=[];
  for(const u of [...units.values()].sort((a,b)=>order(a.ref,b.ref))){
    const requirement=requirements.get(u.reqId),dependencyRefs=new Set(u.unit.depends_on_units);
    for(const prereq of requirement.depends_on_requirements){
      const dep=requirements.get(prereq);
      if(!dep||prereq===u.reqId)fail('REQUIREMENTS_DEPENDENCY_INVALID');
      for(const prior of dep.units)dependencyRefs.add(prereq+'/'+prior.unit_id);
    }
    if([...dependencyRefs].some(ref=>ref===u.ref||!units.has(ref)))fail('REQUIREMENTS_DEPENDENCY_INVALID');
    if(u.unit.external_ticket_ids.some(x=>ticketAliases.has(x.toLowerCase())))fail('REQUIREMENTS_EXTERNAL_ALIAS');
    const dependencies=[...new Set([...dependencyRefs].map(ref=>units.get(ref).ticket_id)
      .concat(u.unit.external_ticket_ids))].sort(order);
    if(dependencies.length>30)fail('REQUIREMENTS_EXPANDED_DEPENDENCY_LIMIT');
    tasks.push({ticket_id:u.ticket_id,baseline_sha:input.baseline_sha,branch_name:'ai/'+u.ticket_id,
      title:u.unit.title,description:u.unit.description,risk:u.unit.risk,write_scopes:u.unit.write_scopes,
      acceptance_criteria:u.unit.criterion_ids.map(c=>u.criteria.get(c)),dependencies,contract_keys:u.unit.contract_keys});
    trace.push({requirement_id:u.reqId,unit_id:u.unit.unit_id,ticket_id:u.ticket_id,
      criterion_ids:[...u.unit.criterion_ids],internal_dependency_units:[...dependencyRefs].sort(order),
      external_ticket_ids:[...u.unit.external_ticket_ids]});
  }
  tasks.sort((a,b)=>order(a.ticket_id,b.ticket_id));
  const manifest={schema:'SUTRADHAR_BULK_DECLARATIONS_V1',tasks};
  if(byteLength(manifest)+1>MAX_BYTES)fail('REQUIREMENTS_MANIFEST_SIZE');
  // The established planner validates exact task shape, path safety, branch,
  // aliases, shared contracts and the complete declared DAG including cycles.
  const bulk=analyzeBulkPlanningDraft(tasks);
  canonical.sort((a,b)=>order(a.requirement_id,b.requirement_id));
  const input_sha256=hash({schema:SCHEMA,plan_namespace:input.plan_namespace,
    baseline_sha:input.baseline_sha,requirements:canonical});
  const review={schema:'SUTRADHAR_REQUIREMENTS_REVIEW_V1',input_sha256,
    manifest_sha256:bulk.manifest_sha256,plan_namespace:input.plan_namespace,baseline_sha:input.baseline_sha,
    requirement_count:requirements.size,task_count:tasks.length,
    criterion_count:canonical.reduce((n,r)=>n+r.criteria.length,0),
    declared_criterion_coverage_complete:true,trace,review_group_count:bulk.review_group_count,
    declared_dependency_waves:bulk.declared_dependency_waves,review_groups:bulk.review_groups,
    unresolved_declared_conflict_count:bulk.unresolved_declared_conflict_count,
    cross_group_conflicts:bulk.cross_group_conflicts,
    requirement_semantics_verified:false,criteria_quality_verified:false,source_scope_verified:false,
    remote_freshness_verified:false,semantic_discovery_verified:false,worker_availability_verified:false,
    secret_scan_verified:false,provider_sent:false,automatic_admission_allowed:false,automatic_execution_allowed:false};
  return {manifest,bulk,review:{...review,review_sha256:hash(review)}};
}
function selectRequirementsManifest(input,expectedDigest){
  if(typeof expectedDigest!=='string'||expectedDigest.length!==64||!/^[a-f0-9]{64}$/.test(expectedDigest))
    fail('REQUIREMENTS_REVIEW_DIGEST_INVALID');
  const result=compileRequirements(input);
  if(result.review.review_sha256!==expectedDigest)fail('REQUIREMENTS_REVIEW_CHANGED');
  return result.manifest;
}
module.exports={compileRequirements,selectRequirementsManifest,MAX_REQUIREMENTS_BYTES:MAX_BYTES};
