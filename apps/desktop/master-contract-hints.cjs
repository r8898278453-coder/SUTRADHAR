'use strict';
// Syntax-only, bounded shared-contract hints. No evaluation, TypeChecker,
// project module resolution or raw literal/source disclosure.
const crypto=require('node:crypto');
const {TextDecoder}=require('node:util');
const {safePath,source,LIMITS}=require('./master-ast-parser.cjs');
const MAX_OCCURRENCES=128,MAX_GROUPS=40;
const order=(a,b)=>a<b?-1:a>b?1:0;
const hash=(kind,value)=>crypto.createHash('sha256').update(JSON.stringify([kind,value]),'utf8').digest('hex');
const name=s=>typeof s==='string'&&s.length<=96&&!/[\r\n]/.test(s)&&/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(s);
const route=s=>typeof s==='string'&&s.length<=200&&!/[\r\n]/.test(s)&&/^\/(?:[A-Za-z0-9_-]+|:[A-Za-z_][A-Za-z0-9_]*)(?:\/(?:[A-Za-z0-9_-]+|:[A-Za-z_][A-Za-z0-9_]*))*\/?$/.test(s);
const sqlTable=s=>{
  if(typeof s!=='string'||s.length>4096||/[\0;]|--|\/\*|#/.test(s))return null;
  // Only a single simple leading table, with no joins, subqueries or
  // qualified identifiers. Unsupported SQL remains explicitly unknown.
  if(/\b(?:join|union|with|select)\b/i.test(s.replace(/^\s*select\b/i,''))||/\(/.test(s.replace(/\b(?:values|count)\s*\(/ig,'')))return null;
  const m=/^\s*(?:select\s+[^;]+?\s+from\s+|insert\s+into\s+|update\s+|delete\s+from\s+)([A-Za-z_][A-Za-z0-9_]{0,95})(?=\s|$|\()/i.exec(s);
  return m?m[1].toLowerCase():null;
};
function extractContractHints(ts,file,raw){
  if(!ts||typeof ts.createSourceFile!=='function')throw Error('CONTRACT_AST_RUNTIME_UNAVAILABLE');
  if(!safePath(file)||!source(file)||!Buffer.isBuffer(raw)||raw.length>LIMITS.blob)throw Error('CONTRACT_AST_INPUT_INVALID');
  let code;try{code=new TextDecoder('utf-8',{fatal:true}).decode(raw);}catch{throw Error('CONTRACT_AST_ENCODING');}
  const ast=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,false);
  if(ast.parseDiagnostics.length)return {status:'PARSE_ERROR',occurrences:[],unknown:0};
  const hits=new Map();let count=0,unknown=0,overflow=false;
  function add(kind,role,value){
    if(++count>MAX_OCCURRENCES){overflow=true;return;}
    if(value===null){unknown++;return;}
    const fingerprint=hash(kind,value);
    hits.set(kind+'|'+role+'|'+fingerprint,{kind,role,fingerprint});
  }
  const literal=n=>n&&ts.isStringLiteralLike(n)?n.text:null;
  const stack=[ast];
  while(stack.length&&!overflow){
    const n=stack.pop();
    if(ts.isCallExpression(n)){
      const x=n.expression;
      if(ts.isIdentifier(x)&&x.text==='fetch'){
        const s=literal(n.arguments[0]);add('API_PATH','CLIENT',route(s)?s:null);
      }else if(ts.isPropertyAccessExpression(x)){
        const method=x.name.text,receiver=ts.isIdentifier(x.expression)?x.expression.text:null;
        const s=literal(n.arguments[0]);
        if(['app','router'].includes(receiver)&&['get','post','put','patch','delete','head','options','all','use'].includes(method))
          add('API_PATH','HANDLER',route(s)?s:null);
        else if(['db','pool','connection','conn','c'].includes(receiver)&&['query','execute'].includes(method))
          add('DB_TABLE','QUERY',sqlTable(s));
        else if(['emitter','bus','events','eventBus'].includes(receiver)&&['emit','on','once','off','addListener','removeListener'].includes(method))
          add('EVENT_NAME',method==='emit'?'EMIT':'LISTENER',name(s)?s:null);
      }
    }else if(ts.isInterfaceDeclaration(n)||ts.isTypeAliasDeclaration(n)){
      const s=n.name?.text;add('TYPE_NAME','DECLARATION',name(s)?s:null);
    }else if(ts.isTypeReferenceNode(n)){
      const s=ts.isIdentifier(n.typeName)?n.typeName.text:null;
      add('TYPE_NAME','REFERENCE',name(s)?s:null);
    }
    ts.forEachChild(n,c=>{stack.push(c);});
  }
  return {status:overflow?'OCCURRENCE_LIMIT':'PARSED',occurrences:overflow?[]:[...hits.values()].sort((a,b)=>order(a.kind+'|'+a.fingerprint+'|'+a.role,b.kind+'|'+b.fingerprint+'|'+b.role)),unknown};
}
function buildContractReview(tasks,files){
  const own=(t,p)=>t.write_scopes.some(s=>p===s||p.startsWith(s+'/'));
  const by=new Map(),rows=[];
  for(const f of files){
    rows.push({source_path:f.source_path,status:f.status,recognized:f.occurrences.length,unknown:f.unknown});
    if(f.status!=='PARSED')continue;
    for(const hit of f.occurrences){
      const key=hit.kind+'|'+hit.fingerprint;
      if(!by.has(key))by.set(key,{kind:hit.kind,fingerprint:hit.fingerprint,users:new Map()});
      const g=by.get(key);
      for(const t of tasks.filter(t=>own(t,f.source_path))){
        if(!g.users.has(t.ticket_id))g.users.set(t.ticket_id,{roles:new Set(),paths:new Set()});
        const user=g.users.get(t.ticket_id);user.roles.add(hit.role);user.paths.add(f.source_path);
      }
    }
  }
  const all=[...by.values()].filter(g=>g.users.size>1).sort((a,b)=>order(a.kind+'|'+a.fingerprint,b.kind+'|'+b.fingerprint));
  const groups=all.slice(0,MAX_GROUPS).map(g=>({kind:g.kind,fingerprint:g.fingerprint,
    participants:[...g.users].sort(([a],[b])=>order(a,b)).map(([ticket_id,user])=>({ticket_id,roles:[...user.roles].sort(order),source_paths:[...user.paths].sort(order)})),
    status:'POSSIBLE_SHARED_CONTRACT_REVIEW'}));
  return {schema:'SUTRADHAR_CONTRACT_HINTS_V1',files:rows,groups,groups_truncated:all.length>MAX_GROUPS,
    shared_hint_count:groups.length,unknown_occurrence_count:rows.reduce((n,f)=>n+f.unknown,0),
    parse_incomplete:rows.some(f=>f.status!=='PARSED'),literal_values_returned:false,source_contents_returned:false,
    contract_keys_generated:false,declared_edges_changed:false,semantic_discovery_verified:false,type_resolution_verified:false,
    automatic_admission_allowed:false,automatic_execution_allowed:false,provider_sent:false};
}
module.exports={extractContractHints,buildContractReview,MAX_OCCURRENCES,MAX_GROUPS};
