import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../scripts/migrate.mjs';
import {createIdentityApi} from '../src/server/identity.mjs';
import {hashPassword} from '../src/server/security.mjs';

// One targeted end-to-end API scenario, with adversarial checks at payment boundaries.
test('course builder → publish → paid timed access → sequential lessons, materials, tests and persistent progress',async t=>{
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

 const client=browser(),other=browser(),admin=browser();await client.login('client');await other.login('other');await admin.login('admin');
 const ok=async(b,path,data,method)=>{const r=await b.request(path,data,method);assert.ok(r.status>=200&&r.status<300,JSON.stringify(r.body));return r.body;};
 const created=await ok(admin,'/api/courses',{title:'Проверочный курс',description:'Материалы курса',price:1400000,categoryId:'cat'}),base='/api/courses/'+created.id;
 const info=()=>ok(admin,base+'?manage=1'),version=async()=>(await info()).course.version;
 assert.equal((await other.request('/api/courses',{title:'Чужой курс',description:'',price:0,categoryId:'cat'})).status,403);
 const module1=await ok(admin,base+'/modules',{version:await version(),title:'Модуль 1'}),module2=await ok(admin,base+'/modules',{version:await version(),title:'Модуль 2'});
 const makeLesson=async(moduleId,title,preview,questions=[])=>{const l=await ok(admin,base+'/lessons',{version:await version(),moduleId,title});await ok(admin,base+'/lessons/'+l.id,{version:await version(),title,body:'Учебный текст',published:1,preview,questions},'PATCH');return l.id;};
 const preview=await makeLesson(module1.id,'Знакомство',1),first=await makeLesson(module1.id,'Первый урок',0,[{id:'choice',type:'choice',prompt:'Выберите один',options:['Один','Два'],answer:0},{id:'text',type:'text',prompt:'Напишите слово сон',options:[],answer:'сон'},{id:'practice',type:'practice',prompt:'Ваш план',options:[],answer:null}]),second=await makeLesson(module2.id,'Второй урок',0);
 const asset=await ok(admin,base+'/lessons/'+first+'/materials',{version:await version(),kind:'pdf',title:'Памятка',url:null,file:'data:application/pdf;base64,'+Buffer.from('%PDF-1.4\n%%EOF').toString('base64')});
 const settings={title:'Проверочный курс',description:'Материалы курса',price:1400000,categoryId:'cat',status:'published',cover:null,authorId:'admin',authorName:'Автор курса',accessDays:1,sequential:1};
 const oldVersion=await version();await ok(admin,base,{...settings,version:oldVersion},'PATCH');assert.equal((await admin.request(base,{...settings,version:oldVersion},'PATCH')).status,409);
 assert.equal((await client.request(base+'/lessons/'+first)).status,403);assert.equal((await client.request(base+'/lessons/'+first+'/materials/'+asset.id)).status,403);
 assert.equal((await ok(client,base+'/lessons/'+preview)).lesson.body,'Учебный текст');
 await ok(client,'/api/cart/items',{productId:created.id});const cart=await ok(client,'/api/cart');const {order}=await ok(client,'/api/checkout',{requestKey:'course-purchase-main-123',version:cart.version,quoteToken:cart.quoteToken,contact:{name:'Ученик',phone:'+70000000001',email:'client@example.invalid'},delivery:{}});
 // The purchased access term remains the one accepted at checkout.
 await ok(admin,base,{...settings,version:await version(),accessDays:null},'PATCH');
 const intent=await ok(client,'/api/payments/start',{orderId:order.id,method:'card'});await ok(client,'/api/payments/'+intent.payment.id+'/demo',{outcome:'succeeded',confirmationToken:intent.confirmationToken});
 let course=(await ok(client,base)).course;assert.equal(course.owned,true);assert.equal(course.expires_at,clock+86400000);assert.equal((await other.request(base+'/lessons/'+first)).status,403);assert.equal((await client.request(base+'/lessons/'+second)).status,403);
 const lesson=(await ok(client,base+'/lessons/'+first)).lesson;assert.equal(lesson.questions[0].answer,undefined);assert.equal(lesson.questions[1].answer,undefined);
 const file=await client.request(base+'/lessons/'+first+'/materials/'+asset.id);assert.equal(file.status,200);assert.equal(file.binary.toString(),'%PDF-1.4\n%%EOF');const ranged=await client.request(base+'/lessons/'+first+'/materials/'+asset.id,null,'GET',{range:'bytes=0-3'});assert.equal(ranged.status,206);assert.equal(ranged.binary.toString(),'%PDF');
 const save=async(id,completed,position)=>ok(client,base+'/lessons/'+id+'/progress',{completed,position});await save(first,false,13.5);await client.request('/api/auth/logout',{});await client.login('client');
 assert.equal((await ok(client,base+'/lessons/'+first)).lesson.progress.position_seconds,13.5);assert.equal((await ok(client,base)).course.lastLessonId,first);
 const result=await ok(client,base+'/lessons/'+first+'/attempts',{answers:{choice:0,text:' СОН ',practice:'Мой практический план'}});assert.equal(result.score,2);assert.equal(result.total,2);assert.equal(result.result[2].correct,null);
 await save(first,true,20);await save(preview,true,0);assert.equal((await client.request(base+'/lessons/'+second)).status,200);await save(second,true,0);
 course=(await ok(client,base)).course;assert.equal(course.percent,100);assert.equal(course.completedModules,2);assert.equal((await ok(client,base)).results.length,1);
 // Reorder IDs without recreating either content or progress.
 await ok(admin,base+'/reorder',{version:await version(),moduleId:null,ids:[module2.id,module1.id]});assert.equal((await ok(client,base)).modules[0].id,module2.id);assert.equal((await ok(client,base)).course.percent,100);
 const analytics=await ok(admin,base+'/analytics');assert.equal(analytics.buyers,1);assert.equal(analytics.active,1);assert.equal(analytics.completed,1);assert.equal(analytics.percent,100);assert.equal(analytics.results.length,1);assert.equal((await client.request(base+'/analytics')).status,403);
 clock+=86400001;await client.request('/api/session');await client.login('client');assert.equal((await client.request(base+'/lessons/'+first)).status,403);assert.equal((await client.request(base+'/lessons/'+preview)).status,200);
});
