import {createNotificationApi} from '../src/server/notifications.mjs';

// Fictional role-linked examples, restricted to the isolated presentation database.
export function enrichSpecialists(db,{now=Date.now}={}){
 if(!db.prepare("SELECT 1 FROM users WHERE id='demo-admin' AND is_demo=1").get()||db.prepare('SELECT 1 FROM users WHERE is_demo<>1').get())throw Error('Specialist examples require synthetic accounts only');
 if(db.prepare("SELECT 1 FROM audit_events WHERE id='presentation-specialists-v2-complete'").get())return false;
 const base=now(),DAY=86400000,HOUR=3600000,today=Math.floor((base+3*HOUR)/DAY)*DAY-3*HOUR;
 const run=(s,...a)=>db.prepare(s).run(...a),one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),date=t=>new Date(t+3*HOUR).toISOString().slice(0,10);
 const specs=['demo-specialist','specialist-irina','specialist-mikhail','specialist-anna'];
 const clients=['demo-client-card',...Array.from({length:8},(_,i)=>'presentation-client-'+i)];
 const topics=['Разбор дневника и вечернего распорядка','Практика спокойного завершения дня','Комфорт спальни и привычки отдыха','Личный маршрут заботы о себе'];
 db.exec('BEGIN IMMEDIATE');
 try{
  function appointment(sid,cid,id,day,status,index){
   const startDay=today+day*DAY,past=['completed','cancelled','no_show'].includes(status);let start=null,window=null;
   for(let h=8;h<=21;h++){
    const t=startDay+h*HOUR,end=t+HOUR;if(past?end>base-60000:t<=base+HOUR)continue;
    if(one('SELECT 1 FROM appointments WHERE starts_at<? AND ends_at>? AND (specialist_id=? OR client_id=?)',end,t,sid,cid))continue;
    if(one('SELECT 1 FROM availability_windows WHERE specialist_id=? AND active=1 AND blocked=1 AND starts_at<? AND ends_at>?',sid,end,t))continue;
    const w=one('SELECT * FROM availability_windows WHERE specialist_id=? AND active=1 AND blocked=0 AND starts_at<=? AND ends_at>=? AND slot_minutes=60',sid,t,end);
    if(w&&(t-w.starts_at)%HOUR!==0)continue;
    if(!w&&one('SELECT 1 FROM availability_windows WHERE specialist_id=? AND active=1 AND starts_at<? AND ends_at>?',sid,end,t))continue;
    start=t;window=w?.id||id+'-hours';break;
   }
   if(start===null)return null;
   const created=Math.min(start-2*DAY,base-3*HOUR),resolved=past&&status!=='cancelled'?start+HOUR:Math.min(start-HOUR,base-2*HOUR);
   run("INSERT OR IGNORE INTO availability_windows(id,specialist_id,starts_at,ends_at,format,slot_minutes) VALUES(?,?,?,?,'online',60)",window,sid,start,start+HOUR);
   run("INSERT INTO appointments(id,client_id,specialist_id,starts_at,ends_at,status,format,created_at,window_id,request,location) VALUES(?,?,?,?,?,?,'online',?,?,?,?)",id,cid,sid,start,start+HOUR,status,created,window,topics[index%topics.length]+'; обсудить наблюдения и выбрать следующий удобный шаг.','Онлайн · подробности встречи в переписке');
   run("INSERT OR IGNORE INTO client_assignments(client_id,staff_id,kind,assigned_by,granted_at) VALUES(?,?,'specialist','demo-admin',?)",cid,sid,created);
   run('INSERT INTO appointment_history(id,appointment_id,actor_id,action,at,to_start) VALUES(?,?,?,?,?,?)',id+'-created',id,'demo-admin','requested',created,start);
   if(status!=='requested')run('INSERT INTO appointment_history(id,appointment_id,actor_id,action,at,to_start) VALUES(?,?,?,?,?,?)',id+'-status',id,sid,status,resolved,start);
   if(id.endsWith('-today-0'))run("INSERT INTO appointment_history(id,appointment_id,actor_id,action,at,from_start,to_start) VALUES(?,?,?,'rescheduled',?,?,?)",id+'-rescheduled',id,sid,created+HOUR,start-30*60000,start);
   if(status==='completed')run('INSERT INTO appointment_notes VALUES(?,?,?,1,?)',id,sid,['Обсудили записи дневника. Клиент выбрал один вечерний ритуал; на следующей встрече проверим, удобно ли его поддерживать.','Практика выполнялась в комфортном темпе. Договорились записать впечатления и вопросы к следующей встрече.','Составили список доступных изменений пространства отдыха и выбрали одну деталь для наблюдения.','Уточнили личные приоритеты, темп участия и следующий шаг в программе.'][specs.indexOf(sid)],start+HOUR);
   const uid=one('SELECT user_id FROM clients WHERE id=?',cid).user_id;
   for(const recipient of [uid,sid])run('INSERT INTO notifications(id,user_id,kind,message,created_at,appointment_id,revision) VALUES(?,?,?,?,?,?,1)',id+'-'+recipient,recipient,'appointment_'+status,'Консультация: '+new Date(start).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК · '+topics[index%4],resolved,id);
   run('INSERT INTO audit_events(id,actor_id,client_id,action,entity_type,entity_id,occurred_at) VALUES(?,?,?,?,?,?,?)',id+'-audit',sid,cid,'appointment_'+status,'appointment',id,resolved);
   return id;
  }
  for(const [si,sid] of specs.entries()){
   if(!one("SELECT 1 FROM users WHERE id=? AND is_demo=1",sid))throw Error('Presentation specialist missing: '+sid);
   const pair=[clients[si*2],clients[si*2+1]],group=Array.from({length:6},(_,i)=>clients[(si*2+i)%clients.length]);
   // Prior completed meetings qualify these clients to review this specialist.
   pair.forEach((cid,i)=>appointment(sid,cid,`presentation-spec-${si}-past-${i}`,-3-i,'completed',i));
   ['completed','completed','cancelled','no_show'].forEach((status,i)=>appointment(sid,i<2?pair[0]:pair[1],`presentation-spec-${si}-today-${i}`,0,status,i));
   for(let day=1;day<=30;day++){
    const weekday=new Date(today+day*DAY+12*HOUR).getUTCDay();if(weekday===0)continue;
    for(let slot=0;slot<(weekday===6?1:2);slot++)appointment(sid,group[(day+slot)%group.length],`presentation-spec-${si}-future-${day}-${slot}`,day,(day+slot)%7===0?'requested':'confirmed',slot+si);
   }
   pair.forEach((cid,ci)=>{
    const name=one('SELECT u.display_name FROM clients c JOIN users u ON u.id=c.user_id WHERE c.id=?',cid).display_name;
    for(let d=1;d<=10;d++){
     const wake=today-d*DAY+(7+(ci?0.5:0))*HOUR+(d%3)*10*60000,sleepDate=date(wake),id=`presentation-spec-${si}-sleep-${ci}-${d}`;
     // A client's existing entry and sharing choices are never replaced.
     if(one('SELECT 1 FROM sleep_entries WHERE client_id=? AND sleep_date=? AND deleted_at IS NULL',cid,sleepDate))continue;
     run('INSERT INTO sleep_entries(id,client_id,sleep_date,bed_at,asleep_at,woke_at,awakenings,quality,wellbeing,mood,energy,comment,optional_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',id,cid,sleepDate,wake-(8+(d%2)*0.25)*HOUR,wake-7.5*HOUR,wake,d%2+1,3+(d%3),'После подъёма постепенно включаюсь в дела',['Спокойное','Ровное','Бодрое'][d%3],3+d%3,'Учебный пример наблюдения: '+['завершил дела заранее и выбрал спокойный вечер','проветрил спальню и убрал яркий свет','сделал короткую паузу для отдыха'][d%3]+'.',JSON.stringify({stress:2+d%2,screen:d%2===0,exercise:true}));
     run('INSERT INTO sleep_shares(id,client_id,sleep_entry_id,entry_version,specialist_id,granted_at,expires_at,fields_json) VALUES(?,?,?,1,?,?,?,?)',id+'-consent',cid,id,sid,base,base+30*DAY,JSON.stringify(['bed_at','asleep_at','woke_at','awakenings','quality','energy','comment']));
    }
    if(!one('SELECT 1 FROM reviews WHERE client_id=? AND specialist_id=?',cid,sid))run("INSERT INTO reviews(id,client_id,specialist_id,rating,body,status,response,created_at,updated_at) VALUES(?,?,?,?,?,'published',?,?,?)",`presentation-spec-${si}-review-${ci}`,cid,sid,ci?4:5,[['На встрече разобрали мой дневник и выбрали понятный шаг для вечера. Понравилось внимание к моему распорядку.','Удобно обсуждать наблюдения из дневника: виден прогресс, можно задавать вопросы и менять темп.'],['Понравилась спокойная практика без спешки. После встречи знаю, как сделать паузу в насыщенном дне.','Бережный подход и понятные объяснения. Удобно выбирать длительность практики под себя.'],['Составили список изменений в спальне и начали с освещения. Полезно, что не нужно покупать всё сразу.','Разобрали шум, свет и удобство места для отдыха. Получился конкретный список небольших шагов.'],['Помогла выбрать подходящий формат и составить личный маршрут. Теперь понятнее, с чего начать.','Понравилось, что учитываются мой график и ожидания. Есть понятный план следующих встреч.']][si][ci],'Спасибо за отзыв! На следующей встрече обсудим, насколько удобны выбранные шаги.',base-2*HOUR,base-HOUR);
   });
   const future=all("SELECT * FROM appointments WHERE specialist_id=? AND starts_at>? AND starts_at<? AND status IN ('requested','confirmed') ORDER BY starts_at",sid,base,base+31*DAY);
   if(future.length<15)throw Error('Insufficient monthly appointments for '+sid);
  }
  if(all('PRAGMA foreign_key_check').length)throw Error('Specialist example references failed');
  run("INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,occurred_at) VALUES('presentation-specialists-v2-complete','demo-admin','presentation_examples_completed','dataset','specialists-month-v2',?)",base);
  db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error;}
 createNotificationApi({db,now:()=>base}).process();
 return true;
}
