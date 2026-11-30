'use strict';
// Bounded local manifest decoder. JSON.parse checks grammar; the second
// linear pass rejects decoded duplicate object keys and excessive nesting.
const {TextDecoder}=require('node:util');
function decodePlanningJson(raw,maxBytes=524288){
  if(!Buffer.isBuffer(raw)||raw.length<1||raw.length>maxBytes)throw Error('PLANNING_JSON_SIZE');
  let source,parsed;
  try{source=new TextDecoder('utf-8',{fatal:true}).decode(raw);parsed=JSON.parse(source);}
  catch{throw Error('PLANNING_JSON_ENCODING_OR_SYNTAX');}
  const stack=[];
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(ch==='"'){
      const start=i;
      while(++i<source.length){
        if(source[i]==='\\'){i++;continue;}
        if(source[i]==='"')break;
      }
      let next=i+1;
      while(next<source.length&&/[ \t\r\n]/.test(source[next]))next++;
      if(source[next]===':'){
        const keys=stack[stack.length-1],name=JSON.parse(source.slice(start,i+1));
        if(!(keys instanceof Set)||keys.has(name))throw Error('PLANNING_JSON_DUPLICATE_KEY');
        keys.add(name);
      }
    }else if(ch==='{'||ch==='['){
      stack.push(ch==='{'?new Set():null);
      if(stack.length>32)throw Error('PLANNING_JSON_DEPTH_LIMIT');
    }else if(ch==='}'||ch===']')stack.pop();
  }
  return parsed;
}
module.exports={decodePlanningJson};
