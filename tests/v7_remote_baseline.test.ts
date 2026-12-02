import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {inspectRemoteBaseline} from '../v7/remote_baseline.ts';
const require=createRequire(import.meta.url);
const {validateRemoteBaselineSnapshot,inspectMasterRemoteBaseline}=require('../apps/desktop/master-remote-baseline.cjs');
const baseline='a'.repeat(40),tree='b'.repeat(40),other='c'.repeat(40);
const input={repo:'example/repository',baseBranch:'release/main',baseline,tree,token:'fixture-only'};
const ref={ref:'refs/heads/release/main',object:{type:'commit',sha:baseline}};
const commit={sha:baseline,tree:{sha:tree}};
function fixture(pages:any[],calls:any[]=[]){
  return async(url:string,init?:RequestInit)=>{
    calls.push([url,init?.method,init?.redirect,init?.credentials]);
    const page=pages.shift();if(page instanceof Error)throw page;
    return new Response(JSON.stringify(page),{headers:{'content-type':'application/json'}});
  };
}
test('independent remote baseline checks exact ref twice and tree once, using GET only',async()=>{
  const calls:any[]=[];
  assert.deepEqual(await inspectRemoteBaseline({...input,fetcher:fixture([ref,commit,ref],calls)}),{matched:true,commit_sha:baseline,tree_sha:tree});
  assert.deepEqual(calls.map(c=>c[0]),[
    'https://api.github.com/repos/example/repository/git/ref/heads/release/main',
    'https://api.github.com/repos/example/repository/git/commits/'+baseline,
    'https://api.github.com/repos/example/repository/git/ref/heads/release/main']);
  assert.ok(calls.every(c=>c[1]==='GET'&&c[2]==='error'&&c[3]==='omit'));
});
for(const [label,patch] of [
  ['repo traversal',{repo:'../repository'}],['repo suffix',{repo:'example/repository?x'}],
  ['repo URL',{repo:'https://example.com/a/b'}],['branch traversal',{baseBranch:'a/../b'}],
  ['branch empty component',{baseBranch:'a//b'}],['branch lock',{baseBranch:'main.lock'}],
  ['branch newline',{baseBranch:'main\n'}],['branch leading slash',{baseBranch:'/main'}],
  ['branch ending dot',{baseBranch:'main.'}],['commit invalid',{baseline:'a'.repeat(39)}],
  ['tree invalid',{tree:'B'.repeat(40)}]
] as const)test('remote baseline refuses '+label+' before network',async()=>{
  let calls=0;const r=await inspectRemoteBaseline({...input,...patch,fetcher:async()=>{calls++;throw Error('unexpected');}});
  assert.deepEqual(r,{matched:false,error_code:'REMOTE_BASELINE_INPUT_INVALID'});assert.equal(calls,0);
});
test('absent dedicated read credential fails without outbound request',async()=>{
  const r=await inspectRemoteBaseline({...input,token:'',fetcher:async()=>{throw Error('unexpected');}});
  assert.deepEqual(r,{matched:false,error_code:'REMOTE_BASELINE_NOT_CONFIGURED'});
});
for(const [label,pages,error_code] of [
  ['moved first ref',[{...ref,object:{type:'commit',sha:other}}],'REMOTE_BASELINE_REF_MOVED'],
  ['moved second ref',[ref,commit,{...ref,object:{type:'commit',sha:other}}],'REMOTE_BASELINE_REF_MOVED'],
  ['wrong exact ref',[{...ref,ref:'refs/heads/other'}],'REMOTE_BASELINE_REF_INVALID'],
  ['wrong object type',[{...ref,object:{type:'tag',sha:baseline}}],'REMOTE_BASELINE_REF_INVALID'],
  ['wrong tree',[ref,{...commit,tree:{sha:other}}],'REMOTE_BASELINE_TREE_MISMATCH'],
  ['wrong commit',[ref,{...commit,sha:other}],'REMOTE_BASELINE_TREE_MISMATCH'],
  ['missing tree',[ref,{sha:baseline}],'REMOTE_BASELINE_TREE_MISMATCH'],
  ['network error',[new Error('private token fixture')],'REMOTE_BASELINE_READ_UNAVAILABLE']
] as const)test('remote baseline denies '+label,async()=>{
  assert.deepEqual(await inspectRemoteBaseline({...input,fetcher:fixture([...pages])}),{matched:false,error_code});
});
const observed={project_id:'project_alpha',repository:input.repo,base_branch:input.baseBranch,baseline_sha:baseline,tree_sha:tree,
  local_tracking_ref_verified:true,remote_freshness_verified:false,baseline_verified:false,automatic_execution_allowed:false};
const agentId='agent_master',epoch=5;
const response=()=>({schema:'SUTRADHAR_REMOTE_BASELINE_SNAPSHOT_V1',read_only:true,agent_id:agentId,project_id:observed.project_id,
  epoch,repository:observed.repository,base_branch:observed.base_branch,baseline_sha:baseline,tree_sha:tree,
  observed_at_ms:Date.now(),remote_snapshot_matches_local:true,baseline_verified:false,
  upstream_changes_in_baseline_verified:false,automatic_admission_allowed:false,automatic_execution_allowed:false});
for(const [key,value] of Object.entries({agent_id:'agent_other',project_id:'project_other',epoch:6,repository:'other/repo',
  base_branch:'main',baseline_sha:other,tree_sha:other,observed_at_ms:0,read_only:false,remote_snapshot_matches_local:false,
  baseline_verified:true,upstream_changes_in_baseline_verified:true,automatic_admission_allowed:true,automatic_execution_allowed:true,
  secret:'unexpected'}))test('Desktop remote baseline response rejects '+key,()=>{
  assert.throws(()=>validateRemoteBaselineSnapshot({...response(),[key]:value},{agentId,epoch,observed}),/RESPONSE_INVALID/);
});
test('Desktop signs only exact fixed remote baseline route and no token or checkout path',async()=>{
  let signed:any;
  const signer={signWorkerAction:(x:any)=>{signed=x;return {uri:'/v7/tasks/plan-batch/remote-baseline',body:JSON.stringify(x.payload),headers:{'x-test':'fixture'}};}};
  const result=await inspectMasterRemoteBaseline({origin:'https://central.example.com',agentId,epoch,observed,signer,
    fetcher:async(url:string,init:any)=>{
      assert.equal(url,'https://central.example.com/v7/tasks/plan-batch/remote-baseline');
      assert.equal(init.method,'POST');assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');
      assert.deepEqual(JSON.parse(init.body),{agent_id:agentId,expected_master_epoch:epoch,project_id:observed.project_id,baseline_sha:baseline,tree_sha:tree});
      return new Response(JSON.stringify(response()),{headers:{'content-type':'application/json'}});
    }});
  assert.equal(signed.operation,'plan-batch-remote-baseline');assert.equal(result.remote_snapshot_matches_local,true);
  assert.equal(result.automatic_admission_allowed,false);
});
