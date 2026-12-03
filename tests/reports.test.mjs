import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('reports: paid time, refund time, manager scope, exact totals and Excel',async t=>{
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









 const client=browser(),admin=browser(),sales=browser();await client.login('client');await admin.login('admin');await sales.login('sales');const ok=async(b,p,d,m)=>{const r=await b.request(p,d,m);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};db.exec("INSERT INTO products(id,kind,title,price_kopecks,status,category_id) VALUES('a','audio','Запись',100000,'published','cat');INSERT INTO product_variants(id,product_id,sku) VALUES('va','a','A');UPDATE clients SET manager_id='sales',version=version+1 WHERE id='client';");await ok(client,'/api/cart/items',{productId:'a'});const c=await ok(client,'/api/cart'),{order}=await ok(client,'/api/checkout',{requestKey:'report-order-1234567',version:c.version,quoteToken:c.quoteToken,contact:{name:'Клиент',phone:'+70000000001',email:'client@example.invalid'},delivery:{}}),pay=await ok(client,'/api/payments/start',{orderId:order.id,method:'card'});await ok(client,'/api/payments/'+pay.payment.id+'/demo',{outcome:'succeeded',confirmationToken:pay.confirmationToken});const start=clock-1,end=clock+1;
 assert.equal((await client.request('/api/reports')).status,403);const before=await ok(admin,'/api/reports?start='+start+'&end='+end);assert.equal(before.summary.gross,100000);assert.equal(before.summary.net,100000);assert.equal((await ok(sales,'/api/reports?start='+start+'&end='+end)).summary.gross,100000);assert.equal(before.tables.categories.rows[0][0],'Обучение');
 clock+=86400000;await admin.login('admin');await ok(admin,'/api/refunds',{paymentId:pay.payment.id});const oldPeriod=await ok(admin,'/api/reports?start='+start+'&end='+end);assert.equal(oldPeriod.summary.refunds,0);const nowPeriod=await ok(admin,'/api/reports?start='+(clock-1)+'&end='+(clock+1));assert.equal(nowPeriod.summary.gross,0);assert.equal(nowPeriod.summary.refunds,100000);assert.equal(nowPeriod.summary.net,-100000);
 const xlsx=await admin.request('/api/reports/export?start='+(clock-1)+'&end='+(clock+1)+'&section=sales');const {readWorkbook}=await import('../src/server/xlsx.mjs');const rows=readWorkbook(xlsx.binary);assert.equal(Number(rows.find(r=>r[0]==='Чистая выручка, ₽')[1]),-1000);
});
