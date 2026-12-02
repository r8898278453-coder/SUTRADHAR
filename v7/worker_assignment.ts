// Durable Owner authorization for one exact worker claim. Not a lease,
// remote baseline proof, dispatch command or execution authority.
const exactId=(x:unknown):x is string=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const positive=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
const sha=(x:unknown):x is string=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const invalid=()=>{throw Error('ASSIGNMENT_LEDGER_INVALID');};
export const ASSIGNMENT_TTL_MS=300000;
export type AssignmentIntent={
  assignment_id:string;ticket_id:string;project_id:string;agent_id:string;node_id:string;
  epoch:number;ticket_version:number;baseline_sha:string;
};
export type AssignmentRecord=AssignmentIntent&{
  schema:'SUTRADHAR_OWNER_ASSIGNMENT_V1';issued_at_ms:number;expires_at_ms:number;
  state:'AUTHORIZED'|'CANCELLED'|'CONSUMED';
};
const intentKeys='agent_id|assignment_id|baseline_sha|epoch|node_id|project_id|ticket_id|ticket_version';
function exactKeys(x:any,keys:string){
  return x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys;
}
function validIntent(x:any):boolean{
  return ['assignment_id','ticket_id','project_id','agent_id','node_id'].every(k=>exactId(x[k]))&&
    /^assignment_[a-f0-9]{32}$/.test(x.assignment_id)&&x.assignment_id.length===43&&
    positive(x.epoch)&&positive(x.ticket_version)&&sha(x.baseline_sha);
}
export function parseAssignmentIntent(x:unknown):AssignmentIntent{
  if(!exactKeys(x,intentKeys)||!validIntent(x))return invalid() as never;
  return x as AssignmentIntent;
}
export function validateAssignmentRecord(x:unknown):AssignmentRecord{
  const v=x as AssignmentRecord;
  if(!exactKeys(v,[...intentKeys.split('|'),'schema','issued_at_ms','expires_at_ms','state'].sort().join('|'))||
     !validIntent(v)||v.schema!=='SUTRADHAR_OWNER_ASSIGNMENT_V1'||!positive(v.issued_at_ms)||
     !positive(v.expires_at_ms)||v.expires_at_ms-v.issued_at_ms!==ASSIGNMENT_TTL_MS||
     !['AUTHORIZED','CANCELLED','CONSUMED'].includes(v.state))return invalid() as never;
  return v;
}
export function authorizeAssignment(intent:AssignmentIntent,now:number):AssignmentRecord{
  return validateAssignmentRecord({...parseAssignmentIntent(intent),schema:'SUTRADHAR_OWNER_ASSIGNMENT_V1',
    issued_at_ms:now,expires_at_ms:now+ASSIGNMENT_TTL_MS,state:'AUTHORIZED'});
}
export function assignmentClaimBlocker(record:AssignmentRecord|null,actual:{
  ticket_id:string;project_id:string;agent_id:string;node_id:string;epoch:number;ticket_version:number;baseline_sha:string;now_ms:number;
}):string|null{
  if(!record)return null;
  const r=validateAssignmentRecord(record);
  if(r.state!=='AUTHORIZED')return null;
  if(!positive(actual.now_ms)||actual.now_ms<r.issued_at_ms||actual.now_ms>=r.expires_at_ms)
    return 'ASSIGNMENT_EXPIRED_OWNER_REVIEW_REQUIRED';
  if(r.epoch!==actual.epoch||r.ticket_version!==actual.ticket_version||r.baseline_sha!==actual.baseline_sha||
     r.project_id!==actual.project_id||r.ticket_id!==actual.ticket_id)
    return 'ASSIGNMENT_STALE_OWNER_REVIEW_REQUIRED';
  if(r.agent_id!==actual.agent_id||r.node_id!==actual.node_id)
    return 'ASSIGNMENT_BOUND_TO_OTHER_WORKER';
  return null;
}
export function transitionAssignment(record:AssignmentRecord,expectedId:string,state:'CANCELLED'|'CONSUMED'):AssignmentRecord{
  const r=validateAssignmentRecord(record);
  if(r.state!=='AUTHORIZED'||r.assignment_id!==expectedId||!['CANCELLED','CONSUMED'].includes(state))
    return invalid() as never;
  return validateAssignmentRecord({...r,state});
}
