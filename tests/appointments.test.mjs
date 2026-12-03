import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('appointments: available hours, concurrent booking, notes privacy, confirmation, transfer, cancellation and completion',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
 const origin='http://127.0.0.1:5173',password='TestSleep!2026',hash=await hashPassword(password);
 let clock=Date.parse('2026-12-03T12:00:00Z');const options={db,allowedOrigins:[origin],demoMode:true,now:()=>clock};let handle=createIdentityApi(options);
 for(const [id,role]of [['client','client'],['other','client'],['admin','admin'],['specialist','specialist'],['specialist2','specialist'],['director','director']]){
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




 const client=browser(),other=browser(),admin=browser(),spec=browser(),spec2=browser(),director=browser();await client.login('client');await other.login('other');await admin.login('admin');await spec.login('specialist');await spec2.login('specialist2');await director.login('director');
 const ok=async(b,path,data,method)=>{const r=await b.request(path,data,method);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 const start=clock+86400000,window={specialistId:'specialist',startsAt:start,endsAt:start+3*3600000,format:'online',location:'',slotMinutes:60,blocked:false};
 assert.equal((await client.request('/api/appointments/windows',window)).status,403);assert.equal((await director.request('/api/appointments/windows',window)).status,403);
 const w=await ok(spec,'/api/appointments/windows',window),w2=await ok(spec2,'/api/appointments/windows',{...window,specialistId:'specialist2'});
 const range='?start='+start+'&end='+(start+86400000),slots=await ok(client,'/api/appointments/slots'+range);assert.equal(slots.slots.length,6);
 const block=await ok(spec,'/api/appointments/windows',{...window,startsAt:start+2*3600000,endsAt:start+3*3600000,blocked:true});assert.equal((await ok(client,'/api/appointments/slots'+range)).slots.filter(s=>s.specialistId==='specialist').length,2);
 const body={windowId:w.id,startsAt:start,request:'Запрос для встречи'};const race=await Promise.all([client.request('/api/appointments',body),other.request('/api/appointments',body)]);assert.deepEqual(race.map(r=>r.status).sort(),[201,409]);
 const winner=race[0].status===201?client:other,loser=winner===client?other:client;let a=race.find(r=>r.status===201).body.appointment;
 assert.equal((await loser.request('/api/appointments/'+a.id)).status,404);assert.equal((await ok(spec,'/api/appointments'+range)).appointments.length,1);assert.equal((await ok(admin,'/api/appointments'+range)).appointments.length,1);assert.equal((await ok(spec2,'/api/appointments'+range)).appointments.length,0);
 assert.equal(db.prepare("SELECT count(*) n FROM client_assignments WHERE staff_id='specialist' AND revoked_at IS NULL").get().n,1);
 assert.equal((await spec.request('/api/appointments/windows',{...window,endsAt:start+3600000,blocked:true})).status,409);
 await ok(spec,'/api/appointments/'+a.id+'/note',{version:0,body:'Личная заметка специалиста'},'PUT');assert.equal((await ok(spec,'/api/appointments/'+a.id)).appointment.privateNote.body,'Личная заметка специалиста');assert.equal((await ok(winner,'/api/appointments/'+a.id)).appointment.privateNote,undefined);assert.equal((await admin.request('/api/appointments/'+a.id+'/note',{version:1,body:'Чужая заметка'},'PUT')).status,403);
 assert.equal((await winner.request('/api/appointments/'+a.id,{version:a.version,action:'confirmed'},'PATCH')).status,409);
 a=(await ok(spec,'/api/appointments/'+a.id,{version:a.version,action:'confirmed',meetingUrl:'https://example.invalid/meeting'},'PATCH')).appointment;assert.equal(a.status,'confirmed');
 assert.equal((await spec.request('/api/appointments/'+a.id,{version:a.version,action:'completed'},'PATCH')).status,409);
 // The client cannot book a simultaneous visit with another specialist.
 assert.equal((await winner.request('/api/appointments',{...body,windowId:w2.id})).status,409);
 const previous=a.version;a=(await ok(winner,'/api/appointments/'+a.id,{version:a.version,action:'rescheduled',windowId:w2.id,startsAt:start+3600000},'PATCH')).appointment;assert.equal(a.status,'requested');assert.equal(a.specialist_id,'specialist2');assert.equal(a.meeting_url,'');assert.equal((await winner.request('/api/appointments/'+a.id,{version:previous,action:'cancelled'},'PATCH')).status,409);
 assert.equal((await ok(spec2,'/api/appointments/'+a.id)).appointment.privateNote.body,'');await ok(spec2,'/api/appointments/'+a.id+'/note',{version:0,body:'Своя заметка второго специалиста'},'PUT');assert.equal(db.prepare('SELECT count(*) n FROM appointment_notes WHERE appointment_id=?').get(a.id).n,2);
 assert.equal((await ok(admin,'/api/appointments/'+a.id)).appointment.privateNote,undefined);assert.equal((await ok(winner,'/api/payment-notices')).notices.filter(n=>n.appointment_id===a.id).length,3);
 a=(await ok(winner,'/api/appointments/'+a.id,{version:a.version,action:'cancelled'},'PATCH')).appointment;assert.equal(a.status,'cancelled');
 const again=(await ok(loser,'/api/appointments',{windowId:w.id,startsAt:start,request:''})).appointment;clock=start+3600001;await spec.login('specialist');const done=(await ok(spec,'/api/appointments/'+again.id,{version:again.version,action:'completed'},'PATCH')).appointment;assert.equal(done.status,'completed');
 await admin.login('admin');const stats=await ok(admin,'/api/appointments'+range);assert.equal(stats.stats.completed,1);assert.equal(stats.stats.cancelled,1);assert.equal(stats.stats.rescheduled,1);
 const crm=await ok(admin,'/api/clients/'+again.client_id+'/events');assert.ok(crm.events.some(e=>e.action==='appointment_completed'));assert.equal(JSON.stringify(crm).includes('Своя заметка второго специалиста'),false);
 assert.equal((await spec.request('/api/appointments/'+again.id,{version:done.version,action:'cancelled'},'PATCH')).status,409);
});
