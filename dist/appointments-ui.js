export function createAppointmentsUi({api,escape:e,heading,button,getPage,getRole,getUser,render,showDialog,dialog}){
 let state={},epoch=0,booking;
 const DAY=86400000,today=()=>new Date(Date.now()+10800000).toISOString().slice(0,10),time=t=>new Date(t).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}),local=t=>new Date(t+10800000).toISOString().slice(0,16),date=t=>new Date(t+10800000).toISOString().slice(0,10);
 const statuses={requested:'Ожидает подтверждения',confirmed:'Подтверждена',completed:'Проведена',no_show:'Неявка',cancelled:'Отменена'},actions={requested:'Запись создана',confirmed:'Подтверждена',rescheduled:'Перенесена',cancelled:'Отменена',completed:'Проведена',no_show:'Неявка'};
 const client=()=>getRole()==='client',base='/api/appointments',selected=(a,b)=>a===b?'selected':'';
 function prepare(page,p){
  epoch++;
  if(dialog.open && dialog.querySelector('[data-booking-dialog]')) dialog.close();
  booking=null;
  state.day||=today();state.view||='week';
  if(getRole()==='specialist'&&state.lastPage!==page){state.day=today();state.view=page==='home'?'day':'month';}
  state.lastPage=page;
  if(getRole()==='specialist'&&!state.specialistId)state.specialistId=getUser()?.id;
  if(client()){state.view='week';state.day=today();state.specialistId=null;}
  state.requestedSpecialist=client()&&page==='appointments'?p.get('specialist'):null;
  state.id=p.get('appointment');state.appointment=null;state.loading=true;state.error=null;state.slot=null;state.rescheduleId=null;
 }
 function period(){const d=new Date(state.day+'T00:00:00+03:00');let start=d.getTime(),end=start+DAY;if(state.view==='week'){const weekday=new Date(state.day+'T00:00:00Z').getUTCDay();start-=((weekday+6)%7)*DAY;end=start+7*DAY;}if(state.view==='month'){start=Date.parse(state.day.slice(0,7)+'-01T00:00:00+03:00');end=Date.UTC(new Date(state.day+'T12:00:00Z').getUTCFullYear(),new Date(state.day+'T12:00:00Z').getUTCMonth()+1,1)-10800000;}return {start,end};}
 async function load(){
  const ticket=++epoch;
  if(!getUser()){state.loading=false;render();return;}
  try{
   const p=period();
   const q=new URLSearchParams(client()?{start:p.start-30*DAY,end:p.start+90*DAY}:{...p,...(state.specialistId?{specialist:state.specialistId}:{})});
   const [people,calendar,slots,reviewSummary]=await Promise.all([
    api(base+'/specialists'),api(base+'?'+q),client()?{}:api(base+'/slots?'+q),
    getRole()==='specialist'?api('/api/care/reviews?specialist='+encodeURIComponent(getUser().id)):null
   ]);
   const detail=state.id?await api(base+'/'+state.id):{};
   if(ticket===epoch)Object.assign(state,people,calendar,slots,detail,{reviewSummary,error:null});
  }catch(err){if(ticket===epoch)state.error=err.message;}
  finally{
   if(ticket===epoch){
    state.loading=false;render();
    const id=state.requestedSpecialist;
    state.requestedSpecialist=null;
    const person=!state.error&&state.specialists?.find(s=>s.id===id);
    if(person)openBooking(person.id,person.display_name);
   }
  }
 }
 function specialistSelect(name='specialistId',all=false){return `<label>Специалист<select name="${name}" required>${all?'<option value="">Все специалисты</option>':''}${(state.specialists||[]).map(s=>`<option value="${s.id}" ${selected(state.specialistId,s.id)}>${e(s.display_name)}${s.specialty?' · '+e(s.specialty):''}</option>`).join('')}</select></label>`;}
 const err='<p class="form-error" role="alert"></p>';
 function toolbar(){if(client())return '';return `<form data-appointment-form="filter" class="toolbar"><label>Дата<input name="day" type="date" value="${state.day}" required></label><label>Вид<select name="view">${[['day','День'],['week','Неделя'],['month','Месяц']].map(([v,n])=>`<option value="${v}" ${selected(state.view,v)}>${n}</option>`).join('')}</select></label>${specialistSelect('specialistId',true)}<button class="button" type="submit">Показать</button></form><p>Все даты и время — по Москве (UTC+3).</p>`;}
 function month(){if(state.view!=='month')return '';const first=new Date(state.day.slice(0,7)+'-01T00:00:00Z'),offset=(first.getUTCDay()+6)%7,count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();return `<section class="card settings-card section"><h2>Календарь месяца</h2><div class="sleep-calendar">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(n=>`<strong>${n}</strong>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:count},(_,i)=>{const day=state.day.slice(0,7)+'-'+String(i+1).padStart(2,'0'),n=state.appointments.filter(a=>date(a.starts_at)===day).length;return `<button class="sleep-day ${n?'quality-4':''}" data-action="appointment-day" data-day="${day}">${i+1}<small>${n?'Записей: '+n:'—'}</small></button>`;}).join('')}</div></section>`;}
 function card(a){return `<article class="card settings-card"><h2>${time(a.starts_at)}</h2><p>${time(a.ends_at)} · ${Math.round((a.ends_at-a.starts_at)/60000)} мин</p><p>${e(a.specialistName)} · ${a.format==='online'?'Онлайн':'Очно'} · ${e(statuses[a.status])}</p>${!client()?`<p>Клиент: ${e(a.clientName)} · ${e(a.phone||a.email||'')}</p>`:''}${a.location?`<p>${e(a.location)}</p>`:''}<a class="button outline" href="#/${getRole()}/${client()?'appointments':'calendar'}?appointment=${a.id}">Открыть запись</a></article>`;}
 function detail(){const a=state.appointment;if(!a)return '';return `<section class="card settings-card section appointment-detail" id="appointment-detail"><h2>Консультация · ${time(a.starts_at)}</h2><p>${e(a.specialistName)} · ${a.format==='online'?'Онлайн':'Очно'} · ${e(statuses[a.status])}</p><p>Продолжительность: ${Math.round((a.ends_at-a.starts_at)/60000)} мин</p>${client()?'':`<p>${e(a.clientName)} · ${e(a.phone||'')} · ${e(a.email||'')}</p>`}${a.location?`<p>${e(a.location)}</p>`:''}${a.request||!client()?`<p class="lesson-text">${client()?'Ваш запрос':'Запрос клиента'}: ${e(a.request||'Не указан')}</p>`:''}${a.meeting_url?`<p><a class="button" href="${e(a.meeting_url)}" target="_blank" rel="noopener">Присоединиться к онлайн-встрече</a></p>`:''}<div class="audio-actions">${a.canChange?`${button('appointment-reschedule','Перенести','outline',`data-id="${a.id}"`)}${button('appointment-status','Отменить запись','outline',`data-id="${a.id}" data-status="cancelled"`)}`:''}${a.canManage&&a.status==='requested'&&a.starts_at>Date.now()?`<form data-appointment-form="confirm" class="auth-form"><label>HTTPS-ссылка онлайн-встречи (при наличии)<input name="meetingUrl" type="url"></label>${err}<button class="button" type="submit">Подтвердить запись</button></form>`:''}${a.canManage&&['requested','confirmed'].includes(a.status)&&a.ends_at<=Date.now()?`${button('appointment-status','Встреча проведена','outline',`data-id="${a.id}" data-status="completed"`)}${button('appointment-status','Неявка','outline',`data-id="${a.id}" data-status="no_show"`)}`:''}</div>${a.privateNote?`<h3 class="section">Личная рабочая заметка</h3><p>Видна только вам. Не передаётся клиенту или другим сотрудникам.</p><form data-appointment-form="note" class="auth-form"><label>Текст рабочей заметки<textarea name="body" maxlength="8000" rows="6">${e(a.privateNote.body)}</textarea></label>${err}<button class="button" type="submit">Сохранить заметку</button></form>`:''}${client()?'':`<h3 class="section">История изменений</h3>${a.history.map(h=>`<p>${time(h.at)} · ${e(actions[h.action]||h.action)}${h.action==='rescheduled'?' · '+time(h.from_start)+' → '+time(h.to_start):''}</p>`).join('')}<details><summary>История встреч клиента в пределах ваших прав</summary>${(state.clientHistory||[]).map(x=>`<p>${time(x.starts_at)} · ${e(x.specialistName)} · ${e(statuses[x.status])}</p>`).join('')}</details>`}</section>`;}
 function legacySlots(){return `<section class="card settings-card section" id="appointment-slots"><h2>${state.rescheduleId?'Выберите новое время':'Свободное время'}</h2><p>Запись и перенос требуют подтверждения специалиста. До начала встречи клиент может отменить или перенести запись.</p><div class="appointment-slots">${state.slots.map((s,i)=>`<button class="button outline small" data-action="appointment-slot" data-index="${i}">${time(s.startsAt)} · ${e(state.specialists.find(p=>p.id===s.specialistId)?.display_name||'')} · ${s.format==='online'?'Онлайн':'Очно'}</button>`).join('')||'<p>Свободных интервалов в этом периоде нет. Выберите другую дату или специалиста.</p>'}</div>${state.slot?bookingForm():''}</section>`;}
 function bookingForm(s=state.slot,reschedule=state.rescheduleId,modal=false){
  return `<form data-appointment-form="${modal?'modal-book':'book'}" class="auth-form section"><h3 tabindex="-1">${reschedule?'Перенос на':'Запись на'} ${time(s.startsAt)}</h3><p>${Math.round((s.endsAt-s.startsAt)/60000)} мин · ${s.format==='online'?'Онлайн':'Очно'} ${e(s.location||'')}</p>${!client()&&!reschedule?`<label>Клиент<select name="clientId" required><option value="">Выберите</option>${state.clients.map(c=>`<option value="${c.id}">${e(c.display_name)}</option>`).join('')}</select></label>`:''}${!reschedule?'<label>Ваш запрос (по желанию)<textarea name="request" maxlength="2000" rows="2"></textarea></label>':''}${err}<button class="button" type="submit">${reschedule?'Подтвердить перенос':'Записаться'}</button></form>`;
 }
 const shortDay=t=>new Date(t).toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short'});
 const weekday=t=>new Date(t).toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow',weekday:'short'});
 const clock=t=>new Date(t).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'});
 function openBooking(specialistId,name,reschedule=null){
  showDialog(reschedule?'Перенести встречу':'Выбрать время встречи',`<div data-booking-dialog><p class="booking-person">${e(name)} <span>· время по Москве</span></p><div data-booking-body></div></div>`);
  if(!getUser()){
   dialog.querySelector('[data-booking-body]').innerHTML='<p>Войдите, чтобы выбрать время и записаться.</p><a class="button" href="#/client/auth" data-action="close-dialog">Войти</a>';
   return;
  }
  const startOfToday=Date.parse(today()+'T00:00:00+03:00');
  const start=startOfToday-((new Date(startOfToday+10800000).getUTCDay()+6)%7)*DAY;
  booking={specialistId,start,reschedule};
  loadBookingWeek(booking);
 }
 function bookingBody(current){
  return booking===current&&dialog.open?dialog.querySelector('[data-booking-body]'):null;
 }
 function renderBooking(current,focus){
  const body=bookingBody(current);if(!body)return;
  const {start,day,slots}=current;
  const dates=Array.from({length:7},(_,i)=>start+i*DAY).filter(t=>slots.some(slot=>date(slot.startsAt)===date(t)));
  body.innerHTML=`<div class="booking-week-nav"><button class="icon-btn" data-action="booking-week" data-offset="-1" aria-label="Предыдущая неделя" ${date(start)<=today()?'disabled':''}>←</button><strong tabindex="-1" data-booking-week-label>${shortDay(start)} — ${shortDay(start+6*DAY)}</strong><button class="icon-btn" data-action="booking-week" data-offset="1" aria-label="Следующая неделя">→</button></div>
  ${dates.length?`<div class="booking-date-list" aria-label="Дни со свободным временем">${dates.map(t=>`<button class="button small outline" data-action="booking-day" data-day="${t}" aria-pressed="${t===day}">${weekday(t)} · ${shortDay(t)}</button>`).join('')}</div>
  <div class="booking-time-list" aria-label="Свободное время">${slots.map((slot,i)=>date(slot.startsAt)===date(day)?`<button class="booking-time" data-action="booking-time" data-index="${i}" aria-pressed="${current.slot===slot}"><strong>${clock(slot.startsAt)}</strong><small>${slot.format==='online'?'Онлайн':'Очно'} · ${Math.round((slot.endsAt-slot.startsAt)/60000)} мин</small></button>`:'').join('')}</div>`:'<p class="booking-calendar-note">На этой неделе свободного времени нет.</p>'}
  ${current.slot?bookingForm(current.slot,current.reschedule,true):''}`;
  if(focus)body.querySelector(focus)?.focus();
 }
 async function loadBookingWeek(current,focus){
  const body=bookingBody(current);if(!body)return;
  current.slot=null;
  body.innerHTML='<p role="status" tabindex="-1">Загружаем свободное время…</p>';
  if(focus)body.querySelector('[role=status]').focus();
  try{
   const q=new URLSearchParams({start:current.start,end:current.start+7*DAY,specialist:current.specialistId});
   const {slots}=await api(base+'/slots?'+q);
   if(!bookingBody(current))return;
   current.slots=slots;current.day=slots.length?Date.parse(date(slots[0].startsAt)+'T00:00:00+03:00'):current.start;
   renderBooking(current,focus);
  }catch(error){
   if(!bookingBody(current))return;
   body.innerHTML=`<p role="alert">${e(error.message)}</p>${button('booking-retry','Попробовать ещё раз','outline')}`;
   body.querySelector('button').focus();
  }
 }
 function schedule(){const manageable=state.specialists.filter(s=>s.canManage);if(!manageable.length)return '';const profile=state.specialists.find(s=>s.id===state.specialistId)||state.specialists.find(s=>s.id===getUser()?.id)||manageable[0],canProfile=getUser()?.permissions.includes('calendar.all')||profile.id===getUser()?.id&&getUser()?.permissions.includes('calendar.own');return `<details class="card settings-card section"><summary>Управление свободными часами и блокировками</summary><form data-appointment-form="window" class="auth-form"><label>Специалист<select name="specialistId">${manageable.map(s=>`<option value="${s.id}">${e(s.display_name)}</option>`).join('')}</select></label><label>С<input name="startsAt" type="datetime-local" required></label><label>До<input name="endsAt" type="datetime-local" required></label><label>Длительность консультации, минут<input name="slotMinutes" type="number" min="15" max="240" value="60" required></label><label>Формат<select name="format"><option value="online">Онлайн</option><option value="offline">Очно</option></select></label><label>Место очной встречи (показывается при выборе времени)<input name="location" maxlength="500"></label><label class="check-label"><input name="blocked" type="checkbox"><span>Заблокировать время вместо публикации свободных часов</span></label>${err}<button class="button" type="submit">Сохранить интервал</button></form>${state.windows.map(w=>`<article class="sleep-row"><p>${time(w.starts_at)} — ${time(w.ends_at)} · ${e(state.specialists.find(s=>s.id===w.specialist_id)?.display_name||'')} · ${w.blocked?'Заблокирован':'Свободные часы'}</p>${button('appointment-window-remove','Убрать интервал','outline small',`data-id="${w.id}" data-version="${w.version}"`)}</article>`).join('')}</details>${canProfile?`<details class="card settings-card section"><summary>Профиль специалиста · ${e(profile.display_name)}</summary><form data-appointment-form="profile" data-id="${profile.id}" data-version="${profile.profile_version}" class="auth-form"><label>Специализация<input name="specialty" maxlength="300" value="${e(profile.specialty)}"></label><label>О специалисте<textarea name="bio" maxlength="2000">${e(profile.specialist_bio||"")}</textarea></label><label>Подход<textarea name="approach" maxlength="2000">${e(profile.specialist_approach||"")}</textarea></label><label>Направления работы<input name="focus" maxlength="500" value="${e(profile.specialist_focus||"")}"></label><label>Фото до 200 КБ<input name="photo" type="file" accept="image/png,image/jpeg,image/webp"></label>${err}<button class="button" type="submit">Сохранить профиль</button></form></details>`:''}`;}
 function peopleCards(){
  return `<section class="section"><h2>Специалисты</h2><div class="grid grid-2 consultation-people">${state.specialists.map(p=>`<article class="card settings-card consultation-person"><div class="consultation-person-title">${p.specialist_photo?`<img class="specialist-portrait" src="${e(p.specialist_photo)}" alt="" loading="lazy">`:''}<div><h3>${e(p.display_name)}</h3><p class="specialist-specialty">${e(p.specialty)}</p></div></div><details><summary>О специалисте</summary><p>${e(p.specialist_bio||'')}</p><p>${e(p.specialist_approach||'')}</p></details>${button('appointment-specialist','Выбрать время встречи','',`data-id="${e(p.id)}" data-name="${e(p.display_name)}"`)}</article>`).join('')}</div></section>`;
 }
 function clientPage(){
  const upcoming=state.appointments.filter(a=>a.ends_at>=Date.now()&&['requested','confirmed'].includes(a.status));
  const previous=state.appointments.filter(a=>!upcoming.includes(a)).reverse();
  return heading('Мои консультации','')+peopleCards()+`<section class="section consultation-records"><h2>Предстоящие встречи</h2><div class="grid grid-2">${upcoming.map(card).join('')||'<p>Предстоящих встреч пока нет.</p>'}</div>${previous.length?`<details><summary>История записей</summary><div class="grid grid-2">${previous.map(card).join('')}</div></details>`:''}</section>`;
 }
 function page(){if(!getUser())return heading('Запись к специалисту','Войдите, чтобы выбрать время и видеть свои записи.')+'<a class="button" href="#/client/auth">Войти</a>';if(state.loading)return '<p>Загружаем расписание…</p>';if(state.error)return heading('Расписание','')+`<p role="alert">${e(state.error)}</p>${button('appointment-reload','Обновить','outline')}`;if(state.id&&state.appointment)return heading('Ваша запись','Время, статус и управление встречей.',`<a class="button outline" href="#/${getRole()}/${client()?'appointments':'calendar'}">← Все записи</a>`)+detail()+(state.rescheduleId&&!client()?legacySlots():'');if(client())return clientPage();const specialist=getRole()==='specialist',s=state.stats,profile=state.specialists.find(s=>s.id===getUser().id);return heading(client()?'Мои консультации':getPage()==='notes'?'Рабочие заметки':getPage()==='stats'?'Статистика консультаций':specialist&&getPage()==='home'?'Сегодня и ближайшие встречи':'Календарь консультаций',client()?'Выберите специалиста, время и формат встречи.':'Записи и расписание в пределах ваших прав.')+(specialist&&profile?`<section class="card settings-card"><h2>${e(profile.display_name)}</h2>${profile.specialist_photo?`<img class="specialist-photo" src="${e(profile.specialist_photo)}" alt="${e(profile.display_name)}">`:''}<p>${e(profile.specialty||'Специализация пока не указана')}</p></section>`:'')+toolbar()+(!client()?`<div class="grid grid-4 section">${[['Записей',s.count],['Проведено',s.completed],['Отменено',s.cancelled],['Переносов',s.rescheduled],['Повторных клиентов',s.repeatClients],...(specialist?[['Средняя оценка',state.reviewSummary?.average!=null?Number(state.reviewSummary.average).toLocaleString('ru-RU'):'Нет оценок'],['Отзывов',state.reviewSummary?.count??'—']]:[])].map(([n,v])=>`<section class="card settings-card"><p>${n}</p><strong class="sleep-metric">${v}</strong></section>`).join('')}</div>`:'')+(specialist&&getPage()==='home'?`<section class="section"><h2>Ближайшая встреча</h2>${state.next?card(state.next):'<p>Предстоящих встреч нет.</p>'}</section>`:'')+month()+detail()+`<section class="section"><h2>${getPage()==='notes'?'Выберите встречу для личной заметки':'Записи за выбранный период'}</h2><div class="grid grid-2">${state.appointments.map(card).join('')||'<p>Записей за этот период пока нет.</p>'}</div></section>`+(state.clients.length||state.rescheduleId?legacySlots():'')+schedule();}
 const file=f=>new Promise((resolve,reject)=>{if(f.size>200000){reject(new Error('Фото до 200 КБ.'));return;}const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('Не удалось прочитать фото.'));r.readAsDataURL(f);});
 document.addEventListener('submit',async event=>{const f=event.target.closest('[data-appointment-form]');if(!f)return;event.preventDefault();if(f.dataset.busy)return;const d=Object.fromEntries(new FormData(f)),type=f.dataset.appointmentForm,ticket=epoch;f.dataset.busy='1';f.querySelector('[type=submit]').disabled=true;try{
 if(type==='modal-book'){
  const current=booking,slot=current.slot;
  current.saving=true;
  try{
   const result=current.reschedule
   ?await api(base+'/'+current.reschedule.id,{version:current.reschedule.version,action:'rescheduled',windowId:slot.windowId,startsAt:slot.startsAt},'PATCH')
   :await api(base,{windowId:slot.windowId,startsAt:slot.startsAt,request:d.request||''});
   const body=bookingBody(current);
   if(body){
    const a=result.appointment;
    body.innerHTML=`<section class="booking-success"><h3 tabindex="-1">${current.reschedule?'Встреча перенесена':'Вы записались!'}</h3><p><strong>${time(a.starts_at)}</strong></p><p>${a.format==='online'?'Онлайн':'Очно'} · ${e(statuses[a.status])}</p>${a.location?`<p>${e(a.location)}</p>`:''}<div class="product-detail-actions">${button('close-dialog','Готово','')}<a class="button outline" href="#/client/appointments?appointment=${encodeURIComponent(a.id)}">Открыть запись</a></div></section>`;
    body.querySelector('h3').focus();
    if(getPage()==='appointments')await load();
   }
  }finally{current.saving=false;}
  return;
 }
 if(type==='filter'){state.day=d.day;state.view=d.view;state.specialistId=d.specialistId;state.slot=null;await load();return;}
 if(type==='window')await api(base+'/windows',{specialistId:d.specialistId,startsAt:Date.parse(d.startsAt+':00+03:00'),endsAt:Date.parse(d.endsAt+':00+03:00'),slotMinutes:Number(d.slotMinutes),format:d.format,location:d.location,blocked:!!d.blocked});
 if(type==='profile'){const p=state.specialists.find(s=>s.id===f.dataset.id);await api(base+'/specialists/'+p.id+'/profile',{version:Number(f.dataset.version),specialty:d.specialty,bio:d.bio,approach:d.approach,focus:d.focus,photo:d.photo?.size?await file(d.photo):p.specialist_photo},'PATCH');}
 if(type==='book'){const slot=state.slot;if(state.rescheduleId){await api(base+'/'+state.rescheduleId,{version:state.appointment.version,action:'rescheduled',windowId:slot.windowId,startsAt:slot.startsAt},'PATCH');}else {const r=await api(base,{windowId:slot.windowId,startsAt:slot.startsAt,request:d.request||'',...(d.clientId?{clientId:d.clientId}:{})});if(ticket===epoch)state.id=r.appointment.id;}state.slot=null;state.rescheduleId=null;}
 if(type==='confirm')await api(base+'/'+state.appointment.id,{version:state.appointment.version,action:'confirmed',meetingUrl:d.meetingUrl},'PATCH');
 if(type==='note')await api(base+'/'+state.appointment.id+'/note',{version:state.appointment.privateNote.version,body:d.body},'PUT');
 if(ticket===epoch)await load();
 }catch(err){f.querySelector('.form-error').textContent=err.message;}finally{delete f.dataset.busy;f.querySelector('[type=submit]').disabled=false;}});
 document.addEventListener('click',async event=>{const b=event.target.closest('[data-action]');if(!b)return;try{const a=b.dataset.action;
 if(a.startsWith('booking-')&&(!booking||booking.saving))return;
 if(a==='appointment-specialist'){openBooking(b.dataset.id,b.dataset.name);return;}
 if(a==='booking-week'){booking.start+=Number(b.dataset.offset)*7*DAY;await loadBookingWeek(booking,'[data-booking-week-label]');return;}
 if(a==='booking-retry'){await loadBookingWeek(booking,'[data-booking-week-label]');return;}
 if(a==='booking-day'){booking.day=Number(b.dataset.day);booking.slot=null;renderBooking(booking,`[data-day="${booking.day}"]`);return;}
 if(a==='booking-time'){booking.slot=booking.slots[Number(b.dataset.index)];renderBooking(booking,'form h3');return;}
 if(a==='appointment-reload')await load();if(a==='appointment-day'){state.day=b.dataset.day;state.view='day';await load();}if(a==='appointment-slot'){state.slot=state.slots[Number(b.dataset.index)];render();document.querySelector('[data-appointment-form="book"]')?.scrollIntoView({behavior:'smooth'});}if(a==='appointment-reschedule'){if(client()){const r=state.appointment;openBooking(r.specialist_id,r.specialistName,r);return;}state.rescheduleId=b.dataset.id;state.slot=null;state.view='week';state.day=today();await load();document.querySelector('#appointment-slots')?.scrollIntoView({behavior:'smooth'});}if(a==='appointment-status'){await api(base+'/'+b.dataset.id,{version:state.appointment.version,action:b.dataset.status},'PATCH');await load();}if(a==='appointment-window-remove'){await api(base+'/windows/'+b.dataset.id,{version:Number(b.dataset.version)},'DELETE');await load();}}catch(err){showDialog('Запись',`<p>${e(err.message)}</p>`);}});
 return {prepare,load,page,reset(){epoch++;state={};booking=null;}};
}
