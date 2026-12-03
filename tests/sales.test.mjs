import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('sales CRM: scope, Kanban CAS, task, internal messaging, automation, Excel and safe merge',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
 const origin='http://127.0.0.1:5173',password='TestSleep!2026',hash=await hashPassword(password);
 let clock=Date.parse('2026-12-03T12:00:00Z');const options={db,allowedOrigins:[origin],demoMode:true,now:()=>clock};let handle=createIdentityApi(options);
 for(const [id,role]of [['client','client'],['other','client'],['admin','admin'],['specialist','specialist'],['specialist2','specialist'],['director','director'],['sales','sales'],['content','content']]){
  db.prepare('INSERT INTO users(id,display_name,email,created_at,is_demo) VALUES(?,?,?,?,1)').run(id,'Тест '+id,id+'@example.invalid',clock);
  db.prepare('INSERT INTO auth_credentials(user_id,password_hash,changed_at) VALUES(?,?,?)').run(id,hash,clock);
  db.prepare('INSERT INTO user_roles VALUES(?,?)').run(id,role);
  if(role==='client')db.prepare('INSERT INTO clients(id,user_id,created_at) VALUES(?,?,?)').run(id,id,clock);
 }
 db.exec("INSERT INTO product_categories VALUES('cat','Обучение',1)");
 function browser(){let cookie='',csrf='';return {async request(path,data,method=data?'POST':'GET',headers={}){
  const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);req.method=method;req.url=path;req.socket={remoteAddress:'127.0.0.1'};req.headers={host:'127.0.0.1:5173',cookie,...(data?{'content-type':'application/json',origin,'x-csrf-token':csrf}:{}),...headers};
  const res={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},getHeader(k){return this.headers[k.toLowerCase()];},writeHead(s,h){this.status=s;Object.assign(this.headers,h);},end(text){if(Buffer.isBuffer(text))this.binary=text;else if(text)this.body=JSON.parse(text);}};
  await handle(req,res,new URL(path,origin));const set=res.headers['set-cookie'];if(set)cookie=(Array.isArray(set)?set.at(-1):set).split(';')[0];if(res.body?.csrf)csrf=res.body.csrf;return res;
 },async login(id){await this.request('/api/session');assert.equal((await this.request('/api/auth/login',{identifier:id+'@example.invalid',password})).status,200);}};}






 const client=browser(),other=browser(),admin=browser(),sales=browser();await client.login('client');await other.login('other');await admin.login('admin');await sales.login('sales');const ok=async(b,p,d,m)=>{const r=await b.request(p,d,m);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};db.prepare("UPDATE clients SET manager_id='sales',version=version+1 WHERE id='client'").run();
 const d=await ok(sales,'/api/sales/deals',{clientId:'client',productId:null,amount:10000,managerId:'sales',source:'app',comment:'Сделка',nextAction:'Позвонить',dueAt:clock+1000});assert.equal((await sales.request('/api/sales/deals',{clientId:'other',productId:null,amount:1,managerId:'sales',dueAt:null})).status,403);
 const edit={version:1,stageId:'offer',managerId:'sales',nextAction:'Уточнить',dueAt:clock+1000,archived:false,comment:'Предложение'};await ok(sales,'/api/sales/deals/'+d.id,edit,'PATCH');assert.equal((await sales.request('/api/sales/deals/'+d.id,edit,'PATCH')).status,409);
 await ok(sales,'/api/sales/tasks',{clientId:'client',dealId:d.id,assigneeId:'sales',title:'Звонок',description:'Контакт',kind:'call',priority:'high',dueAt:clock-1000});assert.equal((await ok(sales,'/api/sales')).tasks[0].overdue,true);
 await ok(sales,'/api/sales/interactions',{clientId:'client',kind:'message',channel:'internal',body:'Открытое сообщение',result:'',nextAction:'',duration:0,private:false});await ok(sales,'/api/sales/interactions',{clientId:'client',kind:'note',channel:'internal',body:'Внутреннее',result:'',nextAction:'',duration:0,private:true});assert.equal((await ok(client,'/api/sales/messages')).messages.length,1);assert.equal((await ok(other,'/api/sales/messages')).messages.length,0);
 const rule=await ok(admin,'/api/sales/rules',{event:'registered',title:'Приветственный звонок',delayHours:1,assigneeId:'sales',enabled:true});db.prepare("INSERT INTO audit_events(id,actor_id,client_id,action,entity_type,entity_id,occurred_at) VALUES('evt-reg','admin','client','registered','identity','client',?)").run(clock);await ok(admin,'/api/sales/run',{});await ok(admin,'/api/sales/run',{});assert.equal(db.prepare('SELECT count(*) n FROM automation_runs WHERE rule_id=?').get(rule.id).n,1);
 const download=await admin.request('/api/sales/export');assert.equal(download.status,200);const {readWorkbook,workbook}=await import('../src/server/xlsx.mjs');const rows=readWorkbook(download.binary);assert.equal(rows[0][0],'name');assert.ok(rows.some(r=>r[0]==='Тест client'));const imported=await ok(admin,'/api/sales/import',{file:workbook([['name','phone','email','source'],['Импортированный', '+70000000999','import@example.invalid','site']]).toString('base64')});assert.equal(imported.imported,1);
 const content=browser();await content.login('content');const personal=await ok(admin,'/api/sales/tasks',{clientId:null,dealId:null,assigneeId:'content',title:'Публикация',kind:'info',priority:'normal',dueAt:null});const assigned=await ok(content,'/api/sales');assert.equal(assigned.taskOnly,true);assert.equal(assigned.clients.length,0);assert.equal(assigned.tasks.length,1);const ownTask=assigned.tasks[0];assert.equal((await content.request('/api/sales/tasks/'+ownTask.id,{version:ownTask.version,status:'done',assigneeId:'sales',dueAt:null,priority:'normal'},'PATCH')).status,400);await ok(content,'/api/sales/tasks/'+ownTask.id,{version:ownTask.version,status:'done',assigneeId:'content',dueAt:null,priority:'normal'},'PATCH');assert.equal(db.prepare('SELECT status FROM tasks WHERE id=?').get(personal.id).status,'done');assert.equal((await content.request('/api/sales/deals/'+d.id,{version:2},'PATCH')).status,403);
 await ok(admin,'/api/sales/merge',{sourceId:'client',targetId:'other',confirmed:true});assert.equal(db.prepare('SELECT client_id FROM deals WHERE id=?').get(d.id).client_id,'other');assert.equal(db.prepare("SELECT user_id FROM clients WHERE id='client'").get().user_id,'client');assert.equal(db.prepare("SELECT count(*) n FROM users WHERE id IN ('client','other')").get().n,2);await client.request('/api/auth/logout',{});await client.login('client');assert.equal((await client.request('/api/me/profile')).status,200);
});
