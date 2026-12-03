import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('care: ticket response/read/internal privacy and review eligibility/moderation',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
 const origin='http://127.0.0.1:5173',password='TestSleep!2026',hash=await hashPassword(password);
 let clock=Date.parse('2026-12-03T12:00:00Z');const options={db,allowedOrigins:[origin],demoMode:true,now:()=>clock};let handle=createIdentityApi(options);
 for(const [id,role]of [['client','client'],['other','client'],['admin','admin'],['specialist','specialist'],['specialist2','specialist'],['director','director'],['sales','sales'],['support','support']]){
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







 const client=browser(),other=browser(),admin=browser(),support=browser();await client.login('client');await other.login('other');await admin.login('admin');await support.login('support');const ok=async(b,p,d,m)=>{const r=await b.request(p,d,m);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 const created=await ok(client,'/api/care/tickets',{title:'Вопрос',body:'Нужна помощь',images:[]});const path='/api/care/tickets/'+created.id;assert.equal((await other.request(path)).status,404);assert.equal((await support.request(path)).status,404);let ticketState=(await ok(admin,path)).ticket;await ok(admin,path,{version:ticketState.version,status:'in_progress',assigneeId:'support',dueAt:clock+86400000},'PATCH');
 await ok(support,path+'/messages',{body:'Внутренний комментарий',internal:true,images:[]});await ok(support,path+'/messages',{body:'Ответ клиенту',internal:false,images:[]});const own=(await ok(client,path)).ticket;assert.equal(own.messages.length,2);assert.equal(JSON.stringify(own).includes('Внутренний комментарий'),false);assert.equal((await client.request(path+'/messages',{body:'Скрыто',internal:true,images:[]})).status,403);await ok(client,path+'/read',{});assert.ok((await ok(support,path)).ticket.messages.find(m=>m.body==='Ответ клиенту').read_at);
 ticketState=(await ok(support,path)).ticket;await ok(support,path,{version:ticketState.version,status:'resolved',assigneeId:'support',dueAt:ticketState.due_at},'PATCH');ticketState=(await ok(support,path)).ticket;await ok(support,path,{version:ticketState.version,status:'closed',assigneeId:'support',dueAt:ticketState.due_at},'PATCH');assert.equal((await ok(client,path)).ticket.status,'closed');
 assert.equal((await client.request('/api/care/reviews',{productId:null,specialistId:'specialist',rating:5,body:'Спасибо',images:[]})).status,403);
 db.prepare("INSERT INTO appointments(id,client_id,specialist_id,starts_at,ends_at,status,format,created_at) VALUES('completed-visit','client','specialist',?,?, 'completed','online',?)").run(clock-7200000,clock-3600000,clock-86400000);const review=await ok(client,'/api/care/reviews',{productId:null,specialistId:'specialist',rating:5,body:'Спасибо',images:[]});assert.equal((await ok(other,'/api/care/reviews')).reviews.length,0);await ok(admin,'/api/care/reviews/'+review.id,{version:1,status:'published',response:'Благодарим',reason:''},'PATCH');assert.equal((await ok(other,'/api/care/reviews')).average,5);assert.equal((await other.request('/api/care/reviews/'+review.id,{version:2,status:'hidden',response:'',reason:''},'PATCH')).status,404);
});
