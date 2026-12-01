'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {constructCombinedTree,validatePreparation}=require('../apps/desktop/combined-tree.cjs');
const {main}=require('../scripts/ops/combined-tree.cjs');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const jsonHash=x=>digest(JSON.stringify(x));
const hash=x=>String(x).padStart(64,'0');
const git=(repo,...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024}).trim();
function fixture(n=2,options={}){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sutradhar-combined-fixture-'));
  const repo=path.join(tmp,'trusted'),baseBundle=path.join(tmp,'baseline.bundle');
  fs.mkdirSync(repo);
  try{
    git(repo,'init','-b','main');git(repo,'config','user.name','QA fixture');git(repo,'config','user.email','fixture@example.invalid');
    fs.mkdirSync(path.join(repo,'src'));
    for(let i=0;i<n;i++)fs.writeFileSync(path.join(repo,'src','file_'+i+'.ts'),'export const value=0;\n');
    fs.writeFileSync(path.join(repo,'README.md'),'baseline\n');
    if(options.baselineAlias){fs.mkdirSync(path.join(repo,'src','CON'));fs.writeFileSync(path.join(repo,'src','CON','x'),'bad path');}
    if(options.attrs)fs.writeFileSync(path.join(repo,'.gitattributes'),'src/*.ts filter=custom\n');
    git(repo,'add','.');git(repo,'commit','-m','baseline');
    const baseline=git(repo,'rev-parse','HEAD'),baselineTree=git(repo,'rev-parse','HEAD^{tree}');
    git(repo,'bundle','create',baseBundle,'HEAD');
    const project_id='project_alpha',repository='owner/repo',candidates=[],candidateBundles=[],scopes=[];
    for(let i=0;i<n;i++){
      const ticket_id='ticket_'+String(i).padStart(3,'0'),branch_name='ai/'+ticket_id,developer_agent_id='agent_dev_'+i,
        developer_node_id='node_'+i.toString(16).padStart(32,'0'),scope='src/file_'+i+'.ts';
      git(repo,'checkout','-b',branch_name,baseline);
      if(options.badHistory&&i===0){
        fs.writeFileSync(path.join(repo,'README.md'),'outside scope\n');
        git(repo,'add','.');git(repo,'commit','-m','outside scope');
        fs.writeFileSync(path.join(repo,'README.md'),'baseline\n');
      }
      if(options.deletion&&i===0)fs.unlinkSync(path.join(repo,scope));
      else fs.writeFileSync(path.join(repo,scope),'export const value='+String(i+1)+';\n');
      const newFile='src/add_'+i+'.ts';
      const write_scopes=options.additions?[scope,newFile].sort():[scope];
      if(options.additions)fs.writeFileSync(path.join(repo,newFile),'export const added='+i+';\n');
      if(options.largeBlob&&i===0)fs.writeFileSync(path.join(repo,scope),Buffer.alloc(25*1024*1024,65));
      git(repo,'add','-A');git(repo,'commit','-m','candidate '+i);
      const candidate_head_sha=git(repo,'rev-parse','HEAD'),candidate_tree_sha=git(repo,'rev-parse','HEAD^{tree}');
      const bundle=path.join(tmp,ticket_id+'.bundle');
      git(repo,'bundle','create',bundle,'HEAD','^'+baseline);
      const bytes=fs.readFileSync(bundle),bundle_sha256=digest(bytes);
      const sidecar={schema:1,kind:'CENTRAL_CONFIRMED_CANDIDATE_BUNDLE',ticket_id,project_id,repository,
        branch_name,baseline_sha:baseline,candidate_head_sha,candidate_tree_sha,worker_agent_id:developer_agent_id,
        write_scopes,bundle_size_bytes:bytes.length,bundle_sha256,qa_approved:false,git_published:false};
      fs.writeFileSync(bundle+'.json',JSON.stringify(sidecar));
      candidates.push({ticket_id,version:5,status:'INTEGRATING',risk:'LOW',baseline_sha:baseline,branch_name,
        candidate_head_sha,candidate_tree_sha,developer_agent_id,developer_node_id,
        individual_qa:{receipt_id:'12345678-1234-4123-8123-'+String(i+1).padStart(12,'0'),
          qa_agent_id:'agent_qa_'+i,qa_node_id:'node_'+(100+i).toString(16).padStart(32,'0'),evidence_sha256:hash(i+1),
          review_proposal_id:'qaev_'+hash(i+10),bundle_sha256,archive_sha256:hash(i+20),image_sha256:hash(i+30)},
        blockers:[],scope_sha256:jsonHash(write_scopes),contract_sha256:jsonHash([])});
      candidateBundles.push(bundle);scopes.push(write_scopes);
    }
    git(repo,'checkout','main');
    // Independent expected tree from fixture source, not from builder output.
    let expectedTree=null;
    if(!options.badHistory&&!options.deletion&&!options.largeBlob&&!options.baselineAlias&&!options.attrs){
      git(repo,'checkout','-b','fixture_expected',baseline);
      for(let i=0;i<n;i++){
        fs.writeFileSync(path.join(repo,'src','file_'+i+'.ts'),'export const value='+String(i+1)+';\n');
        if(options.additions)fs.writeFileSync(path.join(repo,'src','add_'+i+'.ts'),'export const added='+i+';\n');
      }
      git(repo,'add','-A');expectedTree=git(repo,'write-tree');
      git(repo,'reset','--hard',baseline);git(repo,'checkout','main');
    }
    const excluded_combined_qa_node_ids=candidates.map(c=>c.developer_node_id).sort();
    const manifest={schema:'SUTRADHAR_COMBINED_QA_PREPARATION_V1',project_id,repository,base_branch:'main',project_version:1,epoch:7,
      baseline_sha:baseline,candidates,excluded_combined_qa_node_ids};
    const report={schema:'SUTRADHAR_COMBINED_QA_REVIEW_V1',project_id,epoch:7,observed_at_ms:1700000000000,
      state:'PREPARATION_REVIEW_READY',ticket_ids:candidates.map(c=>c.ticket_id),items:candidates,
      conflicts:[],global_blockers:[],excluded_combined_qa_node_ids,manifest,manifest_sha256:jsonHash(manifest),
      read_only:true,combined_tree_verified:false,combined_qa_verified:false,baseline_remote_verified:false,
      semantic_independence_verified:false,automatic_execution_allowed:false,merge_authorized:false,provider_sent:false};
    const opts={report,expectedDigest:report.manifest_sha256,baselineBundle:baseBundle,candidateBundles};
    return {tmp,repo,baseline,baselineTree,expectedTree,opts,report,scopes,
      close:()=>fs.rmSync(tmp,{recursive:true,force:true})};
  }catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e;}
}
function flags(r){
  assert.equal(r.local_tree_union_verified,true);assert.equal(r.read_only_source,true);
  for(const f of ['central_manifest_freshness_verified','baseline_remote_verified','combined_qa_verified',
    'semantic_independence_verified','execution_authorized','merge_authorized','git_published'])assert.equal(r[f],false);
  const {proof_sha256,...core}=r;assert.equal(proof_sha256,jsonHash(core));
}
for(const [n,options] of [[2,{}],[3,{additions:true}],[10,{}]]){
  test('real Git: deterministic exact combined union for '+n+' candidates',()=>{
    const f=fixture(n,options);
    try{
      const refs=git(f.repo,'show-ref'),status=git(f.repo,'status','--porcelain'),before=git(f.repo,'rev-parse','HEAD');
      const r=constructCombinedTree(f.opts);
      assert.equal(r.baseline_tree_sha,f.baselineTree);assert.equal(r.combined_tree_sha,f.expectedTree);
      assert.equal(r.changed_path_count,n*(options.additions?2:1));assert.equal(r.candidates.length,n);flags(r);
      const again=constructCombinedTree({...f.opts,candidateBundles:[...f.opts.candidateBundles].reverse()});
      assert.deepEqual(again,r);
      assert.equal(git(f.repo,'show-ref'),refs);assert.equal(git(f.repo,'status','--porcelain'),status);assert.equal(git(f.repo,'rev-parse','HEAD'),before);
    }finally{f.close();}
  });
}
function withFixture(label,action,options={}){
  test(label,()=>{const f=fixture(2,options);try{action(f);}finally{f.close();}});
}
withFixture('CLI reads exact Central JSON and emits local-only evidence',f=>{
  const reportFile=path.join(f.tmp,'report.json');fs.writeFileSync(reportFile,JSON.stringify(f.report,null,2));
  const r=main([reportFile,f.opts.expectedDigest,f.opts.baselineBundle,...f.opts.candidateBundles]);assert.equal(r.combined_tree_sha,f.expectedTree);flags(r);
  assert.throws(()=>main([reportFile,'f'.repeat(64),f.opts.baselineBundle,...f.opts.candidateBundles]),/COMBINED_TREE_PREPARATION_INVALID/);
  fs.writeFileSync(reportFile,'{"schema":1,"schema":2}');
  assert.throws(()=>main([reportFile,f.opts.expectedDigest,f.opts.baselineBundle,...f.opts.candidateBundles]),/PLANNING_JSON_DUPLICATE_KEY/);
});
withFixture('changed original bundle bytes refused',f=>{
  fs.appendFileSync(f.opts.candidateBundles[0],'tampered');
  assert.throws(()=>constructCombinedTree(f.opts),/COMBINED_TREE_BUNDLE_DIGEST_MISMATCH/);
});
withFixture('re-exported or substituted bundle digest not identical to original QA receipt refused',f=>{
  const file=f.opts.candidateBundles[0]+'.json',m=JSON.parse(fs.readFileSync(file,'utf8'));
  m.bundle_sha256='f'.repeat(64);fs.writeFileSync(file,JSON.stringify(m));
  assert.throws(()=>constructCombinedTree(f.opts),/COMBINED_TREE_SIDECAR_MISMATCH/);
});
withFixture('scope sidecar expansion cannot bypass reviewed digest',f=>{
  const file=f.opts.candidateBundles[0]+'.json',m=JSON.parse(fs.readFileSync(file,'utf8'));
  m.write_scopes=['src'];fs.writeFileSync(file,JSON.stringify(m));
  assert.throws(()=>constructCombinedTree(f.opts),/COMBINED_TREE_SIDECAR_MISMATCH/);
});
withFixture('wrong baseline bundle refused',f=>{
  const wrong=path.join(f.tmp,'wrong.bundle');fs.copyFileSync(f.opts.candidateBundles[0],wrong);
  assert.throws(()=>constructCombinedTree({...f.opts,baselineBundle:wrong}),/COMBINED_TREE_BUNDLE_HEAD_MISMATCH/);
});
withFixture('duplicate candidate path or missing candidate rejected',f=>{
  assert.throws(()=>constructCombinedTree({...f.opts,candidateBundles:[f.opts.candidateBundles[0],f.opts.candidateBundles[0]]}),/COMBINED_TREE_INPUT_PATH_INVALID/);
  assert.throws(()=>constructCombinedTree({...f.opts,candidateBundles:[f.opts.candidateBundles[0]]}),/COMBINED_TREE_INPUT_PATH_INVALID/);
});
withFixture('intermediate unauthorized change remains blocked after being reverted',f=>{
  assert.throws(()=>constructCombinedTree(f.opts),/COMBINED_TREE_HISTORY_SCOPE_OR_MODE/);
},{badHistory:true});
withFixture('deletions are refused by existing scoped candidate contract',f=>{
  assert.throws(()=>constructCombinedTree(f.opts),/COMBINED_TREE_HISTORY_SCOPE_OR_MODE/);
},{deletion:true});
withFixture('Windows device alias in baseline is rejected without checkout',f=>{
  assert.throws(()=>constructCombinedTree(f.opts),/COMBINED_TREE_ENTRY_INVALID/);
},{baselineAlias:true});
withFixture('active Git filter on candidate path is rejected',f=>{
  assert.throws(()=>constructCombinedTree(f.opts),/COMBINED_TREE_ACTIVE_FILTER/);
},{attrs:true});
withFixture('bounded final uncompressed blob size refuses oversized compressed input',f=>{
  assert.throws(()=>constructCombinedTree(f.opts),/COMBINED_TREE_BLOB_INVALID|COMBINED_TREE_UNCOMPRESSED_LIMIT/);
},{largeBlob:true});
withFixture('prepared evidence cannot acquire execution or merge authority',f=>{
  for(const k of ['combined_tree_verified','combined_qa_verified','automatic_execution_allowed','merge_authorized','provider_sent']){
    assert.throws(()=>validatePreparation({...f.report,[k]:true},f.opts.expectedDigest),/COMBINED_TREE_PREPARATION_INVALID/);
  }
  assert.throws(()=>validatePreparation({...f.report,state:'HOLD'},f.opts.expectedDigest),/COMBINED_TREE_PREPARATION_INVALID/);
  assert.throws(()=>validatePreparation(f.report,'f'.repeat(64)),/COMBINED_TREE_PREPARATION_INVALID/);
});

const {buildCombinedArchive,allowedPath}=require('../apps/desktop/combined-tree-archive.cjs');
function inspectUstar(raw){
  const out=new Map();let i=0;
  while(i+512<=raw.length){
    const header=raw.subarray(i,i+512);
    if(header.every(x=>x===0)){assert.equal(raw.length-i,1024);assert.ok(raw.subarray(i).every(x=>x===0));return out;}
    const str=(start,n)=>header.subarray(start,start+n).toString('ascii').replace(/\0.*$/,'');
    const number=(start,n)=>parseInt(str(start,n).trim(),8);
    assert.equal(str(257,6),'ustar');assert.equal(str(263,2),'00');assert.equal(header[156],48);
    const check=Buffer.from(header);check.fill(32,148,156);assert.equal(check.reduce((a,b)=>a+b,0),number(148,8));
    assert.equal(number(108,8),0);assert.equal(number(116,8),0);assert.equal(number(136,12),0);
    const prefix=str(345,155),p=(prefix?prefix+'/':'')+str(0,100),size=number(124,12),start=i+512;
    assert.ok(!out.has(p));out.set(p,{mode:number(100,8),data:raw.subarray(start,start+size)});
    i=start+Math.ceil(size/512)*512;
  }
  throw Error('missing tar terminator');
}
withFixture('explicit archive export contains exact deterministic verified raw blobs, no overwrite',f=>{
  const a=path.join(f.tmp,'combined-a.tar'),b=path.join(f.tmp,'combined-b.tar');
  const r=constructCombinedTree({...f.opts,archivePath:a});
  const raw=fs.readFileSync(a),tar=inspectUstar(raw);
  assert.equal(r.archive_sha256,digest(raw));assert.equal(r.archive_size_bytes,raw.length);
  assert.equal(r.archive_format,'USTAR_RAW_GIT_BLOBS_V1');assert.equal(tar.size,r.tree_entry_count);flags(r);
  assert.deepEqual([...tar.keys()],['README.md','src/add_0.ts','src/add_1.ts','src/file_0.ts','src/file_1.ts']);
  assert.equal(tar.get('src/file_0.ts').data.toString(),'export const value=1;\n');
  assert.equal(tar.get('src/file_1.ts').data.toString(),'export const value=2;\n');
  assert.equal(tar.get('src/add_1.ts').data.toString(),'export const added=1;\n');
  const second=constructCombinedTree({...f.opts,archivePath:b,candidateBundles:[...f.opts.candidateBundles].reverse()});
  assert.deepEqual(second,r);assert.deepEqual(fs.readFileSync(b),raw);
  assert.throws(()=>constructCombinedTree({...f.opts,archivePath:a}),/COMBINED_TREE_ARCHIVE_OUTPUT_EXISTS/);
  assert.deepEqual(fs.readFileSync(a),raw);
},{additions:true});
withFixture('archive is opt-in, CLI archive output must be explicitly supplied',f=>{
  const reportFile=path.join(f.tmp,'report.json'),out=path.join(f.tmp,'combined.tar');
  fs.writeFileSync(reportFile,JSON.stringify(f.report));
  const args=[reportFile,f.opts.expectedDigest,f.opts.baselineBundle,...f.opts.candidateBundles];
  const proof=main(args);assert.equal(proof.archive_sha256,null);assert.equal(fs.existsSync(out),false);
  const result=main(['--archive',out,...args]);assert.equal(result.archive_sha256,digest(fs.readFileSync(out)));
  assert.throws(()=>main(['--archive','',...args]),/COMBINED_TREE_CLI_ARGUMENTS/);
});
function blobFixture(data){
  const sha=crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
  return {sha,raw:Buffer.concat([Buffer.from(sha+' blob '+data.length+'\n'),data,Buffer.from('\n')]),sizes:new Map([[sha,data.length]])};
}
test('archive preserves binary bytes, repeated and zero-length blobs, executable mode and USTAR path prefix',()=>{
  const data=Buffer.from([0,10,255,13,65]),f=blobFixture(data),long='a'.repeat(90)+'/'+'b'.repeat(40);
  const entries=new Map([[long,{sha:f.sha,mode:'100755'}],['copy.bin',{sha:f.sha,mode:'100644'}]]);
  const tar=inspectUstar(buildCombinedArchive(entries,f.raw,f.sizes));
  assert.equal(tar.get(long).mode,0o755);assert.deepEqual(tar.get(long).data,data);assert.deepEqual(tar.get('copy.bin').data,data);
  const empty=blobFixture(Buffer.alloc(0));
  assert.equal(inspectUstar(buildCombinedArchive(new Map([['empty',{sha:empty.sha,mode:'100644'}]]),empty.raw,empty.sizes)).get('empty').data.length,0);
});
test('archive independently rehashes raw blob bytes and rejects malformed batch output',()=>{
  const f=blobFixture(Buffer.from('abc')),entries=new Map([['file.txt',{sha:f.sha,mode:'100644'}]]);
  const bad=Buffer.from(f.raw);bad[bad.length-2]=100;
  assert.throws(()=>buildCombinedArchive(entries,bad,f.sizes),/COMBINED_TREE_ARCHIVE_BLOB_HASH_MISMATCH/);
  assert.throws(()=>buildCombinedArchive(entries,Buffer.concat([f.raw,Buffer.from('extra')]),f.sizes),/COMBINED_TREE_ARCHIVE_BLOB_INVALID/);
});
for(const p of ['.env','src/.env.local','src/private.pem','src/id.key','src/CON/file','src/.git/config','src/.gitattributes',
  'src/secrets/value','src/node_modules/a','src/data.db','../escape','/absolute','src/a.','src//bad'])
  test('archive refuses unsafe path '+p,()=>{
    assert.equal(allowedPath(p),false);
    const f=blobFixture(Buffer.from('test'));
    assert.throws(()=>buildCombinedArchive(new Map([[p,{sha:f.sha,mode:'100644'}]]),f.raw,f.sizes),/COMBINED_TREE_ARCHIVE_UNSAFE_PATH/);
  });
test('USTAR path length and nonregular modes fail closed',()=>{
  const f=blobFixture(Buffer.from('data'));
  assert.throws(()=>buildCombinedArchive(new Map([['a'.repeat(101),{sha:f.sha,mode:'100644'}]]),f.raw,f.sizes),/COMBINED_TREE_ARCHIVE_USTAR_PATH_LIMIT/);
  assert.throws(()=>buildCombinedArchive(new Map([['link',{sha:f.sha,mode:'120000'}]]),f.raw,f.sizes),/COMBINED_TREE_ARCHIVE_MODE_INVALID/);
});
