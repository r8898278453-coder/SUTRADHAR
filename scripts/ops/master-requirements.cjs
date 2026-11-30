'use strict';
// Developer-only local input. Review prints metadata, emission requires the
// exact reviewed digest. Never writes files itself or calls any provider.
const fs=require('node:fs');
const {TextDecoder}=require('node:util');
const {compileRequirements,selectRequirementsManifest,MAX_REQUIREMENTS_BYTES}=require('../../apps/desktop/master-requirements.cjs');
function parseRequirementsInput(raw){
  if(!Buffer.isBuffer(raw)||raw.length<1||raw.length>MAX_REQUIREMENTS_BYTES)throw Error('REQUIREMENTS_INPUT_SIZE');
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}
  catch{throw Error('REQUIREMENTS_INPUT_JSON_OR_ENCODING');}
}
function runRequirements(raw,digest=null){
  const input=parseRequirementsInput(raw);
  return digest===null?compileRequirements(input).review:selectRequirementsManifest(input,digest);
}
function readStdin(){
  if(process.stdin.isTTY)throw Error('REQUIREMENTS_REDIRECT_REQUIRED');
  const chunks=[],buf=Buffer.alloc(16384);let total=0;
  while(true){
    const n=fs.readSync(0,buf,0,buf.length,null);if(!n)break;
    total+=n;if(total>MAX_REQUIREMENTS_BYTES)throw Error('REQUIREMENTS_INPUT_SIZE');
    chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return Buffer.concat(chunks,total);
}
if(require.main===module){
  try{
    const args=process.argv.slice(2);
    if(args.length!==0&&(args.length!==2||args[0]!=='--emit-manifest'))throw Error('REQUIREMENTS_CLI_ARGUMENTS');
    const result=runRequirements(readStdin(),args.length?args[1]:null);
    // Compact manifest guarantees the same byte ceiling as the native bulk reader.
    process.stdout.write(JSON.stringify(result,null,args.length?0:2)+'\n');
  }catch(e){
    const message=String(e?.message||'');
    const code=/^(?:REQUIREMENTS_[A-Z_]+|MASTER_PLANNING_[A-Z_]+|BULK_PLAN_[A-Z_]+)$/.test(message)?message:'REQUIREMENTS_REVIEW_REFUSED';
    process.stderr.write(code+': local requirements review refused; no task admitted or dispatched.\n');
    process.exitCode=1;
  }
}
module.exports={parseRequirementsInput,runRequirements};
