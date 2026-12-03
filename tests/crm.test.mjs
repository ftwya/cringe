import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../scripts/migrate.mjs';
import { createIdentityApi } from '../src/server/identity.mjs';
import { normalizeSearch } from '../src/server/crm.mjs';
import { hashPassword } from '../src/server/security.mjs';
import { roleDefinitions } from '../src/server/permissions.mjs';

const origin='http://127.0.0.1:5173',password='TestSleep!2026',hash=await hashPassword(password);
function fixture(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
  const handler=createIdentityApi({db,allowedOrigins:[origin],demoMode:true});
  db.exec(`INSERT INTO departments VALUES('a','Тест А'),('b','Тест Б')`);
  for(const id of [...Object.keys(roleDefinitions),'client2','client3','sales2']){
    const role=id.startsWith('client')?'client':id==='sales2'?'sales':id;
    const display=id==='client'?'Демо: Алёна':id==='client2'?'Демо: Борис':id==='client3'?'Демо: 100% отдых':'Демо: '+id;
    db.prepare('INSERT INTO users(id,display_name,search_name,email,created_at,department_id,is_demo) VALUES(?,?,?,?,?,?,1)')
      .run(id,display,normalizeSearch(display),id+'@example.invalid',1,id==='sales2'||id==='client2'?'b':'a');
    db.prepare('INSERT INTO auth_credentials(user_id,password_hash,changed_at) VALUES(?,?,1)').run(id,hash);
    db.prepare('INSERT INTO user_roles VALUES(?,?)').run(id,role);
  }
  db.exec(`UPDATE users SET phone='+70000000101' WHERE id='client';UPDATE users SET phone='+70000000102' WHERE id='client2';
    INSERT INTO clients(id,user_id,manager_id,department_id,created_at,source,status,address) VALUES
      ('c1','client','sales','a',1,'vk','new','Тестовый адрес'),('c2','client2','sales2','b',2,'site','active',''),('c3','client3',NULL,NULL,3,'app','new','');
    INSERT INTO client_assignments VALUES('c1','specialist','specialist','admin',1,NULL),('c1','support','support','admin',1,NULL);
    INSERT INTO client_notes VALUES('note1','c1','admin','INTERNAL_ONLY_NOTE',1);
    INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,occurred_at) VALUES('legacy','client','registered','identity','client',1);
    INSERT INTO sleep_entries(id,client_id,sleep_date,bed_at,asleep_at,woke_at,quality,comment) VALUES('sleep1','c1','2026-12-03',1000,2000,28802000,4,'PRIVATE_DIARY_9X');
    INSERT INTO audit_events(id,actor_id,client_id,action,entity_type,entity_id,occurred_at,metadata_json) VALUES('private','client','c1','sleep_recorded','sleep','sleep1',2,'{"private":"PRIVATE_DIARY_9X"}');`);
  function browser(){let cookie='',csrf='';return {
    async request(path,data,method=data?'POST':'GET',headers={}){
      const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);req.method=method;req.url=path;req.socket={remoteAddress:'127.0.0.1'};
      req.headers={host:'127.0.0.1:5173',cookie,...(data?{origin,'content-type':'application/json','x-csrf-token':csrf}:{}),...headers};
      const res={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},writeHead(s,h){this.status=s;Object.assign(this.headers,h);},end(text){this.body=JSON.parse(text);}};
      await handler(req,res,new URL(path,origin));if(res.headers['set-cookie'])cookie=res.headers['set-cookie'].split(';')[0];if(res.body.csrf)csrf=res.body.csrf;return res;
    },
    async login(id){await this.request('/api/session');const r=await this.request('/api/auth/login',{identifier:id+'@example.invalid',password});assert.equal(r.status,200);return r;},
  };}
  return {db,browser};
}
test('CRM lists are scoped for administrators, heads, managers, specialist and support',async t=>{
  const{browser}=fixture(t);
  for(const [role,ids] of [['admin',['c3','c2','c1']],['director',['c3','c2','c1']],['department_head',['c1']],['sales',['c1']],['sales2',['c2']],['specialist',['c1']],['support',['c1']]]){
    const b=browser();await b.login(role);const r=await b.request('/api/clients');assert.equal(r.status,200,role);assert.deepEqual(r.body.clients.map(c=>c.id),ids,role);assert.equal(r.body.total,ids.length);
  }
});
test('unrelated roles and anonymous sessions cannot open CRM or use mutation bypasses',async t=>{
  const{browser}=fixture(t),anon=browser();await anon.request('/api/session');assert.equal((await anon.request('/api/clients')).status,401);
  for(const role of ['client','content','warehouse']){const b=browser();await b.login(role);assert.equal((await b.request('/api/clients')).status,403);assert.equal((await b.request('/api/clients/c1')).status,404);}
});
test('limited cards reveal only contacts, never commercial fields, comments, timeline or diary',async t=>{
  const{browser}=fixture(t);
  for(const role of ['specialist','support']){
    const b=browser();await b.login(role);const r=await b.request('/api/clients/c1');assert.equal(r.status,200);assert.equal(r.body.client.mode,'limited');
    assert.deepEqual(Object.keys(r.body.client).sort(),['id','name','phone','email','mode','canEdit','canAssign'].sort());
    for(const section of ['notes','events','assignments'])assert.equal((await b.request('/api/clients/c1/'+section)).status,403);
    assert.equal((await b.request('/api/clients/c2')).status,404);
    assert.equal((await b.request('/api/clients?source=vk')).status,403);assert.equal((await b.request('/api/clients?managerId=sales')).status,403);
    assert.equal((await b.request('/api/clients?sort=updated')).status,403);
  }
});
test('Unicode casefold, ё/е, phone formatting and literal SQL wildcard search work',async t=>{
  const{browser}=fixture(t),b=browser();await b.login('admin');
  for(const q of ['АЛЕНА','Алёна','+7 (000) 000-01-01','CLIENT@EXAMPLE.INVALID']){
    const r=await b.request('/api/clients?q='+encodeURIComponent(q));assert.equal(r.status,200);assert.deepEqual(r.body.clients.map(c=>c.id),['c1']);
  }
  assert.deepEqual((await b.request('/api/clients?q=%25')).body.clients.map(c=>c.id),['c3']);
  assert.equal((await b.request('/api/clients?q='+encodeURIComponent("' OR 1=1 --"))).body.total,0);
});
test('filters and pagination preserve scope, use stable order and validate parameters',async t=>{
  const{browser}=fixture(t),b=browser();await b.login('admin');
  let r=await b.request('/api/clients?pageSize=1&page=2');assert.equal(r.body.total,3);assert.equal(r.body.clients[0].id,'c2');
  assert.equal((await b.request('/api/clients?status=archived')).body.total,0);
  assert.deepEqual((await b.request('/api/clients?managerId=unassigned')).body.clients.map(c=>c.id),['c3']);
  for(const query of ['page=0','pageSize=500','sort=sql','status=paid'])assert.equal((await b.request('/api/clients?'+query)).status,400);
  const manager=browser();await manager.login('sales');assert.equal((await manager.request('/api/clients?managerId=sales2')).body.total,0);
});
test('director is read only, manager cannot change ownership and foreign edits return 404',async t=>{
  const{browser}=fixture(t),d=browser(),m=browser();await d.login('director');await m.login('sales');
  assert.equal((await d.request('/api/clients/c1',{name:'Демо: изменение',version:1},'PATCH')).status,403);
  assert.equal((await d.request('/api/clients/c1/notes',{body:'Комментарий'})).status,403);
  assert.equal((await m.request('/api/clients/c1',{managerId:'sales2',version:1},'PATCH')).status,403);
  assert.equal((await m.request('/api/clients/c2',{name:'Демо: изменение',version:1},'PATCH')).status,404);
  assert.equal((await m.request('/api/clients/c1',{source:'referral',sourceDetail:'Тест',version:1},'PATCH')).status,200);
});
test('CRM update persists, changes own profile and rejects stale versions',async t=>{
  const{browser}=fixture(t),admin=browser(),client=browser();await admin.login('admin');await client.login('client');
  const r=await admin.request('/api/clients/c1',{name:'Демо: обновлённый профиль',address:'Демонстрационный адрес',source:'referral',status:'active',version:1},'PATCH');
  assert.equal(r.status,200);assert.equal(r.body.client.version,2);
  assert.equal((await client.request('/api/me/profile')).body.profile.name,'Демо: обновлённый профиль');
  assert.equal((await admin.request('/api/clients/c1',{name:'Старое изменение',version:1},'PATCH')).status,409);
  const second=browser();await second.login('admin');assert.equal((await second.request('/api/clients/c1')).body.client.source,'referral');
});
test('duplicate contact update rolls back card revision and audit atomically',async t=>{
  const{browser,db}=fixture(t),b=browser();await b.login('admin');const before=db.prepare('SELECT count(*) AS n FROM audit_events').get().n;
  assert.equal((await b.request('/api/clients/c1',{email:'CLIENT2@example.invalid',address:'Не должно сохраниться',version:1},'PATCH')).status,409);
  const c=(await b.request('/api/clients/c1')).body.client;assert.equal(c.version,1);assert.equal(c.address,'Тестовый адрес');
  assert.equal(db.prepare('SELECT count(*) AS n FROM audit_events').get().n,before);
});
test('manager reassignment changes visibility and department heads cannot transfer outside scope',async t=>{
  const{browser}=fixture(t),a=browser(),old=browser(),next=browser(),head=browser();await a.login('admin');await old.login('sales');await next.login('sales2');await head.login('department_head');
  assert.equal((await head.request('/api/clients/c1',{departmentId:'b',managerId:'sales2',version:1},'PATCH')).status,403);
  const r=await a.request('/api/clients/c1',{managerId:'sales2',version:1},'PATCH');assert.equal(r.status,200);assert.equal(r.body.client.departmentId,'b');
  assert.equal((await old.request('/api/clients/c1')).status,404);assert.equal((await next.request('/api/clients/c1')).status,200);assert.equal((await head.request('/api/clients/c1')).status,404);
});
test('comments and history keep author/time, exclude diary and private content from audit',async t=>{
  const{browser}=fixture(t),b=browser();await b.login('admin');
  assert.equal((await b.request('/api/clients/c1/notes',{body:'Новый внутренний комментарий'})).status,201);
  const notes=(await b.request('/api/clients/c1/notes')).body.notes;assert.equal(notes[0].body,'Новый внутренний комментарий');assert.equal(notes[0].authorName,'Демо: admin');
  const timeline=await b.request('/api/clients/c1/events');assert.ok(timeline.body.events.some(e=>e.action==='registered'));assert.ok(timeline.body.events.some(e=>e.action==='client_note_added'));
  const journal=await b.request('/api/journal');assert.doesNotMatch(JSON.stringify(journal.body),/PRIVATE_DIARY_9X|Новый внутренний комментарий|INTERNAL_ONLY_NOTE/);
  assert.doesNotMatch(JSON.stringify(timeline.body),/PRIVATE_DIARY_9X/);
  assert.equal((await b.request('/api/clients/c1/notes',{body:'   '})).status,400);
});
test('assignments grant only limited access, revocation and department transfer remove it',async t=>{
  const{browser}=fixture(t),a=browser(),s=browser();await a.login('admin');await s.login('specialist');
  let r=await a.request('/api/clients/c2/assignments',{specialistIds:['specialist'],supportIds:[],version:1},'PUT');assert.equal(r.status,200);
  assert.equal((await s.request('/api/clients/c2')).body.client.mode,'limited');
  assert.equal((await a.request('/api/clients/c2/assignments',{specialistIds:[],supportIds:[],version:2},'PUT')).status,200);
  assert.equal((await s.request('/api/clients/c2')).status,404);
  assert.equal((await a.request('/api/clients/c1',{managerId:'sales2',version:1},'PATCH')).status,200);
  assert.equal((await s.request('/api/clients/c1')).status,404);
  assert.equal((await a.request('/api/clients/c2/assignments',{specialistIds:['admin'],supportIds:[],version:3},'PUT')).status,400);
});
test('own profile edits appear in CRM, conflict with stale card and require password for contacts',async t=>{
  const{browser}=fixture(t),c=browser(),a=browser();await c.login('client');await a.login('admin');
  assert.equal((await c.request('/api/me/profile',{name:'Демо: новое имя',address:'Тестовый адрес 2',version:1},'PATCH')).status,200);
  const card=(await a.request('/api/clients/c1')).body.client;assert.equal(card.name,'Демо: новое имя');assert.equal(card.address,'Тестовый адрес 2');
  assert.equal((await a.request('/api/clients/c1',{status:'archived',version:1},'PATCH')).status,409);
  assert.equal((await c.request('/api/me/profile',{email:'changed@example.invalid',version:2},'PATCH')).status,400);
  assert.equal((await c.request('/api/me/profile',{email:'changed@example.invalid',version:2,currentPassword:password},'PATCH')).status,200);
  assert.equal((await c.request('/api/me/profile',{source:'advertising',version:3},'PATCH')).status,400);
  assert.equal((await c.request('/api/me/profile',{name:'Устаревшее',version:1},'PATCH')).status,409);
});
test('registration appears in CRM once, with source and linked registration event',async t=>{
  const{browser}=fixture(t),c=browser(),a=browser();await c.request('/api/session');await a.login('admin');
  const reg=await c.request('/api/auth/register',{name:'Демо: новый клиент',email:'registered@example.invalid',password,consent:true,demoAcknowledged:true});assert.equal(reg.status,201);
  const list=(await a.request('/api/clients?q=registered@example.invalid')).body;assert.equal(list.total,1);assert.equal(list.clients[0].source,'app');
  const events=(await a.request('/api/clients/'+list.clients[0].id+'/events')).body.events;assert.equal(events.filter(e=>e.action==='registered').length,1);
});
test('archive status does not block account login and journal obeys department scope',async t=>{
  const{browser}=fixture(t),a=browser(),c=browser(),h=browser();await a.login('admin');await h.login('department_head');
  assert.equal((await a.request('/api/clients/c1',{status:'archived',version:1},'PATCH')).status,200);await c.login('client');
  const journal=(await h.request('/api/journal')).body;assert.ok(journal.events.every(e=>e.clientId==='c1'));
  assert.equal((await c.request('/api/journal')).status,403);
  assert.equal((await a.request('/api/clients/c1/events?pageSize=1')).body.events.length,1);
});
test('CRM mutations keep session and CSRF checks and reject identity fields',async t=>{
  const{browser}=fixture(t),b=browser();await b.login('admin');
  assert.equal((await b.request('/api/clients/c1',{status:'active',version:1},'PATCH',{'x-csrf-token':'forged'})).status,403);
  assert.equal((await b.request('/api/clients/c1',{roles:['admin'],version:1},'PATCH')).status,400);
});
