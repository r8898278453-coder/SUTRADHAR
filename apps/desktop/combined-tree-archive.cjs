'use strict';
// Deterministic USTAR from verified raw Git blobs, no checkout/attributes,
// links, devices, executable command, external tar or compression.
const crypto=require('node:crypto');
const MAX_DATA=24*1024*1024,MAX_TAR=32*1024*1024;
const fail=code=>{throw Error(code);};
function allowedPath(p){
  if(typeof p!=='string'||p.length<1||p.length>450||!/^[A-Za-z0-9._/-]+$/.test(p)||
     p.startsWith('/')||p.split('/').some(x=>!x||x==='.'||x==='..'||x.endsWith('.')||
       /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(x)))return false;
  const parts=p.toLowerCase().split('/'),last=parts.at(-1);
  if(parts.some((x,i)=>['.git','.gitattributes','.gitmodules','.lfsconfig','secrets','.sutradhar_state','node_modules'].includes(x)||
    x==='.env'||(x.startsWith('.env.')&&(x!=='.env.example'||i!==parts.length-1))))return false;
  if(last==='.env'||last.startsWith('.env.')&&last!=='.env.example'||
     /\.(pem|key|p12|pfx|sqlite|db)$/i.test(last))return false;
  return true;
}
function pathFields(p){
  if(!allowedPath(p))fail('COMBINED_TREE_ARCHIVE_UNSAFE_PATH');
  if(p.length<=100)return {name:p,prefix:''};
  for(let i=p.lastIndexOf('/');i>0;i=p.lastIndexOf('/',i-1)){
    if(i<=155&&p.length-i-1<=100)return {name:p.slice(i+1),prefix:p.slice(0,i)};
  }
  fail('COMBINED_TREE_ARCHIVE_USTAR_PATH_LIMIT');
}
function octal(b,offset,length,n){
  const s=n.toString(8);
  if(!Number.isSafeInteger(n)||n<0||s.length>=length)fail('COMBINED_TREE_ARCHIVE_HEADER_INVALID');
  b.write(s.padStart(length-1,'0')+'\0',offset,length,'ascii');
}
function tarHeader(p,entry,size){
  const {name,prefix}=pathFields(p),h=Buffer.alloc(512);
  if(!['100644','100755'].includes(entry.mode))fail('COMBINED_TREE_ARCHIVE_MODE_INVALID');
  h.write(name,0,100,'ascii');octal(h,100,8,entry.mode==='100755'?0o755:0o644);
  octal(h,108,8,0);octal(h,116,8,0);octal(h,124,12,size);octal(h,136,12,0);
  h.fill(32,148,156);h[156]=48;h.write('ustar\0',257,6,'ascii');h.write('00',263,2,'ascii');
  h.write(prefix,345,155,'ascii');octal(h,329,8,0);octal(h,337,8,0);
  const sum=h.reduce((a,b)=>a+b,0);h.write(sum.toString(8).padStart(6,'0')+'\0 ',148,8,'ascii');
  return h;
}
function buildCombinedArchive(entries,raw,sizeBySha){
  if(!(entries instanceof Map)||entries.size<1||entries.size>5000||!Buffer.isBuffer(raw)||
     raw.length>MAX_DATA+512*1024||!(sizeBySha instanceof Map))fail('COMBINED_TREE_ARCHIVE_INPUT_INVALID');
  const ids=[...new Set([...entries.values()].map(e=>e.sha))].sort(),blobs=new Map();let offset=0;
  for(const sha of ids){
    if(typeof sha!=='string'||!/^[a-f0-9]{40}$/.test(sha))fail('COMBINED_TREE_ARCHIVE_BLOB_INVALID');
    const n=sizeBySha.get(sha),end=raw.indexOf(10,offset);
    if(!Number.isSafeInteger(n)||n<0||n>MAX_DATA||end<offset||end-offset>100||
       raw.subarray(offset,end).toString('ascii')!==sha+' blob '+n||
       end+1+n>=raw.length||raw[end+1+n]!==10)fail('COMBINED_TREE_ARCHIVE_BLOB_INVALID');
    const data=raw.subarray(end+1,end+1+n);
    const actual=crypto.createHash('sha1').update('blob '+n+'\0').update(data).digest('hex');
    if(actual!==sha)fail('COMBINED_TREE_ARCHIVE_BLOB_HASH_MISMATCH');
    blobs.set(sha,data);offset=end+2+n;
  }
  if(offset!==raw.length)fail('COMBINED_TREE_ARCHIVE_BLOB_INVALID');
  let total=1024,dataTotal=0;const chunks=[];
  for(const [p,e] of [...entries].sort(([a],[b])=>a<b?-1:a>b?1:0)){
    const data=blobs.get(e.sha);
    if(!data)fail('COMBINED_TREE_ARCHIVE_BLOB_INVALID');
    const pad=(512-data.length%512)%512;dataTotal+=data.length;total+=512+data.length+pad;
    if(dataTotal>MAX_DATA||total>MAX_TAR)fail('COMBINED_TREE_ARCHIVE_SIZE_LIMIT');
    chunks.push(tarHeader(p,e,data.length),data,Buffer.alloc(pad));
  }
  chunks.push(Buffer.alloc(1024));
  return Buffer.concat(chunks,total);
}
module.exports={buildCombinedArchive,allowedPath};
