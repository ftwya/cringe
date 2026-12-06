import {createSalesApi} from '../src/server/sales.mjs';
import {readFileSync} from 'node:fs';
import {createCommerceApi} from '../src/server/commerce.mjs';
import {createInventoryApi} from '../src/server/inventory.mjs';
import {createProgramsApi} from '../src/server/programs.mjs';
import {createCourseApi} from '../src/server/courses.mjs';
import {createNotificationApi} from '../src/server/notifications.mjs';
import {describeUser} from '../src/server/permissions.mjs';
import {normalizeSearch} from '../src/server/crm.mjs';

// Additive fictional operating history, exclusively for the isolated presentation dataset.
// IDs and checkout keys make interrupted runs resumable; an audit marker prevents reseeding.
export function enrichPresentation(db,{now=Date.now}={}){
 if(!db.prepare("SELECT 1 FROM users WHERE id='demo-admin' AND is_demo=1").get()||db.prepare('SELECT 1 FROM users WHERE is_demo<>1').get())throw Error('Operating examples require an exclusively synthetic presentation database');
 db.prepare("UPDATE automation_rules SET event='program_request_created' WHERE id='presentation-ops-rule' AND event='new_client'").run();
 if(db.prepare("SELECT 1 FROM audit_events WHERE id='presentation-operations-v1-complete'").get())return false;
 const DAY=86400000,HOUR=3600000,base=db.prepare("SELECT occurred_at FROM audit_events WHERE id='presentation-operations-v1-start'").get()?.occurred_at||now();let clock=base;
 const run=(sql,...args)=>db.prepare(sql).run(...args),one=(sql,...args)=>db.prepare(sql).get(...args),all=(sql,...args)=>db.prepare(sql).all(...args);
 const audit=(id,action,entity,entityId,client=null,at=clock)=>run('INSERT OR IGNORE INTO audit_events(id,actor_id,client_id,action,entity_type,entity_id,occurred_at) VALUES(?,?,?,?,?,?,?)',id,'demo-admin',client,action,entity,entityId,at);
 if(!one("SELECT 1 FROM course_lessons WHERE id='healthy-sleep-1-theory'"))db.exec(readFileSync(new URL('../db/migrations/022_curriculum_and_supplements.sql',import.meta.url),'utf8'));
 run("INSERT OR IGNORE INTO loyalty_ledger(id,client_id,order_id,points,reason,event_key,created_at) SELECT 'presentation-welcome-500',id,NULL,500,'Приветственные бонусы','presentation-welcome-500',? FROM clients WHERE id='demo-client-card'",base);
 audit('presentation-operations-v1-start','presentation_examples_started','dataset','synthetic-presentation-v1');
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{fn();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}};
 const customerNames=['Марина Светлова','Алексей Воронов','Оксана Белова','Сергей Миронов','Вера Зорина','Павел Лебедев','Дарья Соколова','Илья Орлов'];
 const specialists=['demo-specialist','specialist-irina','specialist-mikhail','specialist-anna'].filter(id=>one('SELECT id FROM users WHERE id=?',id));
 tx(()=>{
  run("INSERT OR IGNORE INTO suppliers VALUES('presentation-ops-supplier','Поставка товаров для отдыха','Поставщик учебного каталога · supply@krinzh.invalid')");
  customerNames.forEach((name,i)=>{const uid='presentation-person-'+i,cid='presentation-client-'+i,at=base-(24-i)*DAY;
   run('INSERT OR IGNORE INTO users(id,display_name,search_name,email,created_at,is_demo) VALUES(?,?,?,?,?,1)',uid,name,normalizeSearch(name),'presentation'+i+'@krinzh.invalid',at);
   run("INSERT OR IGNORE INTO user_roles VALUES(?,'client')",uid);
   run("INSERT OR IGNORE INTO clients(id,user_id,source,status,created_at,department_id,manager_id,source_detail,updated_at) VALUES(?,?,?,'active',?,'demo-dept-1','demo-sales',?,?)",cid,uid,['app','vk','site','referral'][i%4],at,'Пример обращения: интерес к привычкам сна',at);
   run("INSERT OR IGNORE INTO client_assignments(client_id,staff_id,kind,assigned_by,granted_at) VALUES(?,?,'specialist','demo-admin',?)",cid,specialists[i%specialists.length],at);
   run("INSERT OR IGNORE INTO client_assignments(client_id,staff_id,kind,assigned_by,granted_at) VALUES(?,'demo-support','support','demo-admin',?)",cid,at);
   audit('presentation-client-event-'+i,'demo_client_added','client',cid,cid,at);
  });
 });
 const inventory=createInventoryApi({db,now:()=>clock}),programs=createProgramsApi({db,now:()=>clock}),commerce=createCommerceApi({db,now:()=>clock,demoMode:true,inventory,programs}),courses=createCourseApi({db,now:()=>clock});
 const headers={},res={setHeader(k,v){headers[k]=v;},getHeader(k){return headers[k];}};
 function call(api,uid,path,data,method=data?'POST':'GET'){
  const context={req:{method,headers:{}},res,url:new URL(path,'http://localhost'),data:data||null,current:{user:describeUser(db,uid)}};
  const r=typeof api==='function'?api(context):api.handle(context);if(!r||r.status>=400)throw Error(path+': '+JSON.stringify(r?.body));return r.body;
 }
 // New receipt documents, not arbitrary increases to existing balances.
 clock=base-25*DAY;
 for(const v of all("SELECT v.id,p.price_kopecks FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.kind IN ('physical','supplement') AND p.status='published'")){
  const key='presentation-ops-receipt-'+v.id;if(one('SELECT 1 FROM inventory_movements WHERE event_key=?','demo-admin:'+key))continue;
  call(inventory,'demo-admin','/api/inventory/movement',{variantId:v.id,kind:'receipt',quantity:12,cost:Math.floor(v.price_kopecks*.6),supplierId:'presentation-ops-supplier',lowThreshold:3,departmentId:'demo-dept-1',version:one('SELECT version FROM inventory_balances WHERE variant_id=?',v.id)?.version||0,requestKey:key,comment:'Поступление партии для презентационной истории'});
 }
 function purchase(uid,key,products,{days=5,pay=true,beforeCart=null,delivery='pickup'}={}){
  clock=base-days*DAY;let order=one('SELECT * FROM orders WHERE request_key=?',key);
  if(!order){
   const initial=call(commerce,uid,'/api/cart'),saved=one('SELECT * FROM carts WHERE id=?',initial.id),savedItems=all('SELECT * FROM cart_items WHERE cart_id=?',initial.id);
   tx(()=>{run('DELETE FROM cart_items WHERE cart_id=?',initial.id);run('UPDATE carts SET promo_code=NULL,loyalty_points=0,version=version+1 WHERE id=?',initial.id);});
   try{
    beforeCart?.();for(const productId of products)if(!call(commerce,uid,'/api/cart').items.some(i=>i.product_id===productId))call(commerce,uid,'/api/cart/items',{productId});
    const draft=call(commerce,uid,'/api/cart'),c=draft.hasPhysical?call(commerce,uid,'/api/cart?delivery='+encodeURIComponent(delivery)):draft,u=describeUser(db,uid);
    order=call(commerce,uid,'/api/checkout',{requestKey:key,version:c.version,quoteToken:c.quoteToken,contact:{name:u.display_name,phone:u.phone||'+70000000999',email:u.email},delivery:c.hasPhysical?{method:delivery,city:'Волгоград',point:'Учебный пункт самовывоза',address:'Учебный адрес доставки'}:{}}).order;
   }finally{
    tx(()=>{run('DELETE FROM cart_items WHERE cart_id=?',initial.id);for(const item of savedItems)run('INSERT INTO cart_items VALUES(?,?,?)',item.cart_id,item.variant_id,item.quantity);run('UPDATE carts SET promo_code=?,loyalty_points=?,version=version+1 WHERE id=?',saved.promo_code,saved.loyalty_points,initial.id);});
   }
  }
  if(pay&&order.fulfillment_status==='awaiting_payment'){
   const intent=call(commerce,uid,'/api/payments/start',{orderId:order.id,method:days%2?'card':'sbp'});
   call(commerce,uid,'/api/payments/'+intent.payment.id+'/demo',{outcome:'succeeded',confirmationToken:intent.confirmationToken});
  }
  return one('SELECT * FROM orders WHERE id=?',order.id);
 }
 const scenarios=[['course','mask'],['course','practice-release'],['blanket'],['pillow','supp-magnesium-b'],['mask','supp-b-complex'],['course'],['supp-sleep-formula'],['practice-sleep','mask']];
 const orders=scenarios.map((products,i)=>purchase('presentation-person-'+i,'presentation-ops-order-'+i,products,{days:18-i*2,delivery:i===4?'courier':'pickup'}));
 const mainOrder=purchase('demo-client','presentation-ops-main-audio',['practice-evening','supp-magnesium-b'],{days:2});
 purchase('presentation-person-0','presentation-ops-repeat',['supp-b-complex'],{days:2});
 purchase('presentation-person-7','presentation-ops-pending',['pillow'],{days:0,pay:false});
 // Paid physical orders move through the existing fulfillment transitions.
 orders.forEach((o,i)=>{if(i===4)return;clock=o.created_at+DAY;for(const status of (i%2?['dispatched','delivered']:['dispatched','delivered','completed'])){
  const live=one('SELECT * FROM orders WHERE id=?',o.id);if(!['physical','supplement'].some(k=>one('SELECT 1 FROM order_items WHERE order_id=? AND kind_snapshot=?',o.id,k)))break;
  if(status==='dispatched'&&live.fulfillment_status==='packing')call(inventory,'demo-admin','/api/inventory/shipments/'+o.id,{version:live.fulfillment_version||live.version||1,status:'dispatched',tracking:'KR-'+String(i+1).padStart(6,'0'),provider:'Учебная доставка',comment:'Передано в доставку'},'PATCH');
  else if(status==='delivered'&&live.fulfillment_status==='dispatched'||status==='completed'&&live.fulfillment_status==='delivered')call(commerce,'demo-admin','/api/orders/'+o.id,{status},'PATCH');
 }});
 clock=base-DAY;
 const refundPayment=one("SELECT id FROM payments WHERE order_id=? AND status='succeeded'",orders[4].id);
 if(refundPayment&&!one("SELECT 1 FROM refund_requests WHERE order_id=? AND status='completed'",orders[4].id))call(inventory,'demo-admin','/api/refunds',{paymentId:refundPayment.id});
 // Course progress uses the real access gate and assessment scoring.
 for(const [uid,count] of [['demo-client',5],['presentation-person-0',17],['presentation-person-1',9],['presentation-person-5',3]]){
  const lessons=all("SELECT l.* FROM course_lessons l JOIN course_modules m ON m.id=l.module_id WHERE m.course_id='course' AND l.published=1 ORDER BY m.position,l.position,l.id");
  for(const [i,l] of lessons.slice(0,count).entries()){
   if(one('SELECT 1 FROM lesson_progress WHERE user_id=? AND lesson_id=?',uid,l.id))continue;
   clock=base-(count-i)*HOUR;call(courses,uid,'/api/courses/course/lessons/'+l.id+'/progress',{completed:true,position:0});
   const qs=JSON.parse(l.questions_json);if(qs.length&&!one('SELECT 1 FROM course_attempts WHERE user_id=? AND lesson_id=?',uid,l.id))call(courses,uid,'/api/courses/course/lessons/'+l.id+'/attempts',{answers:Object.fromEntries(qs.map(q=>[q.id,q.type==='choice'?q.answer:q.type==='text'?q.answer:'Мой шаг: завершать дела заранее и записывать наблюдения в дневник.']))});
  }
 }
 // An approved individual request remains visible to the client and their specialist.
 clock=base-3*DAY;
 if(!one("SELECT 1 FROM program_requests WHERE client_id='demo-client-card' AND request_key='presentation-ops-individual'")){
  const request=call(programs,'demo-client','/api/programs/requests',{productId:'individual',specialistId:'demo-specialist',request:'Хочу составить спокойный вечерний распорядок и обсудить дневник сна.',desiredTime:'Будни после 18:00 МСК',requestKey:'presentation-ops-individual'});
  call(programs,'demo-admin','/api/programs/requests/'+request.id,{version:1,status:'approved',specialistId:'demo-specialist'},'PATCH');
 }
 tx(()=>{
  // The actual shared records drive all three role-specific calendars and CRM cards.
  const today=Math.floor((base+3*HOUR)/DAY)*DAY-3*HOUR;
  const clients=['demo-client-card','demo-crm-client-1','demo-crm-client-2',...customerNames.map((_,i)=>'presentation-client-'+i)];
  for(let i=0;i<17;i++){
   const sid=specialists[i<8?0:i%4],cid=i===16?clients[0]:clients[i%clients.length],day=i<8?-(8-i):i<12?0:i-11,start=today+day*DAY+(10+(i%4)*2)*HOUR,id='presentation-ops-meeting-'+i;
   const status=i<6?'completed':i===6?'no_show':i===7?'cancelled':i===10?'requested':'confirmed';
   const window='presentation-ops-hours-'+i,requestedAt=Math.min(start-2*DAY,base-2*HOUR),resolvedAt=['completed','no_show'].includes(status)?start+HOUR:Math.min(start-HOUR,base-HOUR);
   run("INSERT OR IGNORE INTO availability_windows(id,specialist_id,starts_at,ends_at,format,slot_minutes) VALUES(?,?,?,?,'online',60)",window,sid,start,start+2*HOUR);
   run("INSERT OR IGNORE INTO appointments(id,client_id,specialist_id,starts_at,ends_at,status,format,created_at,window_id,request) VALUES(?,?,?,?,?,?,'online',?,?,?)",id,cid,sid,start,start+HOUR,status,requestedAt,window,'Обсудить привычки отдыха и выбрать один комфортный шаг');
   run("INSERT OR IGNORE INTO client_assignments(client_id,staff_id,kind,assigned_by,granted_at) VALUES(?,?,'specialist','demo-admin',?)",cid,sid,requestedAt);
   run('INSERT OR IGNORE INTO appointment_history(id,appointment_id,actor_id,action,at,to_start) VALUES(?,?,?,?,?,?)',id+'-history',id,sid,status,resolvedAt,start);
   if(i===2)run("INSERT OR IGNORE INTO appointment_history(id,appointment_id,actor_id,action,at,from_start,to_start) VALUES(?,?,?,'rescheduled',?,?,?)",id+'-move',id,sid,start-DAY,start-HOUR,start);
   if(status==='completed')run('INSERT OR IGNORE INTO appointment_notes VALUES(?,?,?,1,?)',id,sid,'Клиент выбрал наблюдение за вечерним распорядком. На следующей встрече обсудим удобство выбранного шага.',start+HOUR);
   for(const uid of [one('SELECT user_id FROM clients WHERE id=?',cid).user_id,sid])run('INSERT OR IGNORE INTO notifications(id,user_id,kind,message,created_at,appointment_id,revision) VALUES(?,?,?,?,?,?,1)',id+'-'+uid,uid,'appointment_'+status,'Встреча: '+new Date(start).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК',resolvedAt,id);
   audit(id+'-event','appointment_'+status,'appointment',id,cid,resolvedAt);
  }
  // Additional open hours, without moving any existing user booking.
  for(const [i,sid] of specialists.entries())for(let d=5;d<=9;d++)run("INSERT OR IGNORE INTO availability_windows(id,specialist_id,starts_at,ends_at,format,slot_minutes) VALUES(?,?,?,?,'online',60)",'presentation-ops-free-'+i+'-'+d,sid,today+d*DAY+12*HOUR,today+d*DAY+16*HOUR);
  const stages=all('SELECT * FROM deal_stages ORDER BY position');
  stages.forEach((stage,i)=>{const cid=clients[i%clients.length],id='presentation-ops-deal-'+i,product=['course','individual','retreat','pillow','blanket'][i%5],p=one('SELECT * FROM products WHERE id=?',product),linked=stage.terminal==='won'?orders[0]:null;
   run('INSERT OR IGNORE INTO deals(id,client_id,product_id,amount_kopecks,manager_id,stage_id,source,comment,next_action,due_at,created_at,updated_at,last_contact_at,order_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,linked?.client_id||cid,linked?one('SELECT product_id_snapshot FROM order_items WHERE order_id=? LIMIT 1',linked.id)?.product_id_snapshot||product:product,linked?.total_kopecks||p.price_kopecks,'demo-sales',stage.id,['app','vk','site'][i%3],'Обсудили формат и ожидания от программы',stage.terminal?'Итоги обращения зафиксированы':'Связаться и согласовать следующий шаг',base+(i-3)*HOUR,base-(14-i)*DAY,base-DAY,base-DAY,linked?.id||null);
   run('INSERT OR IGNORE INTO deal_history VALUES(?,?,?,?,?,?)',id+'-history',id,'demo-sales',base-DAY,stage.id,'Уточнён текущий этап работы с клиентом');
   const status=['new','in_progress','done','cancelled'][i%4];run('INSERT OR IGNORE INTO tasks(id,client_id,deal_id,assignee_id,title,description,kind,priority,status,created_at,due_at,completed_at,source_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',id+'-task',linked?.client_id||cid,id,'demo-sales',['Уточнить удобное время встречи','Подобрать материалы','Отправить памятку по программе','Согласовать следующий шаг'][i%4],'Опираемся на запрос клиента и историю общения','contact',i%3?'normal':'high',status,base-3*DAY,base+(i-2)*HOUR,status==='done'?base-HOUR:null,id+'-task');
   run('INSERT OR IGNORE INTO crm_interactions(id,client_id,staff_id,kind,channel,body,result,next_action,duration_seconds,created_at) VALUES(?,?,?,? ,?,?,?,?,?,?)',id+'-contact',linked?.client_id||cid,'demo-sales',i%2?'call':'message',i%2?'manual_phone':'messenger_log','Обсудили интерес к курсу и удобный формат участия','Запрос уточнён','Подготовить подходящий вариант',i%2?180:0,base-(i+1)*HOUR);
   audit(id+'-event','deal_updated','deal',id,linked?.client_id||cid,base-(i+1)*HOUR);
  });
  run("INSERT OR IGNORE INTO crm_segments VALUES('presentation-ops-segment','Интерес к обучению','{\"source\":\"vk\"}','demo-admin')");
  run("INSERT OR IGNORE INTO automation_rules VALUES('presentation-ops-rule','program_request_created','Связаться после нового обращения',24,'demo-sales',1,?)",base-20*DAY);
  run("INSERT OR IGNORE INTO suppliers VALUES('presentation-ops-supplier','Поставка товаров для отдыха','Поставщик учебного каталога · supply@krinzh.invalid')");
  // Support dialogues: public replies synchronize with the client, internal notes stay private.
  for(let i=0;i<5;i++){const cid=clients[i];if(!one('SELECT 1 FROM sleep_intakes WHERE client_id=?',cid))run('INSERT OR IGNORE INTO sleep_intakes VALUES(?,?,?,?,?)','presentation-ops-intake-'+i,cid,JSON.stringify([2,1,i%3,1,i%4]),'Учебный пример ответов и согласия в синтетическом наборе данных.',base-(i+1)*HOUR);}
  for(let i=0;i<4;i++){const cid=clients[i],uid=one('SELECT user_id FROM clients WHERE id=?',cid).user_id,id='presentation-ops-ticket-'+i,created=base-(4-i)*DAY,status=['waiting','resolved','in_progress','new'][i];
   run('INSERT OR IGNORE INTO tickets(id,client_id,assignee_id,title,status,created_at,updated_at,first_response_at,resolved_at,due_at) VALUES(?,?,?,?,?,?,?,?,?,?)',id,cid,'demo-support',['Как продолжить курс с нужного урока?','Уточнение по получению заказа','Помогите выбрать аудиопрактику','Вопрос о бонусном балансе'][i],status,created,created+HOUR,i===3?null:created+15*60000,status==='resolved'?created+HOUR:null,base+DAY);
   run('INSERT OR IGNORE INTO ticket_messages VALUES(?,?,?,?,0,?,?,?)',id+'-question',id,uid,'Подскажите, пожалуйста, где найти нужный раздел в личном кабинете?',created,created,created+60000);
   if(i!==3)run('INSERT OR IGNORE INTO ticket_messages VALUES(?,?,?,?,0,?,?,?)',id+'-reply',id,'demo-support',['Откройте «Моё обучение»: кнопка продолжения вернёт к последнему уроку.','Способ получения и актуальный статус указаны в «Моих заказах». Если нужна помощь, напишите номер заказа.','В аудиобиблиотеке есть бесплатная вводная практика для знакомства.'][i],created+15*60000,created+15*60000,created+30*60000);
   run('INSERT OR IGNORE INTO ticket_messages VALUES(?,?,?,?,1,?,?,NULL)',id+'-internal',id,'demo-support','Проверить, помог ли ответ; внутренний комментарий поддержки.',created+20*60000,created+20*60000);
   audit(id+'-event','ticket_created','ticket',id,cid,created);
  }
  for(let i=0;i<3;i++){const cid=clients[i],sid='demo-specialist',id='presentation-ops-specialist-review-'+i;run("INSERT OR IGNORE INTO reviews(id,client_id,specialist_id,rating,body,status,response,created_at,updated_at) VALUES(?,?,?,?,?,'published',?,?,?)",id,cid,sid,i===2?4:5,['На встрече получилось спокойно обсудить свои привычки и выбрать понятный шаг.','Удобный формат: внимание к запросу и понятные рекомендации по ведению дневника.','Понравился бережный темп разговора и возможность задать вопросы.'][i],'Спасибо за обратную связь. Будем рады продолжить работу.',base-(i+2)*DAY,base-(i+1)*DAY);}
  // Fictional diary examples only; shares explicitly refer to the educational dataset.
  for(let i=1;i<=7;i++){const date=new Date(today-i*DAY).toISOString().slice(0,10),id='presentation-ops-sleep-'+i;
   if(one("SELECT 1 FROM sleep_entries WHERE client_id='demo-client-card' AND sleep_date=?",date))continue;
   const bed=today-i*DAY+23*HOUR;run('INSERT OR IGNORE INTO sleep_entries(id,client_id,sleep_date,bed_at,asleep_at,woke_at,awakenings,quality,wellbeing,mood,energy,comment) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',id,'demo-client-card',date,bed,bed+20*60000,bed+8*HOUR,i%3,3+i%3,'Спокойное утро','Ровное',3+i%3,'Учебный пример наблюдения: вечером удалось отложить дела заранее.');
   if(i<=3)run('INSERT OR IGNORE INTO sleep_shares(id,client_id,sleep_entry_id,entry_version,specialist_id,granted_at,expires_at,fields_json) VALUES(?,?,?,1,?,?,?,?)',id+'-share','demo-client-card',id,'demo-specialist',base,base+14*DAY,JSON.stringify(['bed_at','asleep_at','woke_at','quality','comment']));
  }
  for(const uid of ['demo-client','presentation-person-1'])run('INSERT OR IGNORE INTO audio_progress VALUES(?,?,?,?,?,?)',uid,uid==='demo-client'?'practice-evening':'practice-release',120,uid==='demo-client'?226:234,0,base-HOUR);
  // Campaigns are in-app examples only. No email, SMS, VK API, or push provider is called.
  for(let i=0;i<3;i++){const id='presentation-ops-campaign-'+i;run('INSERT OR IGNORE INTO campaigns(id,title,body,href,image,category,marketing,audience,scheduled_at,status,created_by,created_at) VALUES(?,?,?,?,?,?,0,?,?,?,?,?)',id,['Ваш следующий шаг в обучении','Вечерняя практика на этой неделе','Памятка перед встречей'][i],['Вернитесь к своему курсу и продолжите с последнего урока.','Попробуйте короткую практику из своей аудиобиблиотеки.','Запишите вопросы, которые хотите обсудить со специалистом.'][i],['#/client/learning','#/client/audio','#/client/appointments'][i],'',['courses','audio','appointments'][i],'all',base+(i===2?2*DAY:-DAY),i===2?'draft':'sent','demo-admin',base-2*DAY);
   if(i<2)for(const uid of ['demo-client','presentation-person-0','presentation-person-1']){const job=id+'-'+uid;run("INSERT OR IGNORE INTO notification_jobs(id,user_id,source_key,campaign_id,category,title,body,href,scheduled_at,state,created_at,delivered_at) VALUES(?,?,?,?,?,?,?,?,?,'delivered',?,?)",job,uid,job,id,i?'audio':'courses',i?'Время для спокойной паузы':'Продолжите обучение','Ваши материалы доступны в личном кабинете.',i?'#/client/audio':'#/client/learning',base-DAY,base-2*DAY,base-DAY);run("INSERT OR IGNORE INTO notification_events VALUES(?,?,'open','',?)",job,uid,base-HOUR);if(uid==='demo-client')run("INSERT OR IGNORE INTO notification_events VALUES(?,?,'click','',?)",job,uid,base-HOUR+60000);}
  }
  
  // Future retreat is clearly an example, not a reservation at an unaffiliated real hotel.
  run("INSERT OR IGNORE INTO departures(id,product_id,starts_at,ends_at,capacity,venue,conditions,images_json,status) VALUES('presentation-ops-retreat','retreat',?,?,12,?,?,'[\"/assets/original-retreat.svg\"]','published')",today+14*DAY+12*HOUR,today+16*DAY+14*HOUR,'Волгоградская область · учебный пример выездной площадки','Пример программы: три дня отдыха, групповые встречи и личное время. Реальный заезд, размещение и услуги не бронируются.');
 });
 clock=base;
 const activeRequest=one("SELECT * FROM program_requests WHERE client_id='presentation-client-1' AND request_key='presentation-ops-active-program'");
 if(!activeRequest){const r=call(programs,'presentation-person-1','/api/programs/requests',{productId:'individual',specialistId:'demo-specialist',request:'Составить личный маршрут вечернего отдыха.',desiredTime:'Онлайн по согласованию',requestKey:'presentation-ops-active-program'});call(programs,'demo-admin','/api/programs/requests/'+r.id,{version:1,status:'approved',specialistId:'demo-specialist'},'PATCH');}
 purchase('presentation-person-1','presentation-ops-individual-order',['individual'],{days:0});
 run("UPDATE deals SET next_action='Согласовать следующую встречу по программе',due_at=?,last_contact_at=? WHERE id IN (SELECT deal_id FROM program_requests WHERE request_key IN ('presentation-ops-individual','presentation-ops-active-program')) AND next_action=''",base+DAY,base-HOUR);
 // A paid retreat booking shares the same order/payment with client and admin views.
 purchase('presentation-person-0','presentation-ops-retreat-order',['retreat'],{days:0,beforeCart:()=>call(programs,'presentation-person-0','/api/programs/departures/presentation-ops-retreat/book',{})});
 purchase('demo-client','presentation-ops-after-notice',['supp-sleep-formula'],{days:0,delivery:'courier'});
 const pendingReturn=one("SELECT id FROM refund_requests WHERE request_key='presentation-ops-pending-return'");
 if(!pendingReturn){const item=one("SELECT id,quantity FROM order_items WHERE order_id=? AND kind_snapshot='supplement'",mainOrder.id);call(inventory,'demo-client','/api/inventory/refunds',{orderId:mainOrder.id,items:[{itemId:item.id,quantity:1}],reason:'Изменились планы, хочу уточнить условия возврата',comment:'Упаковка не вскрыта',requestKey:'presentation-ops-pending-return'});}
 clock=base-3*DAY;
 if(!call(commerce,'presentation-person-6','/api/cart').items.length)call(commerce,'presentation-person-6','/api/cart/items',{productId:'mask'});
 clock=base;
 createSalesApi({db,now:()=>clock}).process();
 createNotificationApi({db,now:()=>clock}).process();
 if(all('PRAGMA foreign_key_check').length)throw Error('Presentation operating examples contain broken references');
 audit('presentation-operations-v1-complete','presentation_examples_completed','dataset','synthetic-presentation-v1');
 return true;
}
