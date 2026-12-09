import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {dataDir,defaultDataDir} from '../src/server/runtime.mjs';
import {normalizeSearch} from '../src/server/crm.mjs';
import {createCommerceApi} from '../src/server/commerce.mjs';
import {describeUser} from '../src/server/permissions.mjs';

export function preparePresentation(){
 const directory=dataDir({...process.env,DATA_DIR:process.env.DATA_DIR||path.join(defaultDataDir,'presentation-public')});
 if(directory===defaultDataDir)throw Error('Use a separate DATA_DIR; existing local data cannot be published');
 mkdirSync(directory,{recursive:true});const marker=path.join(directory,'presentation.json'),database=path.join(directory,'krinzh.sqlite');
 if(existsSync(marker)&&JSON.parse(readFileSync(marker,'utf8')).complete){console.log('Presentation data already prepared. Existing accounts and records preserved.');return directory;}
 if(existsSync(database)&&!existsSync(marker))throw Error('Refusing to use an existing database without a synthetic-data marker');
 writeFileSync(marker,JSON.stringify({dataset:'synthetic-presentation-v1',complete:false}));
 const cwd=fileURLToPath(new URL('../',import.meta.url));
 for(const name of ['demo','crm','catalog','commerce','courses','audio']){
  const result=spawnSync(process.execPath,['scripts/seed-'+name+'.mjs'],{cwd,env:{...process.env,DATA_DIR:directory},stdio:['ignore','pipe','pipe']});
  if(result.status!==0)throw Error(result.stderr?.toString()||'Seed failed: '+name);
 }
 const db=new DatabaseSync(database);
 try{
 const names={client:'Анна Морозова',specialist:'Артём Воробьев',admin:'Александр Соколов',director:'Ирина Лебедева',department_head:'Ольга Орлова',sales:'Михаил Белов',content:'Мария Кузнецова',support:'Андрей Лисов',warehouse:'Павел Смирнов'};
 for(const [role,name] of Object.entries(names))db.prepare('UPDATE users SET display_name=?,search_name=? WHERE id=? AND is_demo=1').run(name,normalizeSearch(name),'demo-'+role);
 ['Наталья Миронова','Дмитрий Зайцев','Софья Лукина'].forEach((name,i)=>db.prepare('UPDATE users SET display_name=?,search_name=? WHERE id=? AND is_demo=1').run(name,normalizeSearch(name),'demo-crm-user-'+(i+1)));
 db.exec("UPDATE product_variants SET sku='KR-'||substr(sku,6) WHERE sku LIKE 'DEMO-%';UPDATE clients SET source_detail='Учебный пример источника' WHERE source_detail='Демонстрационный пример источника';UPDATE departments SET name=CASE id WHEN 'demo-dept-1' THEN 'Основное подразделение' ELSE 'Склад и доставка' END;UPDATE delivery_methods SET name=CASE id WHEN 'courier' THEN 'Курьер' WHEN 'pickup' THEN 'Самовывоз' ELSE 'Пункт выдачи' END;UPDATE users SET specialty='Специалист по привычкам сна' WHERE id='demo-specialist';UPDATE clients SET manager_id='demo-sales' WHERE id='demo-client-card';");
 for(const v of db.prepare("SELECT v.id,p.price_kopecks FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.kind='physical'").all())db.prepare('INSERT OR IGNORE INTO inventory_balances(variant_id,on_hand,reserved,version,cost_kopecks,low_threshold) VALUES(?,20,0,1,?,3)').run(v.id,Math.floor(v.price_kopecks*.6));
 const commerce=createCommerceApi({db,demoMode:true}),headers={};
 const res={setHeader(k,v){headers[k]=v;},getHeader(k){return headers[k];}};
 const call=(user,p,method='GET',data=null)=>{const r=commerce.handle({req:{method,headers:{}},res,url:new URL(p,'http://localhost'),data,current:{user:describeUser(db,user)}});if(!r||r.status>=400)throw Error(JSON.stringify(r?.body));return r.body;};
 for(const [index,who,items] of [[1,'demo-client',['pillow','course']],[2,'demo-crm-user-1',['mask']],[3,'demo-crm-user-2',['blanket']]]){
  if(db.prepare('SELECT 1 FROM orders WHERE request_key=?').get('presentation-order-'+index))continue;
  for(const productId of items)if(!call(who,'/api/cart').items.some(i=>i.product_id===productId))call(who,'/api/cart/items','POST',{productId});
  const c=call(who,'/api/cart?delivery=pickup'),u=describeUser(db,who);
  const {order}=call(who,'/api/checkout','POST',{requestKey:'presentation-order-'+index,version:c.version,quoteToken:c.quoteToken,contact:{name:u.display_name,phone:u.phone,email:u.email},delivery:{method:'pickup',city:'Учебный пример',address:'Пункт самовывоза',point:'Учебный пункт'}});
  const intent=call(who,'/api/payments/start','POST',{orderId:order.id,method:index===2?'sbp':'card'});
  call(who,'/api/payments/'+intent.payment.id+'/demo','POST',{outcome:'succeeded',confirmationToken:intent.confirmationToken});
 }
 const at=Date.now();
 for(const [i,client,product,body] of [[1,'demo-client-card','course','Удобная структура курса: легко вернуться к нужному уроку.'],[2,'demo-crm-client-1','mask','Маска удобная, понравилась мягкая ткань.'],[3,'demo-crm-client-2','blanket','Оформление заказа понятное, статус покупки виден в кабинете.']])db.prepare("INSERT OR IGNORE INTO reviews(id,client_id,product_id,rating,body,status,created_at,updated_at) VALUES(?,?,?,5,?,'published',?,?)").run('presentation-review-'+i,client,product,body,at,at);
 const day=new Date();day.setUTCDate(day.getUTCDate()+1);day.setUTCHours(7,0,0,0);
 db.prepare("INSERT OR IGNORE INTO availability_windows(id,specialist_id,starts_at,ends_at,format,slot_minutes) VALUES('presentation-hours','demo-specialist',?,?,'online',60)").run(day.getTime(),day.getTime()+4*3600000);
 if(db.prepare('PRAGMA foreign_key_check').all().length)throw Error('Presentation references failed');
 writeFileSync(marker,JSON.stringify({dataset:'synthetic-presentation-v1',complete:true,createdAt:at}));
 console.log('Presentation prepared. Synthetic data only. Private credentials: '+path.join(directory,'accounts.private.json'));
 return directory;
 }finally{db.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))preparePresentation();
