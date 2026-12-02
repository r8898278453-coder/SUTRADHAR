'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const ts=require('typescript');
const {extractContractHints,buildContractReview}=require('../apps/desktop/master-contract-hints.cjs');
const extract=(s,p='src/a.ts')=>extractContractHints(ts,p,Buffer.from(s));
const forms=[
  ["app.get('/v7/items', handler)",'API_PATH','HANDLER'],
  ["router.post('/v7/items', handler)",'API_PATH','HANDLER'],
  ["app.put('/v7/items/:id', handler)",'API_PATH','HANDLER'],
  ["app.patch('/v7/items', handler)",'API_PATH','HANDLER'],
  ["app.delete('/v7/items', handler)",'API_PATH','HANDLER'],
  ["app.use('/v7/items', handler)",'API_PATH','HANDLER'],
  ["fetch('/v7/items')",'API_PATH','CLIENT'],
  ["db.query('SELECT id FROM items WHERE id = ?')",'DB_TABLE','QUERY'],
  ["pool.execute('UPDATE items SET value = ?')",'DB_TABLE','QUERY'],
  ["connection.query('DELETE FROM items WHERE id = ?')",'DB_TABLE','QUERY'],
  ["conn.execute('INSERT INTO items VALUES (?)')",'DB_TABLE','QUERY'],
  ["c.query('SELECT * FROM ITEMS')",'DB_TABLE','QUERY'],
  ["emitter.emit('item.updated')",'EVENT_NAME','EMIT'],
  ["bus.on('item.updated', handler)",'EVENT_NAME','LISTENER'],
  ["events.once('item.updated', handler)",'EVENT_NAME','LISTENER'],
  ["eventBus.off('item.updated', handler)",'EVENT_NAME','LISTENER'],
  ["eventBus.addListener('item.updated', handler)",'EVENT_NAME','LISTENER'],
  ["eventBus.removeListener('item.updated', handler)",'EVENT_NAME','LISTENER'],
  ["interface Item { id: string }",'TYPE_NAME','DECLARATION'],
  ["type Item = string",'TYPE_NAME','DECLARATION'],
  ["let item: Item;",'TYPE_NAME','REFERENCE']
];
for(const [code,kind,role] of forms)test('contract syntax '+code,()=>{
  const r=extract(code);
  assert.equal(r.status,'PARSED');assert.equal(r.unknown,0);
  assert.equal(r.occurrences.length,1);assert.equal(r.occurrences[0].kind,kind);
  assert.equal(r.occurrences[0].role,role);assert.match(r.occurrences[0].fingerprint,/^[a-f0-9]{64}$/);
});
for(const code of [
  "fetch(path)","app.get(route,handler)","fetch('https://example.invalid/api')","fetch('/api?token=secret')",
  "fetch('/a b')","fetch('/a\\n')","db.query(sql)","db.query('SELECT * FROM a JOIN b ON a.id=b.id')",
  "db.query('SELECT * FROM schema.items')","db.query('SELECT * FROM items; DELETE FROM items')",
  "db.query('WITH cte AS (SELECT * FROM items) SELECT * FROM cte')","db.query('SELECT * FROM (SELECT * FROM items)')",
  "db.query('SELECT * FROM items -- secret')","emitter.emit(eventName)","bus.on('bad event',fn)",
  "bus.on('event\\n',fn)","let item: Namespace.Item;"
])test('unknown contract syntax '+code,()=>{
  const r=extract(code);assert.equal(r.status,'PARSED');assert.equal(r.unknown,1);assert.deepEqual(r.occurrences,[]);
});
for(const code of ["// fetch('/secret')","const x=\"app.get('/secret',fn)\"","obj.fetch('/secret')",
  "other.get('/secret',fn)","other.query('SELECT * FROM secret')","other.emit('secret')"])
  test('ignore nonmatching syntax '+code,()=>assert.deepEqual(extract(code),{status:'PARSED',occurrences:[],unknown:0}));
test('parse failure suppresses partial evidence',()=>assert.deepEqual(extract("fetch('/api'); const ="),{status:'PARSE_ERROR',occurrences:[],unknown:0}));
test('occurrence overflow suppresses partial evidence',()=>assert.equal(extract("fetch('/api');".repeat(129)).status,'OCCURRENCE_LIMIT'));
test('duplicates collapse but roles differ',()=>{
  const r=extract("fetch('/api'); fetch('/api'); app.get('/api',fn);");
  assert.equal(r.occurrences.length,2);assert.equal(new Set(r.occurrences.map(x=>x.fingerprint)).size,1);
});
const task=(id,scope)=>({ticket_id:id,write_scopes:[scope]});
const file=(source_path,s)=>({source_path,...extract(s,source_path)});
test('shared API, SQL, event and type fingerprints identify possible cross-task questions without raw values',()=>{
  const r=buildContractReview([task('ticket_a','src/a.ts'),task('ticket_b','src/b.ts')],[
    file('src/a.ts',"app.get('/private_api',fn); db.query('SELECT * FROM private_table'); bus.emit('private_event'); interface PrivateType {}"),
    file('src/b.ts',"fetch('/private_api'); pool.query('DELETE FROM PRIVATE_TABLE'); bus.on('private_event',fn); let v: PrivateType;")
  ]);
  assert.equal(r.shared_hint_count,4);assert.equal(r.groups_truncated,false);
  assert.equal(r.semantic_discovery_verified,false);assert.equal(r.contract_keys_generated,false);
  assert.equal(r.declared_edges_changed,false);assert.equal(r.literal_values_returned,false);
  for(const g of r.groups){
    assert.equal(g.status,'POSSIBLE_SHARED_CONTRACT_REVIEW');assert.equal(g.participants.length,2);
    assert.deepEqual(g.participants.map(p=>p.source_paths),[['src/a.ts'],['src/b.ts']]);
  }
  const json=JSON.stringify(r);for(const v of ['private_api','private_table','private_event','PrivateType'])assert.equal(json.includes(v),false);
});
test('single task use never becomes cross-task evidence',()=>{
  assert.equal(buildContractReview([task('ticket_a','src')],[file('src/a.ts',"fetch('/api')"),file('src/b.ts',"app.get('/api',fn)")]).shared_hint_count,0);
});
test('cap shared groups deterministically and mark truncation',()=>{
  const code=Array.from({length:41},(_,i)=>"fetch('/api_"+i+"');").join('\n');
  const tasks=[task('ticket_a','src/a.ts'),task('ticket_b','src/b.ts')];
  const files=[file('src/a.ts',code),file('src/b.ts',code)];
  const r=buildContractReview(tasks,files);assert.equal(r.groups.length,40);assert.equal(r.groups_truncated,true);
  assert.deepEqual(r.groups,buildContractReview([...tasks].reverse(),[...files].reverse()).groups);
});
test('missing parse coverage remains explicit',()=>{
  const r=buildContractReview([task('ticket_a','src')],[{source_path:'src/a.ts',status:'SIZE_LIMIT',occurrences:[],unknown:0}]);
  assert.equal(r.parse_incomplete,true);assert.equal(r.shared_hint_count,0);assert.equal(r.automatic_execution_allowed,false);
});
