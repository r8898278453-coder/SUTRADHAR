// Advisory scheduling for durable admitted tickets, not a claim/lease authority.
// Central supplies one bounded ledger observation under its leader lock.
import {safeScope,scopesOverlap,parseContractKeys,contractReservationConflicts} from './rules.ts';
import {assessProjectCapacity} from './worker_capacity.ts';
export const SCHEDULE_LIMIT=100;
const fail=()=>{throw Error('SCHEDULE_LEDGER_INVALID');};
const id=(x:unknown):x is string=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const number=(x:unknown,max=Number.MAX_SAFE_INTEGER):number=>{
  if(typeof x!=='number'||!Number.isSafeInteger(x)||x<0||x>max)return fail() as never;
  return x;
};
const bit=(x:unknown):boolean=>{
  if(x===1||x===true)return true;
  if(x===0||x===false)return false;
  return fail() as never;
};
const order=(a:string,b:string)=>a<b?-1:a>b?1:0;
const states=['DRAFT','WAITING_AUTHORIZATION','READY','CLAIMED','RUNNING','CHECKPOINTED','TEST_FAILED','SUBMITTED_FOR_REVIEW','INTEGRATING','RECONCILIATION_REQUIRED'];
export type ScheduleInput={projectId:string;rows:any[];reservations:any[];declarations:Map<string,string[]|null>;
  capacity:ReturnType<typeof assessProjectCapacity>;leadershipNodes:string[];busyNodes:string[];nodeEvidenceTruncated:boolean};
export function buildAdmittedSchedule(input:ScheduleInput){
  const {rows,reservations,declarations,capacity,leadershipNodes,busyNodes}=input;
  if(!id(input.projectId)||!Array.isArray(rows)||rows.length>SCHEDULE_LIMIT+1||
     !Array.isArray(reservations)||reservations.length>3001||
     !(declarations instanceof Map)||!Array.isArray(leadershipNodes)||leadershipNodes.length<1||
     leadershipNodes.length>3||!leadershipNodes.every(id)||!Array.isArray(busyNodes)||busyNodes.length>100||
     !busyNodes.every(id)||typeof input.nodeEvidenceTruncated!=='boolean')fail();
  const blockedNodes=new Set([...leadershipNodes,...busyNodes].map(x=>x.toLowerCase()));
  const capped=rows.length>SCHEDULE_LIMIT||reservations.length>3000||capacity.truncated||input.nodeEvidenceTruncated;
  const contract=(ticket:string)=>{
    if(!declarations.has(ticket))return fail() as never;
    const keys=declarations.get(ticket);
    if(keys===null)return null;
    try{const parsed=parseContractKeys(keys);if(JSON.stringify(parsed)!==JSON.stringify(keys))fail();return parsed;}
    catch{return fail() as never;}
  };
  const reserved=reservations.slice(0,3000).map(x=>{
    if(!x||!id(x.ticket_id)||!safeScope(x.scope))return fail() as never;
    return {ticket_id:x.ticket_id,scope:x.scope as string,keys:contract(x.ticket_id)};
  });
  const seen=new Set<string>();
  const selected=rows.slice(0,SCHEDULE_LIMIT).map(row=>{
    if(!row||!id(row.ticket_id)||seen.has(row.ticket_id.toLowerCase())||row.project_id!==input.projectId||
       !states.includes(row.status)||!['LOW','MEDIUM','HIGH','CORE'].includes(row.risk)||
       typeof row.baseline_sha!=='string'||row.baseline_sha.length!==40||!/^[a-f0-9]{40}$/.test(row.baseline_sha)||
       (row.worker_agent_id!==null&&!id(row.worker_agent_id)))return fail() as never;
    seen.add(row.ticket_id.toLowerCase());
    const version=number(row.version);if(version<1)fail();
    let scopes:any;try{scopes=typeof row.scopes_json==='string'?JSON.parse(row.scopes_json):row.scopes_json;}catch{fail();}
    if(!Array.isArray(scopes)||!scopes.length||scopes.length>30||!scopes.every(safeScope)||
       scopes.some((s:string,i:number)=>scopes.some((t:string,j:number)=>j>i&&scopesOverlap(s,t))))fail();
    const dependencyCount=number(row.dependency_count,30),outstanding=number(row.outstanding_dependencies,30);
    if(outstanding>dependencyCount)fail();
    const live=bit(row.live_lease),unrevoked=bit(row.unrevoked_lease),git=bit(row.has_git_job),
      candidate=bit(row.has_candidate),qa=bit(row.has_qa_evidence),provider=bit(row.open_provider_attempt);
    if(live&&!unrevoked)fail();
    const keys=contract(row.ticket_id),blockers:string[]=[],recovery:string[]=[];
    if(capped)blockers.push('OBSERVATION_TRUNCATED');
    if(row.assignment_held!==undefined&&bit(row.assignment_held))blockers.push('OWNER_ASSIGNMENT_HELD');
    if(row.status!=='READY')blockers.push('TASK_NOT_READY');
    if(outstanding)blockers.push('DEPENDENCY_NOT_DONE');
    // DONE does not prove the immutable baseline contains the upstream change.
    if(dependencyCount)blockers.push('UPSTREAM_BASELINE_REVIEW_REQUIRED');
    if(keys===null)blockers.push('LEGACY_CONTRACT_DECLARATION_UNKNOWN');
    if(unrevoked)blockers.push('UNREVOKED_TASK_LEASE');
    if(row.worker_agent_id!==null)blockers.push('EXISTING_WORKER_BINDING');
    if(provider)blockers.push('PROVIDER_ATTEMPT_RECONCILIATION_REQUIRED');
    if(git)blockers.push('GIT_PUBLICATION_REVIEW_REQUIRED');
    if(candidate||qa)blockers.push('CANDIDATE_QA_REVIEW_REQUIRED');
    if(reserved.some(r=>scopes.some((s:string)=>scopesOverlap(s,r.scope))))blockers.push('REPOSITORY_SCOPE_RESERVED');
    if(reserved.some(r=>contractReservationConflicts(keys,r.keys)))blockers.push('REPOSITORY_CONTRACT_RESERVED');
    if(row.status==='RECONCILIATION_REQUIRED'){
      recovery.push('OWNER_RECONCILIATION_REQUIRED');
      if(unrevoked)recovery.push('PREVIOUS_LEASE_NOT_REVOKED');
      if(provider)recovery.push('PROVIDER_SESSION_REVIEW');
      if(git)recovery.push('SEPARATE_GIT_RECOVERY');
      if(candidate||qa)recovery.push('INDEPENDENT_QA_RECOVERY');
      if(!unrevoked&&!provider&&!git&&!candidate&&!qa)recovery.push('REMOTE_AND_WORKTREE_OWNER_REVIEW');
    }else if(row.status==='TEST_FAILED')recovery.push('EXISTING_WORKER_FAILURE_REVIEW');
    else if(['CLAIMED','RUNNING','CHECKPOINTED'].includes(row.status)&&!live)recovery.push('EXPIRED_OR_MISSING_LEASE_REVIEW');
    return {ticket_id:row.ticket_id,version,status:row.status,risk:row.risk,dependency_count:dependencyCount,
      outstanding_dependencies:outstanding,blockers,recovery,scopes:scopes as string[],keys};
  });
  const pool=capacity.workers.filter(w=>w.candidate_for_manual_review&&!blockedNodes.has(w.node_id.toLowerCase()))
    .sort((a,b)=>order(a.agent_id,b.agent_id));
  const nodes=new Set<string>(),scheduled:typeof selected=[];
  const items=selected.map(t=>{
    let candidate:null|{agent_id:string;node_id:string}=null;
    if(!t.blockers.length){
      if(scheduled.some(s=>s.scopes.some(p=>t.scopes.some(q=>scopesOverlap(p,q)))))t.blockers.push('SCHEDULE_WAVE_SCOPE_CONFLICT');
      if(scheduled.some(s=>contractReservationConflicts(s.keys,t.keys)))t.blockers.push('SCHEDULE_WAVE_CONTRACT_CONFLICT');
      if(!t.blockers.length){
        const w=pool.find(w=>!nodes.has(w.node_id.toLowerCase()));
        if(w){nodes.add(w.node_id.toLowerCase());scheduled.push(t);candidate={agent_id:w.agent_id,node_id:w.node_id};}
        else t.blockers.push('NO_UNUSED_OBSERVED_PC');
      }
    }
    return {ticket_id:t.ticket_id,version:t.version,status:t.status,risk:t.risk,dependency_count:t.dependency_count,
      outstanding_dependencies:t.outstanding_dependencies,blockers:t.blockers,recovery:t.recovery,candidate_for_manual_review:candidate};
  });
  return {items,observed_task_count:items.length,suggested_count:scheduled.length,deferred_count:items.length-scheduled.length,
    observed_candidate_node_count:new Set(pool.map(w=>w.node_id.toLowerCase())).size,truncated:capped,
    recovery_review_count:items.filter(t=>t.recovery.length).length,
    read_only:true,automatic_assignment_allowed:false,automatic_execution_allowed:false,automatic_recovery_allowed:false,
    remote_freshness_verified:false,semantic_discovery_verified:false,task_claimability_verified:false,
    hardware_capacity_verified:false,provider_capacity_verified:false};
}
