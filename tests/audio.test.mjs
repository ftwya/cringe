import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('audio preview → payment → protected stream → favorites/history/resume → refund',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
 const origin='http://127.0.0.1:5173',password='TestSleep!2026',hash=await hashPassword(password);
 let clock=1_000_000;const options={db,allowedOrigins:[origin],demoMode:true,now:()=>clock};let handle=createIdentityApi(options);
 for(const [id,role]of [['client','client'],['other','client'],['admin','admin']]){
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


 const client=browser(),other=browser(),admin=browser(),guest=browser();await client.login('client');await other.login('other');await admin.login('admin');await guest.request('/api/session');
 const ok=async(b,path,data,method)=>{const r=await b.request(path,data,method);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 const created=await ok(admin,'/api/catalog/products',{title:'Аудиопрактика',kind:'audio',categoryId:'cat',priceKopecks:50000,status:'draft',details:{author:'Автор',duration:'1 минута',format:'WAV'},images:[]});const base='/api/audio/'+created.id;
 const wav=Buffer.alloc(76);wav.write('RIFF');wav.writeUInt32LE(68,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(32,40);const file='data:audio/wav;base64,'+wav.toString('base64');
 let item=(await ok(admin,base+'?manage=1')).item;
 assert.equal((await client.request(base+'/assets/full',{version:item.version,file})).status,404);
 await ok(admin,base+'/assets/full',{version:item.version,file});item=(await ok(admin,base+'?manage=1')).item;await ok(admin,base+'/assets/preview',{version:item.version,file});
 const {product}=await ok(admin,'/api/catalog/products/'+created.id+'?manage=1');await ok(admin,'/api/catalog/products/'+created.id,{title:product.title,description:'Запись',kind:'audio',categoryId:'cat',priceKopecks:50000,status:'published',details:product.details,images:[],version:product.version},'PATCH');
 assert.equal((await guest.request(base+'/stream/full')).status,401);assert.equal((await client.request(base+'/stream/full')).status,403);assert.equal((await guest.request(base+'/stream/preview')).status,200);
 const publicItem=(await ok(client,base)).item;assert.equal(publicItem.details,undefined);assert.equal(publicItem.canPlay,false);assert.equal((await ok(client,'/api/catalog/products/'+created.id)).product.details.audioFile,undefined);
 await ok(client,'/api/cart/items',{productId:created.id});const cart=await ok(client,'/api/cart'),{order}=await ok(client,'/api/checkout',{requestKey:'audio-order-main-123',version:cart.version,quoteToken:cart.quoteToken,contact:{name:'Слушатель',phone:'+70000000001',email:'client@example.invalid'},delivery:{}});
 const intent=await ok(client,'/api/payments/start',{orderId:order.id,method:'sbp'});assert.equal((await client.request(base+'/stream/full')).status,403);await ok(client,'/api/payments/'+intent.payment.id+'/demo',{outcome:'succeeded',confirmationToken:intent.confirmationToken});
 assert.equal((await ok(client,base)).item.canPlay,true);const stream=await client.request(base+'/stream/full',null,'GET',{range:'bytes=0-3'});assert.equal(stream.status,206);assert.equal(stream.binary.toString(),'RIFF');assert.equal((await other.request(base+'/stream/full')).status,403);
 await ok(client,base+'/favorite',{},'PUT');assert.equal((await ok(client,'/api/audio?mode=favorites')).items.length,1);assert.equal((await ok(other,'/api/audio?mode=favorites')).items.length,0);
 await ok(client,base+'/progress',{position:20,duration:60,completed:false});assert.equal((await other.request(base+'/progress',{position:20,duration:60,completed:false})).status,403);await client.request('/api/auth/logout',{});await client.login('client');
 assert.equal((await ok(client,base)).item.progress.position_seconds,20);assert.equal((await ok(client,'/api/audio?mode=history')).items[0].id,created.id);assert.equal((await ok(client,'/api/audio?mode=mine')).items.length,1);
 await ok(admin,'/api/refunds',{paymentId:intent.payment.id});assert.equal((await client.request(base+'/stream/full')).status,403);assert.equal((await client.request(base+'/progress',{position:30,duration:60,completed:false})).status,403);assert.equal((await client.request(base+'/stream/preview')).status,200);
 db.prepare('UPDATE products SET price_kopecks=0 WHERE id=?').run(created.id);assert.equal((await guest.request(base+'/stream/full')).status,200);assert.equal((await ok(guest,'/api/audio?mode=free')).items.length,1);
});
