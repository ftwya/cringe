import { randomUUID } from 'node:crypto';
import { HttpError, fields, name, identifier, verifyPassword } from './security.mjs';
import { describeUser } from './permissions.mjs';

export const clientSources={app:'Приложение',site:'Сайт',vk:'ВКонтакте',whatsapp:'WhatsApp',referral:'Рекомендации',offline:'Офлайн-точка',advertising:'Реклама',other:'Другое'};
export const clientStatuses={new:'Новый',active:'Активный',archived:'В архиве'};
const eventLabels={deal_updated:'Сделка обновлена',task_created:'Создана задача',task_updated:'Задача обновлена',crm_interaction_created:'Зафиксирован контакт',client_imported:'Карточка импортирована',clients_linked:'Карточки CRM объединены',client_bulk_updated:'Массовое изменение карточки',client_fields_updated:'Дополнительные поля обновлены',program_request_created:'Новая заявка на программу',program_request_updated:'Заявка на программу обновлена',appointment_requested:'Создана запись на консультацию',appointment_confirmed:'Запись подтверждена',appointment_rescheduled:'Запись перенесена',appointment_cancelled:'Запись отменена',appointment_completed:'Встреча проведена',appointment_no_show:'Отмечена неявка',order_payment_succeeded:'Демооплата подтверждена',order_payment_failed:'Ошибка демооплаты',order_payment_cancelled:'Демооплата отменена',order_payment_refunded:'Демонстрационный возврат',order_packing:'Заказ передан на комплектацию',order_completed:'Заказ завершён',order_awaiting_payment:'Создан заказ, ожидает оплаты',order_cancelled:'Заказ отменён',registered:'Клиент зарегистрировался',client_updated:'Карточка обновлена',client_note_added:'Добавлен внутренний комментарий',client_assignments_updated:'Обновлён доступ сотрудников',profile_updated:'Профиль обновлён владельцем',demo_client_added:'Добавлен демонстрационный клиент',login:'Вход в систему',logout:'Выход из системы',login_failed:'Неудачная попытка входа',password_reset:'Восстановлен пароль',password_changed:'Изменён пароль',code_login:'Вход по тестовому коду',staff_created:'Добавлен сотрудник',staff_updated:'Обновлён доступ сотрудника'};
const clientActions=['deal_updated','task_created','task_updated','crm_interaction_created','client_imported','clients_linked','client_bulk_updated','client_fields_updated','program_request_created','program_request_updated','appointment_requested','appointment_confirmed','appointment_rescheduled','appointment_cancelled','appointment_completed','appointment_no_show','order_payment_succeeded','order_payment_failed','order_payment_cancelled','order_payment_refunded','order_packing','order_completed','order_awaiting_payment','order_cancelled','registered','client_updated','client_note_added','client_assignments_updated','profile_updated','demo_client_added'];
const has=(user,p)=>user.permissions.includes(p);
const any=(user,ps)=>ps.some(p=>has(user,p));
const text=(value,max=500)=>{if(typeof value!=='string'||value.length>max)throw new HttpError(400,`Текст должен содержать не более ${max} символов.`);return value.trim();};
const version=value=>{if(!Number.isSafeInteger(value)||value<1)throw new HttpError(400,'Не указана версия записи.');return value;};
const pageNumber=(value,fallback,max)=>{if(value===null)return fallback;if(!/^\d+$/.test(value)||Number(value)<1||Number(value)>max)throw new HttpError(400,'Некорректная страница или размер списка.');return Number(value);};
const like=value=>`%${value.replace(/[!%_]/g,'!$&')}%`;
export const normalizeSearch=value=>value.normalize('NFKC').toLocaleLowerCase('ru').replaceAll('ё','е').replace(/\s+/g,' ').trim();
export function ensureCrmSearch(db){
  for(const user of db.prepare('SELECT id,display_name,search_name FROM users').all()){
    const search=normalizeSearch(user.display_name);if(search!==user.search_name)db.prepare('UPDATE users SET search_name=? WHERE id=?').run(search,user.id);
  }
}

export function createCrmApi({db,now=Date.now}){
  ensureCrmSearch(db);
  const rowSql=`SELECT c.*,u.display_name,u.phone,u.email,u.profile_version,u.is_demo,
    m.display_name AS manager_name,d.name AS department_name
    FROM clients c JOIN users u ON u.id=c.user_id LEFT JOIN users m ON m.id=c.manager_id LEFT JOIN departments d ON d.id=c.department_id`;
  function tx(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
  function audit(actor,action,clientId,metadata={},entityId=clientId){
    db.prepare('INSERT INTO audit_events(id,actor_id,client_id,action,entity_type,entity_id,occurred_at,metadata_json) VALUES(?,?,?,?,?,?,?,?)')
      .run(randomUUID(),actor,clientId,action,clientId?'client':'identity',entityId,now(),JSON.stringify(metadata));
  }
  function fullRead(user,c){return any(user,['crm.all','crm.read.all'])||has(user,'crm.department')&&!!user.department_id&&user.department_id===c.department_id||has(user,'crm.assigned')&&c.manager_id===user.id;}
  function fullWrite(user,c){return has(user,'crm.all')||has(user,'crm.department')&&!!user.department_id&&user.department_id===c.department_id||has(user,'crm.assigned')&&c.manager_id===user.id;}
  function canAssign(user,c){return has(user,'crm.all')||has(user,'crm.department')&&!!user.department_id&&user.department_id===c.department_id;}
  function limited(user,c){
    const kinds=[];if(has(user,'clients.assigned'))kinds.push('specialist');if(has(user,'clients.read.assigned'))kinds.push('support');
    return kinds.some(kind=>!!db.prepare('SELECT 1 FROM client_assignments WHERE client_id=? AND staff_id=? AND kind=? AND revoked_at IS NULL').get(c.id,user.id,kind));
  }
  function accessSql(user){
    if(any(user,['crm.all','crm.read.all']))return {sql:'1=1',params:[]};
    const conditions=[],params=[];
    if(has(user,'crm.department')&&user.department_id){conditions.push('c.department_id=?');params.push(user.department_id);}
    if(has(user,'crm.assigned')){conditions.push('c.manager_id=?');params.push(user.id);}
    for(const [permission,kind] of [['clients.assigned','specialist'],['clients.read.assigned','support']]){
      if(has(user,permission)){conditions.push(`EXISTS(SELECT 1 FROM client_assignments a WHERE a.client_id=c.id AND a.staff_id=? AND a.kind=? AND a.revoked_at IS NULL)`);params.push(user.id,kind);}
    }
    if(!conditions.length)throw new HttpError(403,'Клиентская база недоступна для вашей роли.');
    return {sql:conditions.map(s=>`(${s})`).join(' OR '),params};
  }
  function find(id,user,write=false,full=false){
    const c=db.prepare(rowSql+' WHERE c.id=?').get(id);
    if(!c||!fullRead(user,c)&&!limited(user,c))throw new HttpError(404,'Карточка не найдена или недоступна.');
    if(write&&!fullWrite(user,c)||full&&!fullRead(user,c))throw new HttpError(403,'Недостаточно прав для этого действия.');
    return c;
  }
  function dto(c,user){
    const base={id:c.id,name:c.display_name,phone:c.phone,email:c.email};
    if(!fullRead(user,c))return {...base,mode:'limited',canEdit:false,canAssign:false};
    return {...base,mode:'full',userId:c.user_id,address:c.address,source:c.source,sourceDetail:c.source_detail,status:c.status,
      managerId:c.manager_id,managerName:c.manager_name,departmentId:c.department_id,departmentName:c.department_name,
      version:c.version,createdAt:c.created_at,updatedAt:c.updated_at??c.created_at,isDemo:!!c.is_demo,canEdit:fullWrite(user,c),canAssign:canAssign(user,c)};
  }
  function eventDto(row){
    const raw=JSON.parse(row.metadata_json),safe={};
    for(const k of ['fields','fromStatus','toStatus','fromSource','toSource','roles','status','sessionsRevoked','specialists','support'])if(Object.hasOwn(raw,k))safe[k]=raw[k];
    return {id:row.id,action:row.action,label:eventLabels[row.action]||'Изменение данных',at:row.occurred_at,actorName:row.actor_name||'Система',actorId:row.actor_id,clientId:row.client_id,metadata:safe};
  }
  function options(user){
    accessSql(user);
    const full=any(user,['crm.all','crm.read.all','crm.department','crm.assigned']);
    const assign=any(user,['crm.all','crm.department']);
    let rows=full?db.prepare(`SELECT DISTINCT u.id,u.display_name,u.department_id,r.role_id FROM users u JOIN user_roles r ON r.user_id=u.id WHERE u.status='active' AND r.role_id IN ('admin','sales','department_head','specialist','support')`).all():[];
    if(!any(user,['crm.all','crm.read.all']))rows=rows.filter(u=>u.department_id===user.department_id||u.id===user.id);
    const unique=list=>[...new Map(list.map(r=>[r.id,{id:r.id,name:r.display_name,departmentId:r.department_id}])).values()];
    return {sources:clientSources,statuses:clientStatuses,canAssign:assign,
      departments:full?(any(user,['crm.all','crm.read.all'])?db.prepare('SELECT * FROM departments ORDER BY name').all():db.prepare('SELECT * FROM departments WHERE id=?').all(user.department_id)):[],
      managers:unique(rows.filter(r=>['admin','sales','department_head'].includes(r.role_id))),
      specialists:assign?unique(rows.filter(r=>r.role_id==='specialist')):[],support:assign?unique(rows.filter(r=>r.role_id==='support')):[]};
  }
  function contacts(data,current){
    const contact={name:data.name===undefined?current.display_name:name(data.name),phone:current.phone,email:current.email};
    for(const key of ['phone','email'])if(data[key]!==undefined){
      if(data[key]===null||data[key]===''){contact[key]=null;continue;}
      const parsed=identifier(data[key]);if(parsed.field!==key)throw new HttpError(400,'Проверьте телефон и email.');contact[key]=parsed.value;
    }
    if(!contact.phone&&!contact.email)throw new HttpError(400,'Оставьте хотя бы один контакт.');
    return contact;
  }
  return async function crm({req,url,data,current,reauthenticate}){
    const path=url.pathname,method=req.method;
    if(!(path==='/api/clients'||path.startsWith('/api/clients/')||path==='/api/crm/options'||path==='/api/me/profile'||path==='/api/journal'))return null;
    const user=current.user;if(!user)throw new HttpError(401,'Войдите в систему.');
    if(path==='/api/me/profile'){
      const account=db.prepare('SELECT * FROM users WHERE id=?').get(user.id),client=db.prepare('SELECT * FROM clients WHERE user_id=?').get(user.id);
      const loyalty=client?{balance:db.prepare('SELECT coalesce(sum(points),0) n FROM loyalty_ledger WHERE client_id=?').get(client.id).n,earnPercent:db.prepare('SELECT earn_percent FROM loyalty_settings WHERE id=1').get().earn_percent}:null;
      if(method==='GET')return {status:200,body:{profile:{name:account.display_name,phone:account.phone,email:account.email,address:client?.address??null,loyalty,version:account.profile_version}}};
      if(method==='PATCH'){
        fields(data,['name','phone','email','address','version','currentPassword']);version(data.version);
        if(data.version!==account.profile_version)throw new HttpError(409,'Профиль изменён в другой сессии. Обновите данные.');
        const next=contacts(data,account),address=data.address===undefined?client?.address:text(data.address);
        if(data.address!==undefined&&!client)throw new HttpError(400,'Адрес доступен только профилю клиента.');
        const contactChanged=next.phone!==account.phone||next.email!==account.email;
        if(contactChanged){
          const credential=db.prepare('SELECT password_hash FROM auth_credentials WHERE user_id=?').get(user.id);
          if(!credential||typeof data.currentPassword!=='string'||Buffer.byteLength(data.currentPassword)>1024||!await verifyPassword(data.currentPassword,credential.password_hash))throw new HttpError(400,'Для изменения контактов подтвердите текущий пароль.');
        }
        tx(()=>{
          const fresh=reauthenticate();if(fresh.id!==user.id)throw new HttpError(401,'Сеанс изменён.');
          const changed=db.prepare('UPDATE users SET display_name=?,search_name=?,phone=?,email=?,profile_version=profile_version+1 WHERE id=? AND profile_version=?').run(next.name,normalizeSearch(next.name),next.phone,next.email,user.id,data.version);
          if(!changed.changes)throw new HttpError(409,'Профиль изменён в другой сессии. Обновите данные.');
          const changes=['name','phone','email'].filter(k=>next[k]!==({name:account.display_name,phone:account.phone,email:account.email})[k]);
          if(client){
            db.prepare('UPDATE clients SET address=?,version=version+1,updated_at=? WHERE id=?').run(address,now(),client.id);
            if(address!==client.address)changes.push('address');audit(user.id,'profile_updated',client.id,{fields:changes});
          }else audit(user.id,'profile_updated',null,{fields:changes},user.id);
        });
        return {status:200,body:{user:describeUser(db,user.id),profile:{...next,address:address??null,loyalty,version:data.version+1}}};
      }
      throw new HttpError(405,'Метод не поддерживается.');
    }
    if(path==='/api/crm/options'&&method==='GET')return {status:200,body:options(user)};
    if(path==='/api/journal'&&method==='GET'){
      const all=has(user,'audit.all'),department=has(user,'audit.department')&&user.department_id;
      if(!all&&!department)throw new HttpError(403,'Журнал недоступен.');
      const page=pageNumber(url.searchParams.get('page'),1,1_000_000),size=pageNumber(url.searchParams.get('pageSize'),20,50);
      const where=all?`a.action IN (${Object.keys(eventLabels).map(()=>'?').join(',')})`:`a.action IN (${clientActions.map(()=>'?').join(',')}) AND c.department_id=?`;
      const params=all?Object.keys(eventLabels):[...clientActions,user.department_id];
      const from=' FROM audit_events a LEFT JOIN users actor ON actor.id=a.actor_id LEFT JOIN clients c ON c.id=a.client_id';
      const total=db.prepare('SELECT count(*) AS n'+from+' WHERE '+where).get(...params).n;
      const events=db.prepare('SELECT a.*,actor.display_name AS actor_name'+from+' WHERE '+where+' ORDER BY a.occurred_at DESC,a.rowid DESC LIMIT ? OFFSET ?').all(...params,size,(page-1)*size).map(eventDto);
      return {status:200,body:{events,total,page,pageSize:size}};
    }
    if(path==='/api/clients'&&method==='GET'){
      const scope=accessSql(user),conditions=[`(${scope.sql})`],params=[...scope.params];
      const q=text(url.searchParams.get('q')||'',100);
      if(q){const search=like(normalizeSearch(q)),phoneQuery=/^[\d\s()+-]+$/.test(q)?q.replace(/[^\d]/g,''):q;conditions.push(`(u.search_name LIKE ? ESCAPE '!' OR u.email LIKE ? ESCAPE '!' OR u.phone LIKE ? ESCAPE '!')`);params.push(search,like(q.toLocaleLowerCase('ru')),like(phoneQuery));}
      const privateFilters=['status','source','managerId'].some(k=>url.searchParams.get(k));
      if(privateFilters){
        if(!any(user,['crm.all','crm.read.all','crm.department','crm.assigned']))throw new HttpError(403,'Коммерческие фильтры недоступны.');
        if(!any(user,['crm.all','crm.read.all'])){
          const parts=[];if(has(user,'crm.department')&&user.department_id){parts.push('c.department_id=?');params.push(user.department_id);}if(has(user,'crm.assigned')){parts.push('c.manager_id=?');params.push(user.id);}
          conditions.push(parts.length?'('+parts.join(' OR ')+')':'0=1');
        }
      }
      for(const [filter,column,allowed] of [['status','status',clientStatuses],['source','source',clientSources]]){
        const value=url.searchParams.get(filter);if(value){if(!Object.hasOwn(allowed,value))throw new HttpError(400,'Недопустимый фильтр.');conditions.push(`c.${column}=?`);params.push(value);}
      }
      const manager=url.searchParams.get('managerId');if(manager){conditions.push(manager==='unassigned'?'c.manager_id IS NULL':'c.manager_id=?');if(manager!=='unassigned')params.push(manager);}
      const page=pageNumber(url.searchParams.get('page'),1,1_000_000),size=pageNumber(url.searchParams.get('pageSize'),20,50);
      const sorts={newest:'c.created_at DESC,c.id',name:'u.display_name COLLATE NOCASE,c.id',updated:'COALESCE(c.updated_at,c.created_at) DESC,c.id'};
      const fullCapability=any(user,['crm.all','crm.read.all','crm.department','crm.assigned']);
      const sort=url.searchParams.get('sort')||(fullCapability?'newest':'name');if(!Object.hasOwn(sorts,sort))throw new HttpError(400,'Недопустимая сортировка.');
      if(!fullCapability&&sort!=='name')throw new HttpError(403,'Сортировка недоступна.');
      const where=conditions.join(' AND '),total=db.prepare('SELECT count(*) AS n FROM clients c JOIN users u ON u.id=c.user_id WHERE '+where).get(...params).n;
      const rows=db.prepare(rowSql+' WHERE '+where+' ORDER BY '+sorts[sort]+' LIMIT ? OFFSET ?').all(...params,size,(page-1)*size);
      return {status:200,body:{clients:rows.map(c=>dto(c,user)),total,page,pageSize:size}};
    }
    const match=path.match(/^\/api\/clients\/([^/]+)(?:\/(notes|events|assignments|orders))?$/);
    if(!match)throw new HttpError(404,'API не найден.');
    const [,id,section]=match,c=find(id,user);
    if(!section&&method==='GET')return {status:200,body:{client:dto(c,user)}};
    if(!section&&method==='PATCH'){
      find(id,user,true,true);fields(data,['name','phone','email','address','source','sourceDetail','status','managerId','departmentId','version']);version(data.version);
      if(c.version!==data.version)throw new HttpError(409,'Карточка уже изменена. Обновите её перед сохранением.');
      if((data.managerId!==undefined||data.departmentId!==undefined)&&!canAssign(user,c))throw new HttpError(403,'Менять ответственного и подразделение может только руководитель.');
      const contact=contacts(data,c),next={address:data.address===undefined?c.address:text(data.address),source:data.source??c.source,sourceDetail:data.sourceDetail===undefined?c.source_detail:text(data.sourceDetail),status:data.status??c.status,managerId:data.managerId===undefined?c.manager_id:data.managerId||null,departmentId:data.departmentId===undefined?c.department_id:data.departmentId||null};
      if(!Object.hasOwn(clientSources,next.source)||!Object.hasOwn(clientStatuses,next.status))throw new HttpError(400,'Проверьте источник и статус.');
      if(next.departmentId&&!db.prepare('SELECT id FROM departments WHERE id=?').get(next.departmentId))throw new HttpError(400,'Подразделение не найдено.');
      if(next.managerId&&(next.managerId!==c.manager_id||next.departmentId!==c.department_id)){
        const manager=db.prepare(`SELECT DISTINCT u.* FROM users u JOIN user_roles r ON r.user_id=u.id WHERE u.id=? AND u.status='active' AND r.role_id IN ('admin','sales','department_head')`).get(next.managerId);
        if(!manager)throw new HttpError(400,'Ответственный должен быть активным менеджером или руководителем.');
        if(manager.department_id){if(data.departmentId===undefined)next.departmentId=manager.department_id;else if(next.departmentId!==manager.department_id)throw new HttpError(400,'Ответственный относится к другому подразделению.');}
      }
      if(!has(user,'crm.all')&&has(user,'crm.department')&&next.departmentId!==user.department_id)throw new HttpError(403,'Нельзя передать карточку в другое подразделение.');
      tx(()=>{
        const changed=db.prepare('UPDATE clients SET address=?,source=?,source_detail=?,status=?,manager_id=?,department_id=?,version=version+1,updated_at=? WHERE id=? AND version=?').run(next.address,next.source,next.sourceDetail,next.status,next.managerId,next.departmentId,now(),id,data.version);
        if(!changed.changes)throw new HttpError(409,'Карточка уже изменена.');
        db.prepare('UPDATE users SET display_name=?,search_name=?,phone=?,email=?,profile_version=profile_version+1 WHERE id=?').run(contact.name,normalizeSearch(contact.name),contact.phone,contact.email,c.user_id);
        if(next.departmentId!==c.department_id){
          db.prepare(`UPDATE client_assignments SET revoked_at=? WHERE client_id=? AND revoked_at IS NULL AND staff_id IN (SELECT id FROM users WHERE department_id IS NOT ?)` ).run(now(),id,next.departmentId);
        }
        const old={name:c.display_name,phone:c.phone,email:c.email,address:c.address,source:c.source,sourceDetail:c.source_detail,status:c.status,managerId:c.manager_id,departmentId:c.department_id};
        audit(user.id,'client_updated',id,{fields:Object.keys(old).filter(k=>({...contact,...next})[k]!==old[k]),fromStatus:c.status,toStatus:next.status,fromSource:c.source,toSource:next.source});
      });
      return {status:200,body:{client:dto(db.prepare(rowSql+' WHERE c.id=?').get(id),user)}};
    }
    if(section==='orders'&&method==='GET'){find(id,user,false,true);const related=[id,...db.prepare('SELECT source_id FROM client_aliases WHERE target_id=?').all(id).map(r=>r.source_id)];return {status:200,body:{orders:db.prepare('SELECT id,created_at,total_kopecks,fulfillment_status,payment_status,promo_code FROM orders WHERE client_id IN ('+related.map(()=>'?').join(',')+') ORDER BY created_at DESC').all(...related).map(o=>({...o,items:db.prepare('SELECT title_snapshot,quantity FROM order_items WHERE order_id=?').all(o.id)}))}};}
    if(section==='notes'){
      find(id,user,method!=='GET',true);
      if(method==='GET'){
        const notes=db.prepare('SELECT n.id,n.body,n.created_at,u.display_name AS author_name FROM client_notes n JOIN users u ON u.id=n.author_id WHERE n.client_id=? ORDER BY n.created_at DESC,n.rowid DESC').all(id);
        return {status:200,body:{notes:notes.map(n=>({id:n.id,body:n.body,createdAt:n.created_at,authorName:n.author_name}))}};
      }
      if(method==='POST'){
        fields(data,['body']);const body=text(data.body,4000);if(!body)throw new HttpError(400,'Комментарий не может быть пустым.');
        tx(()=>{const noteId=randomUUID();db.prepare('INSERT INTO client_notes VALUES(?,?,?,?,?)').run(noteId,id,user.id,body,now());audit(user.id,'client_note_added',id);});
        return {status:201,body:{saved:true}};
      }
    }
    if(section==='events'&&method==='GET'){
      find(id,user,false,true);
      const page=pageNumber(url.searchParams.get('page'),1,1_000_000),size=pageNumber(url.searchParams.get('pageSize'),20,50);
      const where=`(a.client_id=? OR (a.action='registered' AND a.entity_type='identity' AND a.entity_id=?)) AND a.action IN (${clientActions.map(()=>'?').join(',')})`;
      const params=[id,c.user_id,...clientActions];
      const total=db.prepare('SELECT count(*) AS n FROM audit_events a WHERE '+where).get(...params).n;
      const events=db.prepare(`SELECT a.*,actor.display_name AS actor_name FROM audit_events a LEFT JOIN users actor ON actor.id=a.actor_id WHERE ${where} ORDER BY a.occurred_at DESC,a.rowid DESC LIMIT ? OFFSET ?`).all(...params,size,(page-1)*size).map(eventDto);
      return {status:200,body:{events,total,page,pageSize:size}};
    }
    if(section==='assignments'){
      find(id,user,false,true);
      if(method==='GET')return {status:200,body:{assignments:db.prepare(`SELECT a.staff_id AS staffId,a.kind,u.display_name AS name,u.status FROM client_assignments a JOIN users u ON u.id=a.staff_id WHERE a.client_id=? AND a.revoked_at IS NULL`).all(id)}};
      if(method==='PUT'){
        if(!canAssign(user,c))throw new HttpError(403,'Назначение сотрудников недоступно.');
        fields(data,['specialistIds','supportIds','version']);version(data.version);
        if(data.version!==c.version)throw new HttpError(409,'Карточка уже изменена. Обновите её.');
        const selected=[];
        for(const [key,kind] of [['specialistIds','specialist'],['supportIds','support']]){
          if(!Array.isArray(data[key])||data[key].length>20||data[key].some(id=>typeof id!=='string')||new Set(data[key]).size!==data[key].length)throw new HttpError(400,'Проверьте список сотрудников.');
          for(const staffId of data[key]){
            const staff=db.prepare(`SELECT u.* FROM users u JOIN user_roles r ON r.user_id=u.id WHERE u.id=? AND r.role_id=? AND u.status='active'`).get(staffId,kind);
            if(!staff||!has(user,'crm.all')&&staff.department_id!==user.department_id)throw new HttpError(400,'Сотрудник недоступен для назначения.');
            selected.push({staffId,kind});
          }
        }
        tx(()=>{
          const update=db.prepare('UPDATE clients SET version=version+1,updated_at=? WHERE id=? AND version=?').run(now(),id,data.version);if(!update.changes)throw new HttpError(409,'Карточка уже изменена.');
          db.prepare('UPDATE client_assignments SET revoked_at=? WHERE client_id=? AND revoked_at IS NULL').run(now(),id);
          for(const item of selected)db.prepare(`INSERT INTO client_assignments VALUES(?,?,?,?,?,NULL) ON CONFLICT(client_id,staff_id,kind) DO UPDATE SET assigned_by=excluded.assigned_by,granted_at=excluded.granted_at,revoked_at=NULL`).run(id,item.staffId,item.kind,user.id,now());
          audit(user.id,'client_assignments_updated',id,{specialists:data.specialistIds.length,support:data.supportIds.length});
        });
        return {status:200,body:{saved:true,version:data.version+1}};
      }
    }
    throw new HttpError(405,'Метод не поддерживается.');
  };
}
