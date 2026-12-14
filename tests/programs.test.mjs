import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('programs: one final seat, checkout and payment, expiry, individual request deal/task',async t=>{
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





 const client=browser(),other=browser(),admin=browser();await client.login('client');await other.login('other');await admin.login('admin');const ok=async(b,p,d,m)=>{const r=await b.request(p,d,m);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 db.exec("INSERT INTO products(id,kind,title,price_kopecks,status,category_id) VALUES('retreat','retreat','Выезд',2800000,'published','cat'),('individual','individual','Индивидуально',4800000,'published','cat');INSERT INTO product_variants(id,product_id,sku) VALUES('vr','retreat','RET'),('vi','individual','IND');");
 const d=await ok(admin,'/api/programs/departures',{productId:'retreat',startsAt:clock+86400000,endsAt:clock+4*86400000,capacity:1,venue:'Демо: база',conditions:'Демо',images:[],status:'published'});
 const attempts=await Promise.all([client.request('/api/programs/departures/'+d.id+'/book',{}),other.request('/api/programs/departures/'+d.id+'/book',{})]);assert.deepEqual(attempts.map(r=>r.status).sort(),[201,409]);const buyer=attempts[0].status===201?client:other;
 const cart=await ok(buyer,'/api/cart');const {order}=await ok(buyer,'/api/checkout',{requestKey:'retreat-order-1234567',version:cart.version,quoteToken:cart.quoteToken,contact:{name:'Участник',phone:'+70000000001',email:'client@example.invalid'},delivery:{}});const pay=await ok(buyer,'/api/payments/start',{orderId:order.id,method:'card'});await ok(buyer,'/api/payments/'+pay.payment.id+'/demo',{outcome:'succeeded',confirmationToken:pay.confirmationToken});assert.equal(db.prepare("SELECT status FROM program_bookings WHERE order_id=?").get(order.id).status,'confirmed');assert.equal((await ok(client,'/api/programs')).departures[0].free,0);
 const req={productId:'individual',specialistId:'specialist',request:'Согласовать программу',desiredTime:'Вечером',requestKey:'individual-request-123'};const r=await ok(client,'/api/programs/requests',req);assert.equal((await ok(client,'/api/programs/requests',req)).id,r.id);assert.equal(db.prepare('SELECT count(*) n FROM deals').get().n,1);assert.equal(db.prepare('SELECT count(*) n FROM tasks').get().n,1);assert.equal((await other.request('/api/programs/requests/'+r.id,{version:1,status:'approved',specialistId:'specialist'},'PATCH')).status,404);await ok(admin,'/api/programs/requests/'+r.id,{version:1,status:'approved',specialistId:'specialist'},'PATCH');assert.equal((await ok(client,'/api/programs')).requests[0].status,'approved');
 const retreatRequest={productId:'retreat',departureId:d.id,specialistId:null,request:'Подскажите, что взять с собой',desiredTime:'',requestKey:'retreat-inquiry-123'};
 assert.equal((await client.request('/api/programs/requests',{...retreatRequest,departureId:'missing'})).status,404);
 const inquiry=await ok(client,'/api/programs/requests',retreatRequest);
 assert.equal((await ok(client,'/api/programs/requests',retreatRequest)).id,inquiry.id);
 const adminInquiry=(await ok(admin,'/api/programs')).requests.find(({id})=>id===inquiry.id);
 assert.equal(adminInquiry.kind,'retreat');
 assert.match(adminInquiry.desired_time,/04\.12\.2026/);
 assert.equal(db.prepare('SELECT count(*) n FROM tasks WHERE deal_id=?').get(adminInquiry.deal_id).n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM program_bookings').get().n,1);
 assert.ok(!(await ok(other,'/api/programs')).requests.some(({id})=>id===inquiry.id));
});
