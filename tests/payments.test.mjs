import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('demo checkout → failed/cancelled retries → one confirmed mixed payment → CRM/access/notice → idempotent refund',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
 const origin='http://127.0.0.1:5173',password='TestSleep!2026',hash=await hashPassword(password);
 let clock=1_000_000;const options={db,allowedOrigins:[origin],demoMode:true,now:()=>clock};let handle=createIdentityApi(options);
 for(const [id,role]of [['client','client'],['other','client'],['admin','admin']]){
  db.prepare('INSERT INTO users(id,display_name,email,created_at,is_demo) VALUES(?,?,?,?,1)').run(id,'Тест '+id,id+'@example.invalid',clock);
  db.prepare('INSERT INTO auth_credentials(user_id,password_hash,changed_at) VALUES(?,?,?)').run(id,hash,clock);
  db.prepare('INSERT INTO user_roles VALUES(?,?)').run(id,role);
  if(role==='client')db.prepare('INSERT INTO clients(id,user_id,created_at) VALUES(?,?,?)').run(id,id,clock);
 }
 db.exec(`INSERT INTO product_categories VALUES('cat','Сон',1);
 INSERT INTO products(id,kind,title,price_kopecks,status,category_id,details_json) VALUES('p','physical','Подушка',10000,'published','cat','{}'),('a','audio','Медитация',20000,'published','cat','{"audioFile":"https://example.invalid/purchased.mp3"}');
 INSERT INTO product_variants(id,product_id,sku) VALUES('v','p','P'),('va','a','A');INSERT INTO inventory_balances(variant_id,on_hand,reserved,version) VALUES('v',10,0,1);INSERT INTO delivery_methods VALUES('courier','Демо: курьер',5000,1);`);
 function browser(){let cookie='',csrf='';return {async request(path,data,method=data?'POST':'GET',headers={}){
  const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);req.method=method;req.url=path;req.socket={remoteAddress:'127.0.0.1'};req.headers={host:'127.0.0.1:5173',cookie,...(data?{'content-type':'application/json',origin,'x-csrf-token':csrf}:{}),...headers};
  const res={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},getHeader(k){return this.headers[k.toLowerCase()];},writeHead(s,h){this.status=s;Object.assign(this.headers,h);},end(text){this.body=JSON.parse(text);}};
  await handle(req,res,new URL(path,origin));const set=res.headers['set-cookie'];if(set)cookie=(Array.isArray(set)?set.at(-1):set).split(';')[0];if(res.body.csrf)csrf=res.body.csrf;return res;
 },async login(id){await this.request('/api/session');assert.equal((await this.request('/api/auth/login',{identifier:id+'@example.invalid',password})).status,200);}};}
 const client=browser(),other=browser(),admin=browser();await client.login('client');await other.login('other');await admin.login('admin');
 const ok=async(b,path,data,method)=>{const r=await b.request(path,data,method);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 await ok(client,'/api/cart/items',{productId:'p'});await ok(client,'/api/cart/items',{productId:'a'});const cart=await ok(client,'/api/cart?delivery=courier');
 const {order}=await ok(client,'/api/checkout',{requestKey:'payment-main-scenario-001',version:cart.version,quoteToken:cart.quoteToken,contact:{name:'Тестовый клиент',phone:'+70000000001',email:'client@example.invalid'},delivery:{method:'courier',city:'Демо',address:'Тест'}});
 assert.equal(order.total_kopecks,35000);assert.equal((await ok(client,'/api/digital-access')).items.length,0);
 const start={orderId:order.id,method:'card'};
 assert.equal((await other.request('/api/payments/start',start)).status,404);
 assert.equal((await client.request('/api/payments/start',start,'POST',{'x-csrf-token':'forged'})).status,403);
 let intent=await ok(client,'/api/payments/start',start);let path='/api/payments/'+intent.payment.id+'/demo';
 const result=outcome=>({outcome,confirmationToken:intent.confirmationToken});
 assert.equal((await client.request(path,{...result('succeeded'),confirmationToken:'forged'})).status,403);
 assert.equal((await other.request(path,result('succeeded'))).status,404);
 assert.equal((await client.request(path,{...result('succeeded'),amount:1})).status,400);
 clock+=10*60_000+1;assert.equal((await client.request(path,result('succeeded'))).status,409);
 intent=await ok(client,'/api/payments/start',start);const failed=await ok(client,path,result('failed'));assert.equal(failed.order.payment_status,'failed');
 intent=await ok(client,'/api/payments/start',{...start,method:'sbp'});path='/api/payments/'+intent.payment.id+'/demo';const cancelled=await ok(client,path,result('cancelled'));assert.equal(cancelled.order.payment_status,'cancelled');
 intent=await ok(client,'/api/payments/start',{...start,method:'sbp'});path='/api/payments/'+intent.payment.id+'/demo';
 // The normal server explicitly gates demo simulation, including for a valid session/token.
 handle=createIdentityApi({...options,demoMode:false});assert.equal((await client.request(path,result('succeeded'))).status,403);handle=createIdentityApi(options);
 const paid=await Promise.all([ok(client,path,result('succeeded')),ok(client,path,result('succeeded'))]);assert.equal(paid[0].order.payment_status,'succeeded');assert.equal(paid[1].order.fulfillment_status,'packing');
 assert.equal((await client.request('/api/payments/start',start)).status,409);
 assert.equal(db.prepare("SELECT count(*) n FROM payments WHERE status='succeeded'").get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM entitlements').get().n,1);
 assert.equal(db.prepare("SELECT count(*) n FROM audit_events WHERE action='order_payment_succeeded'").get().n,1);
 assert.equal((await ok(client,'/api/payment-notices')).notices.length,1);
 assert.equal((await ok(client,'/api/digital-access')).items[0].audioFile,'https://example.invalid/purchased.mp3');assert.equal((await ok(other,'/api/digital-access')).items.length,0);
 assert.equal((await ok(client,'/api/payments')).payments.length,3);assert.equal((await ok(admin,'/api/payments')).payments.length,3);assert.equal((await ok(other,'/api/payments')).payments.length,0);
 const crm=await ok(admin,'/api/clients/client/events');assert.ok(crm.events.some(e=>e.action==='order_payment_succeeded'));
 assert.equal((await client.request('/api/refunds',{paymentId:intent.payment.id})).status,403);
 const refund=await ok(admin,'/api/refunds',{paymentId:intent.payment.id});assert.equal((await ok(admin,'/api/refunds',{paymentId:intent.payment.id})).refund.id,refund.refund.id);
 assert.equal(refund.refund.amount_kopecks,35000);assert.equal((await ok(client,'/api/digital-access')).items.length,0);assert.equal((await ok(client,'/api/payment-notices')).notices.length,2);
 assert.equal((await ok(client,'/api/orders/'+order.id)).order.payment_status,'refunded');assert.equal((await client.request('/api/payments/start',start)).status,409);
 assert.equal((await ok(client,path,result('succeeded'))).order.payment_status,'refunded');assert.equal(db.prepare('SELECT count(*) n FROM refunds').get().n,1);
 assert.equal((await ok(client,'/api/payments')).payments.filter(p=>p.refund).length,1);
});
