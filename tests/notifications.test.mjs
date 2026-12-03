import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('notices: marketing opt-in, scheduled audience, owner-only events, separate clicks and idempotent reminders',async t=>{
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









 const client=browser(),other=browser(),admin=browser();await client.login('client');await other.login('other');await admin.login('admin');const ok=async(b,p,d,m)=>{const r=await b.request(p,d,m);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 const campaign={title:'Предложение',body:'Программа',href:'#/client/programs',image:'',category:'offers',audience:'all',segmentId:null,specialistId:null,scheduledAt:clock+1000,send:true};assert.equal((await client.request('/api/notices/campaigns',campaign)).status,403);const prefs=(await ok(client,'/api/notices')).preferences;assert.equal(prefs.marketing,0);await ok(client,'/api/notices/preferences',{marketing:true,categories:prefs.categories,browserEnabled:false});const c=await ok(admin,'/api/notices/campaigns',campaign);clock+=1001;
 let inbox=await ok(client,'/api/notices');const job=inbox.jobs.find(j=>j.campaign_id===c.id);assert.ok(job);assert.equal((await ok(other,'/api/notices')).jobs.some(j=>j.campaign_id===c.id),false);assert.equal((await other.request('/api/notices/'+job.id+'/events',{kind:'open'})).status,404);await ok(client,'/api/notices/'+job.id+'/events',{kind:'open'});let stats=(await ok(admin,'/api/notices/campaigns')).campaigns.find(x=>x.id===c.id);assert.equal(stats.opened,1);assert.equal(stats.clicked,0);await ok(client,'/api/notices/'+job.id+'/events',{kind:'click'});await ok(client,'/api/notices/'+job.id+'/events',{kind:'click'});stats=(await ok(admin,'/api/notices/campaigns')).campaigns.find(x=>x.id===c.id);assert.equal(stats.clicked,1);
 await ok(client,'/api/notices/preferences',{marketing:false,categories:prefs.categories,browserEnabled:false});const c2=await ok(admin,'/api/notices/campaigns',{...campaign,scheduledAt:clock});assert.equal((await ok(client,'/api/notices')).jobs.some(j=>j.campaign_id===c2.id),false);
 db.prepare("INSERT INTO appointments(id,client_id,specialist_id,starts_at,ends_at,format,created_at) VALUES('remind','client','specialist',?,?,'online',?)").run(clock+3600000,clock+7200000,clock);await ok(client,'/api/notices');await ok(client,'/api/notices');assert.equal(db.prepare("SELECT count(*) n FROM notification_jobs WHERE user_id='client' AND source_key LIKE 'reminder:remind:%'").get().n,1);
});
