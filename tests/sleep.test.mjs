import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('sleep diary: night crossing midnight, statistics, ownership, scoped consent, edit, expiry and restore',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
 const origin='http://127.0.0.1:5173',password='TestSleep!2026',hash=await hashPassword(password);
 let clock=Date.parse('2026-12-03T12:00:00Z');const options={db,allowedOrigins:[origin],demoMode:true,now:()=>clock};let handle=createIdentityApi(options);
 for(const [id,role]of [['client','client'],['other','client'],['admin','admin'],['specialist','specialist']]){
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



 const client=browser(),other=browser(),admin=browser(),specialist=browser();await client.login('client');await other.login('other');await admin.login('admin');await specialist.login('specialist');
 const ok=async(b,path,data,method)=>{const r=await b.request(path,data,method);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 const first={sleep_date:'2026-12-01',bed_at:Date.parse('2026-11-30T23:40:00+03:00'),asleep_at:Date.parse('2026-12-01T00:10:00+03:00'),woke_at:Date.parse('2026-12-01T07:00:00+03:00'),awakenings:1,quality:4,wellbeing:'Хорошо',mood:'Спокойное',energy:4,comment:'Личный комментарий',optional:{screen:false,napMinutes:20}};
 const second={...first,sleep_date:'2026-12-02',bed_at:Date.parse('2026-12-01T23:20:00+03:00'),asleep_at:Date.parse('2026-12-01T23:50:00+03:00'),woke_at:Date.parse('2026-12-02T07:00:00+03:00'),quality:2,awakenings:3};
 assert.equal((await admin.request('/api/sleep')).status,403);assert.equal((await specialist.request('/api/sleep')).status,403);
 const a=(await ok(client,'/api/sleep',first)).entry,b=(await ok(client,'/api/sleep',second)).entry;
 assert.equal((await client.request('/api/sleep',first)).status,409);assert.equal((await other.request('/api/sleep/'+a.id)).status,404);assert.equal((await admin.request('/api/sleep/'+a.id)).status,403);
 assert.equal((await client.request('/api/sleep',{...first,sleep_date:'2026-12-03',woke_at:first.asleep_at-1})).status,400);
 const period=await ok(client,'/api/sleep?days=7&end=2026-12-03');assert.equal(period.entries.length,2);assert.equal(period.stats.averageMinutes,420);assert.equal(period.stats.asleepTime,'00:00');assert.equal(period.stats.averageQuality,3);assert.equal(period.stats.averageAwakenings,2);
 const consent={version:a.version,specialistId:'specialist',expiresAt:clock+86400000,fields:['quality'],consent:true};
 assert.equal((await client.request('/api/sleep/'+a.id+'/shares',{...consent,consent:false})).status,400);assert.equal((await client.request('/api/sleep/'+a.id+'/shares',{...consent,fields:['optional_json']})).status,400);
 const share=await ok(client,'/api/sleep/'+a.id+'/shares',consent);const shared=await ok(specialist,'/api/sleep/shared');assert.equal(shared.shares.length,1);assert.deepEqual(Object.keys(shared.shares[0].selected),['sleep_date','quality']);assert.equal(JSON.stringify(shared).includes('Личный комментарий'),false);assert.equal((await admin.request('/api/sleep/shared')).status,403);
 await ok(client,'/api/sleep/shares/'+share.id,{},'DELETE');assert.equal((await ok(specialist,'/api/sleep/shared')).shares.length,0);
 await ok(client,'/api/sleep/'+a.id+'/shares',{...consent,expiresAt:clock+1000});clock+=1001;assert.equal((await ok(specialist,'/api/sleep/shared')).shares.length,0);
 await ok(client,'/api/sleep/'+a.id+'/shares',{...consent,expiresAt:clock+86400000,fields:['quality','screen']});
 const edited=(await ok(client,'/api/sleep/'+a.id,{...first,version:a.version,quality:5},'PATCH')).entry;assert.equal(edited.version,a.version+1);assert.equal((await ok(specialist,'/api/sleep/shared')).shares.length,0);assert.equal((await client.request('/api/sleep/'+a.id,{...first,version:a.version},'PATCH')).status,409);
 assert.equal((await other.request('/api/sleep/'+a.id,{...first,version:edited.version},'PATCH')).status,404);
 await ok(client,'/api/sleep/'+a.id,{version:edited.version},'DELETE');assert.equal((await client.request('/api/sleep/'+a.id)).status,404);const trash=await ok(client,'/api/sleep?days=7&end=2026-12-03&trash=1');assert.equal(trash.entries[0].id,a.id);
 await ok(client,'/api/sleep/'+a.id+'/restore',{version:trash.entries[0].version});assert.equal((await ok(client,'/api/sleep/'+a.id)).entry.quality,5);assert.equal((await ok(specialist,'/api/sleep/shared')).shares.length,0);
 await client.request('/api/auth/logout',{});await client.login('client');assert.equal((await ok(client,'/api/sleep?days=7&end=2026-12-03')).entries.length,2);assert.equal((await ok(other,'/api/sleep?days=7&end=2026-12-03')).entries.length,0);
 assert.equal((await client.request('/api/sleep/'+b.id,{...second,version:b.version},'PATCH',{'x-csrf-token':'forged'})).status,403);
});
