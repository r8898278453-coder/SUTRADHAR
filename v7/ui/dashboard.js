let key='',timer=null;
let ownerSessionVersion=0,ownerRecoveryVersion=0,ownerRefreshVersion=0;
function requireLiveOwnerSession(version,originalKey,refreshVersion=null){
  if(!originalKey||key!==originalKey||ownerSessionVersion!==version||
      (refreshVersion!==null&&ownerRefreshVersion!==refreshVersion))
    throw Error('STALE_OWNER_SESSION');
}
const $=id=>document.getElementById(id);
function message(text,error=false){$('message').textContent=text;$('message').className=error?'message error':'message';}
async function request(path,options={}){
  if(!key)throw new Error('Owner API key required');
  const res=await fetch(path,{...options,headers:{authorization:'Bearer '+key,
    ...(options.body?{'content-type':'application/json'}:{}),...(options.headers||{})},
    cache:'no-store',credentials:'omit'});
  const out=await res.json();
  if(!res.ok)throw new Error(out.error_code||'HTTP '+res.status);
  return out;
}
function value(id,text){$(id).textContent=text===undefined||text===null?'—':String(text);}
function cell(row,text){const e=document.createElement('td');e.textContent=text===null||text===undefined?'—':String(text);row.append(e);}
function rows(id,values){const body=$(id);body.replaceChildren();for(const row of values){const tr=document.createElement('tr');for(const v of row)cell(tr,v);body.append(tr);}}
function date(raw){if(!raw)return '—';const d=new Date(raw.endsWith('Z')?raw:raw+'Z');return isNaN(d.getTime())?'—':d.toLocaleString();}

const nodeRecoveryResults=$('node-recovery-results');
let ownerReviewBundle=null;
function invalidateOwnerRecoveryDisplay(reason){
  ownerRecoveryVersion++;
  ownerReviewBundle=null;
  $('node-recovery-save-bundle').disabled=true;
  $('node-recovery-bundle-results').textContent=reason;
  nodeRecoveryResults.textContent=reason;
  crosscheckOutput.textContent=reason;
}
$('node-recovery-inspect').addEventListener('click',async()=>{
  const btn=$('node-recovery-inspect');
  const nodeId=$('node-recovery-input').value.trim();
  if(!/^node_[0-9a-f]{32}$/.test(nodeId)){
    nodeRecoveryResults.textContent='INVALID NODE ID. Expected node_ followed by 32 lowercase hexadecimal characters. No request sent.';
    return;
  }
  invalidateOwnerRecoveryDisplay(
    'HOLD — Central snapshot inspection started; prior review bundle invalidated.');
  btn.disabled=true;
  const selectedSession=ownerSessionVersion,selectedRevision=ownerRecoveryVersion;
  const selectedKey=key;
  const stillCurrent=()=>ownerRecoveryVersion===selectedRevision&&
    $('node-recovery-input').value.trim()===nodeId&&
    !$('dashboard').hidden&&
    key===selectedKey&&key.length>0&&ownerSessionVersion===selectedSession;
  nodeRecoveryResults.textContent='Inspecting Central MySQL read-only snapshot…';
  try{
    const result=await request('/v7/owner/node-recovery/'+encodeURIComponent(nodeId));
    if(!stillCurrent())return; // Never expose an earlier Owner session's data.
    if(result?.schema!==1||result.mode!=='OWNER_CENTRAL_NODE_CRASH_RECOVERY_OBSERVATION'||
       result.node_id!==nodeId||result.read_only!==true||
       result.central_state_modified!==false||
       result.agent_restart_allowed!==false||
       result.marker_removal_allowed!==false||
       result.installer_execution_allowed!==false||
       result.production_release_authorized!==false||
       result.owner_reconciliation_complete!==false)
      throw new Error('UNTRUSTED_OWNER_RECOVERY_RESPONSE');
    nodeRecoveryResults.textContent=[
      'OWNER REVIEW REQUIRED — do not remove the original PC crash marker.',
      'Node: '+result.node_id+' ('+result.node_state+')',
      'Ed25519 public-key fingerprint SHA-256: '+result.node_public_key_fingerprint_sha256,
      'Accepted node boot: '+(result.accepted_boot_id||'none'),
      'Accepted node sequence: '+result.accepted_node_sequence_decimal,
      'Cluster epoch: '+result.cluster?.epoch_decimal+', phase: '+result.cluster?.phase,
      'This PC currently in Master/backup roles: '+String(result.cluster?.original_pc_in_cluster_roles),
      'Maintenance fence: '+String(result.maintenance?.active_fence),
      'Unresolved maintenance intent(s): '+result.maintenance?.unresolved_intent_count,
      'Active worker leases: '+result.active_worker_lease_count,
      'Outstanding worker tickets: '+result.outstanding_worker_ticket_count,
      'Unresolved Git jobs involving this PC: '+result.unresolved_git_job_count,
      'Historical effect indicators (not proof of external resolution): '+
        JSON.stringify(result.historical_effects),
      'Latest retained signed packet: '+
        JSON.stringify(result.historical_effects?.last_retained_pilot_heartbeat),
      'Agents: '+JSON.stringify(result.agents),
      'Central observation time (ms): '+result.observed_at_central_ms,
      'Local PC key/DPAPI, physical shutdown, QA/Git side effects: NOT VERIFIED.',
      'Restart, marker removal, installation, production release: NOT AUTHORIZED.'
    ].join('\n');
  }catch(e){
    if(stillCurrent())nodeRecoveryResults.textContent=
      'OWNER RECOVERY OBSERVATION UNAVAILABLE: '+
      String(e?.message||e)+'. No authorization implied; preserve original device evidence.';
  }finally{btn.disabled=false;}
});


const crosscheckOutput=$('node-recovery-crosscheck-results');
$('node-recovery-crosscheck').addEventListener('click',async()=>{
  const btn=$('node-recovery-crosscheck');
  const nodeId=$('node-recovery-input').value.trim();
  const pin=$('node-recovery-pin').value.trim();
  const raw=$('node-recovery-local-json').value;
  crosscheckOutput.textContent='OWNER HOLD: preliminary crosscheck not verified.';
  if(!/^node_[a-f0-9]{32}$/.test(nodeId)||
     !/^[a-f0-9]{64}$/.test(pin)||raw.length<10||raw.length>16000){
    crosscheckOutput.textContent='HOLD — exact node ID, independently pinned original Ed25519 fingerprint and bounded local diagnostic JSON are required. No recovery authorized.';
    return;
  }
  invalidateOwnerRecoveryDisplay(
    'HOLD — fresh dual-snapshot comparison started; previous export invalidated.');
  btn.disabled=true;
  const initialKey=key;
  const initialSessionVersion=ownerSessionVersion;
  const initialRecoveryVersion=ownerRecoveryVersion;
  const sameInputs=()=>key===initialKey&&key.length>0&&
    ownerSessionVersion===initialSessionVersion&&
    ownerRecoveryVersion===initialRecoveryVersion&&
    !$('dashboard').hidden&&
    $('node-recovery-input').value.trim()===nodeId&&
    $('node-recovery-pin').value.trim()===pin&&
    $('node-recovery-local-json').value===raw;
  try{
    const local=JSON.parse(raw);
    // Two independent GETs catch moving Central counters, epoch, roles,
    // maintenance and Git/worker state. Neither ever uploads local JSON/pin.
    const centralBefore=await request('/v7/owner/node-recovery/'+encodeURIComponent(nodeId));
    if(!sameInputs())throw Error('OWNER_CRASH_CROSSCHECK_INPUT_CHANGED');
    const centralAfter=await request('/v7/owner/node-recovery/'+encodeURIComponent(nodeId));
    if(!sameInputs())throw Error('OWNER_CRASH_CROSSCHECK_INPUT_CHANGED');
    const observedAtClientMs=Date.now();
    const input={local,first:centralBefore,second:centralAfter,nodeId,
      pinnedPublicKeySha256:pin,observedAtClientMs};
    const report=window.SutradharCrashCrosscheck.inspectPair(input);
    if(report.state!=='OWNER_REVIEW_REQUIRED'||
       report.agent_restart_allowed!==false||
       report.marker_removal_allowed!==false||
       report.owner_reconciliation_complete!==false)
      throw Error('CROSSCHECK_UNSAFE_RESULT');
    const bundle=window.SutradharCrashCrosscheck.makeReviewInputBundle(input);
    if(!sameInputs())throw Error('OWNER_CRASH_CROSSCHECK_INPUT_CHANGED');
    const bundleJson=JSON.stringify(bundle,null,2)+'\n';
    if(bundleJson.length>180000)throw Error('OWNER_CRASH_BUNDLE_TOO_LARGE');
    ownerReviewBundle={json:bundleJson,nodeId,
      session:initialSessionVersion,revision:initialRecoveryVersion};
    $('node-recovery-save-bundle').disabled=false;
    $('node-recovery-bundle-results').textContent=
      'Read-only input bundle ready. Explicitly click Save to download; no file has been saved or uploaded yet. NOT a grant.';
    crosscheckOutput.textContent=[
      'OWNER REVIEW REQUIRED — NOT AN AUTHORIZATION.',
      'Node ID entered by Owner: '+report.compared_node_id,
      'Central public-key fingerprint matches independent enrollment pin: '+
        String(report.central_fingerprint_matches_independent_enrollment_pin),
      'Local crash marker has expected shape: '+String(report.local_session_marker_shape_valid),
      'Two Central observations unchanged: '+String(report.central_observation_unchanged),
      'Central read window bounded (30 seconds): '+String(report.central_observation_window_bounded),
      'Browser clock within 2 minutes of Central: '+String(report.central_browser_clock_near_central),
      'Historical QA, checkpoint, Git and retained heartbeat coverage: review all finding codes below.',
      'Potential inconsistencies: '+report.preliminary_inconsistency_count,
      'Finding codes: '+report.finding_codes.join(', '),
      'Local-to-Central identity/counter continuity and physical Windows shutdown NOT PROVEN.',
      'No marker deletion, agent restart, installer launch, Git replay or production release.'
    ].join('\n');
  }catch{
    if(sameInputs())crosscheckOutput.textContent=
      'HOLD — local/remote data is invalid, tampered or unavailable. No recovery authorized; preserve original PC and evidence.';
  }finally{btn.disabled=false;}
});
$('node-recovery-save-bundle').addEventListener('click',()=>{
  const saved=ownerReviewBundle;
  if(!saved||$('node-recovery-save-bundle').disabled||!key||
     $('dashboard').hidden||ownerSessionVersion!==saved.session||
     ownerRecoveryVersion!==saved.revision||
     $('node-recovery-input').value.trim()!==saved.nodeId){
    $('node-recovery-bundle-results').textContent=
      'HOLD — evidence bundle expired or changed. Run a fresh dual GET crosscheck.';
    $('node-recovery-save-bundle').disabled=true;
    return;
  }
  // Explicit user click ONLY. No automatic download, server POST,
  // clipboard write, localStorage or preview of the Owner API key.
  let blob,url;
  try{
    blob=new Blob([saved.json],{type:'application/json;charset=utf-8'});
    if(blob.size<1||blob.size>192000)throw Error('OWNER_CRASH_EXPORT_TOO_LARGE');
    url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download='sutradhar-owner-crash-review-'+saved.nodeId+'.json';
    a.click();
    $('node-recovery-bundle-results').textContent=
      'Read-only JSON download requested. Store it privately. No restart, marker deletion or production release is authorized.';
  }catch{
    $('node-recovery-bundle-results').textContent=
      'HOLD — offline export unavailable. No recovery authorized.';
  }finally{
    if(url)setTimeout(()=>URL.revokeObjectURL(url),0);
  }
});
for(const id of ['node-recovery-input','node-recovery-pin',
  'node-recovery-local-json']){
  $(id).addEventListener('input',()=>invalidateOwnerRecoveryDisplay(
    'HOLD — recovery inputs changed. Inspect fresh Central evidence again; no authorization.'));
}

let gitRecoverySnapshot=null,gitRecoverySelection=null,gitRecoveryPending=null;

let prSelected=null,prCreationAttempt=null;
let prReviewSnapshot=null,mergeVerifyPending=null;
let prRecoveryQueue=null,prRecoverySelected=null,prRecoveryPending=null;
function prStatus(text){value('pr-status',text);}
function updatePrAction(){
  const p=prSelected;
  $('draft-pr').disabled=!key||!p||!p.ready_for_owner_intent||
    $('git-ticket-id').value.trim()!==p.ticket_id||
    $('pr-expected-head').value!==p.candidate_head_sha||
    $('pr-confirm-head').value!==p.candidate_head_sha||
    !gitHead.test(p.candidate_head_sha)||
    $('pr-owner-note').value.trim().length<20||
    $('pr-owner-note').value.trim().length>500||
    !$('pr-consent').checked||Boolean(prCreationAttempt);
  const ready=Boolean(prReviewSnapshot&&
    prReviewSnapshot.ticket_id===$('git-ticket-id').value.trim()&&
    Number.isSafeInteger(prReviewSnapshot.pr_number)&&
    prReviewSnapshot.pr_number>0&&
    gitHead.test(prReviewSnapshot.expected_head_sha)&&
    $('pr-confirm-head').value===prReviewSnapshot.expected_head_sha&&
    $('pr-owner-note').value.trim().length>=20&&
    $('pr-owner-note').value.trim().length<=500&&
    $('merge-verify-consent').checked&&
    (!mergeVerifyPending||(
      mergeVerifyPending.ticket_id===prReviewSnapshot.ticket_id&&
      mergeVerifyPending.owner_review_note===$('pr-owner-note').value.trim())));
  $('verify-merge').disabled=!ready||!key;
  $('verify-merge').textContent=mergeVerifyPending?
    'Retry SAME exact merge-verification receipt':'Verify external merge (read-only proof)';
}
function clearPrCreation(){
  prSelected=null;prCreationAttempt=null;prReviewSnapshot=null;
  mergeVerifyPending=null;
  $('pr-expected-head').value='';$('pr-confirm-head').value='';
  $('pr-owner-note').value='';$('pr-consent').checked=false;
  $('merge-verify-consent').checked=false;
  value('pr-review-summary','Not inspected. No merge has been executed.');
  updatePrAction();
}
function updatePrRecovery(){
  const j=prRecoverySelected;
  const r=$('pr-recovery-reason').value.trim();
  $('pr-recovery-verify').disabled=!key||!j||
    $('pr-recovery-ticket').value!==j.ticket_id||
    $('pr-recovery-expected-head').value!==j.remote_head_sha||
    $('pr-recovery-confirm-head').value!==j.remote_head_sha||
    !gitHead.test(j.remote_head_sha)||r.length<20||r.length>500||
    !$('pr-recovery-consent').checked||
    Boolean(prRecoveryPending&&prRecoveryPending.reason!==r);
}
function clearPrRecovery(){
  prRecoverySelected=null;prRecoveryPending=null;
  $('pr-recovery-ticket').value='';$('pr-recovery-expected-head').value='';
  $('pr-recovery-confirm-head').value='';$('pr-recovery-reason').value='';
  $('pr-recovery-consent').checked=false;updatePrRecovery();
}
function renderPrRecovery(data){
  const valid=data&&Array.isArray(data.attempts)&&
    data.attempts.length<=100&&data.automatic_recreate_allowed===false;
  prRecoveryQueue=valid?data:null;
  value('pr-recovery-count',valid?data.attempts.length+' one-shot attempt(s)':
    'Unavailable — no automated recovery');
  $('pr-recovery-jobs').replaceChildren();
  for(const j of valid?data.attempts:[]){
    const tr=document.createElement('tr');
    cell(tr,j.ticket_id);cell(tr,j.repository);cell(tr,j.branch);
    cell(tr,j.remote_head_sha);
    const td=document.createElement('td'),b=document.createElement('button');
    b.type='button';b.textContent='Review exact remote';
    b.disabled=Boolean(prRecoveryPending);
    b.addEventListener('click',()=>{
      if(prRecoveryPending)return;
      prRecoverySelected=j;
      $('pr-recovery-ticket').value=j.ticket_id;
      $('pr-recovery-expected-head').value=j.remote_head_sha;
      $('pr-recovery-confirm-head').value='';
      $('pr-recovery-reason').value='';
      $('pr-recovery-consent').checked=false;
      value('pr-recovery-status','Review the original GitHub Draft PR externally, then enter the exact SHA.');
      updatePrRecovery();
    });
    td.append(b);tr.append(td);$('pr-recovery-jobs').append(tr);
  }
  if(prRecoverySelected&&!prRecoveryPending&&!(!valid||
    data.attempts.some(j=>j.ticket_id===prRecoverySelected.ticket_id&&
      j.remote_head_sha===prRecoverySelected.remote_head_sha)))clearPrRecovery();
}

const gitHead=/^[a-f0-9]{40}$/;
function recoveryStatus(text){value('git-recovery-status',text);}
function clearGitRecoveryReview(){
  gitRecoverySelection=null;gitRecoveryPending=null;
  $('git-recovery-ticket').value='';$('git-recovery-expected-head').value='';
  $('git-recovery-epoch').value='';$('git-recovery-confirm-sha').value='';
  $('git-recovery-reason').value='';$('git-recovery-consent').checked=false;
  updateGitRecoveryAction();
}
function updateGitRecoveryAction(){
  const intent=gitRecoveryPending||(
    gitRecoverySelection&&gitRecoverySnapshot&&gitRecoverySnapshot.master_live&&
    gitRecoverySnapshot.phase==='RECOVERING'&&gitRecoverySelection.preflight_eligible
      ?{ticket_id:gitRecoverySelection.ticket_id,
        expected_master_epoch:gitRecoverySnapshot.epoch,
        candidate_head_sha:gitRecoverySelection.candidate_head_sha,
        reason:$('git-recovery-reason').value.trim()}:null);
  const matching=Boolean(intent&&
    $('git-recovery-ticket').value===intent.ticket_id&&
    Number($('git-recovery-epoch').value)===intent.expected_master_epoch&&
    $('git-recovery-expected-head').value===intent.candidate_head_sha&&
    gitHead.test(intent.candidate_head_sha)&&
    $('git-recovery-confirm-sha').value===intent.candidate_head_sha&&
    $('git-recovery-consent').checked&&
    $('git-recovery-reason').value.trim().length>=12&&
    $('git-recovery-reason').value.trim().length<=500&&
    (!gitRecoveryPending||$('git-recovery-reason').value.trim()===gitRecoveryPending.reason));
  $('git-recovery-verify').disabled=!matching||!key;
  $('git-recovery-verify').textContent=gitRecoveryPending
    ?'Retry same recovery request':'Verify exact remote evidence';
}
function chooseGitRecovery(job){
  if(gitRecoveryPending){
    recoveryStatus('A recovery request may have been accepted. Retry the same request or clear it explicitly.');
    return;
  }
  if(!gitRecoverySnapshot||!gitRecoverySnapshot.master_live||
    gitRecoverySnapshot.phase!=='RECOVERING'||!job.preflight_eligible){
    recoveryStatus('Selection blocked: Central has no live RECOVERING Master or matching proof preflight.');
    return;
  }
  gitRecoverySelection=job;
  $('git-recovery-ticket').value=job.ticket_id;
  $('git-recovery-expected-head').value=job.candidate_head_sha;
  $('git-recovery-epoch').value=String(gitRecoverySnapshot.epoch);
  $('git-recovery-confirm-sha').value='';
  $('git-recovery-reason').value='';
  $('git-recovery-consent').checked=false;
  recoveryStatus('Review '+job.ticket_id+' ('+job.repository+' / '+job.branch_name+
    '). Type the exact approved commit SHA and your incident reason.');
  updateGitRecoveryAction();
}
function renderGitRecoveryQueue(data){
  const valid=Boolean(data&&Number.isSafeInteger(data.epoch)&&
    typeof data.phase==='string'&&typeof data.master_live==='boolean'&&
    Array.isArray(data.unresolved_jobs)&&data.unresolved_jobs.length<=300);
  gitRecoverySnapshot=valid?data:null;
  const jobs=valid?data.unresolved_jobs:[];
  value('git-recovery-count',valid
    ?jobs.length+' uncertain job(s) · '+data.phase+' · epoch '+data.epoch
    :'Unavailable — check Central API');
  const body=$('git-recovery-jobs');body.replaceChildren();
  for(const job of jobs){
    const tr=document.createElement('tr');
    cell(tr,job.ticket_id);cell(tr,job.git_state);cell(tr,job.task_status);
    cell(tr,job.publication_epoch);cell(tr,job.candidate_head_sha);
    const reasons=Array.isArray(job.blocking_reasons)?job.blocking_reasons:[];
    const reasonLabel={
      MASTER_NOT_LIVE_OR_APPROVED:'Master lease expired, offline or revoked',
      MASTER_NOT_RECOVERING:'Master is not recovering',
      CLUSTER_PAUSED:'Cluster paused',
      PUBLICATION_NOT_PRIOR_EPOCH:'Not an earlier Master epoch',
      TICKET_NOT_IN_RECOVERY_STATE:'Ticket status not eligible',
      QA_NOT_INDEPENDENT:'Developer cannot approve own work',
      MATCHING_QA_RECEIPT_MISSING:'Original independent QA proof missing',
      LIVE_WORKER_LEASE:'Active worker lease must be fenced',
      INVALID_REMOTE_PROOF_METADATA:'Candidate repository, branch or SHA invalid'
    };
    cell(tr,job.preflight_eligible?'Ready for read-only review':
      'BLOCKED: '+(reasons.length
        ?reasons.map(x=>reasonLabel[x]||'Unknown safety check').join('; ')
        :'Central did not authorize review'));
    const td=document.createElement('td'),b=document.createElement('button');
    b.type='button';b.textContent='Review';
    b.disabled=!job.preflight_eligible||!data.master_live||data.phase!=='RECOVERING'||
      Boolean(gitRecoveryPending);
    b.addEventListener('click',()=>chooseGitRecovery(job));td.append(b);tr.append(td);
    body.append(tr);
  }
  if(!jobs.length){
    const tr=document.createElement('tr');const td=document.createElement('td');
    td.colSpan=7;td.textContent=valid?'No unresolved Git publication jobs.':'Recovery queue unavailable.';
    tr.append(td);body.append(tr);
  }
  if(!gitRecoveryPending){
    const still=gitRecoverySelection&&jobs.find(j=>
      j.ticket_id===gitRecoverySelection.ticket_id&&
      j.candidate_head_sha===gitRecoverySelection.candidate_head_sha&&
      j.preflight_eligible&&data.epoch===Number($('git-recovery-epoch').value));
    if(!still&&gitRecoverySelection){
      clearGitRecoveryReview();
      recoveryStatus('Recovery selection invalidated by new Central state; review again.');
    }else if(still)gitRecoverySelection=still;
  }else{
    recoveryStatus('A prior Owner request may have succeeded even if the queue changed. Use Retry with the same exact fields and request ID, or clear the attempt.');
  }
  updateGitRecoveryAction();
}

// Owner may observe lease expiry, but automatic reassignment is forbidden.
let workerExpiryObservation=null,workerExpiryIntent=null;
const workerTicketPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/;
function renderWorkerExpiry(data){
  const valid=Boolean(data&&data.mode==='OWNER_READ_ONLY_EXPIRED_WORKER_LEASES'&&
    data.read_only===true&&data.worker_lease_revoked===false&&
    data.automatic_reassignment_allowed===false&&
    data.production_release_authorized===false&&data.truncated===false&&
    Number.isSafeInteger(data.epoch)&&data.epoch>=0&&
    typeof data.master_live==='boolean'&&Array.isArray(data.tickets)&&
    data.tickets.length<=50&&data.tickets.every(t=>t&&
      workerTicketPattern.test(t.ticket_id)&&typeof t.worker_agent_id==='string'&&
      ['CLAIMED','CHECKPOINTED','RUNNING'].includes(t.status)&&
      typeof t.manual_quarantine_eligible==='boolean'&&
      Number.isSafeInteger(t.lease_epoch)&&Number.isSafeInteger(t.version)&&
      t.version>=1));
  workerExpiryObservation=valid?data:null;
  rows('worker-expiry-rows',valid?data.tickets.map(t=>[
    t.ticket_id,t.worker_agent_id,t.status,t.expired_seconds,
    t.manual_quarantine_eligible?'Owner review eligible':'HOLD']):[]);
  value('worker-expiry-status',valid?
    data.tickets.length+' expired · epoch '+data.epoch+
      (data.master_live?' · Master live':' · Master HOLD'):'UNKNOWN — no action');
  $('worker-expiry-quarantine').disabled=!valid||
    (!workerExpiryIntent&&(!data.master_live||
      !data.tickets.some(t=>t.manual_quarantine_eligible)));
}
function clearWorkerExpiryIntent(){
  workerExpiryIntent=null;workerExpiryObservation=null;
  $('worker-expiry-ticket').value='';$('worker-expiry-reason').value='';
  $('worker-expiry-quarantine').disabled=true;
  value('worker-expiry-action-status','No retry in this tab. Recheck Central and external Git before any action.');
}
$('worker-expiry-quarantine').onclick=async()=>{
  const snapshot=workerExpiryObservation;
  if(!snapshot){value('worker-expiry-action-status','HOLD — valid fresh Owner snapshot required.');return;}
  const ticket=$('worker-expiry-ticket').value.trim();
  const reason=$('worker-expiry-reason').value.trim();
  if(!workerTicketPattern.test(ticket)||reason.length<20||reason.length>500){
    value('worker-expiry-action-status','HOLD — exact ticket and 20–500 character reason required.');return;}
  let intent=workerExpiryIntent;
  if(intent){
    if(intent.payload.ticket_id!==ticket||intent.payload.reason!==reason){
      value('worker-expiry-action-status','HOLD — uncertain request requires unchanged fields and SAME request ID.');return;}
  }else{
    const eligible=snapshot.tickets.find(t=>t.ticket_id===ticket&&
      t.manual_quarantine_eligible===true&&t.lease_epoch===snapshot.epoch);
    if(!snapshot.master_live||!eligible){
      value('worker-expiry-action-status','HOLD — ticket not eligible at observed Master epoch.');return;}
    if(!confirm('Owner quarantine expired worker '+ticket+'? Preserve all work and scopes.'+
      ' NO automatic requeue, Git push or installer execution.'))return;
    intent={request_id:'wexp_'+crypto.randomUUID().replaceAll('-',''),
      payload:{ticket_id:ticket,expected_master_epoch:snapshot.epoch,reason}};
    workerExpiryIntent=intent;
  }
  const session=ownerSessionVersion,originalKey=key;
  value('worker-expiry-action-status','Owner request sent; uncertain reply must reuse this ID.');
  try{
    const receipt=await request('/v7/owner/command',{method:'POST',
      body:JSON.stringify({request_id:intent.request_id,
        command:'QUARANTINE_EXPIRED_WORKER',payload:intent.payload})});
    requireLiveOwnerSession(session,originalKey);
    if(receipt?.accepted!==true||receipt.state?.ticket_id!==ticket||
      receipt.state?.epoch!==intent.payload.expected_master_epoch||
      receipt.state?.status!=='RECONCILIATION_REQUIRED'||
      receipt.state?.old_lease_revoked!==true||
      receipt.state?.checkpoint_preserved!==true||
      receipt.state?.automatic_reassignment_allowed!==false)
      throw Error('QUARANTINE_RECEIPT_UNVERIFIED');
    workerExpiryIntent=null;
    value('worker-expiry-action-status','Owner receipt verified. Git evidence still needs separate review; not reassigned.');
    await refresh();
  }catch(e){
    if(ownerSessionVersion!==session||key!==originalKey)return;
    value('worker-expiry-action-status','HOLD — '+e.message+
      '. Retry unchanged ticket/reason with the SAME saved request ID only.');
  }
};
$('worker-expiry-clear').onclick=async()=>{
  if(!confirm('Clear local retry only? Review Central command history and external Git FIRST.'+
    ' This NEVER undoes a committed quarantine.'))return;
  clearWorkerExpiryIntent();
  try{await refresh();}catch(e){message('Fresh Owner snapshot unavailable: '+e.message,true);}
};
// Owner-only QA review: an untrusted queue is never proof of independent
// physical QA, a valid receipt or a release grant. No code path POSTs on GET.
const qaId=/^qaev_[a-f0-9]{64}$/,qaSha=/^[a-f0-9]{40}$/;
const qaTicket=/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/;
let qaOwnerSnapshot=null,qaOwnerAttempt=null;
function renderQaOwnerQueue(data){
  const valid=Boolean(data&&data.read_only===true&&
    data.qa_approved_automatically===false&&
    data.automatic_restoration_allowed===false&&
    data.integration_performed===false&&
    Number.isSafeInteger(data.epoch)&&data.epoch>=0&&
    typeof data.phase==='string'&&typeof data.recovering_master_live==='boolean'&&
    Array.isArray(data.reviews)&&data.reviews.length<=50&&
    Array.isArray(data.frozen_recovery_reviews)&&data.frozen_recovery_reviews.length<=25&&
    data.reviews.every(p=>p&&qaId.test(p.review_proposal_id)&&
      qaTicket.test(p.ticket_id)&&p.state==='PENDING'&&
      qaSha.test(p.candidate_head_sha)&&qaSha.test(p.candidate_tree_sha)&&
      /^[a-f0-9]{64}$/.test(p.evidence_sha256)&&
      p.owner_review_required===true)&&
    data.frozen_recovery_reviews.every(p=>p&&qaId.test(p.review_proposal_id)&&
      qaTicket.test(p.ticket_id)&&p.owner_review_state==='APPROVED'&&
      p.task_status==='RECONCILIATION_REQUIRED'&&
      qaSha.test(p.candidate_head_sha)&&qaSha.test(p.candidate_tree_sha)&&
      p.owner_restoration_needed===true&&p.restore_preflight_verified===false&&
      p.automatic_qa_receipt_allowed===false&&p.git_published_verified===false));
  qaOwnerSnapshot=valid?data:null;
  rows('qa-owner-pending',valid?data.reviews.map(p=>[
    p.review_proposal_id,p.ticket_id,p.node_id,p.candidate_head_sha,
    p.evidence_sha256,p.passed===true?'Reported PASS — verify':'Reported FAIL / unproven']):[]);
  rows('qa-owner-frozen',valid?data.frozen_recovery_reviews.map(p=>[
    p.review_proposal_id,p.ticket_id,p.candidate_head_sha,p.candidate_tree_sha,
    'HOLD — separate Owner restoration']):[]);
  value('qa-owner-status',valid?
    'Pending '+data.reviews.length+' · frozen approved '+data.frozen_recovery_reviews.length+
    ' · epoch '+data.epoch:'UNKNOWN — no approval or restore permitted');
  $('qa-owner-approve').disabled=!valid||(!qaOwnerAttempt&&!data.reviews.length);
  $('qa-owner-deny').disabled=!valid||(!qaOwnerAttempt&&!data.reviews.length);
  $('qa-owner-restore').disabled=!valid||(!qaOwnerAttempt&&
    !(data.phase==='RECOVERING'&&data.recovering_master_live&&
      data.frozen_recovery_reviews.length));
}
function clearQaOwnerAttempt(){
  qaOwnerAttempt=null;qaOwnerSnapshot=null;
  for(const id of ['qa-review-id','qa-review-note','qa-restore-id',
    'qa-restore-ticket','qa-restore-head','qa-restore-reason'])
    $(id).value='';
  for(const id of ['qa-checked-device','qa-checked-runner','qa-checked-evidence',
    'qa-checked-independent','qa-restore-consent'])$(id).checked=false;
  for(const id of ['qa-owner-approve','qa-owner-deny','qa-owner-restore'])$(id).disabled=true;
  value('qa-owner-action-status',
    'Local retry cleared. Independently inspect the Central command/audit and external QA evidence.');
}
async function submitOwnerQaCommand(command,payload,verify,label){
  const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  let attempt=qaOwnerAttempt;
  if(attempt){
    if(attempt.command!==command||!same(attempt.payload,payload)){
      value('qa-owner-action-status','HOLD — existing uncertain action must be retried with the SAME exact inputs and request ID.');return;
    }
  }else{
    if(!confirm('Manual Owner action: '+command+'? Independently verify the ORIGINAL'+
      ' physical device, Docker runner, full test report, Git state and exact SHAs'+
      ' outside Central. This never issues a QA receipt, Git write or release.'))return;
    attempt={request_id:'qaown_'+crypto.randomUUID().replaceAll('-',''),
      command,payload};
    qaOwnerAttempt=attempt;
  }
  const session=ownerSessionVersion,originalKey=key;
  value('qa-owner-action-status','Owner command attempted. If response is uncertain, retry ONLY this exact request.');
  try{
    const receipt=await request('/v7/owner/command',{
      method:'POST',body:JSON.stringify(attempt)});
    requireLiveOwnerSession(session,originalKey);
    if(receipt?.accepted!==true||receipt.receipt_id!==attempt.request_id||
      !verify(receipt.state))throw Error('OWNER_QA_RECEIPT_UNVERIFIED');
    qaOwnerAttempt=null;
    value('qa-owner-action-status',label+
      '. This does not constitute a QA receipt, Git publication or production release.');
    await refresh();
  }catch(e){
    if(ownerSessionVersion!==session||key!==originalKey)return;
    value('qa-owner-action-status','HOLD — '+e.message+
      '. Original request ID held in this tab. Manually retry unchanged fields'+
      ' after reviewing Central audit; never create a new command blindly.');
  }
}
async function reviewQaEvidence(approve){
  const snapshot=qaOwnerSnapshot;
  if(!snapshot){value('qa-owner-action-status','HOLD — fresh valid QA Owner queue required.');return;}
  const id=$('qa-review-id').value.trim();
  const note=$('qa-review-note').value.trim();
  if(!qaId.test(id)||note.length<20||note.length>500||
     !snapshot.reviews.some(p=>p.review_proposal_id===id)&&!qaOwnerAttempt){
    value('qa-owner-action-status','HOLD — select exact pending QA proof and meaningful Owner rationale.');return;
  }
  const verified=['qa-checked-device','qa-checked-runner','qa-checked-evidence',
    'qa-checked-independent'].every(id=>$(id).checked===true);
  if(approve&&!verified){value('qa-owner-action-status',
    'HOLD — approval requires FOUR independent physical/device/runner/evidence verifications.');return;}
  const payload={review_proposal_id:id,review_note:note};
  if(approve)Object.assign(payload,{
    device_identity_confirmed:true,runner_provenance_reviewed:true,
    test_evidence_reviewed:true,independence_verified:true});
  const command=approve?'APPROVE_QA_EVIDENCE':'REJECT_QA_EVIDENCE';
  await submitOwnerQaCommand(command,payload,x=>x?.review_proposal_id===id&&
    x.state===(approve?'APPROVED':'DENIED')&&x.qa_receipt_submitted===false&&
    x.integration_performed===false,
    approve?'Owner evidence decision APPROVED only':'Owner evidence decision DENIED');
}
$('qa-owner-approve').onclick=()=>reviewQaEvidence(true);
$('qa-owner-deny').onclick=()=>reviewQaEvidence(false);
$('qa-owner-restore').onclick=async()=>{
  const q=qaOwnerSnapshot;
  if(!q){value('qa-owner-action-status','HOLD — fresh frozen QA review required.');return;}
  const id=$('qa-restore-id').value.trim(),ticket=$('qa-restore-ticket').value.trim(),
    head=$('qa-restore-head').value.trim(),reason=$('qa-restore-reason').value.trim();
  const entry=q.frozen_recovery_reviews.find(p=>p.review_proposal_id===id&&
    p.ticket_id===ticket&&p.candidate_head_sha===head);
  if(!qaId.test(id)||!qaTicket.test(ticket)||!qaSha.test(head)||
     reason.length<20||reason.length>500||!$('qa-restore-consent').checked||
     (!qaOwnerAttempt&&(!q.recovering_master_live||q.phase!=='RECOVERING'||!entry))){
    value('qa-owner-action-status','HOLD — exact approved frozen proof, retyped candidate HEAD, live RECOVERING Master and separate Owner consent required.');return;
  }
  // Existing uncertain attempt retains its *original* tree/epoch even if
  // the refreshed UI queue no longer has this restored candidate.
  const source=qaOwnerAttempt?.command==='RESTORE_QA_CANDIDATE'?
    qaOwnerAttempt.payload:entry;
  const payload={
    ticket_id:ticket,review_proposal_id:id,
    candidate_head_sha:head,candidate_tree_sha:source?.candidate_tree_sha,
    expected_master_epoch:qaOwnerAttempt?.command==='RESTORE_QA_CANDIDATE'?
      qaOwnerAttempt.payload.expected_master_epoch:q.epoch,
    reason,owner_confirmed_recovery_review:true};
  await submitOwnerQaCommand('RESTORE_QA_CANDIDATE',payload,
    x=>x?.ticket_id===ticket&&x?.status==='SUBMITTED_FOR_REVIEW'&&
      x.epoch===payload.expected_master_epoch&&
      x.old_worker_lease_restored===false&&x.qa_receipt_submitted===false&&
      x.git_published===false&&x.automatic_reassignment_allowed===false&&
      x.owner_recovery_ack_sent===false,
    'Exact candidate returned to SUBMITTED_FOR_REVIEW for separate QA receipt');
};
$('qa-owner-clear').onclick=async()=>{
  if(!confirm('Clear the original uncertain Owner request ID from this tab?'+
    ' Review Central ticket, command audit and original QA/Git evidence FIRST.'+
    ' Clearing never undoes a committed operation.'))return;
  clearQaOwnerAttempt();
  try{await refresh();}catch(e){message('Fresh Owner QA queue unavailable: '+e.message,true);}
};
function renderLeadershipSafety(data){
  // Never infer safe-to-restart or safe-to-elect from an API/transport error.
  const valid=Boolean(data&&data.mode==='OWNER_READ_ONLY_LEADERSHIP_SAFETY'&&
    data.read_only===true&&data.central_state_modified===false&&
    data.automatic_promotion_allowed===false&&
    data.production_release_authorized===false&&
    Number.isSafeInteger(data.epoch)&&Array.isArray(data.reason_codes)&&
    data.reason_codes.length<=20&&
    data.reason_codes.every(x=>typeof x==='string'&&/^[A-Z0-9_]{3,100}$/.test(x)));
  if(!valid){
    value('leadership-safety-status','UNKNOWN — Owner verification required');
    value('leadership-safety-details','Diagnostic unavailable or unverified. Do not infer Master health, promote a PC, remove a local lock, install or retry uncertain work.');
    return;
  }
  value('leadership-safety-status',data.reason_codes.length?
    'Review required · epoch '+data.epoch:'No diagnostic warnings · epoch '+data.epoch);
  const labels={
    CLUSTER_PAUSED_OWNER_REVIEW:'Cluster is paused',
    MASTER_RECOVERY_RECONCILIATION_REQUIRED:'New Master needs recovery/Owner review',
    INITIAL_ELECTION_WAIT_UNTIL_08_IST:'First election waits until 08:00 IST',
    PREVIOUS_MASTER_IDENTITY_EVIDENCE_MISSING:'Previous Master node evidence is missing — HOLD',
    WAITING_FOR_DISTINCT_APPROVED_NODE_HEARTBEAT:'No healthy independent enrolled backup node — HOLD',
    AWAITING_SIGNED_HEARTBEAT_FOR_ELECTION:'Waiting for an authorized signed election heartbeat',
    AWAITING_FIRST_SIGNED_ELECTION_HEARTBEAT:'Waiting for first signed election heartbeat',
    INCONSISTENT_MASTER_PHASE_OWNER_REVIEW:'Master/phase inconsistency — HOLD',
    MASTER_NODE_BINDING_MISSING:'Master node binding missing — HOLD',
    MASTER_LEASE_EXPIRED_AWAITING_SIGNED_HEARTBEAT:'Master lease expired — status view cannot elect',
    MASTER_APPROVAL_OR_FRESH_HEARTBEAT_MISSING:'Master approval/fresh heartbeat unverified',
    BACKUP_NODE_ID_COLLISION_OR_BINDING_MISSING:'Backup node identities conflict or are missing',
    FEWER_THAN_TWO_DISTINCT_BACKUP_NODES:'Fewer than two independently enrolled backup nodes'
  };
  value('leadership-safety-details',
    (data.reason_codes.length?data.reason_codes.map(x=>labels[x]||
      'Unrecognized safety hold ('+x+')').join(' · '):
      'Recorded roles look consistent at this instant (not physical-machine proof).')+
    ' · Distinct approved/fresh node IDs: '+data.approved_fresh_eligible_node_count+
    '. Independent candidate node IDs: '+data.approved_fresh_independent_node_count+
    '. Read only; never a restart, promotion, Git retry or release authorization.');
}

async function refresh(){
  const currentSession=ownerSessionVersion,originalKey=key;
  const currentRefresh=++ownerRefreshVersion;
  const current=()=>requireLiveOwnerSession(currentSession,originalKey,currentRefresh);
  const [cluster,projects,tasks,audit]=await Promise.all([
    request('/v7/cluster'),request('/v7/projects'),request('/v7/tasks'),request('/v7/audit')]);
  current();
  const c=cluster.cluster;
  // New Owner diagnostic is optional for older staging builds; unavailable
  // never displays a green/safe-to-continue state.
  let leadershipSafety=null;
  try{leadershipSafety=await request('/v7/owner/leadership-safety');}catch{}
  current();
  renderLeadershipSafety(leadershipSafety);
  let expiredWorkers=null;
  try{expiredWorkers=await request('/v7/owner/worker-expiry');}catch{}
  current();
  renderWorkerExpiry(expiredWorkers);
  // Optional migration-sensitive Owner maintenance surface. Keep the core
  // dashboard readable if the new staging schema is not yet provisioned,
  // but disable planning until the server returns valid authoritative rows.
  let maintenance=null;
  try{maintenance=await request('/v7/owner/maintenance');}catch{}
  current();
  const maintenanceReady=Array.isArray(maintenance);
  $('plan-maintenance').disabled=!maintenanceReady;
  $('start-pc-drain').disabled=!maintenanceReady;
  $('finalize-pc-drain').disabled=!maintenanceReady;
  $('cancel-maintenance').disabled=!maintenanceReady;
  value('maintenanceCount',maintenanceReady?
    maintenance.length+' records':'Unavailable — schema/health review required');
  rows('maintenance-plans',maintenanceReady?maintenance.map(p=>[
    p.plan_id,p.node_id,p.wave_id,
    p.state+(Number(p.fence_active)===1?' / OWNER RELEASE REQUIRED':''),
    p.expected_epoch,
    Number(p.fence_active)===1?'DURABLE FENCE — no automatic expiry':date(p.expires_at)]):[]);
  // Optional read-only Owner queue. Fail closed if API/schema is unavailable.
  let gitRecovery=null;
  try{gitRecovery=await request('/v7/owner/git-recovery');}catch{}
  current();
  renderGitRecoveryQueue(gitRecovery);
  let prQueue=null;
  try{prQueue=await request('/v7/owner/pr-recovery');}catch{}
  current();
  renderPrRecovery(prQueue);
  let qaOwnerQueue=null;
  try{qaOwnerQueue=await request('/v7/owner/qa-reviews');}catch{}
  current();
  renderQaOwnerQueue(qaOwnerQueue);
  $('maintenance-epoch').value=String(c.epoch);
  value('master',c.master_agent_id||'No Master');value('epoch',c.epoch);
  value('phase',c.phase);value('backup1',c.backup1||'None');value('backup2','Backup 2: '+(c.backup2||'None'));
  value('paused',Number(c.paused)?'PAUSED':'RUNNING');
  value('lease','Lease to: '+date(c.lease_until));
  if(c.elected_at){const seconds=Math.max(0,Math.floor((Date.now()-new Date(c.elected_at+'Z').getTime())/1000));
    value('tenure','Elected '+date(c.elected_at)+' · '+Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m');}
  else value('tenure','Fresh cluster / awaiting candidate');
  value('agentCount',cluster.agents.length+' agents');
  rows('agents',cluster.agents.map(a=>[a.agent_id,a.node_id,a.state+' / '+a.node_state,
    a.last_seen?'Seen '+date(a.last_seen):'Not yet heard']));
  value('projectCount',projects.length+' projects');rows('projects',projects.map(p=>[p.display_name,p.repository,p.status]));
  value('taskCount',tasks.length+' tasks');rows('tasks',tasks.map(t=>[t.ticket_id,t.worker_agent_id,t.status,t.version]));
  value('auditCount',audit.length+' recent');rows('audit',audit.map(a=>[date(a.created_at),a.event_type,a.actor]));
  value('connection','Authenticated · live');$('dashboard').hidden=false;
}
$('connect').onclick=async()=>{
  ownerSessionVersion++;ownerRefreshVersion++;
  const thisSession=ownerSessionVersion;
  if(timer){clearInterval(timer);timer=null;}
  invalidateOwnerRecoveryDisplay('HOLD — Owner session changed; fresh evidence required.');
  $('node-recovery-local-json').value='';$('node-recovery-pin').value='';
  $('dashboard').hidden=true;
  clearPrCreation();clearPrRecovery();clearGitRecoveryReview();
  clearWorkerExpiryIntent();clearQaOwnerAttempt();
  resetProviderRegistry('Owner session changed. Load current registry.');
  resetProviderRecovery('Owner session changed. Inspect current attempt.',true);
  resetBatchRecovery('Owner session changed. Inspect exact original admission.',true);
  resetUsage('Owner session changed. Inspect ticket usage.',true);
  resetAssignment('Owner session changed. Inspect the assignment again.',true);
  resetUpstreamReview('Owner session changed. Inspect the upstream baseline again.',true);
  resetCombinedQaReview('Owner session changed. Inspect the selected candidates again.',true);
  resetCombinedGrant('Owner session changed. Inspect grant again.',true);
  key=$('key').value;$('key').value='';
  try{
    await refresh();
    if(ownerSessionVersion!==thisSession)return;
    message('Authenticated. Data refreshed.');
  }catch(e){
    if(ownerSessionVersion!==thisSession)return;
    key='';ownerSessionVersion++;ownerRefreshVersion++;
    $('dashboard').hidden=true;value('connection','Disconnected');
    message(e.message,true);
  }
  if(key&&ownerSessionVersion===thisSession)
    timer=setInterval(()=>refresh().catch(e=>{
      if(e?.message!=='STALE_OWNER_SESSION'&&key&&
         ownerSessionVersion===thisSession)message(e.message,true);
    }),20000);
};
$('disconnect').onclick=()=>{
  ownerSessionVersion++;ownerRefreshVersion++;
  key='';clearPrCreation();clearPrRecovery();clearGitRecoveryReview();
  clearWorkerExpiryIntent();clearQaOwnerAttempt();
  resetProviderRegistry('Owner session changed. Load current registry.');
  resetProviderRecovery('Owner session changed. Inspect current attempt.',true);
  resetBatchRecovery('Owner session changed. Inspect exact original admission.',true);
  resetUsage('Owner session changed. Inspect ticket usage.',true);
  resetAssignment('Owner session changed. Inspect the assignment again.',true);
  resetUpstreamReview('Owner session changed. Inspect the upstream baseline again.',true);
  resetCombinedQaReview('Owner session changed. Inspect the selected candidates again.',true);
  resetCombinedGrant('Owner session changed. Inspect grant again.',true);
  gitRecoverySnapshot=null;
  $('node-recovery-local-json').value='';$('node-recovery-pin').value='';
  invalidateOwnerRecoveryDisplay(
    'Disconnected — pasted local evidence cleared; no authorization.');
  $('dashboard').hidden=true;value('connection','Disconnected');
  if(timer){clearInterval(timer);timer=null;}
  message('Disconnected. Credentials cleared from memory.');
};
$('refresh').onclick=()=>refresh().catch(e=>{
  if(e?.message!=='STALE_OWNER_SESSION'&&key)message(e.message,true);
});
document.querySelectorAll('[data-command]').forEach(button=>button.addEventListener('click',async()=>{
  const command=button.dataset.command;
  const payload={};
  if(command.endsWith('_NODE'))payload.node_id=$('node-id').value.trim();
  if(command.endsWith('_AGENT')){payload.agent_id=$('agent-id').value.trim();
    payload.master_eligible=$('eligible').checked;payload.qa_eligible=$('qa').checked;}
  if(command==='GRANT_PROJECT_AGENT'||command==='REVOKE_PROJECT_AGENT'){
    payload.project_id=$('access-project-id').value.trim();
    payload.agent_id=$('access-agent-id').value.trim();
    payload.can_develop=$('can-develop').checked;payload.can_qa=$('can-qa').checked;
  }
  if(command==='CREATE_PROJECT'){payload.project_id=$('project-id').value.trim();
    payload.display_name=$('project-name').value.trim();payload.repository=$('repository').value.trim();}
  if(command.endsWith('_PROPOSAL'))payload.proposal_id=$('proposal-id').value.trim();
  if(!confirm('Confirm owner command: '+command+'?'))return;
  try{
    const body={command,request_id:'web_'+crypto.randomUUID().replaceAll('-',''),payload};
    const result=await request('/v7/owner/command',{method:'POST',body:JSON.stringify(body)});
    message('Accepted receipt '+result.receipt_id);await refresh();
  }catch(e){message(e.message,true);}
}));

const maintId=/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/;
$('plan-maintenance').onclick=async()=>{
  const node_id=$('maintenance-node-id').value.trim();
  const wave_id=$('maintenance-wave').value.trim();
  const target_version=$('maintenance-version').value.trim();
  const offer_sha256=$('maintenance-offer-sha').value.trim();
  const expected_epoch=Number($('maintenance-epoch').value);
  if(!/^node_[0-9a-f]{32}$/.test(node_id)||
    !/^wave_[a-z0-9][a-z0-9_-]{2,59}$/.test(wave_id)||
    !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(target_version)||
    !/^[0-9a-f]{64}$/.test(offer_sha256)||
    !Number.isSafeInteger(expected_epoch)||expected_epoch<1){
    message('Provide exact node ID, wave, stable version, Owner-signed offer SHA and current epoch.',true);
    return;
  }
  if(!confirm('Record a 5-minute OWNER MAINTENANCE INTENT for '+node_id+
    '? This does NOT authorize or run an installer.'))return;
  const plan_id='plan_'+crypto.randomUUID().replaceAll('-','');
  try{
    const result=await request('/v7/owner/command',{method:'POST',
      body:JSON.stringify({request_id:'maint_'+crypto.randomUUID().replaceAll('-',''),
        command:'PLAN_PC_UPDATE',
        payload:{plan_id,node_id,wave_id,target_version,offer_sha256,expected_epoch}})});
    message('INTENT ONLY recorded: '+result.state.plan_id+
      '. Installer execution NOT approved. Expires in 5 minutes.');
    $('maintenance-cancel-id').value=result.state.plan_id;
    await refresh();
  }catch(e){message('Maintenance plan BLOCKED: '+e.message,true);}
};
async function submitDrain(command,label){
  const plan_id=$('maintenance-drain-id').value.trim();
  if(!maintId.test(plan_id)){message('Valid exact plan ID required to manage drain.',true);return;}
  const description=command==='START_PC_DRAIN'?
    'start a durable fence blocking NEW tasks (existing work continues)':
    'mark this PC DRAINED only after Central verifies no unfinished work';
  if(!confirm('Owner confirmation: '+description+' for '+plan_id+
    '? This does NOT authorize an installer.'))return;
  try{
    const response=await request('/v7/owner/command',{method:'POST',
      body:JSON.stringify({request_id:'drain_'+crypto.randomUUID().replaceAll('-',''),
        command,payload:{plan_id}})});
    message(label+': '+response.state.state+'. Installer execution still NOT approved.');
    $('maintenance-cancel-id').value=plan_id;
    await refresh();
  }catch(e){message(label+' BLOCKED: '+e.message,true);}
}
$('start-pc-drain').onclick=()=>submitDrain('START_PC_DRAIN','Durable fence');
$('finalize-pc-drain').onclick=()=>submitDrain('FINALIZE_PC_DRAIN','Drain validation');

$('cancel-maintenance').onclick=async()=>{
  const plan_id=$('maintenance-cancel-id').value.trim();
  if(!maintId.test(plan_id)){message('Valid exact plan ID required to cancel.',true);return;}
  if(!confirm('RELEASE Owner maintenance fence for '+plan_id+
    '? New task claims and leader candidacy may resume immediately. Do not release'+
    ' if any real PC maintenance is underway. This does NOT install software.'))return;
  try{
    await request('/v7/owner/command',{method:'POST',
      body:JSON.stringify({request_id:'maint_'+crypto.randomUUID().replaceAll('-',''),
        command:'CANCEL_PC_UPDATE',payload:{plan_id}})});
    message('Maintenance plan cancelled and any durable task fence RELEASED.'+
      ' New work may resume. No installer or agent was operated.');
    await refresh();
  }catch(e){message('Cancellation failed: '+e.message,true);}
};

async function gitOperation(pathname){
  const ticket_id=$('git-ticket-id').value.trim();
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{2,99}$/.test(ticket_id)){message('Valid ticket ID required',true);return;}
  if(!confirm('Perform Owner-authorized Git verification for '+ticket_id+'? This will never merge main.'))return;
  try{
    const body={request_id:'git_'+crypto.randomUUID().replaceAll('-',''),ticket_id};
    const response=await request(pathname,{method:'POST',body:JSON.stringify(body)});
    message('Git operation accepted: '+JSON.stringify(response).slice(0,600));
    await refresh();
  }catch(e){message(e.message,true);}
}
$('merge-verify-consent').addEventListener('change',updatePrAction);
$('pr-review-inspect').onclick=async()=>{
  prReviewSnapshot=null;mergeVerifyPending=null;updatePrAction();
  const ticket=$('git-ticket-id').value.trim();
  if(!/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/.test(ticket)){
    value('pr-review-summary','Enter a valid exact ticket ID first.');return;
  }
  try{
    const snapshot=await request('/v7/owner/pr-review/'+encodeURIComponent(ticket));
    if(snapshot.ticket_id!==ticket||!gitHead.test(snapshot.expected_head_sha)||
       !Number.isSafeInteger(snapshot.pr_number)||snapshot.pr_number<1||
       snapshot.read_only!==true||snapshot.merge_performed!==false)
      throw Error('PR_REVIEW_SNAPSHOT_UNTRUSTED');
    prReviewSnapshot=snapshot;
    const x=snapshot.review||{};
    value('pr-review-summary',
      'GitHub PR #'+snapshot.pr_number+
      ' at '+snapshot.expected_head_sha+
      ' · '+(x.draft===true?'DRAFT':'Review/merge status')+
      ' · checks: '+(x.checks_passed===true?'PASS':'NOT VERIFIED')+
      ' · independent approvals: '+(x.independent_approvals??0)+
      '/'+(x.required_approvals??'?')+
      ' · ready for manual merge: '+(x.ready_for_manual_merge===true?'YES':'NO')+
      ' · blockers: '+(Array.isArray(x.blocks)?x.blocks.join(', '):'unavailable')+
      '. Read-only snapshot; never bypass GitHub branch protections.');
    updatePrAction();
  }catch(e){
    value('pr-review-summary','Review/CI inspection blocked: '+e.message);
    updatePrAction();
  }
};
$('verify-merge').onclick=async()=>{
  updatePrAction();if($('verify-merge').disabled)return;
  const snap=prReviewSnapshot;
  const intent=mergeVerifyPending||{
    request_id:'mergeverify_'+crypto.randomUUID().replaceAll('-',''),
    ticket_id:snap.ticket_id,
    expected_remote_head_sha:snap.expected_head_sha,
    expected_pr_number:snap.pr_number,
    owner_review_note:$('pr-owner-note').value.trim(),
    owner_confirmed_readonly_verification:true
  };
  if(!confirm('VERIFY EXTERNAL MERGE ONLY: exact GitHub PR #'+intent.expected_pr_number+
    ' at '+intent.expected_remote_head_sha+
    ' for ticket '+intent.ticket_id+
    '. Central will READ GitHub and mark DONE ONLY if remote merge, human review, exact HEAD/tree and CI all verify. This will NEVER merge or push main.'))return;
  mergeVerifyPending=intent;updatePrAction();
  try{
    const result=await request('/v7/tasks/verify-merge',{
      method:'POST',body:JSON.stringify(intent)});
    if(result.accepted!==true||result.ticket_id!==intent.ticket_id||
       result.status!=='DONE'||result.read_only!==true||
       result.merge_performed!==false||
       result.github?.headSha!==intent.expected_remote_head_sha||
       result.github?.prNumber!==intent.expected_pr_number)
      throw Error('MERGE_VERIFICATION_RECEIPT_UNTRUSTED');
    message('Exact externally merged PR verified at '+result.github.mergeSha+
      '. Ticket DONE. Central did NOT merge/push/deploy.');
    prReviewSnapshot=null;mergeVerifyPending=null;updatePrAction();
    await refresh();
  }catch(e){
    value('pr-review-summary','External merge NOT verified: '+e.message+
      '. Review real GitHub status. An ambiguous response may be retried ONLY with the same request ID and exact inputs.');
    message('Merge verification blocked/uncertain: '+e.message,true);
    updatePrAction();
  }
};
$('git-ticket-id').addEventListener('input',clearPrCreation);
for(const id of ['pr-confirm-head','pr-owner-note']){
  $(id).addEventListener('input',updatePrAction);
}
$('pr-consent').addEventListener('change',updatePrAction);
$('pr-preflight').onclick=async()=>{
  clearPrCreation();
  const ticket=$('git-ticket-id').value.trim();
  if(!/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/.test(ticket)){
    prStatus('Valid exact ticket ID required.');return;
  }
  try{
    const p=await request('/v7/owner/pr-preflight/'+encodeURIComponent(ticket));
    if(!p.git_published_verified||!gitHead.test(p.candidate_head_sha)||
       p.ticket_id!==ticket)throw Error('PR_PREFLIGHT_UNTRUSTED');
    prSelected=p;$('pr-expected-head').value=p.candidate_head_sha;
    prStatus(p.ready_for_owner_intent?
      'Ready only for ONE Owner-confirmed draft: '+p.repository+'/'+p.branch+
      ' from '+p.base_branch+' at '+p.candidate_head_sha:
      'Not ready: creation disabled, Master unavailable, PR already registered or pending Owner recovery.');
    updatePrAction();
  }catch(e){prStatus('PR preflight denied: '+e.message);}
};
$('draft-pr').onclick=async()=>{
  updatePrAction();if($('draft-pr').disabled)return;
  const p=prSelected;
  const intent={request_id:'prdraft_'+crypto.randomUUID().replaceAll('-',''),
    ticket_id:p.ticket_id,expected_remote_head_sha:p.candidate_head_sha,
    expected_candidate_tree_sha:p.candidate_tree_sha,
    owner_confirmed_draft_only:true,owner_review_note:$('pr-owner-note').value.trim()};
  if(!confirm('CREATE one real Draft PR for '+p.repository+'/'+p.branch+
    ' at exact head '+p.candidate_head_sha+' into '+p.base_branch+
    '? This is a GitHub WRITE (Draft PR only). A lost response requires Owner read-only recovery; NEVER create a second PR.'))return;
  prCreationAttempt=intent;updatePrAction();
  prStatus('One-shot PR creation intent submitted. Do not create again if outcome is uncertain.');
  try{
    const v=await request('/v7/git/pr-draft',{method:'POST',body:JSON.stringify(intent)});
    if(v.accepted!==true||v.head_sha!==p.candidate_head_sha||
       v.merge_performed!==false||v.draft!==true)
      throw Error('PR_RESPONSE_REVIEW_REQUIRED');
    prStatus('Draft PR '+v.url+' verified; external human review and required CI remain mandatory. NO merge.');
    await refresh();
  }catch(e){
    prStatus('PR outcome uncertain: '+e.message+
      '. DO NOT retry Create. Inspect GitHub then use the Owner read-only PR recovery queue.');
    message('Draft PR requires Owner reconciliation: '+e.message,true);
    refresh().catch(()=>{});
  }
};
for(const id of ['pr-recovery-confirm-head','pr-recovery-reason']){
  $(id).addEventListener('input',updatePrRecovery);
}
$('pr-recovery-consent').addEventListener('change',updatePrRecovery);
$('pr-recovery-clear').onclick=()=>{
  clearPrRecovery();
  value('pr-recovery-status','Cleared local selection; the durable Central attempt remains. NO second PR POST.');
};
$('pr-recovery-verify').onclick=async()=>{
  updatePrRecovery();if($('pr-recovery-verify').disabled)return;
  const j=prRecoverySelected;
  const intent=prRecoveryPending||{
    request_id:'prrecover_'+crypto.randomUUID().replaceAll('-',''),
    ticket_id:j.ticket_id,expected_remote_head_sha:j.remote_head_sha,
    reason:$('pr-recovery-reason').value.trim(),
    owner_confirmed_readonly_proof:true
  };
  if(!confirm('READ-ONLY GitHub inspection of an EXISTING Draft PR for '+
    j.ticket_id+' at '+j.remote_head_sha+'? No PR will be created, pushed or merged.'))return;
  prRecoveryPending=intent;updatePrRecovery();
  value('pr-recovery-status','Verifying existing remote PR read-only. Never resubmit Create.');
  try{
    const v=await request('/v7/git/pr-recover-readonly',{
      method:'POST',body:JSON.stringify(intent)});
    if(v.accepted!==true||v.head_sha!==j.remote_head_sha||
      v.recovered_readonly!==true||v.second_pr_create_attempt!==false)
      throw Error('PR_RECOVERY_RECEIPT_MISMATCH');
    clearPrRecovery();
    value('pr-recovery-status','Existing remote Draft PR '+v.url+
      ' verified. No new PR created. Human review and CI still required.');
    await refresh();
  }catch(e){
    value('pr-recovery-status','Read-only recovery uncertain: '+e.message+
      '. Retry this SAME recovery request only; NEVER re-create PR.');
    message('PR recovery not complete: '+e.message,true);
    updatePrRecovery();
  }
};


for(const id of ['git-recovery-confirm-sha','git-recovery-reason']){
  $(id).addEventListener('input',updateGitRecoveryAction);
}
$('git-recovery-consent').addEventListener('change',updateGitRecoveryAction);
$('git-recovery-clear').onclick=()=>{
  clearGitRecoveryReview();
  recoveryStatus('Review cleared locally. This does NOT revoke a Central receipt or retry a Git push.');
  refresh().catch(e=>message(e.message,true));
};
$('git-recovery-verify').onclick=async()=>{
  updateGitRecoveryAction();
  if($('git-recovery-verify').disabled)return;
  const intent=gitRecoveryPending||{
    request_id:'gitrecover_'+crypto.randomUUID().replaceAll('-',''),
    ticket_id:gitRecoverySelection.ticket_id,
    expected_master_epoch:gitRecoverySnapshot.epoch,
    candidate_head_sha:gitRecoverySelection.candidate_head_sha,
    reason:$('git-recovery-reason').value.trim(),
    owner_confirmed_readonly_proof:true
  };
  if(!confirm('Owner review only: verify exact GitHub HEAD '+intent.candidate_head_sha+
    ' for ticket '+intent.ticket_id+' against Central QA evidence? This performs READ-ONLY GitHub requests and no push or merge.'))return;
  // Keep this exact request ID in tab memory after any unknown network outcome.
  // It is intentionally not persisted in localStorage/cookies or a URL.
  gitRecoveryPending=intent;
  updateGitRecoveryAction();
  recoveryStatus('Checking read-only remote evidence. Do not run a Git push or task retry.');
  try{
    const result=await request('/v7/git/recover-remote-proof',{
      method:'POST',body:JSON.stringify({
        request_id:intent.request_id,ticket_id:intent.ticket_id,
        expected_master_epoch:intent.expected_master_epoch,
        reason:intent.reason,owner_confirmed_readonly_proof:true
      })});
    if(!result.accepted||result.ticket_id!==intent.ticket_id||
      result.remote_head_sha!==intent.candidate_head_sha||
      result.merge_performed!==false||result.automatic_retry_allowed!==false)
      throw new Error('UNEXPECTED_RECOVERY_RECEIPT_REVIEW_REQUIRED');
    clearGitRecoveryReview();
    recoveryStatus('Exact remote commit verified for '+intent.ticket_id+
      '; Git job confirmed, NO push or merge. Independent merge verification remains required.');
    await refresh();
  }catch(e){
    recoveryStatus('Recovery not confirmed: '+e.message+
      '. Retry with the same fields and request ID if the response was lost. Never repush based on this failure.');
    message('Git recovery not confirmed: '+e.message,true);
    updateGitRecoveryAction();
  }
};


// Explicit, tab-local full-replacement editor. No automatic read or write
// from the periodic dashboard refresh; no persistence of credentials/drafts.
let registrySnapshot=null,registryDraft=[],registryBusy=false,registryRevision=0;
const registryInputs=['provider-project','provider-agent','provider-kind','provider-account','provider-workspace'];
function registryStatus(message){value('provider-registry-status',message);}
function canonicalRegistryBindings(bindings){
  if(!Array.isArray(bindings)||bindings.length>100)throw Error('INVALID_REGISTRY_BINDINGS');
  const id=/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/;
  const account=/^account_[A-Za-z0-9_-]{3,64}$/;
  const workspace=/^workspace_[A-Za-z0-9_-]{3,96}$/;
  const unique=new Set(),workspaces=new Map(),accounts=new Map();
  const valid=(x,re)=>typeof x==='string'&&!/[\r\n]/.test(x)&&re.test(x);
  const canonical=bindings.map(b=>{
    if(!b||typeof b!=='object'||Array.isArray(b)||
       Object.keys(b).sort().join('|')!=='account_ref|agent_id|project_id|provider|workspace_ref'||
       !valid(b.project_id,id)||!valid(b.agent_id,id)||
       !['CHATGPT_WEB','GOOGLE_AI_STUDIO'].includes(b.provider)||
       !valid(b.account_ref,account)||!valid(b.workspace_ref,workspace))
      throw Error('INVALID_REGISTRY_BINDING');
    const assignment=[b.project_id,b.agent_id,b.provider].join('|').toLowerCase();
    const w=[b.provider,b.account_ref,b.workspace_ref].join('|').toLowerCase();
    const a=[b.project_id,b.provider,b.account_ref].join('|').toLowerCase();
    if(unique.has(assignment)||(workspaces.has(w)&&workspaces.get(w)!==b.project_id)||
       (accounts.has(a)&&accounts.get(a)!==b.workspace_ref))throw Error('CONFLICTING_REGISTRY_BINDING');
    unique.add(assignment);workspaces.set(w,b.project_id);accounts.set(a,b.workspace_ref);
    return {project_id:b.project_id,agent_id:b.agent_id,provider:b.provider,
      account_ref:b.account_ref,workspace_ref:b.workspace_ref};
  }).sort((a,b)=>{
    const x=[a.project_id,a.agent_id,a.provider].join('|'),y=[b.project_id,b.agent_id,b.provider].join('|');
    return x<y?-1:x>y?1:0;
  });
  // All accepted fields are ASCII, so JSON length is its UTF-8 byte count.
  if(JSON.stringify(canonical).length>16384)throw Error('REGISTRY_BYTE_LIMIT');
  return canonical;
}
function validatedRegistryRead(data){
  if(!data||typeof data!=='object'||Array.isArray(data)||
     !Number.isSafeInteger(data.version)||data.version<0||
     data.provider_mapping_verified!==false||data.automatic_execution_allowed!==false)
    throw Error('UNTRUSTED_REGISTRY_RESPONSE');
  const bindings=canonicalRegistryBindings(data.bindings);
  if(data.version===0){
    if(data.source!=='LEGACY_ENV_CONFIGURATION'||data.legacy_fallback_active!==true||
       data.registry_sha256!==null||bindings.length)throw Error('UNTRUSTED_REGISTRY_RESPONSE');
  }else if(data.source!=='MYSQL_OWNER_REGISTRY'||data.legacy_fallback_active!==false||
    typeof data.registry_sha256!=='string'||!/^[a-f0-9]{64}$/.test(data.registry_sha256))
    throw Error('UNTRUSTED_REGISTRY_RESPONSE');
  return {version:data.version,bindings,source:data.source,digest:data.registry_sha256};
}
function registryControls(){
  const editable=Boolean(key&&registrySnapshot&&!registryBusy&&!$('dashboard').hidden);
  $('provider-registry-load').disabled=registryBusy;
  for(const id of registryInputs)$(id).disabled=!editable;
  $('provider-registry-add').disabled=!editable;
  $('provider-registry-consent').disabled=!editable;
  const changed=registrySnapshot&&(registrySnapshot.version===0||
    JSON.stringify(registryDraft)!==JSON.stringify(registrySnapshot.bindings));
  const unadded=registryInputs.some(id=>id!=='provider-kind'&&$(id).value!=='');
  $('provider-registry-save').disabled=!editable||!changed||unadded||!$('provider-registry-consent').checked;
}
function renderProviderRegistry(){
  const body=$('provider-registry-rows');body.replaceChildren();
  value('provider-registry-version',registrySnapshot?
    'Version '+registrySnapshot.version+' · '+registryDraft.length+' draft bindings':'Not loaded');
  for(const [i,b] of registryDraft.entries()){
    const tr=document.createElement('tr');
    for(const v of [b.project_id,b.agent_id,b.provider,b.account_ref,b.workspace_ref])cell(tr,v);
    const td=document.createElement('td'),button=document.createElement('button');
    button.type='button';button.textContent='Remove from draft';button.className='outline';
    button.disabled=registryBusy||!registrySnapshot;
    const selectedRevision=registryRevision;
    button.onclick=()=>{
      if(registryBusy||!registrySnapshot||registryRevision!==selectedRevision)return;
      registryDraft=registryDraft.filter((_,index)=>index!==i);
      registryRevision++;$('provider-registry-consent').checked=false;
      registryStatus('Local draft changed. Review the entire list before saving.');
      renderProviderRegistry();
    };
    td.append(button);tr.append(td);body.append(tr);
  }
  registryControls();
}
function resetProviderRegistry(reason){
  registryRevision++;registryBusy=false;registrySnapshot=null;registryDraft=[];
  for(const id of registryInputs)$(id).value=id==='provider-kind'?'CHATGPT_WEB':'';
  $('provider-registry-consent').checked=false;registryStatus(reason);renderProviderRegistry();
}
$('provider-registry-load').onclick=async()=>{
  if(!key||registryBusy||$('dashboard').hidden)return;
  if(registrySnapshot&&!confirm('Discard the local draft and load the current Central registry?'))return;
  const session=ownerSessionVersion,originalKey=key,revision=++registryRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&registryRevision===revision&&!$('dashboard').hidden;
  registrySnapshot=null;registryDraft=[];registryBusy=true;
  for(const id of registryInputs)$(id).value=id==='provider-kind'?'CHATGPT_WEB':'';
  $('provider-registry-consent').checked=false;renderProviderRegistry();
  registryStatus('Loading authoritative registry…');
  try{
    const data=validatedRegistryRead(await request('/v7/owner/provider-registry',{redirect:'error'}));
    if(!current())return;
    registrySnapshot=data;registryDraft=data.bindings.map(b=>({...b}));
    registryStatus(data.version===0?
      'Version 0: legacy declarations are NOT listed. Build the entire intended list before initialization.':
      'Current Central revision loaded. All changes remain local until explicitly saved.');
  }catch{if(current())registryStatus('Registry unavailable or invalid. No edit or save allowed.');}
  finally{if(current()){registryBusy=false;renderProviderRegistry();}}
};
$('provider-registry-add').onclick=()=>{
  if(!key||registryBusy||!registrySnapshot||$('dashboard').hidden)return;
  const b={project_id:$('provider-project').value,agent_id:$('provider-agent').value,
    provider:$('provider-kind').value,account_ref:$('provider-account').value,
    workspace_ref:$('provider-workspace').value};
  try{
    registryDraft=canonicalRegistryBindings([...registryDraft,b]);
    registryRevision++;$('provider-registry-consent').checked=false;
    for(const id of registryInputs)if(id!=='provider-kind')$(id).value='';
    registryStatus('Added to local draft only. Review entire list before saving.');
    renderProviderRegistry();
  }catch{registryStatus('Invalid, duplicate, conflicting or oversized binding. Draft unchanged.');}
};
for(const id of registryInputs)$(id).addEventListener('input',()=>{
  $('provider-registry-consent').checked=false;registryControls();
});
$('provider-registry-consent').addEventListener('change',registryControls);
$('provider-registry-save').onclick=async()=>{
  registryControls();if($('provider-registry-save').disabled)return;
  const expected=registrySnapshot.version,bindings=canonicalRegistryBindings(registryDraft);
  const warning=expected===0?' This supersedes ALL legacy declarations.':'';
  if(!confirm('Replace registry version '+expected+' with '+bindings.length+' bindings?'+warning+
    (bindings.length===0?' This removes all local declarations.':'')+' No provider sessions are changed.'))return;
  const session=ownerSessionVersion,originalKey=key,revision=++registryRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&registryRevision===revision&&!$('dashboard').hidden;
  const request_id='provider_'+crypto.randomUUID().replaceAll('-','');
  registryBusy=true;$('provider-registry-consent').checked=false;renderProviderRegistry();
  registryStatus('Saving reviewed replacement once; verifying current revision…');
  try{
    const receipt=await request('/v7/owner/command',{method:'POST',redirect:'error',
      body:JSON.stringify({request_id,command:'REPLACE_PROVIDER_REGISTRY',payload:{expected_version:expected,bindings}})});
    if(!current())return;
    const state=receipt?.state;
    if(receipt?.accepted!==true||receipt.receipt_id!==request_id||state?.registry_version!==expected+1||
       state.binding_count!==bindings.length||state.provider_mapping_verified!==false||
       state.automatic_execution_allowed!==false||typeof state.registry_sha256!=='string'||
       !/^[a-f0-9]{64}$/.test(state.registry_sha256))throw Error('REGISTRY_RECEIPT_MISMATCH');
    const readback=validatedRegistryRead(await request('/v7/owner/provider-registry',{redirect:'error'}));
    if(!current())return;
    if(readback.version!==state.registry_version||readback.digest!==state.registry_sha256||
       JSON.stringify(readback.bindings)!==JSON.stringify(bindings))throw Error('REGISTRY_CHANGED_AFTER_SAVE');
    registrySnapshot=readback;registryDraft=readback.bindings.map(b=>({...b}));
    registryStatus('Saved and read back exact version '+readback.version+'. Local declarations only; no provider permission verified.');
  }catch{
    if(!current())return;
    registrySnapshot=null;registryDraft=[];
    registryStatus('Save not verified. It may have committed or been rejected. Reload current registry before any new change. No automatic retry.');
  }finally{if(current()){registryBusy=false;renderProviderRegistry();}}
};


// Owner-only provider recovery. Explicit observation and one-shot closure,
// never a task requeue or a remote provider action.
let providerRecovery=null,providerRecoveryBusy=false,providerRecoveryRevision=0;
const providerRecoveryChecks=['provider-recovery-session','provider-recovery-worktree','provider-recovery-no-retry'];
const providerRecoveryId=/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/;
function providerRecoveryControls(){
  const eligible=Boolean(key&&!$('dashboard').hidden&&!providerRecoveryBusy&&
    providerRecovery?.owner_resolution_eligible&&$('provider-recovery-ticket').value===providerRecovery.ticket_id);
  $('provider-recovery-load').disabled=providerRecoveryBusy;
  $('provider-recovery-ticket').disabled=providerRecoveryBusy;
  $('provider-recovery-attempt').disabled=!eligible;
  for(const id of providerRecoveryChecks)$(id).disabled=!eligible;
  $('provider-recovery-close').disabled=!eligible||
    $('provider-recovery-attempt').value!==providerRecovery?.attempt?.attempt_id||
    !providerRecoveryChecks.every(id=>$(id).checked===true);
}
function resetProviderRecovery(reason,clearTicket=false){
  providerRecoveryRevision++;providerRecovery=null;providerRecoveryBusy=false;
  if(clearTicket)$('provider-recovery-ticket').value='';
  $('provider-recovery-attempt').value='';
  for(const id of providerRecoveryChecks)$(id).checked=false;
  value('provider-recovery-status',reason);providerRecoveryControls();
}
function validateProviderRecovery(data,ticket){
  if(!data||data.ticket_id!==ticket||typeof data.ticket_status!=='string'||
     data.read_only!==true||data.automatic_execution_allowed!==false||
     data.automatic_reassignment_allowed!==false||data.provider_mapping_verified!==false||
     typeof data.owner_resolution_eligible!=='boolean')throw Error('PROVIDER_RECOVERY_RESPONSE_INVALID');
  const x=data.attempt;
  if(x===null){
    if(data.owner_resolution_eligible)throw Error('PROVIDER_RECOVERY_RESPONSE_INVALID');
  }else{
    const fields='agent_id|attempt_id|binding_sha256|checkpoint_generation|checkpoint_sha256|context_sha256|epoch|lease_id|provider|registry_version|resolution|state|ticket_id';
    const hash=v=>typeof v==='string'&&v.length===64&&/^[a-f0-9]{64}$/.test(v);
    const id=v=>typeof v==='string'&&!/[\r\n]/.test(v)&&providerRecoveryId.test(v);
    if(!x||Object.keys(x).sort().join('|')!==fields||x.ticket_id!==ticket||
       typeof x.attempt_id!=='string'||!/^attempt_[a-f0-9]{32}$/.test(x.attempt_id)||
       !id(x.agent_id)||!id(x.lease_id)||!['CHATGPT_WEB','GOOGLE_AI_STUDIO'].includes(x.provider)||
       !['OPEN','INTERRUPTED','CLOSED'].includes(x.state)||
       ![x.epoch,x.registry_version,x.checkpoint_generation].every(v=>Number.isSafeInteger(v)&&v>0)||
       ![x.binding_sha256,x.checkpoint_sha256,x.context_sha256].every(hash)||
       (x.state==='CLOSED'?!['WORKER_CHECKPOINT','OWNER_REVIEW'].includes(x.resolution):x.resolution!==null)||
       (data.owner_resolution_eligible&&(data.ticket_status!=='RECONCILIATION_REQUIRED'||x.state==='CLOSED')))
      throw Error('PROVIDER_RECOVERY_RESPONSE_INVALID');
  }
  return data;
}
function renderProviderRecovery(data){
  const x=data.attempt;
  value('provider-recovery-status',x?[
    'Ticket: '+data.ticket_id+' / '+data.ticket_status,
    'Attempt: '+x.attempt_id+' / '+x.state,
    'Agent: '+x.agent_id+' / Provider: '+x.provider,
    'Original epoch: '+x.epoch+' / Registry version: '+x.registry_version,
    'Checkpoint generation: '+x.checkpoint_generation,
    'Checkpoint SHA-256: '+x.checkpoint_sha256,
    'Context digest (declared, not transmitted-byte proof): '+x.context_sha256,
    data.owner_resolution_eligible?'Eligible for independent Owner review ONLY.':'Not eligible for Owner closure. No retry or reassignment.'
  ].join('\n'):'No recorded attempt. This does not prove no external activity.');
}
$('provider-recovery-ticket').addEventListener('input',()=>{
  if(!providerRecoveryBusy)resetProviderRecovery('Ticket changed. Inspect current attempt.');
});
$('provider-recovery-attempt').addEventListener('input',providerRecoveryControls);
for(const id of providerRecoveryChecks)$(id).addEventListener('change',providerRecoveryControls);
$('provider-recovery-load').onclick=async()=>{
  if(!key||providerRecoveryBusy||$('dashboard').hidden)return;
  const ticket=$('provider-recovery-ticket').value;
  resetProviderRecovery('Inspecting current recorded attempt…');
  if(typeof ticket!=='string'||/[\r\n]/.test(ticket)||!providerRecoveryId.test(ticket)){
    value('provider-recovery-status','Enter exact ticket ID.');return;
  }
  const session=ownerSessionVersion,originalKey=key,revision=++providerRecoveryRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&providerRecoveryRevision===revision&&!$('dashboard').hidden;
  providerRecoveryBusy=true;providerRecoveryControls();
  try{
    const data=validateProviderRecovery(await request('/v7/owner/provider-attempt/'+encodeURIComponent(ticket),{redirect:'error'}),ticket);
    if(!current())return;
    providerRecovery=data;renderProviderRecovery(data);
  }catch{if(current())value('provider-recovery-status','Inspection unavailable or invalid. HOLD; no closure permitted.');}
  finally{if(current()){providerRecoveryBusy=false;providerRecoveryControls();}}
};
$('provider-recovery-close').onclick=async()=>{
  providerRecoveryControls();if($('provider-recovery-close').disabled)return;
  const ticket=providerRecovery.ticket_id,attempt=providerRecovery.attempt.attempt_id;
  if(!confirm('Record independently reviewed closure of '+attempt+' on '+ticket+'? No task requeue or provider action.'))return;
  const session=ownerSessionVersion,originalKey=key,revision=++providerRecoveryRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&providerRecoveryRevision===revision&&!$('dashboard').hidden;
  const request_id='provider_review_'+crypto.randomUUID().replaceAll('-','');
  providerRecoveryBusy=true;providerRecoveryControls();
  value('provider-recovery-status','Recording Owner review once; verifying current attempt…');
  try{
    const receipt=await request('/v7/owner/command',{method:'POST',redirect:'error',body:JSON.stringify({
      request_id,command:'RESOLVE_PROVIDER_ATTEMPT',payload:{ticket_id:ticket,attempt_id:attempt,
        external_session_reviewed:true,worktree_reviewed:true,no_automatic_retry_confirmed:true}})});
    if(!current())return;
    const state=receipt?.state;
    if(receipt?.accepted!==true||receipt.receipt_id!==request_id||state?.ticket_id!==ticket||
       state.attempt_id!==attempt||state.state!=='CLOSED'||state.owner_review_recorded!==true||
       state.automatic_execution_allowed!==false||state.automatic_reassignment_allowed!==false)
      throw Error('PROVIDER_RECOVERY_RECEIPT_INVALID');
    const data=validateProviderRecovery(await request('/v7/owner/provider-attempt/'+encodeURIComponent(ticket),{redirect:'error'}),ticket);
    if(!current())return;
    if(data.attempt?.attempt_id!==attempt||data.attempt.state!=='CLOSED'||
       data.attempt.resolution!=='OWNER_REVIEW'||data.owner_resolution_eligible)
      throw Error('PROVIDER_RECOVERY_READBACK_REQUIRED');
    resetProviderRecovery('Owner review recorded and exact closure read back. Separate task reconciliation remains required. No provider action or reassignment.');
  }catch{
    if(current())resetProviderRecovery('Closure not verified. It may have committed or been rejected. Inspect current attempt before another decision. No automatic retry.');
  }
};


// Owner-only cancellation of an absent admission receipt. No automatic retry.
let batchRecovery=null,batchRecoveryBusy=false,batchRecoveryRevision=0;
const batchFields=['agent','project','request','digest','order'];
const batchChecks=['evidence','no-retry'];
function batchInput(){
  const field=k=>$('batch-recovery-'+k).value;
  const k={agent_id:field('agent'),project_id:field('project'),request_id:field('request'),
    preview_sha256:field('digest'),plan_order:field('order').split(/\r?\n/)};
  const validId=x=>typeof x==='string'&&!/[\r\n]/.test(x)&&providerRecoveryId.test(x);
  if(![k.agent_id,k.project_id,k.request_id].every(validId)||
     k.preview_sha256.length!==64||!/^[a-f0-9]{64}$/.test(k.preview_sha256)||
     k.plan_order.length<2||k.plan_order.length>10||!k.plan_order.every(validId)||
     new Set(k.plan_order.map(x=>x.toLowerCase())).size!==k.plan_order.length)
    throw Error('Enter exact original IDs, digest and ordered tickets (2–10 lines, no blank lines).');
  return k;
}
function batchRecoveryControls(){
  let same=false;
  try{same=JSON.stringify(batchInput())===JSON.stringify(batchRecovery?.input);}catch{}
  const eligible=Boolean(key&&!$('dashboard').hidden&&!batchRecoveryBusy&&same&&batchRecovery?.data.owner_cancellation_eligible);
  for(const f of batchFields)$('batch-recovery-'+f).disabled=batchRecoveryBusy;
  for(const f of batchChecks)$('batch-recovery-'+f).disabled=!eligible;
  $('batch-recovery-load').disabled=batchRecoveryBusy;
  $('batch-recovery-cancel').disabled=!eligible||!batchChecks.every(f=>$('batch-recovery-'+f).checked===true);
}
function resetBatchRecovery(reason,clear=false){
  batchRecoveryRevision++;batchRecovery=null;batchRecoveryBusy=false;
  if(clear)for(const f of batchFields)$('batch-recovery-'+f).value='';
  for(const f of batchChecks)$('batch-recovery-'+f).checked=false;
  value('batch-recovery-status',reason);batchRecoveryControls();
}
function validateBatchObservation(d,k){
  if(!d||d.read_only!==true||d.automatic_execution_allowed!==false||
     ['agent_id','project_id','request_id','preview_sha256'].some(f=>d[f]!==k[f])||
     JSON.stringify(d.plan_order)!==JSON.stringify(k.plan_order)||
     !['NO_RECEIPT','HOLD_TICKET_CONFLICT','ADMITTED','ADMISSION_CANCELLED'].includes(d.state)||
     d.owner_cancellation_eligible!==(d.state==='NO_RECEIPT'))throw Error('BATCH_RECOVERY_RESPONSE_INVALID');
  if(d.state==='ADMISSION_CANCELLED'){
    const x=d.resolution;
    if(!x||x.state!==d.state||x.owner_review_recorded!==true||x.automatic_execution_allowed!==false||
       ['agent_id','project_id','request_id','preview_sha256'].some(f=>x[f]!==k[f])||
       JSON.stringify(x.plan_order)!==JSON.stringify(k.plan_order)||
       typeof x.resolution_id!=='string'||!/^batch_cancel_[a-f0-9]{32}$/.test(x.resolution_id)||
       !Number.isSafeInteger(x.epoch)||x.epoch<1)throw Error('BATCH_RECOVERY_RESOLUTION_INVALID');
  }
  if(d.state==='ADMITTED'&&(!d.receipt||d.receipt.accepted!==true||
     d.receipt.project_id!==k.project_id||d.receipt.request_id!==k.request_id||
     d.receipt.preview_sha256!==k.preview_sha256||
     JSON.stringify(d.receipt.plan_order)!==JSON.stringify(k.plan_order)||
     d.receipt.automatic_execution_allowed!==false))
    throw Error('BATCH_RECOVERY_RECEIPT_INVALID');
  return d;
}
const batchObservation=k=>request('/v7/owner/master-batch/inspect',{method:'POST',redirect:'error',body:JSON.stringify(k)});
for(const f of batchFields)$('batch-recovery-'+f).addEventListener('input',()=>{
  if(!batchRecoveryBusy)resetBatchRecovery('Input changed. Inspect exact admission again.');
});
for(const f of batchChecks)$('batch-recovery-'+f).addEventListener('change',batchRecoveryControls);
$('batch-recovery-load').onclick=async()=>{
  if(!key||batchRecoveryBusy||$('dashboard').hidden)return;
  resetBatchRecovery('Inspecting exact original admission…');
  let input;
  try{input=batchInput();}catch(e){value('batch-recovery-status',e.message);return;}
  const session=ownerSessionVersion,originalKey=key,revision=++batchRecoveryRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&batchRecoveryRevision===revision&&!$('dashboard').hidden;
  batchRecoveryBusy=true;batchRecoveryControls();
  try{
    const data=validateBatchObservation(await batchObservation(input),input);
    if(!current())return;
    batchRecovery={input,data};
    value('batch-recovery-status',data.state==='NO_RECEIPT'?
      'No receipt or listed ticket IDs found in current DB. NOT proof of non-admission. Independent review required before permanently blocking original request.':
      data.state==='HOLD_TICKET_CONFLICT'?'HOLD: at least one original ticket ID exists. No cancellation permitted.':
      data.state==='ADMITTED'?'Historical admission exists. Do not cancel or duplicate.':
      'Original request permanently blocked by Owner resolution '+data.resolution.resolution_id+'. No execution permission.');
  }catch{if(current())value('batch-recovery-status','Inspection unavailable or invalid. HOLD.');}
  finally{if(current()){batchRecoveryBusy=false;batchRecoveryControls();}}
};
$('batch-recovery-cancel').onclick=async()=>{
  batchRecoveryControls();if($('batch-recovery-cancel').disabled)return;
  const input=batchRecovery.input;
  if(!confirm('Permanently block original request '+input.request_id+' for '+input.agent_id+'? No new work authorized.'))return;
  const session=ownerSessionVersion,originalKey=key,revision=++batchRecoveryRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&batchRecoveryRevision===revision&&!$('dashboard').hidden;
  batchRecoveryBusy=true;batchRecoveryControls();
  const request_id='batch_review_'+crypto.randomUUID().replaceAll('-','');
  value('batch-recovery-status','Recording cancellation once; verifying current durable marker…');
  try{
    const receipt=await request('/v7/owner/command',{method:'POST',redirect:'error',body:JSON.stringify({
      request_id,command:'CANCEL_MASTER_BATCH_ADMISSION',payload:{...input,evidence_reviewed:true,no_retry_confirmed:true}})});
    if(!current())return;
    const x=receipt?.state;
    if(receipt?.accepted!==true||receipt.receipt_id!==request_id||x?.state!=='ADMISSION_CANCELLED'||
       x.owner_review_recorded!==true||x.automatic_execution_allowed!==false)throw Error('BATCH_RECOVERY_RECEIPT_INVALID');
    const data=validateBatchObservation(await batchObservation(input),input);
    if(!current())return;
    if(data.state!=='ADMISSION_CANCELLED'||data.resolution.resolution_id!==x.resolution_id)
      throw Error('BATCH_RECOVERY_READBACK_REQUIRED');
    resetBatchRecovery('Exact permanent cancellation read back. Original approved Desktop can inspect its receipt and close its local hold. No automatic retry or new task authorization.');
  }catch{if(current())resetBatchRecovery('Cancellation not verified. Inspect current admission before another decision. No automatic retry.');}
};


// Exact per-attempt Owner readings, not estimates or provider API authority.
let usageSnapshot=null,usageBusy=false,usageRevision=0;
const usageCount=s=>typeof s==='string'&&/^(?:0|[1-9][0-9]{0,9})$/.test(s)&&Number(s)<=1000000000?Number(s):null;
const usageHash=s=>typeof s==='string'&&s.length===64&&/^[a-f0-9]{64}$/.test(s);
function usageReading(){
  const a=usageSnapshot?.attempts.find(x=>x.attempt_id===$('usage-attempt').value&&x.owner_recording_eligible);
  const input=usageCount($('usage-input').value),output=usageCount($('usage-output').value),
    rawCached=$('usage-cached').value,cached=usageCount(rawCached);
  if(!a||usageSnapshot.ticket_id!==$('usage-ticket').value||input===null||output===null||
     (rawCached!==''&&(cached===null||cached>input))||!$('usage-reviewed').checked)return null;
  return {ticket_id:usageSnapshot.ticket_id,attempt_id:a.attempt_id,context_sha256:a.context_sha256,
    input_tokens:input,output_tokens:output,cached_input_tokens:cached,evidence_reviewed:true};
}
function usageControls(){
  const enabled=Boolean(key&&!$('dashboard').hidden&&!usageBusy&&usageSnapshot&&
    usageSnapshot.ticket_id===$('usage-ticket').value&&usageSnapshot.attempts.some(x=>x.owner_recording_eligible));
  $('usage-ticket').disabled=usageBusy;$('usage-load').disabled=usageBusy;
  for(const f of ['attempt','input','output','cached','reviewed'])$('usage-'+f).disabled=!enabled;
  $('usage-save').disabled=!enabled||!usageReading();
}
function resetUsage(message,clear=false){
  usageRevision++;usageSnapshot=null;usageBusy=false;
  if(clear)$('usage-ticket').value='';
  $('usage-attempt').replaceChildren();$('usage-attempt').value='';
  for(const f of ['input','output','cached'])$('usage-'+f).value='';
  $('usage-reviewed').checked=false;value('usage-status',message);usageControls();
}
function validateUsage(d,ticket){
  if(!d||d.ticket_id!==ticket||d.read_only!==true||d.provider_usage_verified!==false||
     d.quota_verified!==false||d.automatic_execution_allowed!==false||
     !Array.isArray(d.attempts)||d.attempts.length>100||!Array.isArray(d.totals)||d.totals.length!==2)
    throw Error('PROVIDER_USAGE_RESPONSE_INVALID');
  const providers=['CHATGPT_WEB','GOOGLE_AI_STUDIO'],seen=new Set();
  const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000;
  for(const a of d.attempts){
    if(!a||typeof a.attempt_id!=='string'||!/^attempt_[a-f0-9]{32}$/.test(a.attempt_id)||seen.has(a.attempt_id)||
       !providers.includes(a.provider)||!['OPEN','INTERRUPTED','CLOSED'].includes(a.state)||!usageHash(a.context_sha256)||
       a.owner_recording_eligible!==(a.state==='CLOSED'&&a.usage===null))throw Error('PROVIDER_USAGE_RESPONSE_INVALID');
    seen.add(a.attempt_id);
    if(a.usage!==null){
      const r=a.usage;
      if(a.state!=='CLOSED'||r.ticket_id!==ticket||r.attempt_id!==a.attempt_id||r.context_sha256!==a.context_sha256||
         r.provider!==a.provider||r.source!=='OWNER_ATTESTED_PROVIDER_DISPLAY'||r.evidence_reviewed!==true||
         r.provider_usage_verified!==false||r.quota_verified!==false||r.automatic_execution_allowed!==false||
         !count(r.input_tokens)||!count(r.output_tokens)||
         (r.cached_input_tokens!==null&&(!count(r.cached_input_tokens)||r.cached_input_tokens>r.input_tokens))||
         !usageHash(r.usage_sha256))throw Error('PROVIDER_USAGE_RESPONSE_INVALID');
    }
  }
  for(let i=0;i<providers.length;i++){
    const p=providers[i],t=d.totals[i],all=d.attempts.filter(a=>a.provider===p),known=all.filter(a=>a.usage!==null);
    if(!t||t.provider!==p||t.attempt_count!==all.length||t.recorded_attempt_count!==known.length||
       t.unknown_attempt_count!==all.length-known.length||
       t.recorded_input_tokens!==known.reduce((n,a)=>n+a.usage.input_tokens,0)||
       t.recorded_output_tokens!==known.reduce((n,a)=>n+a.usage.output_tokens,0)||
       t.recorded_cached_input_tokens!==known.reduce((n,a)=>n+(a.usage.cached_input_tokens??0),0)||
       t.cached_input_unknown_record_count!==known.filter(a=>a.usage.cached_input_tokens===null).length)
      throw Error('PROVIDER_USAGE_TOTALS_INVALID');
  }
  return d;
}
function displayUsage(d){
  usageSnapshot=d;
  const sel=$('usage-attempt');sel.replaceChildren();
  const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Choose exact closed attempt';sel.append(placeholder);
  for(const a of d.attempts.filter(x=>x.owner_recording_eligible)){
    const opt=document.createElement('option');opt.value=a.attempt_id;opt.textContent=a.attempt_id+' / '+a.provider+' / context '+a.context_sha256;sel.append(opt);
  }
  sel.value='';for(const f of ['input','output','cached'])$('usage-'+f).value='';
  $('usage-reviewed').checked=false;
  value('usage-status','OWNER-ATTESTED COUNTS ONLY — unknown attempts are not zero; cached input is a subset.\n'+JSON.stringify(d,null,2));
}
$('usage-ticket').addEventListener('input',()=>{if(!usageBusy)resetUsage('Ticket changed. Inspect again.');});
for(const f of ['attempt','input','output','cached'])$('usage-'+f).addEventListener('input',()=>{
  $('usage-reviewed').checked=false;usageControls();
});
$('usage-reviewed').addEventListener('change',usageControls);
const fetchUsage=ticket=>request('/v7/owner/provider-usage/'+encodeURIComponent(ticket),{redirect:'error'});
$('usage-load').onclick=async()=>{
  if(!key||usageBusy||$('dashboard').hidden)return;
  const ticket=$('usage-ticket').value;resetUsage('Inspecting historical usage…');
  if(!providerRecoveryId.test(ticket)||/[\r\n]/.test(ticket)){value('usage-status','Enter exact ticket ID.');return;}
  const session=ownerSessionVersion,originalKey=key,revision=++usageRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&usageRevision===revision&&!$('dashboard').hidden;
  usageBusy=true;usageControls();
  try{const d=validateUsage(await fetchUsage(ticket),ticket);if(current())displayUsage(d);}
  catch{if(current())value('usage-status','Usage history unavailable or invalid. HOLD.');}
  finally{if(current()){usageBusy=false;usageControls();}}
};
$('usage-save').onclick=async()=>{
  usageControls();if($('usage-save').disabled)return;
  const payload=usageReading();
  if(!payload||!confirm('Permanently record independently observed counts for '+payload.attempt_id+'? No provider verification or execution authorization.'))return;
  const session=ownerSessionVersion,originalKey=key,revision=++usageRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&usageRevision===revision&&!$('dashboard').hidden;
  usageBusy=true;usageControls();
  const request_id='usage_'+crypto.randomUUID().replaceAll('-','');
  try{
    const receipt=await request('/v7/owner/command',{method:'POST',redirect:'error',body:JSON.stringify({
      request_id,command:'RECORD_PROVIDER_USAGE',payload})});
    if(!current())return;
    const r=receipt?.state;
    if(receipt?.accepted!==true||receipt.receipt_id!==request_id||!r||
       Object.entries(payload).some(([k,v])=>r[k]!==v)||!usageHash(r.usage_sha256)||
       r.provider_usage_verified!==false||r.quota_verified!==false||r.automatic_execution_allowed!==false)
      throw Error('PROVIDER_USAGE_RECEIPT_INVALID');
    const d=validateUsage(await fetchUsage(payload.ticket_id),payload.ticket_id);
    if(!current())return;
    const saved=d.attempts.find(a=>a.attempt_id===payload.attempt_id)?.usage;
    if(!saved||saved.usage_sha256!==r.usage_sha256||Object.entries(payload).some(([k,v])=>saved[k]!==v))
      throw Error('PROVIDER_USAGE_READBACK_REQUIRED');
    displayUsage(d);
  }catch{if(current())resetUsage('Reading not verified. Inspect current usage before any new decision. No automatic retry.');}
  finally{if(current()){usageBusy=false;usageControls();}}
};

// Exact worker assignment review; no automatic retry, dispatch or lease.
let assignmentReview=null,assignmentBusy=false,assignmentRevision=0;
const assignmentId=x=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const assignmentSha=x=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const assignmentPositive=x=>Number.isSafeInteger(x)&&x>0;
function assignmentControls(){
  const d=assignmentReview,held=d?.assignment?.state==='AUTHORIZED';
  const live=Boolean(key&&!$('dashboard').hidden&&!assignmentBusy&&d&&d.ticket_id===$('assignment-ticket').value);
  for(const f of ['ticket','agent','node','load'])$('assignment-'+f).disabled=assignmentBusy;
  $('assignment-reviewed').disabled=!live;
  $('assignment-authorize').disabled=!live||held||d?.ticket_status!=='READY'||!$('assignment-reviewed').checked||
    !assignmentId($('assignment-agent').value)||!assignmentId($('assignment-node').value);
  $('assignment-cancel').disabled=!live||!held||!$('assignment-reviewed').checked;
}
function resetAssignment(message,clear=false){
  assignmentRevision++;assignmentReview=null;assignmentBusy=false;
  if(clear)for(const f of ['ticket','agent','node'])$('assignment-'+f).value='';
  $('assignment-reviewed').checked=false;value('assignment-status',message);assignmentControls();
}
function validateAssignmentState(a,ticket){
  if(!a||a.schema!=='SUTRADHAR_OWNER_ASSIGNMENT_V1'||a.ticket_id!==ticket||
     typeof a.assignment_id!=='string'||a.assignment_id.length!==43||!/^assignment_[a-f0-9]{32}$/.test(a.assignment_id)||
     !['AUTHORIZED','CANCELLED','CONSUMED'].includes(a.state)||
     ![a.project_id,a.agent_id,a.node_id].every(assignmentId)||!assignmentSha(a.baseline_sha)||
     !assignmentPositive(a.epoch)||!assignmentPositive(a.ticket_version)||
     !assignmentPositive(a.issued_at_ms)||!assignmentPositive(a.expires_at_ms)||
     a.expires_at_ms-a.issued_at_ms!==300000)throw Error('ASSIGNMENT_STATE_INVALID');
  return a;
}
function validateAssignmentReview(d,ticket){
  if(!d||d.schema!=='SUTRADHAR_OWNER_ASSIGNMENT_REVIEW_V1'||d.ticket_id!==ticket||
     !assignmentId(d.project_id)||!assignmentSha(d.baseline_sha)||!assignmentPositive(d.ticket_version)||
     !Number.isSafeInteger(d.epoch)||d.epoch<0||typeof d.ticket_status!=='string'||
     typeof d.expired!=='boolean'||typeof d.stale!=='boolean'||d.read_only!==true||
     d.automatic_execution_allowed!==false||d.lease_granted!==false)throw Error('ASSIGNMENT_REVIEW_INVALID');
  if(d.assignment!==null){
    const a=validateAssignmentState(d.assignment,ticket);
    if(a.project_id!==d.project_id||(a.state!=='AUTHORIZED'&&(d.expired||d.stale)))throw Error('ASSIGNMENT_REVIEW_INVALID');
  }else if(d.expired||d.stale)throw Error('ASSIGNMENT_REVIEW_INVALID');
  return d;
}
function displayAssignment(d){
  assignmentReview=d;$('assignment-reviewed').checked=false;
  value('assignment-status','READ-ONLY — no execution permission. '+(d.expired||d.stale?'HOLD: explicit Owner cancellation required. ':'')+'\n'+JSON.stringify(d,null,2));
  assignmentControls();
}
const fetchAssignment=t=>request('/v7/owner/assignment/'+encodeURIComponent(t),{redirect:'error'});
$('assignment-ticket').addEventListener('input',()=>{if(!assignmentBusy)resetAssignment('Ticket changed. Inspect again.');});
for(const f of ['agent','node'])$('assignment-'+f).addEventListener('input',()=>{
  $('assignment-reviewed').checked=false;assignmentControls();
});
$('assignment-reviewed').addEventListener('change',assignmentControls);
$('assignment-load').onclick=async()=>{
  if(!key||assignmentBusy||$('dashboard').hidden)return;
  const ticket=$('assignment-ticket').value;resetAssignment('Inspecting exact ticket…');
  if(!assignmentId(ticket)){value('assignment-status','Enter an exact ticket ID.');return;}
  const session=ownerSessionVersion,originalKey=key,revision=++assignmentRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&assignmentRevision===revision&&!$('dashboard').hidden&&$('assignment-ticket').value===ticket;
  assignmentBusy=true;assignmentControls();
  try{const d=validateAssignmentReview(await fetchAssignment(ticket),ticket);if(current())displayAssignment(d);}
  catch{if(current())value('assignment-status','Assignment inspection unavailable or invalid. HOLD.');}
  finally{if(current()){assignmentBusy=false;assignmentControls();}}
};
async function submitAssignment(cancel){
  assignmentControls();if($(cancel?'assignment-cancel':'assignment-authorize').disabled)return;
  const d=assignmentReview;
  const payload=cancel?{ticket_id:d.ticket_id,assignment_id:d.assignment.assignment_id,evidence_reviewed:true}:
    {ticket_id:d.ticket_id,project_id:d.project_id,baseline_sha:d.baseline_sha,ticket_version:d.ticket_version,
      epoch:d.epoch,agent_id:$('assignment-agent').value,node_id:$('assignment-node').value,
      evidence_reviewed:true,no_execution_confirmed:true};
  if(!confirm(cancel?'Cancel exact assignment '+payload.assignment_id+'? Ordinary claim rules resume; no lease revoked.':
    'Authorize a five-minute claim by '+payload.agent_id+' on '+payload.node_id+' for '+payload.ticket_id+'? No task is started.'))return;
  const session=ownerSessionVersion,originalKey=key,revision=++assignmentRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&assignmentRevision===revision&&!$('dashboard').hidden&&$('assignment-ticket').value===d.ticket_id;
  assignmentBusy=true;assignmentControls();
  const request_id='assignment_review_'+crypto.randomUUID().replaceAll('-','');
  try{
    const receipt=await request('/v7/owner/command',{method:'POST',redirect:'error',body:JSON.stringify({
      request_id,command:cancel?'CANCEL_WORKER_ASSIGNMENT':'AUTHORIZE_WORKER_ASSIGNMENT',payload})});
    if(!current())return;
    const a=validateAssignmentState(receipt?.state,d.ticket_id);
    if(receipt?.accepted!==true||receipt.receipt_id!==request_id||a.state!==(cancel?'CANCELLED':'AUTHORIZED')||
       a.automatic_execution_allowed!==false||a.lease_granted!==false||
       Object.entries(payload).filter(([k])=>!['evidence_reviewed','no_execution_confirmed'].includes(k)).some(([k,v])=>a[k]!==v))
      throw Error('ASSIGNMENT_RECEIPT_INVALID');
    const actual=validateAssignmentReview(await fetchAssignment(d.ticket_id),d.ticket_id);
    if(!current())return;
    if(actual.assignment?.assignment_id!==a.assignment_id||actual.assignment.state!==a.state)
      throw Error('ASSIGNMENT_READBACK_REQUIRED');
    displayAssignment(actual);
  }catch{if(current())resetAssignment('Assignment change not verified. Inspect current durable state before another decision. No automatic retry.');}
  finally{if(current()){assignmentBusy=false;assignmentControls();}}
}
$('assignment-authorize').onclick=()=>submitAssignment(false);
$('assignment-cancel').onclick=()=>submitAssignment(true);

// Exact upstream ancestry review; independent of assignment and QA authority.
let upstreamRevision=0,upstreamBusy=false;
function resetUpstreamReview(message,clear=false){
  upstreamRevision++;upstreamBusy=false;
  if(clear)$('upstream-ticket').value='';
  value('upstream-status',message);$('upstream-load').disabled=false;
}
function validateUpstreamReview(d,ticket){
  const positive=x=>Number.isSafeInteger(x)&&x>0;
  const id=x=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
  const sha=x=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
  const errors=['UPSTREAM_LEDGER_REVIEW_REQUIRED','UPSTREAM_READ_TOKEN_NOT_CONFIGURED','UPSTREAM_BASELINE_NOT_REMOTE_TIP',
    'UPSTREAM_BASELINE_TREE_INVALID','UPSTREAM_ANCESTRY_NOT_ESTABLISHED','UPSTREAM_REMOTE_READ_UNAVAILABLE'];
  const blockers=['DEPENDENCY_IDENTITY_MISMATCH','DEPENDENCY_NOT_DONE','DEPENDENCY_GIT_JOB_EVIDENCE_MISSING',
    'DEPENDENCY_QA_EVIDENCE_MISSING','DEPENDENCY_MERGE_RECEIPT_INVALID'];
  if(!d||d.schema!=='SUTRADHAR_UPSTREAM_BASELINE_REVIEW_V1'||d.ticket_id!==ticket||
     !id(d.project_id)||!sha(d.baseline_sha)||!positive(d.ticket_version)||!positive(d.observed_at_ms)||
     !Number.isSafeInteger(d.epoch)||d.epoch<0||typeof d.ticket_status!=='string'||
     typeof d.repository!=='string'||typeof d.base_branch!=='string'||
     d.read_only!==true||d.upstream_content_verified!==false||d.combined_qa_verified!==false||
     d.automatic_assignment_allowed!==false||d.automatic_execution_allowed!==false||d.claim_authorized!==false||
     typeof d.remote_baseline_tip_matched!=='boolean'||!['NO_DEPENDENCIES','BLOCKED','ANCESTRY_MATCHED'].includes(d.state)||
     !Array.isArray(d.dependencies)||d.dependencies.length>10||
     new Set(d.dependencies.map(x=>String(x?.dependency_id).toLowerCase())).size!==d.dependencies.length||
     (d.baseline_tree_sha!==null&&!sha(d.baseline_tree_sha))||
     d.dependencies.some(x=>!x||!id(x.dependency_id)||(x.version!==null&&!positive(x.version))||
       (x.status!==null&&typeof x.status!=='string')||(x.merge_sha!==null&&!sha(x.merge_sha))||
       (x.blocker!==null&&!blockers.includes(x.blocker))||typeof x.ancestry_verified!=='boolean'||
       (x.ancestry_verified&&(!sha(x.merge_sha)||x.status!=='DONE'||x.blocker!==null||!positive(x.version)))))
    throw Error('UPSTREAM_REVIEW_INVALID');
  if(d.state==='NO_DEPENDENCIES'&&(d.dependencies.length||d.error_code!==null||d.remote_baseline_tip_matched||d.baseline_tree_sha!==null))
    throw Error('UPSTREAM_REVIEW_INVALID');
  if(d.state==='ANCESTRY_MATCHED'&&(!d.dependencies.length||d.error_code!==null||!d.remote_baseline_tip_matched||
       !sha(d.baseline_tree_sha)||d.dependencies.some(x=>!x.ancestry_verified)))throw Error('UPSTREAM_REVIEW_INVALID');
  if(d.state==='BLOCKED'&&(!d.dependencies.length||!errors.includes(d.error_code)||
       (d.remote_baseline_tip_matched!==sha(d.baseline_tree_sha))||
       (!d.remote_baseline_tip_matched&&d.dependencies.some(x=>x.ancestry_verified))))throw Error('UPSTREAM_REVIEW_INVALID');
  return d;
}
$('upstream-ticket').addEventListener('input',()=>resetUpstreamReview('Ticket changed. Inspect again.'));
$('upstream-load').onclick=async()=>{
  if(!key||upstreamBusy||$('dashboard').hidden)return;
  const ticket=$('upstream-ticket').value;
  resetUpstreamReview('Inspecting exact completed dependency receipts and remote ancestry…');
  if(!assignmentId(ticket)){value('upstream-status','Enter exact ticket ID.');return;}
  const session=ownerSessionVersion,originalKey=key,revision=++upstreamRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&upstreamRevision===revision&&
    !$('dashboard').hidden&&$('upstream-ticket').value===ticket;
  upstreamBusy=true;$('upstream-load').disabled=true;
  try{
    const d=validateUpstreamReview(await request('/v7/owner/upstream-baseline/'+encodeURIComponent(ticket),{redirect:'error'}),ticket);
    if(!current())return;
    value('upstream-status',(d.state==='ANCESTRY_MATCHED'?
      'Point-in-time ancestry matched. Upstream content may have changed or been reverted. Combined QA and claim authority NOT established.':
      d.state==='NO_DEPENDENCIES'?'No direct dependencies declared; no remote observation performed.':'HOLD: upstream ancestry not fully established.')+
      '\n'+JSON.stringify(d,null,2));
  }catch{if(current())value('upstream-status','Upstream inspection unavailable or invalid. HOLD. No claim or execution authorized.');}
  finally{if(current()){upstreamBusy=false;$('upstream-load').disabled=false;}}
};

// Preparation-only combined QA manifest: never starts a combined test.
let combinedQaRevision=0,combinedQaBusy=false;
function resetCombinedQaReview(message,clear=false){
  combinedQaRevision++;combinedQaBusy=false;
  if(clear){$('combined-qa-project').value='';$('combined-qa-tickets').value='';}
  value('combined-qa-status',message);$('combined-qa-load').disabled=false;
}
function combinedQaInput(){
  const project_id=$('combined-qa-project').value,raw=$('combined-qa-tickets').value;
  if(raw.length>1020||!assignmentId(project_id))throw Error('INVALID_COMBINED_QA_SELECTION');
  const ticket_ids=raw.split(/\r?\n/).filter(x=>x!=='').sort();
  if(ticket_ids.length<2||ticket_ids.length>10||!ticket_ids.every(assignmentId)||
     new Set(ticket_ids.map(x=>x.toLowerCase())).size!==ticket_ids.length)throw Error('INVALID_COMBINED_QA_SELECTION');
  return {project_id,ticket_ids};
}
function validateCombinedQaReview(d,input){
  const hash=x=>typeof x==='string'&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
  const sha=x=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
  const flags=['combined_tree_verified','combined_qa_verified','baseline_remote_verified','semantic_independence_verified',
    'automatic_execution_allowed','merge_authorized','provider_sent'];
  if(!d||d.schema!=='SUTRADHAR_COMBINED_QA_REVIEW_V1'||d.project_id!==input.project_id||
     JSON.stringify(d.ticket_ids)!==JSON.stringify(input.ticket_ids)||d.read_only!==true||
     flags.some(k=>d[k]!==false)||!['PREPARATION_REVIEW_READY','HOLD'].includes(d.state)||
     !Number.isSafeInteger(d.epoch)||d.epoch<0||!Number.isSafeInteger(d.observed_at_ms)||d.observed_at_ms<=0||
     !Array.isArray(d.items)||d.items.length!==input.ticket_ids.length||
     !Array.isArray(d.global_blockers)||!Array.isArray(d.conflicts)||
     !Array.isArray(d.excluded_combined_qa_node_ids)||d.excluded_combined_qa_node_ids.length>10||
     d.excluded_combined_qa_node_ids.some(x=>!assignmentId(x))||
     d.items.some((t,i)=>!t||t.ticket_id!==input.ticket_ids[i]||!Number.isSafeInteger(t.version)||t.version<1||
       !sha(t.baseline_sha)||!hash(t.scope_sha256)||(t.contract_sha256!==null&&!hash(t.contract_sha256))||
       !Array.isArray(t.blockers)))throw Error('COMBINED_QA_RESPONSE_INVALID');
  if(d.state==='HOLD'){
    if(d.manifest!==null||d.manifest_sha256!==null||(!d.global_blockers.length&&!d.items.some(t=>t.blockers.length)))
      throw Error('COMBINED_QA_RESPONSE_INVALID');
  }else{
    const m=d.manifest;
    if(!m||m.schema!=='SUTRADHAR_COMBINED_QA_PREPARATION_V1'||m.project_id!==d.project_id||m.epoch!==d.epoch||
       !hash(d.manifest_sha256)||!sha(m.baseline_sha)||d.global_blockers.length||d.conflicts.length||
       JSON.stringify(m.candidates)!==JSON.stringify(d.items)||
       JSON.stringify(m.excluded_combined_qa_node_ids)!==JSON.stringify(d.excluded_combined_qa_node_ids)||
       d.items.some(t=>t.blockers.length||t.status!=='INTEGRATING'||t.baseline_sha!==m.baseline_sha||
         !sha(t.candidate_head_sha)||!sha(t.candidate_tree_sha)||!hash(t.contract_sha256)||!assignmentId(t.developer_node_id)||
         !t.individual_qa||!hash(t.individual_qa.evidence_sha256)||!hash(t.individual_qa.bundle_sha256)||
         !hash(t.individual_qa.archive_sha256)||!hash(t.individual_qa.image_sha256)||!assignmentId(t.individual_qa.qa_agent_id)||
         !assignmentId(t.individual_qa.qa_node_id)||!d.excluded_combined_qa_node_ids.includes(t.developer_node_id)))
      throw Error('COMBINED_QA_RESPONSE_INVALID');
  }
  return d;
}
for(const f of ['project','tickets'])$('combined-qa-'+f).addEventListener('input',()=>resetCombinedQaReview('Selection changed. Inspect again.'));
$('combined-qa-load').onclick=async()=>{
  if(!key||combinedQaBusy||$('dashboard').hidden)return;
  let input;
  resetCombinedQaReview('Reviewing selected candidate evidence…');
  try{input=combinedQaInput();}catch{value('combined-qa-status','Enter an exact project ID and 2–10 distinct ticket IDs, one per line.');return;}
  const session=ownerSessionVersion,originalKey=key,revision=++combinedQaRevision;
  const current=()=>key===originalKey&&ownerSessionVersion===session&&combinedQaRevision===revision&&!$('dashboard').hidden;
  combinedQaBusy=true;$('combined-qa-load').disabled=true;
  try{
    const d=validateCombinedQaReview(await request('/v7/owner/combined-qa-review',{method:'POST',redirect:'error',body:JSON.stringify(input)}),input);
    if(!current())return;
    value('combined-qa-status',(d.state==='PREPARATION_REVIEW_READY'?
      'Preparation manifest only. Central digest supplied; actual combined tree, remote baseline and combined QA NOT verified.':
      'HOLD: selected candidates do not satisfy preparation review.')+
      ' No execution or merge authorized.\n'+JSON.stringify(d,null,2));
  }catch{if(current())value('combined-qa-status','Combined QA preparation unavailable or invalid. HOLD. No execution or merge authorized.');}
  finally{if(current()){combinedQaBusy=false;$('combined-qa-load').disabled=false;}}
};

// Explicit combined QA intent only; no sandbox start from the Owner browser.
let grantView=null,grantBusy=false,grantRevision=0;
const grantHash=x=>typeof x==='string'&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
const grantFields=['agent','node','image','proof'];
function combinedGrantPayload(){
  const raw=$('combined-grant-proof').value;
  if(raw.length>16000)throw Error('COMBINED_GRANT_PROOF');
  const p=JSON.parse(raw),qa_agent_id=$('combined-grant-agent').value,qa_node_id=$('combined-grant-node').value,
    image_sha256=$('combined-grant-image').value;
  if(!p||p.schema!=='SUTRADHAR_LOCAL_COMBINED_TREE_V1'||!assignmentId(p.project_id)||
     !assignmentId(qa_agent_id)||!assignmentId(qa_node_id)||!grantHash(image_sha256)||!grantHash(p.manifest_sha256)||
     !grantHash(p.archive_sha256)||!grantHash(p.proof_sha256)||!Array.isArray(p.candidates)||p.candidates.length<2||
     p.candidates.length>10||p.candidates.some(t=>!assignmentId(t?.ticket_id))||
     new Set(p.candidates.map(t=>t.ticket_id.toLowerCase())).size!==p.candidates.length||
     p.execution_authorized!==false||p.merge_authorized!==false||p.combined_qa_verified!==false)
    throw Error('COMBINED_GRANT_PROOF');
  return {project_id:p.project_id,ticket_ids:p.candidates.map(t=>t.ticket_id).sort(),manifest_sha256:p.manifest_sha256,
    local_proof:p,qa_agent_id,qa_node_id,image_sha256,evidence_reviewed:true,no_execution_confirmed:true};
}
function grantControls(){
  const live=Boolean(key&&!$('dashboard').hidden&&!grantBusy&&grantView);
  const state=grantView?.grant?.state;
  let valid=false;try{combinedGrantPayload();valid=true;}catch{}
  for(const f of [...grantFields,'inspect'])$('combined-grant-'+f).disabled=grantBusy;
  $('combined-grant-download').disabled=!live||state!=='AUTHORIZED'||grantView.expired||grantView.stale_epoch;
  $('combined-grant-reviewed').disabled=!live;
  $('combined-grant-reconciled').disabled=!live||state!=='START_RESERVED';
  const consent=live&&$('combined-grant-reviewed').checked;
  $('combined-grant-authorize').disabled=!consent||grantView.active||!valid;
  $('combined-grant-cancel').disabled=!consent||state!=='AUTHORIZED';
  $('combined-grant-close').disabled=!consent||state!=='START_RESERVED'||!$('combined-grant-reconciled').checked;
}
function resetCombinedGrant(message,clear=false){
  grantRevision++;grantView=null;grantBusy=false;
  if(clear)for(const f of grantFields)$('combined-grant-'+f).value='';
  $('combined-grant-reviewed').checked=false;$('combined-grant-reconciled').checked=false;
  value('combined-grant-status',message);grantControls();
}
function validateGrantState(g){
  const positive=x=>Number.isSafeInteger(x)&&x>0;
  if(!g||g.schema!=='SUTRADHAR_COMBINED_QA_GRANT_V1'||!/^combinedqa_[a-f0-9]{32}$/.test(g.grant_id||'')||
     String(g.grant_id).length!==43||!['AUTHORIZED','START_RESERVED','CANCELLED','CLOSED'].includes(g.state)||
     ![g.project_id,g.qa_agent_id,g.qa_node_id,g.qa_boot_id].every(assignmentId)||
     ![g.manifest_sha256,g.proof_sha256,g.archive_sha256,g.image_sha256,g.qa_key_sha256].every(grantHash)||
     typeof g.combined_tree_sha!=='string'||g.combined_tree_sha.length!==40||!/^[a-f0-9]{40}$/.test(g.combined_tree_sha)||
     !positive(g.epoch)||!positive(g.issued_at_ms)||!positive(g.expires_at_ms)||g.expires_at_ms-g.issued_at_ms!==300000||
     !positive(g.archive_size_bytes)||g.archive_size_bytes>32*1024*1024||g.archive_size_bytes%512!==0||
     !Array.isArray(g.ticket_ids)||g.ticket_ids.length<2||g.ticket_ids.length>10||!g.ticket_ids.every(assignmentId)||
     new Set(g.ticket_ids.map(x=>x.toLowerCase())).size!==g.ticket_ids.length||
     JSON.stringify(g.ticket_ids)!==JSON.stringify([...g.ticket_ids].sort()))throw Error('COMBINED_GRANT_RESPONSE');
  const started=['START_RESERVED','CLOSED'].includes(g.state),closed=['CANCELLED','CLOSED'].includes(g.state);
  if(started?(!positive(g.start_reserved_at_ms)||g.start_reserved_at_ms<g.issued_at_ms||g.start_reserved_at_ms>=g.expires_at_ms):g.start_reserved_at_ms!==null)
    throw Error('COMBINED_GRANT_RESPONSE');
  if(closed?(!positive(g.closed_at_ms)||g.closed_at_ms<(g.start_reserved_at_ms??g.issued_at_ms)):g.closed_at_ms!==null)
    throw Error('COMBINED_GRANT_RESPONSE');
  return g;
}
const grantNoAuthority=d=>d&&['manual_execution_authorized','automatic_execution_allowed','combined_qa_verified','merge_authorized'].every(k=>d[k]===false);
function validateGrantView(d){
  if(!d||d.schema!=='SUTRADHAR_COMBINED_QA_GRANT_REVIEW_V1'||!grantNoAuthority(d)||d.read_only!==true||
     !Number.isSafeInteger(d.epoch)||d.epoch<0||!Number.isSafeInteger(d.observed_at_ms)||d.observed_at_ms<=0||
     !['active','expired','stale_epoch'].every(k=>typeof d[k]==='boolean'))throw Error('COMBINED_GRANT_RESPONSE');
  const g=d.grant===null?null:validateGrantState(d.grant);
  if(d.active!==Boolean(g&&['AUTHORIZED','START_RESERVED'].includes(g.state))||
     d.expired!==Boolean(g?.state==='AUTHORIZED'&&d.observed_at_ms>=g.expires_at_ms)||
     d.stale_epoch!==Boolean(g?.state==='AUTHORIZED'&&g.epoch!==d.epoch))throw Error('COMBINED_GRANT_RESPONSE');
  return d;
}
function displayGrant(d){
  grantView=d;$('combined-grant-reviewed').checked=false;$('combined-grant-reconciled').checked=false;
  value('combined-grant-status',(d.expired||d.stale_epoch||d.grant?.state==='START_RESERVED'?'HOLD: reconcile current grant. ':'')+
    'Intent only; no execution, combined QA or merge authority.\n'+JSON.stringify(d,null,2));grantControls();
}
const fetchGrant=()=>request('/v7/owner/combined-qa-grant',{redirect:'error'});
for(const f of grantFields)$('combined-grant-'+f).addEventListener('input',()=>{
  $('combined-grant-reviewed').checked=false;$('combined-grant-reconciled').checked=false;grantControls();
});
for(const f of ['reviewed','reconciled'])$('combined-grant-'+f).addEventListener('change',grantControls);
$('combined-grant-inspect').onclick=async()=>{
  if(!key||grantBusy||$('dashboard').hidden)return;
  resetCombinedGrant('Inspecting durable combined QA grant…');
  const session=ownerSessionVersion,original=key,rev=++grantRevision;
  const current=()=>ownerSessionVersion===session&&key===original&&grantRevision===rev&&!$('dashboard').hidden;
  grantBusy=true;grantControls();
  try{const d=validateGrantView(await fetchGrant());if(current())displayGrant(d);}
  catch{if(current())value('combined-grant-status','Grant inspection unavailable or invalid. HOLD.');}
  finally{if(current()){grantBusy=false;grantControls();}}
};
async function submitCombinedGrant(action){
  grantControls();if($('combined-grant-'+action).disabled)return;
  const payload=action==='authorize'?combinedGrantPayload():
    {grant_id:grantView.grant.grant_id,evidence_reviewed:true,...(action==='close'?{local_attempt_reconciled:true}:{})};
  if(!confirm(action==='authorize'?'Authorize one combined QA intent for '+payload.qa_agent_id+' on '+payload.qa_node_id+'? No execution allowed.':
    action==='cancel'?'Cancel unused grant '+payload.grant_id+'?':'Close exact reconciled start hold '+payload.grant_id+'? This does not establish a QA pass.'))return;
  const session=ownerSessionVersion,original=key,rev=++grantRevision,request_id='combined_grant_'+crypto.randomUUID().replaceAll('-','');
  const current=()=>ownerSessionVersion===session&&key===original&&grantRevision===rev&&!$('dashboard').hidden;
  grantBusy=true;grantControls();
  try{
    const command=action==='authorize'?'AUTHORIZE_COMBINED_QA':action==='cancel'?'CANCEL_COMBINED_QA':'CLOSE_COMBINED_QA';
    const receipt=await request('/v7/owner/command',{method:'POST',redirect:'error',body:JSON.stringify({request_id,command,payload})});
    if(!current())return;
    const g=validateGrantState(receipt?.state?.grant);
    if(receipt?.accepted!==true||receipt.receipt_id!==request_id||!grantNoAuthority(receipt.state)||
       g.state!==(action==='authorize'?'AUTHORIZED':action==='cancel'?'CANCELLED':'CLOSED')||
       (action==='authorize'?(g.project_id!==payload.project_id||g.qa_agent_id!==payload.qa_agent_id||
         g.qa_node_id!==payload.qa_node_id||g.manifest_sha256!==payload.manifest_sha256||
         g.image_sha256!==payload.image_sha256||g.proof_sha256!==payload.local_proof.proof_sha256||
         g.archive_sha256!==payload.local_proof.archive_sha256||JSON.stringify(g.ticket_ids)!==JSON.stringify(payload.ticket_ids)):
         g.grant_id!==payload.grant_id))throw Error('COMBINED_GRANT_RECEIPT');
    const d=validateGrantView(await fetchGrant());
    if(!current())return;
    if(d.grant?.grant_id!==g.grant_id||d.grant.state!==g.state)throw Error('COMBINED_GRANT_READBACK');
    displayGrant(d);
  }catch{if(current())resetCombinedGrant('Grant change not verified. Inspect current durable state. No automatic retry.');}
  finally{if(current()){grantBusy=false;grantControls();}}
}
for(const action of ['authorize','cancel','close'])$('combined-grant-'+action).onclick=()=>submitCombinedGrant(action);

$('combined-grant-download').onclick=()=>{
  grantControls();if($('combined-grant-download').disabled)return;
  const blob=new Blob([JSON.stringify(grantView,null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  try{a.href=url;a.download='combined-qa-grant-'+grantView.grant.grant_id+'.json';a.click();}
  finally{setTimeout(()=>URL.revokeObjectURL(url),0);}
};
