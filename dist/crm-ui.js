export function createCrmUi({api,escape:e,icon,button,heading,empty,showDialog,closeDialog,getUser,getRole,getPage,render,adoptUser,onUnauthorized}){
  let state=fresh(),epoch=0;
  function fresh(){return {clientId:null,list:null,detail:null,options:null,profile:null,journal:null,error:null,loading:false,filters:{q:'',source:'',status:'',managerId:'',sort:'newest',page:1},journalPage:1};}
  const date=value=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
  const route=id=>`#/${getRole()}/clients${id?'?client='+encodeURIComponent(id):''}`;
  const fullRole=()=>getUser()?.permissions.some(p=>['crm.all','crm.read.all','crm.department','crm.assigned'].includes(p));
  const options=(values,current)=>Object.entries(values).map(([v,n])=>`<option value="${e(v)}" ${current===v?'selected':''}>${e(n)}</option>`).join('');
  const peopleOptions=(people,current)=>people.map(p=>`<option value="${e(p.id)}" ${current===p.id?'selected':''}>${e(p.name)}</option>`).join('');
  const statusTag=c=>c.mode==='limited'?'<span class="tag">Только контакты</span>':`<span class="tag ${c.status==='active'?'lav':''}">${e(state.options?.statuses[c.status]||c.status)}</span>`;
  const errorBlock=()=>`<div class="card">${empty('shield','Не удалось открыть данные',e(state.error),button('crm-reload','Повторить','outline'))}</div>`;
  const loading=()=>`<div class="card">${empty('users','Загружаем данные','Проверяем права и получаем сведения из общей базы.')}</div>`;
  function prepare(page,params){
    epoch++;state.loading=false;state.error=null;
    const clientId=page==='clients'?params.get('client'):null;
    if(clientId!==state.clientId)state.detail=null;
    state.clientId=clientId;
  }
  function reset(){epoch++;state=fresh();}
  async function load(page=getPage()){
    if(!getUser()||!['clients','profile','journal'].includes(page))return;
    const ticket=++epoch,userId=getUser().id,clientId=state.clientId;
    state.loading=true;state.error=null;render();
    try{
      let payload;
      if(page==='profile')payload={profile:(await api('/api/me/profile')).profile};
      if(page==='journal')payload={journal:await api('/api/journal?page='+state.journalPage)};
      if(page==='clients'){
        const request=clientId?'/api/clients/'+encodeURIComponent(clientId):'/api/clients?'+new URLSearchParams({...state.filters,sort:fullRole()?state.filters.sort:'name'});
        const [result,opts]=await Promise.all([api(request),api('/api/crm/options')]);
        if(clientId){
          let extra={notes:[],events:[],assignments:[],eventsTotal:0,eventPage:1};
          if(result.client.mode==='full'){
            const [notes,events,assignments,orders]=await Promise.all(['notes','events','assignments','orders'].map(s=>api('/api/clients/'+encodeURIComponent(clientId)+'/'+s)));
            extra={orders:orders.orders,notes:notes.notes,events:events.events,assignments:assignments.assignments,eventsTotal:events.total,eventPage:events.page};
          }
          payload={detail:{client:result.client,...extra},options:opts};
        }else payload={list:result,options:opts};
      }
      if(ticket===epoch&&getUser()?.id===userId&&getPage()===page)Object.assign(state,payload);
    }catch(error){
      if(ticket===epoch){state.error=error.message;state.detail=null;if(error.status===401)await onUnauthorized();}
    }finally{if(ticket===epoch){state.loading=false;render();}}
  }
  function pager(total,page,size,kind){const pages=Math.max(1,Math.ceil(total/size));return `<div class="crm-pagination"><span class="muted">Всего: ${total} · страница ${page} из ${pages}</span><div>${button('crm-page','Назад','outline small',`data-kind="${kind}" data-page="${page-1}" ${page<=1?'disabled':''}`)}${button('crm-page','Далее','outline small',`data-kind="${kind}" data-page="${page+1}" ${page>=pages?'disabled':''}`)}</div></div>`;}
  function clientsPage(){
    if(state.clientId)return detailPage();
    const f=state.filters,opts=state.options,full=fullRole();
    return `${heading(full?'Клиенты':'Мои клиенты',full?'Единая база и история заботы о каждом клиенте.':'Контактные сведения назначенных вам клиентов.',button('crm-reload','Обновить','outline'))}<div class="stage-note">${full?'Новая регистрация автоматически создаёт карточку. Изменения сохраняются в общей базе.':'Доступны только назначенные клиенты. Коммерческие сведения, внутренние комментарии и дневник сна закрыты.'}</div><form class="crm-filter-form" data-crm-form="filters"><label class="crm-search-label">Поиск по имени, телефону или email<div class="search-wrap">${icon('search')}<input type="search" name="q" value="${e(f.q)}" placeholder="Например, имя или +7…" maxlength="100"></div></label>${full&&opts?`<label>Источник<select name="source" aria-label="Источник"><option value="">Все источники</option>${options(opts.sources,f.source)}</select></label><label>Статус<select name="status" aria-label="Статус"><option value="">Все статусы</option>${options(opts.statuses,f.status)}</select></label><label>Ответственный<select name="managerId" aria-label="Ответственный"><option value="">Все</option><option value="unassigned" ${f.managerId==='unassigned'?'selected':''}>Без ответственного</option>${peopleOptions(opts.managers,f.managerId)}</select></label><label>Порядок<select name="sort" aria-label="Порядок">${options({newest:'Сначала новые',updated:'Недавно изменённые',name:'По имени'},f.sort)}</select></label>`:''}<div class="crm-filter-buttons"><button type="submit" class="button">Найти</button>${button('crm-clear','Сбросить','outline')}</div></form><div role="status" class="crm-result-count">${state.loading?'Загружаем…':state.list?'Найдено: '+state.list.total:''}</div>${state.error?errorBlock():!state.list?loading():state.list.clients.length?`<div class="card table-wrap"><table class="crm-table"><caption class="sr-only">Клиентская база в пределах ваших полномочий</caption><thead><tr><th>Клиент</th><th>Контакты</th>${full?'<th>Источник</th><th>Ответственный</th>':''}<th>Статус доступа</th><th>Карточка</th></tr></thead><tbody>${state.list.clients.map(c=>`<tr><td><a class="crm-client-name" href="${route(c.id)}" data-action="crm-open" data-client-id="${e(c.id)}">${e(c.name)}</a></td><td><span>${e(c.phone||'Телефон не указан')}</span><br><span class="muted">${e(c.email||'Email не указан')}</span></td>${full?`<td>${c.mode==='full'?e(opts.sources[c.source]||c.source):'Ограниченный доступ'}</td><td>${e(c.managerName||'—')}</td>`:''}<td>${statusTag(c)}</td><td><a class="button outline small" href="${route(c.id)}" data-action="crm-open" data-client-id="${e(c.id)}">Открыть</a></td></tr>`).join('')}</tbody></table></div>${pager(state.list.total,state.list.page,state.list.pageSize,'clients')}`:`<div class="card">${empty('users',f.q||f.status||f.source||f.managerId?'Ничего не найдено':'Клиенты пока не назначены',full?'Проверьте фильтры. Новые клиенты появляются после регистрации.':'Список заполняется после назначения доступа руководителем.')}</div>`}`;
  }
  function timeline(events){return events.length?`<ol class="crm-timeline">${events.map(event=>`<li><div class="crm-timeline-point" aria-hidden="true"></div><strong>${e(event.label)}</strong><p>${e(event.actorName)} · ${date(event.at)}</p>${event.metadata.fields?.length?`<small>Поля: ${event.metadata.fields.map(f=>e(({name:'имя',phone:'телефон',email:'email',address:'адрес',source:'источник',sourceDetail:'описание источника',status:'статус',managerId:'ответственный',departmentId:'подразделение'})[f]||f)).join(', ')}</small>`:''}</li>`).join('')}</ol>`:'<p class="muted">Событий пока нет.</p>';}
  function detailPage(){
    if(state.error)return `${heading('Карточка клиента','')}<a class="text-link" href="${route()}">К списку клиентов</a>${errorBlock()}`;
    if(!state.detail)return loading();
    const {client:c,notes,events,assignments}=state.detail,full=c.mode==='full';
    return `<div class="breadcrumb"><a class="text-link" href="${route()}">Клиенты</a> / Карточка</div>${heading(e(c.name),full?'История отношений с клиентом в одном месте.':'Доступны только контактные сведения.',c.canEdit?button('crm-edit','Редактировать',''): '')}<div class="crm-detail-layout"><section class="card settings-card"><div class="section-heading"><h2>Контактные данные</h2>${statusTag(c)}</div><dl class="crm-details"><dt>Телефон</dt><dd>${e(c.phone||'Не указан')}</dd><dt>Email</dt><dd>${e(c.email||'Не указан')}</dd>${full?`<dt>Адрес</dt><dd>${e(c.address||'Не указан')}</dd><dt>Источник</dt><dd>${e(state.options.sources[c.source]||c.source)}${c.sourceDetail?'<br><span class="muted">'+e(c.sourceDetail)+'</span>':''}</dd><dt>Ответственный</dt><dd>${e(c.managerName||'Не назначен')}</dd><dt>Подразделение</dt><dd>${e(c.departmentName||'Не задано')}</dd><dt>Регистрация</dt><dd>${date(c.createdAt)}</dd><dt>Изменено</dt><dd>${date(c.updatedAt)}</dd>`:''}</dl>${full?`<div class="crm-access-panel"><h3>Доступ сотрудников</h3><p class="muted">${assignments.length?assignments.map(a=>e(a.name)+' · '+(a.kind==='specialist'?'специалист':'поддержка')).join('<br>'):'Дополнительный доступ не назначен.'}</p><p class="crm-small">Передаются только контакты. Дневник сна не открывается.</p>${c.canAssign?button('crm-assign','Настроить доступ','outline small'):''}</div>`:'<div class="notice">Внутренние комментарии, история продаж и записи сна не передаются вместе с контактом.</div>'}</section>${full?`<div class="crm-detail-main"><section class="card settings-card"><h2>Заказы</h2>${(state.detail.orders||[]).map(o=>`<p><a class="text-link" href="#/${getRole()}/orders?order=${o.id}">${e(o.id)}</a> · ${new Intl.NumberFormat('ru-RU').format(o.total_kopecks/100)} ₽ · ${e(o.fulfillment_status)} · ${e(o.promo_code||'Без промокода')}<br>${o.items.map(i=>e(i.title_snapshot)+' × '+i.quantity).join(', ')}<br>${date(o.created_at)}</p>`).join('')||'<p>Заказов пока нет.</p>'}</section><section class="card settings-card"><h2>Внутренние комментарии</h2><p class="muted">Видны только сотрудникам с доступом к полной CRM-карточке.</p>${c.canEdit?'<form data-crm-form="note" class="auth-form"><label>Новый комментарий<textarea name="body" rows="3" maxlength="4000" placeholder="Следующий шаг или важная договорённость" required></textarea></label><p class="form-error" role="alert"></p><button class="button" type="submit">Добавить комментарий</button></form>':''}<div class="crm-notes">${notes.map(n=>`<article class="crm-note"><p>${e(n.body)}</p><small>${e(n.authorName)} · ${date(n.createdAt)}</small></article>`).join('')||'<p class="muted">Комментариев пока нет.</p>'}</div></section><section class="card settings-card"><h2>История событий</h2>${timeline(events)}${events.length<state.detail.eventsTotal?button('crm-more-events','Показать ещё','outline small'):''}</section></div>`:''}</div>`;
  }
  function journalPage(){const j=state.journal;return `${heading('Журнал действий','Изменения учётных записей и CRM в пределах ваших полномочий.',button('crm-reload','Обновить','outline'))}${state.error?errorBlock():!j?loading():`<section class="card settings-card">${timeline(j.events)}</section>${pager(j.total,j.page,j.pageSize,'journal')}`}`;}
  function profilePage(){
    if(state.error)return errorBlock();if(!state.profile)return loading();
    const p=state.profile,u=getUser();
    return `${heading('Мой профиль','Сведения хранятся в общей базе приложения.',button('crm-profile-edit','Редактировать профиль','outline'))}<div class="grid grid-2 profile-layout"><section class="card settings-card profile-account-card"><div class="profile-block"><span class="avatar">${icon('user')}</span><div><h2>${e(p.name)}</h2>${getRole()!=='client'?`<p class="muted">${e(u.roleLabel)}</p>`:''}</div></div><dl class="crm-details profile-contact-details"><dt>Телефон</dt><dd>${e(p.phone||'Не указан')}</dd><dt>Email</dt><dd>${e(p.email||'Не указан')}</dd>${p.address!==null?`<dt>Адрес</dt><dd>${e(p.address||'Не указан')}</dd>`:''}</dl><div class="profile-account-actions">${button('password-dialog','Сменить пароль','outline')}${button('auth-logout','Выйти','outline')}</div></section><section class="card settings-card"><h2>Ваше пространство</h2>${getRole()==='client'?`<div class="profile-loyalty"><span class="eyebrow">Возвращаем заботу бонусами</span><h3>${Number(p.loyalty?.balance||0).toLocaleString('ru-RU')} бонусов</h3><p>${p.loyalty?.earnPercent??10}% за покупки · 1 бонус = 1 ₽</p><p>Оплачивайте бонусами до 100% заказа, включая доставку. Начисление — после оплаты, на сумму, оплаченную деньгами. При возврате баланс пересчитывается.</p><a class="text-link" href="#/client/loyalty">История бонусов →</a></div><div class="profile-space-links">${[['orders','bag','Мои заказы'],['learning','book','Моё обучение'],['access','book','Мои покупки'],['loyalty','heart','Бонусы'],['reviews','chat','Мои отзывы'],['returns','bag','Возвраты'],['messages','chat','Сообщения менеджеру'],['payments','bag','История платежей'],['notifications','bell','Уведомления']].map(([route,i,title])=>`<a href="#/client/${route}"><span class="profile-link-icon">${icon(i)}</span><span>${title}</span></a>`).join('')}</div>`:''}<p>Имя и контакты синхронизируются с общей базой. Внутренние комментарии сотрудников не входят в личный профиль.</p><div class="notice">Дневник сна останется личным разделом. Изменение профиля не даёт сотрудникам доступа к его записям.</div></section></div>`;
  }
  function renderPage(page){return page==='clients'?clientsPage():page==='journal'?journalPage():page==='profile'?profilePage():null;}
  function editDialog(){
    const c=state.detail.client,o=state.options;
    const managerOptions=[...o.managers];if(c.managerId&&!managerOptions.some(p=>p.id===c.managerId))managerOptions.push({id:c.managerId,name:c.managerName+' (неактивен или вне списка)'});
    showDialog('Редактировать карточку',`<form data-crm-form="edit" data-client-id="${e(c.id)}" class="auth-form"><input type="hidden" name="version" value="${c.version}"><label>Имя<input name="name" minlength="2" maxlength="100" value="${e(c.name)}" required></label><label>Телефон<input name="phone" type="tel" value="${e(c.phone||'')}"></label><label>Email<input name="email" type="email" value="${e(c.email||'')}"></label><label>Адрес<textarea name="address" rows="2" maxlength="500">${e(c.address)}</textarea></label><label>Источник<select name="source" aria-label="Источник">${options(o.sources,c.source)}</select></label><label>Описание источника<input name="sourceDetail" maxlength="500" value="${e(c.sourceDetail)}"></label><label>Статус<select name="status" aria-label="Статус">${options(o.statuses,c.status)}</select></label><p class="crm-small">Архивирование карточки не блокирует вход клиента.</p>${c.canAssign?`<label>Ответственный<select name="managerId" aria-label="Ответственный"><option value="">Не назначен</option>${peopleOptions(managerOptions,c.managerId)}</select></label><label>Подразделение<select name="departmentId" aria-label="Подразделение"><option value="">Не задано</option>${o.departments.map(d=>`<option value="${e(d.id)}" ${c.departmentId===d.id?'selected':''}>${e(d.name)}</option>`).join('')}</select></label>`:''}<p class="form-error" role="alert"></p><button class="button" type="submit">Сохранить изменения</button></form>`);
  }
  function assignDialog(){
    const d=state.detail,o=state.options;
    showDialog('Доступ к контактным данным',`<form data-crm-form="assignments" data-client-id="${e(d.client.id)}" class="auth-form"><input type="hidden" name="version" value="${d.client.version}"><p>Выбранные сотрудники увидят контакты. Внутренние комментарии и дневник сна останутся закрыты.</p>${[['specialistIds','specialist','Специалисты',o.specialists],['supportIds','support','Поддержка',o.support]].map(([key,kind,label,people])=>`<fieldset><legend>${label}</legend>${people.length?people.map(p=>`<label class="check-label"><input type="checkbox" name="${key}" value="${e(p.id)}" ${d.assignments.some(a=>a.staffId===p.id&&a.kind===kind)?'checked':''}><span>${e(p.name)}</span></label>`).join(''):'<p class="muted">Нет доступных сотрудников.</p>'}</fieldset>`).join('')}<p class="form-error" role="alert"></p><button type="submit" class="button">Сохранить доступ</button></form>`);
  }
  function editProfile(){const p=state.profile;showDialog('Редактировать профиль',`<form data-crm-form="profile" class="auth-form"><input type="hidden" name="version" value="${p.version}"><label>Имя<input name="name" value="${e(p.name)}" minlength="2" maxlength="100" required></label><label>Телефон<input name="phone" type="tel" value="${e(p.phone||'')}"></label><label>Email<input name="email" type="email" value="${e(p.email||'')}"></label>${p.address!==null?`<label>Адрес<textarea name="address" rows="2" maxlength="500">${e(p.address||'')}</textarea></label>`:''}<label>Текущий пароль при изменении контактов<input type="password" name="currentPassword" autocomplete="current-password" maxlength="128"></label><p class="crm-small">Имя и адрес можно изменить без повторного ввода пароля. Телефон и email также используются для входа.</p><p class="form-error" role="alert"></p><button type="submit" class="button">Сохранить профиль</button></form>`);}
  document.addEventListener('click',async event=>{
    const target=event.target.closest('[data-action]');if(!target)return;
    const action=target.dataset.action;
    if(action==='crm-open'&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();location.hash=route(target.dataset.clientId);}
    if(action==='crm-reload')load();
    if(action==='crm-clear'){state.filters=fresh().filters;load('clients');}
    if(action==='crm-page'){const value=Number(target.dataset.page);if(target.dataset.kind==='journal'){state.journalPage=value;load('journal');}else{state.filters.page=value;load('clients');}}
    if(action==='crm-edit'&&state.detail?.client.canEdit)editDialog();
    if(action==='crm-assign'&&state.detail?.client.canAssign)assignDialog();
    if(action==='crm-profile-edit'&&state.profile)editProfile();
    if(action==='crm-more-events'){
      target.disabled=true;const id=state.clientId,userId=getUser()?.id;
      try{const result=await api('/api/clients/'+encodeURIComponent(id)+'/events?page='+(state.detail.eventPage+1));if(state.clientId===id&&getUser()?.id===userId){state.detail.events.push(...result.events);state.detail.eventPage=result.page;state.detail.eventsTotal=result.total;render();}}
      catch(error){showDialog('Не удалось загрузить историю',`<p>${e(error.message)}</p>`);target.disabled=false;}
    }
  });
  document.addEventListener('submit',async event=>{
    const form=event.target.closest('[data-crm-form]');if(!form)return;event.preventDefault();
    if(form.dataset.busy)return;const type=form.dataset.crmForm,data=Object.fromEntries(new FormData(form)),submit=form.querySelector('[type=submit]'),err=form.querySelector('.form-error');
    if(type==='filters'){state.filters={...fresh().filters,...data,page:1};await load('clients');return;}
    form.dataset.busy='true';form.setAttribute('aria-busy','true');submit.disabled=true;if(err)err.textContent='';
    try{
      if(type==='edit'){data.version=Number(data.version);await api('/api/clients/'+encodeURIComponent(form.dataset.clientId),data,'PATCH');closeDialog();await load('clients');}
      if(type==='note'){await api('/api/clients/'+encodeURIComponent(state.clientId)+'/notes',data);await load('clients');}
      if(type==='assignments'){const fields=new FormData(form);await api('/api/clients/'+encodeURIComponent(form.dataset.clientId)+'/assignments',{version:Number(data.version),specialistIds:fields.getAll('specialistIds'),supportIds:fields.getAll('supportIds')},'PUT');closeDialog();await load('clients');}
      if(type==='profile'){data.version=Number(data.version);if(!data.currentPassword)delete data.currentPassword;const result=await api('/api/me/profile',data,'PATCH');adoptUser(result);state.profile=result.profile;closeDialog();render();}
    }catch(error){if(err)err.textContent=error.message;if(error.status===401)await onUnauthorized();}
    finally{delete form.dataset.busy;form.removeAttribute('aria-busy');submit.disabled=false;}
  });
  document.addEventListener('change',event=>{
    if(event.target.name==='managerId'&&event.target.closest('[data-crm-form="edit"]')){
      const manager=state.options?.managers.find(p=>p.id===event.target.value),department=event.target.form.elements.departmentId;
      if(manager?.departmentId&&department)department.value=manager.departmentId;
    }
  });
  return {prepare,load,reset,renderPage};
}
