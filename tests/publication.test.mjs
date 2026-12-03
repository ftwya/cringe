import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {runtime} from '../src/server/runtime.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';

test('publication: isolated seed, persistence, HTTPS cookies, exact origin, password-only accounts and simulated payments',async t=>{
 const directory=mkdtempSync(path.join(tmpdir(),'krinzh-presentation-'));let db;t.after(()=>{db?.close();if(path.dirname(path.resolve(directory))!==path.resolve(tmpdir()))throw Error('Unsafe test cleanup path');rmSync(directory,{recursive:true,force:true});});
 const env={APP_MODE:'presentation',DATA_DIR:directory,PUBLIC_ORIGIN:'https://classroom.example.invalid',IP:'::1',PORT:'8100'};
 assert.throws(()=>runtime({...env,PUBLIC_ORIGIN:'http://example.invalid'}));assert.throws(()=>runtime({APP_MODE:'presentation'}));assert.equal(runtime(env).host,'::1');
 const seed=spawnSync(process.execPath,['scripts/prepare-presentation.mjs'],{env:{...process.env,...env},encoding:'utf8'});assert.equal(seed.status,0,seed.stderr);
 const filename=path.join(directory,'krinzh.sqlite');db=new DatabaseSync(filename);
 assert.equal(db.prepare('SELECT count(*) n FROM orders').get().n,3);assert.equal(db.prepare("SELECT count(*) n FROM payments WHERE status='succeeded' AND mode='demo'").get().n,3);
 assert.equal(db.prepare("SELECT count(*) n FROM reviews WHERE status='published'").get().n,3);assert.equal(db.prepare('SELECT count(*) n FROM users WHERE is_demo!=1').get().n,0);assert.equal(db.prepare("SELECT count(*) n FROM users WHERE display_name LIKE '%Демо%'").get().n,0);
 assert.ok(db.prepare('SELECT length(data) n FROM audio_assets').get().n>1000);
 const second=spawnSync(process.execPath,['scripts/prepare-presentation.mjs'],{env:{...process.env,...env},encoding:'utf8'});assert.equal(second.status,0,second.stderr);assert.equal(db.prepare('SELECT count(*) n FROM orders').get().n,3);
 const config=runtime(env),handle=createIdentityApi({db,allowedOrigins:config.allowedOrigins,secureCookies:true,demoMode:true,presentation:true,allowDemoCodes:false});let cookie='',csrf='';const jar=new Map();
 async function request(url,data,extra={}){const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);req.method=data?'POST':'GET';req.url=url;req.socket={remoteAddress:'127.0.0.1'};req.headers={host:'classroom.example.invalid',cookie,...(data?{origin:env.PUBLIC_ORIGIN,'content-type':'application/json','x-csrf-token':csrf}:{}),...extra};const res={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},getHeader(k){return this.headers[k.toLowerCase()];},writeHead(s,h){this.status=s;Object.assign(this.headers,h);},end(text){this.body=text?JSON.parse(text):{};}};await handle(req,res,new URL(url,env.PUBLIC_ORIGIN));if(res.headers['set-cookie']){const c=res.headers['set-cookie'];for(const line of Array.isArray(c)?c:[c]){const pair=line.split(';')[0],at=pair.indexOf('=');jar.set(pair.slice(0,at),pair.slice(at+1));}cookie=[...jar].map(([k,v])=>k+'='+v).join('; ');}if(res.body.csrf)csrf=res.body.csrf;return res;}
 const session=await request('/api/session');assert.match(session.headers['set-cookie'],/HttpOnly; SameSite=Lax; Max-Age=28800; Secure/);
 const guest=await request('/api/cart');assert.ok(guest.headers['set-cookie'].every(c=>c.includes('; Secure')));
 assert.equal((await request('/api/session',null,{host:'evil.invalid'})).status,403);
 assert.equal((await request('/api/auth/challenge',{identifier:'admin@krinzh.invalid',purpose:'login'})).status,403);
 const accounts=JSON.parse(readFileSync(path.join(directory,'accounts.private.json'),'utf8'));const password=accounts['client@krinzh.invalid'];assert.ok(password.length>=24);assert.equal(new Set(Object.values(accounts)).size,Object.keys(accounts).length);
 assert.equal((await request('/api/auth/login',{identifier:'client@krinzh.invalid',password},{origin:'https://evil.invalid'})).status,403);
 const login=await request('/api/auth/login',{identifier:'client@krinzh.invalid',password});assert.equal(login.status,200);assert.equal(login.body.presentation,true);
 assert.equal((await request('/api/auth/password',{currentPassword:password,newPassword:'unused-test-only-value'})).status,403);
 assert.equal((await request('/api/auth/register',{})).status,403);
 await request('/api/cart/items',{productId:'mask'});const cart=(await request('/api/cart?delivery=pickup')).body;
 const checkout=await request('/api/checkout',{requestKey:'publication-targeted-payment',version:cart.version,quoteToken:cart.quoteToken,contact:{name:'Анна Морозова',phone:'+70000000001',email:'client@krinzh.invalid'},delivery:{method:'pickup',city:'Учебный пример',point:'Учебный пункт'}});assert.equal(checkout.status,201,JSON.stringify(checkout.body));
 const intent=await request('/api/payments/start',{orderId:checkout.body.order.id,method:'card'});assert.equal(intent.status,200);
 const endpoint='/api/payments/'+intent.body.payment.id+'/demo',confirmation={outcome:'succeeded',confirmationToken:intent.body.confirmationToken};assert.equal((await request(endpoint,confirmation)).status,200);assert.equal((await request(endpoint,confirmation)).status,200);
 assert.equal(db.prepare("SELECT count(*) n FROM payments WHERE order_id=? AND status='succeeded'").get(checkout.body.order.id).n,1);
 const persisted=new DatabaseSync(filename,{readOnly:true});try{assert.equal(persisted.prepare('SELECT count(*) n FROM orders').get().n,4);assert.ok(persisted.prepare('SELECT length(data) n FROM audio_assets').get().n>1000);}finally{persisted.close();}
});
