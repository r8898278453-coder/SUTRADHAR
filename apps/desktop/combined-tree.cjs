'use strict';
// Offline inspection only. Build an exact union of scoped blob changes in a
// disposable bare object store/index; no checkout, merge driver, commit or push.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {readBundleBytes}=require('./qa-handoff.cjs');
const {readEvidenceBytes}=require('./local-evidence-file.cjs');
const {decodePlanningJson}=require('./planning-json.cjs');
const {safeScopedPath}=require('./worker-scoped-path.cjs');
const {buildCombinedArchive,allowedPath}=require('./combined-tree-archive.cjs');
const sha=x=>typeof x==='string'&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const hash=x=>typeof x==='string'&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&x.length>=3&&x.length<=100&&/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(x)&&!/[\r\n]/.test(x);
const pos=x=>Number.isSafeInteger(x)&&x>0;
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.split('|').sort().join('|');
const fail=code=>{throw Error(code);};
const MAX_TOTAL=128*1024*1024,MAX_TREE=5000,MAX_CHANGES=300,MAX_BLOB=24*1024*1024;
const MAX_RUNTIME=180000;
const overlap=(a,b)=>{a=a.toLowerCase();b=b.toLowerCase();return a===b||a.startsWith(b+'/')||b.startsWith(a+'/');};
const unique=x=>new Set(x).size===x.length;
function validatePreparation(report,expectedDigest){
  if(!hash(expectedDigest)||!report||report.schema!=='SUTRADHAR_COMBINED_QA_REVIEW_V1'||
     report.state!=='PREPARATION_REVIEW_READY'||report.read_only!==true||
     ['combined_tree_verified','combined_qa_verified','baseline_remote_verified','semantic_independence_verified',
       'automatic_execution_allowed','merge_authorized','provider_sent'].some(k=>report[k]!==false)||
     report.manifest_sha256!==expectedDigest||!Array.isArray(report.global_blockers)||report.global_blockers.length||
     !Array.isArray(report.conflicts)||report.conflicts.length)fail('COMBINED_TREE_PREPARATION_INVALID');
  const m=report.manifest;
  if(!exact(m,'schema|project_id|repository|base_branch|project_version|epoch|baseline_sha|candidates|excluded_combined_qa_node_ids')||
     m.schema!=='SUTRADHAR_COMBINED_QA_PREPARATION_V1'||digest(JSON.stringify(m))!==expectedDigest||
     !id(m.project_id)||m.project_id!==report.project_id||!pos(m.project_version)||!pos(m.epoch)||m.epoch!==report.epoch||
     !sha(m.baseline_sha)||typeof m.repository!=='string'||m.repository.length>190||
     !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(m.repository)||m.repository.split('/').some(x=>x==='.'||x==='..')||
     typeof m.base_branch!=='string'||m.base_branch.length>80||!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(m.base_branch)||
     m.base_branch.includes('..')||m.base_branch.split('/').some(x=>!x||x.startsWith('.')||x.endsWith('.')||x.toLowerCase().endsWith('.lock'))||
     !Array.isArray(m.candidates)||m.candidates.length<2||m.candidates.length>10||
     JSON.stringify(m.candidates)!==JSON.stringify(report.items))fail('COMBINED_TREE_PREPARATION_INVALID');
  for(const c of m.candidates){
    const q=c?.individual_qa;
    if(!exact(c,'ticket_id|version|status|risk|baseline_sha|branch_name|candidate_head_sha|candidate_tree_sha|developer_agent_id|developer_node_id|individual_qa|blockers|scope_sha256|contract_sha256')||
       !id(c.ticket_id)||!pos(c.version)||c.status!=='INTEGRATING'||!['LOW','MEDIUM','HIGH','CORE'].includes(c.risk)||
       c.baseline_sha!==m.baseline_sha||!sha(c.candidate_head_sha)||c.candidate_head_sha===m.baseline_sha||!sha(c.candidate_tree_sha)||
       typeof c.branch_name!=='string'||!/^ai\/[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(c.branch_name)||
       c.branch_name.includes('..')||c.branch_name.endsWith('.')||c.branch_name.endsWith('.lock')||
       !id(c.developer_agent_id)||!id(c.developer_node_id)||!hash(c.scope_sha256)||!hash(c.contract_sha256)||
       !Array.isArray(c.blockers)||c.blockers.length||!exact(q,'receipt_id|qa_agent_id|qa_node_id|evidence_sha256|review_proposal_id|bundle_sha256|archive_sha256|image_sha256')||
       typeof q.receipt_id!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(q.receipt_id)||
       !id(q.qa_agent_id)||!id(q.qa_node_id)||q.qa_agent_id.toLowerCase()===c.developer_agent_id.toLowerCase()||
       q.qa_node_id.toLowerCase()===c.developer_node_id.toLowerCase()||!hash(q.evidence_sha256)||!hash(q.bundle_sha256)||!hash(q.archive_sha256)||!hash(q.image_sha256)||
       typeof q.review_proposal_id!=='string'||!/^qaev_[a-f0-9]{64}$/.test(q.review_proposal_id))
      fail('COMBINED_TREE_CANDIDATE_INVALID');
  }
  const ids=m.candidates.map(c=>c.ticket_id),excluded=[...new Set(m.candidates.map(c=>c.developer_node_id))].sort();
  if(!unique(ids.map(x=>x.toLowerCase()))||JSON.stringify(ids)!==JSON.stringify([...ids].sort())||
     JSON.stringify(ids)!==JSON.stringify(report.ticket_ids)||
     !unique(m.candidates.map(c=>c.branch_name.toLowerCase()))||!unique(m.candidates.map(c=>c.candidate_head_sha))||
     !unique(m.candidates.map(c=>c.candidate_tree_sha))||
     JSON.stringify(excluded)!==JSON.stringify(m.excluded_combined_qa_node_ids)||
     JSON.stringify(excluded)!==JSON.stringify(report.excluded_combined_qa_node_ids))
    fail('COMBINED_TREE_PREPARATION_INVALID');
  return m;
}
function readJson(file,max){
  return decodePlanningJson(readEvidenceBytes(file,{minBytes:1,maxBytes:max}),max);
}
function readCandidateSidecar(file,m){
  if(typeof file!=='string'||!path.isAbsolute(file)||!file.endsWith('.bundle'))fail('COMBINED_TREE_INPUT_PATH_INVALID');
  const s=readJson(file+'.json',8192),c=m.candidates.find(x=>x.ticket_id===s?.ticket_id);
  if(!exact(s,'schema|kind|ticket_id|project_id|repository|branch_name|baseline_sha|candidate_head_sha|candidate_tree_sha|worker_agent_id|write_scopes|bundle_size_bytes|bundle_sha256|qa_approved|git_published')||
     !c||s.schema!==1||s.kind!=='CENTRAL_CONFIRMED_CANDIDATE_BUNDLE'||s.project_id!==m.project_id||
     s.repository!==m.repository||s.branch_name!==c.branch_name||s.baseline_sha!==m.baseline_sha||
     s.candidate_head_sha!==c.candidate_head_sha||s.candidate_tree_sha!==c.candidate_tree_sha||
     s.worker_agent_id!==c.developer_agent_id||s.qa_approved!==false||s.git_published!==false||
     !pos(s.bundle_size_bytes)||s.bundle_size_bytes>32*1024*1024||!hash(s.bundle_sha256)||s.bundle_sha256!==c.individual_qa.bundle_sha256||
     !Array.isArray(s.write_scopes)||!s.write_scopes.length||s.write_scopes.length>30||
     !s.write_scopes.every(safeScopedPath)||s.write_scopes.some((p,i)=>s.write_scopes.some((q,j)=>j>i&&overlap(p,q)))||
     digest(JSON.stringify([...s.write_scopes].sort()))!==c.scope_sha256)fail('COMBINED_TREE_SIDECAR_MISMATCH');
  return {file,sidecar:s,candidate:c};
}
// Baseline paths can include ordinary package/build config. They may not
// contain Windows aliases, special Git objects, symlinks or ambiguous casing.
function safeTreePath(p){
  return typeof p==='string'&&p.length>0&&p.length<=450&&/^[A-Za-z0-9._/-]+$/.test(p)&&
    p.split('/').every(x=>x&&x!=='.'&&x!=='..'&&!x.endsWith('.')&&x.toLowerCase()!=='.git'&&
      !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(x));
}
function checkTreeAliases(entries){
  const paths=new Map();
  for(const p of entries.keys()){
    const parts=p.split('/');
    for(let i=1;i<=parts.length;i++){
      const exact=parts.slice(0,i).join('/'),key=exact.toLowerCase(),file=i===parts.length,prior=paths.get(key);
      if(prior&&(prior.exact!==exact||prior.file!==file))fail('COMBINED_TREE_PATH_ALIAS');
      paths.set(key,{exact,file});
    }
  }
}
function gitContext(temp){
  const home=path.join(temp,'home'),hooks=path.join(temp,'hooks'),template=path.join(temp,'template'),bare=path.join(temp,'objects.git');
  for(const dir of [home,hooks,template])fs.mkdirSync(dir,{mode:0o700});
  const env=Object.fromEntries(['PATH','Path','SYSTEMROOT','SystemRoot','WINDIR','windir','TEMP','TMP','TMPDIR'].filter(k=>typeof process.env[k]==='string').map(k=>[k,process.env[k]]));
  Object.assign(env,{HOME:home,USERPROFILE:home,XDG_CONFIG_HOME:home,GIT_CONFIG_NOSYSTEM:'1',
    GIT_CONFIG_GLOBAL:path.join(home,'empty-config'),GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',
    GIT_OPTIONAL_LOCKS:'0',GIT_LFS_SKIP_SMUDGE:'1',GIT_INDEX_FILE:path.join(temp,'combined.index')});
  fs.writeFileSync(env.GIT_CONFIG_GLOBAL,'',{flag:'wx',mode:0o600});
  const started=Date.now();
  const run=(dir,args,input)=>{
    const left=MAX_RUNTIME-(Date.now()-started);
    if(left<=0)fail('COMBINED_TREE_TIME_LIMIT');
    const p=spawnSync('git',['-c','core.hooksPath='+hooks,'-c','core.fsmonitor=false',
      '-c','protocol.allow=never','-c','protocol.file.allow=never','-c','core.autocrlf=false',
      '-c','gc.auto=0','-c','maintenance.auto=false','-C',dir,...args],
      {input,encoding:null,timeout:Math.min(30000,left),maxBuffer:args.length===2&&args[0]==='cat-file'&&args[1]==='--batch'?25*1024*1024:4*1024*1024,windowsHide:true,env});
    if(p.error||p.status!==0||!Buffer.isBuffer(p.stdout))fail('COMBINED_TREE_GIT_REFUSED');
    return p.stdout;
  };
  run(temp,['init','--bare','--object-format=sha1','--template='+template,bare]);
  return (args,input)=>run(bare,args,input);
}
const gitText=(git,args)=>git(args).toString('utf8').trim();
function importBundle(git,temp,bytes,head,index){
  const file=path.join(temp,'input-'+index+'.bundle');
  fs.writeFileSync(file,bytes,{flag:'wx',mode:0o600});
  try{
    if(gitText(git,['bundle','list-heads',file])!==head+' HEAD')fail('COMBINED_TREE_BUNDLE_HEAD_MISMATCH');
    git(['bundle','verify',file]);
    // Unbundle writes only to this private object store; never invokes fetch,
    // upload-pack, remote URLs, checkout or configured merge drivers.
    git(['bundle','unbundle',file]);
    if(gitText(git,['cat-file','-t',head])!=='commit')fail('COMBINED_TREE_COMMIT_INVALID');
  }finally{fs.unlinkSync(file);}
}
function treeEntries(git,ref){
  const raw=git(['ls-tree','-r','-z',ref]),parts=new TextDecoder('utf-8',{fatal:true}).decode(raw).split('\0');
  if(parts.pop()!==''||parts.length<1||parts.length>MAX_TREE)fail('COMBINED_TREE_ENTRY_LIMIT');
  const out=new Map();
  for(const line of parts){
    const m=/^(100644|100755) blob ([a-f0-9]{40})\t(.+)$/.exec(line);
    if(!m||!safeTreePath(m[3])||out.has(m[3]))fail('COMBINED_TREE_ENTRY_INVALID');
    out.set(m[3],{mode:m[1],sha:m[2]});
  }
  checkTreeAliases(out);return out;
}
function historyChanges(git,baseline,head,scopes){
  const lines=gitText(git,['rev-list','--parents','--reverse','--max-count=41',baseline+'..'+head]).split('\n');
  if(!lines.length||lines.length>40)fail('COMBINED_TREE_HISTORY_LIMIT');
  let prev=baseline,count=0;const touched=new Set();
  for(const line of lines){
    const m=/^([a-f0-9]{40}) ([a-f0-9]{40})$/.exec(line);
    if(!m||m[2]!==prev)fail('COMBINED_TREE_NONLINEAR_HISTORY');
    const raw=git(['diff-tree','--no-commit-id','--raw','-r','--no-renames','--no-abbrev','-z',prev,m[1]]);
    const fields=new TextDecoder('utf-8',{fatal:true}).decode(raw).split('\0');
    if(fields.pop()!==''||!fields.length||fields.length%2)fail('COMBINED_TREE_HISTORY_DIFF_INVALID');
    for(let i=0;i<fields.length;i+=2){
      const mode=/^:(000000|100644) 100644 [a-f0-9]{40} ([a-f0-9]{40}) ([AM])$/.exec(fields[i]),p=fields[i+1];
      if(!mode||(mode[3]==='A'?mode[1]!=='000000':mode[1]!=='100644')||
         !safeScopedPath(p)||!scopes.some(s=>p===s||p.startsWith(s+'/')))fail('COMBINED_TREE_HISTORY_SCOPE_OR_MODE');
      if(++count>1200)fail('COMBINED_TREE_HISTORY_LIMIT');
      touched.add(p);
    }
    prev=m[1];
  }
  if(prev!==head)fail('COMBINED_TREE_NONLINEAR_HISTORY');
  const attrs=git(['check-attr','--source='+head,'--all','-z','--stdin'],Buffer.from([...touched].sort().join('\0')+'\0'));
  const fields=new TextDecoder('utf-8',{fatal:true}).decode(attrs).split('\0');
  if(fields.pop()!==''||fields.length%3)fail('COMBINED_TREE_ATTRIBUTE_INVALID');
  for(let i=0;i<fields.length;i+=3){
    if(!touched.has(fields[i])||!fields[i+1]||!fields[i+2]||
       (['filter','working-tree-encoding'].includes(fields[i+1])&&!['unset','unspecified'].includes(fields[i+2])))
      fail('COMBINED_TREE_ACTIVE_FILTER');
  }
  return touched;
}
function delta(base,other,scopes,touched){
  const changed=new Map();
  for(const p of base.keys())if(!other.has(p))fail('COMBINED_TREE_DELETION_FORBIDDEN');
  for(const [p,e] of other){
    const old=base.get(p);
    if(old&&old.sha===e.sha&&old.mode===e.mode)continue;
    if(e.mode!=='100644'||(old&&old.mode!=='100644')||!touched.has(p)||
       !safeScopedPath(p)||!scopes.some(s=>p===s||p.startsWith(s+'/')))fail('COMBINED_TREE_FINAL_SCOPE_OR_MODE');
    changed.set(p,e);
  }
  if(!changed.size||changed.size>MAX_CHANGES)fail('COMBINED_TREE_CHANGE_LIMIT');
  return changed;
}
function archiveDestination(file){
  if(typeof file!=='string'||!path.isAbsolute(file)||!file.endsWith('.tar'))fail('COMBINED_TREE_ARCHIVE_OUTPUT_INVALID');
  const parent=path.dirname(file),st=fs.lstatSync(parent);
  if(!st.isDirectory()||st.isSymbolicLink())fail('COMBINED_TREE_ARCHIVE_OUTPUT_INVALID');
  const canonical=fs.realpathSync.native(parent),dest=path.join(canonical,path.basename(file));
  try{fs.lstatSync(dest);fail('COMBINED_TREE_ARCHIVE_OUTPUT_EXISTS');}
  catch(e){if(e?.code!=='ENOENT')throw e;}
  return {parent:canonical,dest,dev:st.dev,ino:st.ino};
}
function saveArchive(dest,bytes){
  const same=()=>{
    const st=fs.lstatSync(dest.parent);
    return st.isDirectory()&&!st.isSymbolicLink()&&st.dev===dest.dev&&st.ino===dest.ino;
  };
  if(!same())fail('COMBINED_TREE_ARCHIVE_OUTPUT_CHANGED');
  const temp=fs.mkdtempSync(path.join(dest.parent,'.combined-archive-')),stage=path.join(temp,'archive');
  try{
    const fd=fs.openSync(stage,'wx',0o600);
    try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    if(!same())fail('COMBINED_TREE_ARCHIVE_OUTPUT_CHANGED');
    // Hard-link publication is exclusive: no overwrite and no partially
    // written final archive. Filesystems without hard links fail closed.
    try{fs.linkSync(stage,dest.dest);}catch{fail('COMBINED_TREE_ARCHIVE_OUTPUT_REFUSED');}
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
function constructCombinedTree({report,expectedDigest,baselineBundle,candidateBundles,archivePath=null}){
  const m=validatePreparation(report,expectedDigest);
  const dest=archivePath===null?null:archiveDestination(archivePath);
  if(typeof baselineBundle!=='string'||!path.isAbsolute(baselineBundle)||!baselineBundle.endsWith('.bundle')||
     !Array.isArray(candidateBundles)||candidateBundles.length!==m.candidates.length||
     !unique([baselineBundle,...candidateBundles].map(x=>String(x).toLowerCase())))fail('COMBINED_TREE_INPUT_PATH_INVALID');
  const sources=candidateBundles.map(f=>readCandidateSidecar(f,m)).sort((a,b)=>a.candidate.ticket_id<b.candidate.ticket_id?-1:1);
  if(!unique(sources.map(x=>x.candidate.ticket_id)))fail('COMBINED_TREE_DUPLICATE_BUNDLE');
  for(let i=0;i<sources.length;i++)for(let j=i+1;j<sources.length;j++)
    if(sources[i].sidecar.write_scopes.some(p=>sources[j].sidecar.write_scopes.some(q=>overlap(p,q))))fail('COMBINED_TREE_SCOPE_CONFLICT');
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'sutradhar-combined-tree-'));
  try{
    const git=gitContext(temp),baseBytes=readBundleBytes(baselineBundle);
    let total=baseBytes.length;
    importBundle(git,temp,baseBytes,m.baseline_sha,0);
    const baseTree=gitText(git,['rev-parse',m.baseline_sha+'^{tree}']);
    if(!sha(baseTree))fail('COMBINED_TREE_BASELINE_INVALID');
    const base=treeEntries(git,baseTree),expected=new Map(base),changed=new Map(),items=[];
    const touchedAll=new Set();
    for(let i=0;i<sources.length;i++){
      const {file,sidecar:s,candidate:c}=sources[i],bytes=readBundleBytes(file);
      total+=bytes.length;
      if(total>MAX_TOTAL)fail('COMBINED_TREE_BUNDLE_TOTAL_LIMIT');
      if(bytes.length!==s.bundle_size_bytes||digest(bytes)!==s.bundle_sha256)fail('COMBINED_TREE_BUNDLE_DIGEST_MISMATCH');
      importBundle(git,temp,bytes,c.candidate_head_sha,i+1);
      if(gitText(git,['rev-parse',c.candidate_head_sha+'^{tree}'])!==c.candidate_tree_sha)fail('COMBINED_TREE_CANDIDATE_TREE_MISMATCH');
      const touched=historyChanges(git,m.baseline_sha,c.candidate_head_sha,s.write_scopes);
      for(const p of touched){
        if([...touchedAll].some(q=>overlap(p,q)))fail('COMBINED_TREE_ACTUAL_HISTORY_CONFLICT');
      }
      for(const p of touched)touchedAll.add(p);
      const changes=delta(base,treeEntries(git,c.candidate_tree_sha),s.write_scopes,touched);
      for(const [p,e] of changes){
        if(changed.has(p))fail('COMBINED_TREE_ACTUAL_PATH_CONFLICT');
        changed.set(p,e);expected.set(p,e);
      }
      items.push({ticket_id:c.ticket_id,candidate_head_sha:c.candidate_head_sha,candidate_tree_sha:c.candidate_tree_sha,
        bundle_sha256:s.bundle_sha256,changed_path_count:changes.size,delta_sha256:digest(JSON.stringify([...changes].sort(([a],[b])=>a<b?-1:a>b?1:0)))});
    }
    if(expected.size>MAX_TREE||changed.size>MAX_CHANGES*10)fail('COMBINED_TREE_ENTRY_LIMIT');
    checkTreeAliases(expected);
    // Verify imported object integrity before index construction. No candidate
    // bytes are checked out; Git itself remains part of the trusted runtime.
    git(['fsck','--strict','--no-reflogs','--no-dangling',m.baseline_sha,...m.candidates.map(c=>c.candidate_head_sha)]);
    git(['read-tree',baseTree]);
    const index=Buffer.from([...changed].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([p,e])=>e.mode+' '+e.sha+'\t'+p+'\0').join(''));
    git(['update-index','-z','--index-info'],index);
    const tree=gitText(git,['write-tree']);
    if(!sha(tree))fail('COMBINED_TREE_WRITE_INVALID');
    const actual=treeEntries(git,tree);
    if(actual.size!==expected.size||[...expected].some(([p,e])=>actual.get(p)?.sha!==e.sha||actual.get(p)?.mode!==e.mode))
      fail('COMBINED_TREE_UNION_MISMATCH');
    // Bound total uncompressed final blob bytes, not merely pack size.
    const blobs=[...new Set([...actual.values()].map(e=>e.sha))].sort();
    const sizes=git(['cat-file','--batch-check=%(objectname) %(objecttype) %(objectsize)'],Buffer.from(blobs.join('\n')+'\n')).toString('utf8').trim().split('\n');
    if(sizes.length!==blobs.length)fail('COMBINED_TREE_BLOB_INVALID');
    let sum=0;const sizeBySha=new Map();
    for(let i=0;i<sizes.length;i++){
      const x=/^([a-f0-9]{40}) blob (0|[1-9][0-9]*)$/.exec(sizes[i]);
      if(!x||x[1]!==blobs[i]||!Number.isSafeInteger(Number(x[2]))||Number(x[2])>MAX_BLOB)fail('COMBINED_TREE_BLOB_INVALID');
      sizeBySha.set(x[1],Number(x[2]));
    }
    for(const e of actual.values())sum+=sizeBySha.get(e.sha);
    if(sum>MAX_BLOB)fail('COMBINED_TREE_UNCOMPRESSED_LIMIT');
    let archive=null;
    if(dest){
      if([...actual.keys()].some(p=>!allowedPath(p)))fail('COMBINED_TREE_ARCHIVE_UNSAFE_PATH');
      archive=buildCombinedArchive(actual,git(['cat-file','--batch'],Buffer.from(blobs.join('\n')+'\n')),sizeBySha);
    }
    const proof={schema:'SUTRADHAR_LOCAL_COMBINED_TREE_V1',project_id:m.project_id,epoch:m.epoch,
      manifest_sha256:expectedDigest,baseline_sha:m.baseline_sha,baseline_tree_sha:baseTree,
      baseline_bundle_sha256:digest(baseBytes),combined_tree_sha:tree,
      candidates:items,changed_path_count:changed.size,tree_entry_count:actual.size,uncompressed_blob_bytes:sum,
      archive_sha256:archive?digest(archive):null,archive_size_bytes:archive?archive.length:null,
      archive_format:archive?'USTAR_RAW_GIT_BLOBS_V1':null,
      excluded_combined_qa_node_ids:m.excluded_combined_qa_node_ids,
      local_tree_union_verified:true,central_manifest_freshness_verified:false,baseline_remote_verified:false,
      combined_qa_verified:false,semantic_independence_verified:false,execution_authorized:false,
      merge_authorized:false,git_published:false,read_only_source:true};
    const output={...proof,proof_sha256:digest(JSON.stringify(proof))};
    if(dest)saveArchive(dest,archive);
    return output;
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
module.exports={validatePreparation,constructCombinedTree,readJson};
