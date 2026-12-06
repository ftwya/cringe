import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('inventory: receipt, last-stock reservation, payment, partial item refund, restock, loyalty and replay',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
 const origin='http://127.0.0.1:5173',password='TestSleep!2026',hash=await hashPassword(password);
 let clock=Date.parse('2026-12-03T12:00:00Z');const options={db,allowedOrigins:[origin],demoMode:true,now:()=>clock};let handle=createIdentityApi(options);
 for(const [id,role]of [['client','client'],['other','client'],['admin','admin'],['specialist','specialist'],['specialist2','specialist'],['director','director'],['sales','sales']]){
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
 db.exec("INSERT INTO products(id,kind,title,price_kopecks,status,category_id) VALUES('p','physical','Подушка',100000,'published','cat'),('a','audio','Медитация',50000,'published','cat');INSERT INTO product_variants(id,product_id,sku) VALUES('v','p','P'),('va','a','A');INSERT INTO delivery_methods VALUES('courier','Демо: курьер',10000,1);");
 const movement={variantId:'v',kind:'receipt',quantity:1,cost:30000,supplierId:null,lowThreshold:1,departmentId:null,version:0,requestKey:'receipt-main-1234567',comment:'Демо: приход'};assert.equal((await client.request('/api/inventory/movement',movement)).status,403);await ok(admin,'/api/inventory/movement',movement);await ok(admin,'/api/inventory/movement',movement);assert.equal(db.prepare("SELECT on_hand FROM inventory_balances WHERE variant_id='v'").get().on_hand,1);
 await ok(client,'/api/cart/items',{productId:'p'});await ok(client,'/api/cart/items',{productId:'a'});const c=await ok(client,'/api/cart?delivery=courier'),body={requestKey:'stock-order-123456789',version:c.version,quoteToken:c.quoteToken,contact:{name:'Клиент',phone:'+70000000001',email:'client@example.invalid'},delivery:{method:'courier',city:'Демо',address:'Демо'}};const {order}=await ok(client,'/api/checkout',body);assert.equal(db.prepare("SELECT reserved FROM inventory_balances WHERE variant_id='v'").get().reserved,1);
 await ok(other,'/api/cart/items',{productId:'p'});assert.equal((await ok(other,'/api/cart')).items[0].valid,false);const pay=await ok(client,'/api/payments/start',{orderId:order.id,method:'card'});await ok(client,'/api/payments/'+pay.payment.id+'/demo',{outcome:'succeeded',confirmationToken:pay.confirmationToken});assert.equal(db.prepare("SELECT on_hand FROM inventory_balances WHERE variant_id='v'").get().on_hand,0);assert.equal((await ok(client,'/api/loyalty')).balance,160);await ok(admin,'/api/inventory/shipments/'+order.id,{version:1,status:'dispatched',tracking:'DEMO-123',provider:'Демо',comment:'Передано'},'PATCH');assert.equal((await ok(client,'/api/orders/'+order.id)).order.tracking_number,'DEMO-123');
 const physical=order.items.find(i=>i.kind_snapshot==='physical'),r=(await ok(client,'/api/inventory/refunds',{orderId:order.id,items:[{itemId:physical.id,quantity:1}],reason:'Изменились планы',comment:'',requestKey:'refund-partial-123456789'})).request;
 for(const status of ['reviewing','approved','completed']){const live=db.prepare('SELECT * FROM refund_requests WHERE id=?').get(r.id);await ok(admin,'/api/inventory/refunds/'+r.id,{version:live.version,status,restock:status==='completed'},'PATCH');}
 assert.equal(db.prepare("SELECT on_hand FROM inventory_balances WHERE variant_id='v'").get().on_hand,1);assert.equal((await ok(client,'/api/orders/'+order.id)).order.payment_status,'partially_refunded');assert.equal((await ok(client,'/api/digital-access')).items.length,1);
 await ok(admin,'/api/inventory/refunds/'+r.id,{version:999,status:'completed',restock:true},'PATCH');assert.equal(db.prepare("SELECT on_hand FROM inventory_balances WHERE variant_id='v'").get().on_hand,1);
 await ok(admin,'/api/refunds',{paymentId:pay.payment.id});assert.equal((await ok(client,'/api/orders/'+order.id)).order.payment_status,'refunded');assert.equal((await ok(client,'/api/digital-access')).items.length,0);assert.equal(db.prepare('SELECT amount_kopecks FROM refunds WHERE payment_id=?').get(pay.payment.id).amount_kopecks,160000);assert.equal((await ok(client,'/api/loyalty')).balance,0);
 db.prepare('INSERT INTO loyalty_ledger VALUES(?,?,?,?,?,?,?)').run('seed-points','client',null,100,'Тестовое начисление','seed-points',clock);await ok(client,'/api/cart/items',{productId:'p'});await ok(client,'/api/cart/loyalty',{points:50});const next=await ok(client,'/api/cart?delivery=courier'),nextOrder=(await ok(client,'/api/checkout',{...body,requestKey:'bonus-order-123456789',version:next.version,quoteToken:next.quoteToken})).order;assert.equal((await ok(client,'/api/loyalty')).balance,50);clock+=15*60000+1;await ok(client,'/api/cart');assert.equal(db.prepare("SELECT reserved FROM inventory_balances WHERE variant_id='v'").get().reserved,0);const nextPay=await ok(client,'/api/payments/start',{orderId:nextOrder.id,method:'card'});await ok(client,'/api/payments/'+nextPay.payment.id+'/demo',{outcome:'succeeded',confirmationToken:nextPay.confirmationToken});await ok(admin,'/api/refunds',{paymentId:nextPay.payment.id});assert.equal((await ok(client,'/api/loyalty')).balance,100);

 // Full bonus payment includes shipping and still grants access exactly once.
 db.prepare('INSERT INTO loyalty_ledger VALUES(?,?,?,?,?,?,?)').run('full-bonus-seed','client',null,1500,'Начальные бонусы','full-bonus-seed',clock);
 db.exec("UPDATE inventory_balances SET on_hand=1 WHERE variant_id='v'");
 await ok(client,'/api/cart/items',{productId:'p'});await ok(client,'/api/cart/items',{productId:'a'});
 assert.equal((await client.request('/api/cart/loyalty',{points:1601,delivery:'courier'})).status,400);
 const fullQuote=await ok(client,'/api/cart/loyalty',{points:1600,delivery:'courier'});assert.equal(fullQuote.total,0);assert.equal(fullQuote.delivery,0);assert.equal(fullQuote.bonusDiscount,160000);
 const bonusCheckout={...body,requestKey:'full-bonus-order-123456',version:fullQuote.version,quoteToken:fullQuote.quoteToken};
 const fullOrder=(await ok(client,'/api/checkout',bonusCheckout)).order;assert.equal((await ok(client,'/api/checkout',bonusCheckout)).order.id,fullOrder.id);
 assert.equal((await ok(client,'/api/me/profile')).profile.loyalty.balance,0);assert.equal((await ok(other,'/api/me/profile')).profile.loyalty.balance,0);
 const fullPay=await ok(client,'/api/payments/start',{orderId:fullOrder.id,method:'card'}),confirmation={outcome:'succeeded',confirmationToken:fullPay.confirmationToken};
 assert.equal((await other.request('/api/payments/'+fullPay.payment.id+'/demo',confirmation)).status,404);
 await ok(client,'/api/payments/'+fullPay.payment.id+'/demo',confirmation);await ok(client,'/api/payments/'+fullPay.payment.id+'/demo',confirmation);
 assert.equal((await ok(client,'/api/loyalty')).balance,0);assert.equal((await ok(client,'/api/digital-access')).items.length,1);
 await ok(admin,'/api/refunds',{paymentId:fullPay.payment.id});await ok(admin,'/api/refunds',{paymentId:fullPay.payment.id});assert.equal((await ok(client,'/api/loyalty')).balance,1600);

});
