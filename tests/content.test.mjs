import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('content: publishing, binary PDF, home order, official VK and real-location validation',async t=>{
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








 const client=browser(),admin=browser(),guest=browser();await client.login('client');await admin.login('admin');await guest.request('/api/session');const ok=async(b,p,d,m)=>{const r=await b.request(p,d,m);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 const value={title:'Памятка',category:'Материалы',body:'Текст',kind:'pdf',url:'',file:'data:application/pdf;base64,'+Buffer.from('%PDF-1.4\n%%EOF').toString('base64'),status:'draft'};assert.equal((await client.request('/api/content/library',value)).status,403);const row=await ok(admin,'/api/content/library',value);assert.equal((await guest.request('/api/content/library/'+row.id+'/file')).status,404);await ok(admin,'/api/content/library/'+row.id,{...value,version:1,file:null,status:'published'},'PATCH');const file=await guest.request('/api/content/library/'+row.id+'/file?download=1');assert.equal(file.status,200);assert.equal(file.binary.toString(),'%PDF-1.4\n%%EOF');assert.equal((await ok(guest,'/api/content/library')).materials.length,1);
 const home=await ok(admin,'/api/content/home?manage=1'),hero=home.blocks.find(b=>b.id==='hero');await ok(admin,'/api/content/home',{id:hero.id,version:hero.version,title:'Обновлённый баннер',body:hero.body,link:hero.link,position:0,active:true,image:''});assert.equal((await ok(guest,'/api/content/home')).blocks[0].title,'Обновлённый баннер');assert.equal(home.vkUrl,'https://vk.ru/club242005593');
 const points=await ok(admin,'/api/content/locations?manage=1');assert.equal(points.locations.length,15);assert.equal((await ok(guest,'/api/content/locations')).locations.length,3);const location=points.locations.find(l=>l.kind==='center'),update={version:location.version,name:'Демо: точка',address:'',phone:'',hours:'',responsibleId:null,departmentId:null,latitude:null,longitude:null,status:'published'};assert.equal((await admin.request('/api/content/locations/'+location.id,update,'PATCH')).status,400);await ok(admin,'/api/content/locations/'+location.id,{...update,address:'Демо: адрес',phone:'+70000000000',hours:'Демонстрационный график'},'PATCH');assert.equal((await ok(guest,'/api/content/locations')).locations.length,4);
});
