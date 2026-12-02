'use strict';
// Explicit operator-run offline review. Never accepts URLs, starts tests,
// creates a persistent Git ref. Explicit archive output must be directed
// by the operator to a separate private evidence directory.
const path=require('node:path');
const {constructCombinedTree,readJson}=require('../../apps/desktop/combined-tree.cjs');
function main(args){
  let archive=null;
  if(args[0]==='--archive'){archive=args[1];args=args.slice(2);}
  if(args.length<5||args.length>13||archive==='')throw Error('COMBINED_TREE_CLI_ARGUMENTS');
  const [reportFile,expectedDigest,baselineBundle,...candidateBundles]=args;
  if(!/^[a-f0-9]{64}$/.test(expectedDigest)||expectedDigest.length!==64)
    throw Error('COMBINED_TREE_CLI_DIGEST_REQUIRED');
  const local=x=>{
    if(typeof x!=='string'||!x.length||x.includes('\0')||/^[a-z]+:\/\//i.test(x)||/^(?:\\\\|\/\/)/.test(x))
      throw Error('COMBINED_TREE_CLI_LOCAL_FILE_REQUIRED');
    return path.resolve(x);
  };
  return constructCombinedTree({report:readJson(local(reportFile),60000),expectedDigest,
    baselineBundle:local(baselineBundle),candidateBundles:candidateBundles.map(local),archivePath:archive===null?null:local(archive)});
}
if(require.main===module){
  try{process.stdout.write(JSON.stringify(main(process.argv.slice(2)),null,2)+'\n');}
  catch(e){
    const code=typeof e?.message==='string'&&/^COMBINED_TREE_[A-Z_]+$/.test(e.message)?e.message:'COMBINED_TREE_INPUT_OR_IO_REFUSED';
    process.stderr.write(code+': no combined QA or merge authorized.\n');process.exitCode=1;
  }
}
module.exports={main};
