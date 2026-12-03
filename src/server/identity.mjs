import {createReportsApi} from './reports.mjs';
import {createNotificationApi} from './notifications.mjs';
import {createContentApi} from './content.mjs';
import {createCareApi} from './care.mjs';
import {createSalesApi} from './sales.mjs';
import {createProgramsApi} from './programs.mjs';
import {createAppointmentApi} from './appointments.mjs';
import {createSleepApi} from './sleep.mjs';
import {createAudioApi} from './audio.mjs';
import {createCourseApi} from './courses.mjs';
import { createCommerceApi } from './commerce.mjs';
import { createCatalogApi } from './catalog.mjs';
import { randomInt, randomUUID, createHmac } from 'node:crypto';
import { digest, token, equal, hashPassword, verifyPassword, dummyHash, identifier, fields, name, passwordPolicy, HttpError } from './security.mjs';
import { describeUser, employeeRoles, roleDefinitions } from './permissions.mjs';
import { createCrmApi, normalizeSearch } from './crm.mjs';

export function ensureRoles(db){
  for(const [id,role] of Object.entries(roleDefinitions))db.prepare('INSERT OR IGNORE INTO roles(id,name) VALUES (?,?)').run(id,role.name);
}
export function createIdentityApi({db,allowedOrigins,demoMode=false,secureCookies=false,allowDemoCodes=demoMode,presentation=false,now=Date.now,loginLimit=5}){
  ensureRoles(db);
  const reports=createReportsApi({db,now});
  const notifications=createNotificationApi({db,now});
  const content=createContentApi({db,now});
  const care=createCareApi({db,now});
  const sales=createSalesApi({db,now});
  const programs=createProgramsApi({db,now});
  const appointments=createAppointmentApi({db,now});
  const sleep=createSleepApi({db,now});
  const audio=createAudioApi({db,now});
  const courses=createCourseApi({db,now});
  const crm=createCrmApi({db,now});
  const catalog=createCatalogApi({db,now});
  const commerce=createCommerceApi({db,now,demoMode,secureCookies,programs});
  // Never store the low-entropy demo OTP verifier without a server-side secret.
  // Local demo codes intentionally expire on server restart; sessions remain durable.
  const otpSecret=token();
  const codeDigest=value=>createHmac('sha256',otpSecret).update(value).digest('hex');
  const idle=30*60_000, lifetime=8*60*60_000;
  const json=(res,status,data)=>{if(status<400){try{sales.process();notifications.process();}catch(e){console.error('Automation processing failed:',e.message);}}res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
  function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
  function audit(actor,action,entityId,metadata={},clientId=null){
    db.prepare('INSERT INTO audit_events(id,actor_id,client_id,action,entity_type,entity_id,occurred_at,metadata_json) VALUES(?,?,?,?,?,?,?,?)')
      .run(randomUUID(),actor,clientId,action,'identity',entityId,now(),JSON.stringify(metadata));
  }
  function limit(scope,key,max,window=15*60_000){
    const hash=digest(`${scope}:${key}`), at=now();
    const row=db.prepare('SELECT * FROM auth_rate_limits WHERE key_hash=?').get(hash);
    if(row&&row.expires_at>at&&row.attempts>=max)throw new HttpError(429,'Слишком много попыток. Попробуйте через 15 минут.');
    db.prepare(`INSERT INTO auth_rate_limits VALUES(?,1,?) ON CONFLICT(key_hash) DO UPDATE SET
      attempts=CASE WHEN expires_at<=? THEN 1 ELSE attempts+1 END,
      expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END`).run(hash,at+window,at,at);
  }
  function session(req,touch=true){
    const raw=String(req.headers.cookie||'').split(';').map(c=>c.trim()).find(c=>c.startsWith('krinzh_session='))?.slice(15);
    if(!raw||!/^[A-Za-z0-9_-]{43}$/.test(raw))return null;
    const row=db.prepare('SELECT * FROM auth_sessions WHERE token_hash=?').get(digest(raw));
    if(!row)return null;
    const user=row.user_id?describeUser(db,row.user_id):null;
    if(row.expires_at<=now()||row.last_seen_at+idle<=now()||(row.user_id&&(!user||user.status!=='active'))){
      db.prepare('DELETE FROM auth_sessions WHERE token_hash=?').run(row.token_hash);return null;
    }
    if(touch)db.prepare('UPDATE auth_sessions SET last_seen_at=? WHERE token_hash=?').run(now(),row.token_hash);
    return {...row,user};
  }
  function newSession(req,res,userId=null){
    if(userId)commerce.merge(userId,req);
    const old=session(req);if(old)db.prepare('DELETE FROM auth_sessions WHERE token_hash=?').run(old.token_hash);
    const raw=token(),at=now(),csrf=token();
    db.prepare('INSERT INTO auth_sessions VALUES(?,?,?,?,?,?)').run(digest(raw),userId,csrf,at,at,at+lifetime);
    res.setHeader('Set-Cookie',`krinzh_session=${raw}; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800${secureCookies?'; Secure':''}`);
    return {user:userId?describeUser(db,userId):null,csrf,demoMode,presentation};
  }
  function authenticated(current){if(!current?.user)throw new HttpError(401,'Войдите в систему.');return current.user;}
  function canReadStaff(user){return user.permissions.includes('staff.read')||user.permissions.includes('staff.read.department');}
  function staffScope(user,target){return user.permissions.includes('staff.read')||(user.department_id&&target.department_id===user.department_id);}
  function manage(current){const user=authenticated(current);if(!user.permissions.includes('staff.manage'))throw new HttpError(403,'Недостаточно прав для управления сотрудниками.');return user;}
  function findAccount(value){const id=identifier(value);return db.prepare(`SELECT u.*,c.password_hash,c.version FROM users u JOIN auth_credentials c ON c.user_id=u.id WHERE u.${id.field}=?`).get(id.value);}
  async function body(req){
    if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))throw new HttpError(415,'Ожидается JSON.');
    let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>((req.url.startsWith('/api/courses')||req.url.startsWith('/api/audio/')||req.url.startsWith('/api/appointments/specialists/')||req.url.startsWith('/api/sales/import')||req.url.startsWith('/api/care')||req.url.startsWith('/api/content')||req.url.startsWith('/api/notices'))?18_000_000:req.url.startsWith('/api/catalog/')?2_000_000:16_384))throw new HttpError(413,'Запрос слишком большой.');}
    try{return JSON.parse(text);}catch{throw new HttpError(400,'Некорректный JSON.');}
  }
  function fresh(req){const current=session(req);if(!current)throw new HttpError(401,'Сеанс завершён. Обновите страницу.');return current;}
  function credentialInput(data){
    const displayName=name(data.name);passwordPolicy(data.password);
    const phone=data.phone?identifier(data.phone):null,email=data.email?identifier(data.email):null;
    if(phone&&phone.field!=='phone'||email&&email.field!=='email'||(!phone&&!email))throw new HttpError(400,'Укажите корректные контакты.');
    return {displayName,phone:phone?.value||null,email:email?.value||null};
  }
  function createAccount(data,input,hash,roles,departmentId=null){
    const id=randomUUID(),at=now();
    db.prepare('INSERT INTO users(id,display_name,search_name,phone,email,created_at,department_id,is_demo) VALUES(?,?,?,?,?,?,?,?)')
      .run(id,input.displayName,normalizeSearch(input.displayName),input.phone,input.email,at,departmentId,demoMode?1:0);
    db.prepare('INSERT INTO auth_credentials(user_id,password_hash,changed_at) VALUES(?,?,?)').run(id,hash,at);
    for(const role of roles)db.prepare('INSERT INTO user_roles VALUES(?,?)').run(id,role);
    return id;
  }
  return async function handle(req,res,url){
    if(!url.pathname.startsWith('/api/'))return false;
    try{
      const requestOrigin=`${secureCookies?'https':'http'}://${req.headers.host}`;
      if(!allowedOrigins.includes(requestOrigin))throw new HttpError(403,'Адрес сервера не разрешён.');
      const ip=req.socket?.remoteAddress||'local';
      if(req.method==='GET'&&url.pathname==='/api/session'){
        const current=session(req,false);
        if(!current){limit('anonymous',ip,120);json(res,200,newSession(req,res));}
        else json(res,200,{user:current.user,csrf:current.csrf_token,demoMode,presentation});
        return true;
      }
      if(req.method==='GET'&&url.pathname.startsWith('/api/catalog/')){const result=catalog({url,method:req.method,user:session(req,false)?.user});json(res,result.status,result.body);return true;}
      const mutating=!['GET','HEAD'].includes(req.method);
      if(mutating&&(!allowedOrigins.includes(req.headers.origin)||req.headers.origin!==requestOrigin||req.headers['sec-fetch-site']==='cross-site'))
        throw new HttpError(403,'Запрос из другого источника запрещён.');
      const data=mutating?await body(req):null;
      const current=fresh(req);
      if(mutating&&!equal(req.headers['x-csrf-token']||'',current.csrf_token))throw new HttpError(403,'Проверка безопасности не пройдена. Обновите страницу.');
      if(mutating)limit('mutations',ip,120);
      const reportResponse=reports({req,url,data,current});
      if(reportResponse){if(reportResponse.binary){res.writeHead(reportResponse.status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...reportResponse.headers});res.end(reportResponse.binary);return true;}json(res,reportResponse.status,reportResponse.body);return true;}
      const noticeResponse=notifications.handle({req,url,data,current});
      if(noticeResponse){json(res,noticeResponse.status,noticeResponse.body);return true;}
      const contentResponse=content.handle({req,url,data,current});
      if(contentResponse){if(contentResponse.binary||contentResponse.headers){res.writeHead(contentResponse.status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...contentResponse.headers});res.end(contentResponse.binary);return true;}json(res,contentResponse.status,contentResponse.body);return true;}
      const careResponse=care.handle({req,url,data,current});
      if(careResponse){if(careResponse.binary){res.writeHead(careResponse.status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...careResponse.headers});res.end(careResponse.binary);return true;}json(res,careResponse.status,careResponse.body);return true;}
      const salesResponse=sales.handle({req,url,data,current});
      if(salesResponse){if(salesResponse.binary){res.writeHead(salesResponse.status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...salesResponse.headers});res.end(salesResponse.binary);return true;}json(res,salesResponse.status,salesResponse.body);return true;}
      const programResponse=programs.handle({req,url,data,current});
      if(programResponse){json(res,programResponse.status,programResponse.body);return true;}
      const appointmentResponse=appointments({req,url,data,current});
      if(appointmentResponse){json(res,appointmentResponse.status,appointmentResponse.body);return true;}
      const sleepResponse=sleep({req,url,data,current});
      if(sleepResponse){json(res,sleepResponse.status,sleepResponse.body);return true;}
      const audioResponse=audio({req,url,data,current});
      if(audioResponse){if(audioResponse.binary||audioResponse.headers){res.writeHead(audioResponse.status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...audioResponse.headers});res.end(audioResponse.binary);return true;}json(res,audioResponse.status,audioResponse.body);return true;}
      const courseResponse=courses({req,url,data,current});
      if(courseResponse){if(courseResponse.binary||courseResponse.headers){res.writeHead(courseResponse.status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...courseResponse.headers});res.end(courseResponse.binary);return true;}json(res,courseResponse.status,courseResponse.body);return true;}
      const commerceResponse=commerce.handle({req,res,url,data,current});
      if(commerceResponse){json(res,commerceResponse.status,commerceResponse.body);return true;}
      const catalogResponse=catalog({url,method:req.method,data,user:current.user});
      if(catalogResponse){json(res,catalogResponse.status,catalogResponse.body);return true;}
      const crmResponse=await crm({req,url,data,current,reauthenticate:()=>authenticated(fresh(req))});
      if(crmResponse){json(res,crmResponse.status,crmResponse.body);return true;}

      if(presentation&&req.method!=='GET'&&['/api/auth/register','/api/auth/challenge','/api/auth/verify','/api/auth/password'].includes(url.pathname))throw new HttpError(403,'Для презентации используйте выданный аккаунт и пароль.');
      if(req.method==='POST'&&url.pathname==='/api/auth/register'){
        fields(data,['name','phone','email','password','consent','demoAcknowledged','utm']);
        if(data.consent!==true||demoMode&&data.demoAcknowledged!==true)throw new HttpError(400,'Подтвердите согласие и использование тестовых данных.');
        const input=credentialInput(data);limit('register',ip,10);
        const hash=await hashPassword(data.password);
        const id=transaction(()=>{
          fresh(req);
          const userId=createAccount(data,input,hash,['client']);
          const clientId=randomUUID();
          db.prepare('INSERT INTO clients(id,user_id,created_at) VALUES(?,?,?)').run(clientId,userId,now());
          db.prepare('INSERT INTO user_consents(id,user_id,kind,document_version,granted_at) VALUES(?,?,?,?,?)').run(randomUUID(),userId,'personal_data','prototype-v1',now());
          if(data.utm){fields(data.utm,['utm_source','utm_medium','utm_campaign','utm_content','utm_term']);for(const value of Object.values(data.utm))if(typeof value!=='string'||value.length>300)throw new HttpError(400,'Некорректные UTM-метки.');db.prepare('UPDATE clients SET utm_json=? WHERE id=?').run(JSON.stringify(data.utm),clientId);}
          audit(userId,'registered',userId,{},clientId);return userId;
        });
        json(res,201,newSession(req,res,id));return true;
      }
      if(req.method==='POST'&&url.pathname==='/api/auth/login'){
        fields(data,['identifier','password','staff']);
        const key=identifier(data.identifier).value;
        if(typeof data.password!=='string'||Buffer.byteLength(data.password)>1024)throw new HttpError(400,'Проверьте пароль.');
        limit('login',key,loginLimit);limit('login-ip',ip,60);
        const account=findAccount(key);
        const valid=await verifyPassword(data.password,account?.password_hash||dummyHash);
        const updated=account?findAccount(key):null;
        fresh(req);
        if(!valid||!updated||updated.status!=='active'||account.version!==updated.version||data.staff===true&&!describeUser(db,updated.id).roles.some(r=>employeeRoles.includes(r))){
          audit(null,'login_failed',digest(key));throw new HttpError(401,'Неверные данные для входа или доступ отключён.');
        }
        audit(updated.id,'login',updated.id);
        json(res,200,newSession(req,res,updated.id));return true;
      }
      if(req.method==='POST'&&url.pathname==='/api/auth/logout'){
        fields(data,[]);if(current.user)audit(current.user.id,'logout',current.user.id);
        json(res,200,newSession(req,res));return true;
      }
      if(req.method==='POST'&&url.pathname==='/api/auth/challenge'){
        fields(data,['identifier','purpose']);
        if(!['login','reset'].includes(data.purpose))throw new HttpError(400,'Недопустимый сценарий.');
        const key=identifier(data.identifier).value;limit('challenge',key,5);limit('challenge-ip',ip,30);
        const account=findAccount(key),enabled=allowDemoCodes&&demoMode&&account?.is_demo===1&&account.status==='active';
        const id=randomUUID(),code=String(randomInt(100000,1000000));
        db.prepare('DELETE FROM auth_challenges WHERE session_hash=? AND purpose=?').run(current.token_hash,data.purpose);
        if(enabled)db.prepare('DELETE FROM auth_challenges WHERE user_id=? AND purpose=?').run(account.id,data.purpose);
        db.prepare('INSERT INTO auth_challenges(id,user_id,session_hash,purpose,code_hash,created_at,expires_at) VALUES(?,?,?,?,?,?,?)')
          .run(id,enabled?account.id:null,current.token_hash,data.purpose,codeDigest(`${id}:${code}`),now(),now()+10*60_000);
        json(res,200,{challengeId:id,expiresIn:600,deliveryMode:enabled?'demo':'unavailable',...(enabled?{demoCode:code}:{}),message:'Код доступен только тестовым учётным записям. Реальный SMS-провайдер не подключён.'});return true;
      }
      if(req.method==='POST'&&url.pathname==='/api/auth/verify'){
        fields(data,['challengeId','code','newPassword']);
        if(typeof data.challengeId!=='string'||typeof data.code!=='string'||!/^\d{6}$/.test(data.code))throw new HttpError(400,'Введите шестизначный код.');
        const challenge=db.prepare('SELECT * FROM auth_challenges WHERE id=? AND session_hash=?').get(data.challengeId,current.token_hash);
        if(!challenge||challenge.consumed_at||challenge.expires_at<=now()||challenge.attempts>=5)throw new HttpError(400,'Код недействителен или истёк. Запросите новый.');
        db.prepare('UPDATE auth_challenges SET attempts=attempts+1 WHERE id=?').run(challenge.id);
        const user=challenge.user_id?describeUser(db,challenge.user_id):null;
        if(!allowDemoCodes||!demoMode||!user?.is_demo||user.status!=='active'||!equal(codeDigest(`${challenge.id}:${data.code}`),challenge.code_hash))throw new HttpError(400,'Неверный код.');
        const hash=challenge.purpose==='reset'?await hashPassword(data.newPassword):null;
        transaction(()=>{
          fresh(req);
          const liveUser=describeUser(db,user.id);
          if(!liveUser?.is_demo||liveUser.status!=='active')throw new HttpError(400,'Код недействителен.');
          const used=db.prepare('UPDATE auth_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL AND expires_at>?').run(now(),challenge.id,now());
          if(!used.changes)throw new HttpError(400,'Код уже использован или истёк.');
          if(hash){
            db.prepare('UPDATE auth_credentials SET password_hash=?,version=version+1,changed_at=? WHERE user_id=?').run(hash,now(),user.id);
            db.prepare('DELETE FROM auth_sessions WHERE user_id=?').run(user.id);
            db.prepare('DELETE FROM auth_challenges WHERE user_id=?').run(user.id);
          }
          audit(user.id,hash?'password_reset':'code_login',user.id);
        });
        json(res,200,{...newSession(req,res,hash?null:user.id),reset:!!hash});return true;
      }
      if(req.method==='POST'&&url.pathname==='/api/auth/password'){
        fields(data,['currentPassword','newPassword']);const user=authenticated(current);
        passwordPolicy(data.newPassword);
        const credentials=db.prepare('SELECT * FROM auth_credentials WHERE user_id=?').get(user.id);
        limit('password-change',user.id,5);
        if(typeof data.currentPassword!=='string'||Buffer.byteLength(data.currentPassword)>1024||!await verifyPassword(data.currentPassword,credentials.password_hash))throw new HttpError(400,'Текущий пароль неверен.');
        const hash=await hashPassword(data.newPassword);
        transaction(()=>{
          authenticated(fresh(req));
          const changed=db.prepare('UPDATE auth_credentials SET password_hash=?,version=version+1,changed_at=? WHERE user_id=? AND version=?').run(hash,now(),user.id,credentials.version);
          if(!changed.changes)throw new HttpError(409,'Пароль уже изменён. Повторите вход.');
          db.prepare('DELETE FROM auth_sessions WHERE user_id=?').run(user.id);
          db.prepare('DELETE FROM auth_challenges WHERE user_id=?').run(user.id);
          audit(user.id,'password_changed',user.id);
        });
        json(res,200,newSession(req,res,user.id));return true;
      }
      if(req.method==='GET'&&url.pathname==='/api/me'){
        json(res,200,{user:authenticated(current)});return true;
      }
      if(req.method==='GET'&&url.pathname.startsWith('/api/profiles/')){
        const user=authenticated(current),id=url.pathname.slice('/api/profiles/'.length);
        if(id!==user.id)throw new HttpError(404,'Профиль не найден.');
        json(res,200,{user});return true;
      }
      if(req.method==='GET'&&url.pathname==='/api/staff'){
        const user=authenticated(current);if(!canReadStaff(user))throw new HttpError(403,'Недостаточно прав.');
        const staff=db.prepare(`SELECT DISTINCT u.id FROM users u JOIN user_roles r ON r.user_id=u.id WHERE r.role_id<>'client' ORDER BY u.created_at,u.id`).all()
          .map(r=>describeUser(db,r.id)).filter(target=>staffScope(user,target));
        json(res,200,{staff,roles:employeeRoles.map(id=>({id,name:roleDefinitions[id].name})),departments:db.prepare('SELECT * FROM departments ORDER BY name').all(),canManage:user.permissions.includes('staff.manage')});return true;
      }
      if(req.method==='POST'&&url.pathname==='/api/staff'){
        manage(current);fields(data,['name','phone','email','password','roles','departmentId']);
        const input=credentialInput(data);
        if(!Array.isArray(data.roles)||!data.roles.length||new Set(data.roles).size!==data.roles.length||data.roles.some(r=>!employeeRoles.includes(r)))throw new HttpError(400,'Выберите допустимые роли сотрудника.');
        if(data.departmentId&&!db.prepare('SELECT id FROM departments WHERE id=?').get(data.departmentId))throw new HttpError(400,'Подразделение не найдено.');
        const hash=await hashPassword(data.password);
        const id=transaction(()=>{const actor=manage(fresh(req));const id=createAccount(data,input,hash,data.roles,data.departmentId||null);audit(actor.id,'staff_created',id,{roles:data.roles});return id;});
        json(res,201,{user:describeUser(db,id)});return true;
      }
      if(req.method==='PATCH'&&url.pathname.startsWith('/api/staff/')){
        const actor=manage(current),id=url.pathname.slice('/api/staff/'.length);
        fields(data,['name','roles','departmentId','status','revokeSessions']);
        const target=describeUser(db,id);
        if(!target||!target.roles.some(r=>employeeRoles.includes(r)))throw new HttpError(404,'Сотрудник не найден.');
        if(data.roles!==undefined&&(!Array.isArray(data.roles)||!data.roles.length||new Set(data.roles).size!==data.roles.length||data.roles.some(r=>!employeeRoles.includes(r))))throw new HttpError(400,'Недопустимые роли.');
        if(data.status!==undefined&&!['active','blocked'].includes(data.status))throw new HttpError(400,'Недопустимый статус.');
        if(data.revokeSessions!==undefined&&typeof data.revokeSessions!=='boolean')throw new HttpError(400,'Недопустимый параметр.');
        if(data.departmentId&&!db.prepare('SELECT id FROM departments WHERE id=?').get(data.departmentId))throw new HttpError(400,'Подразделение не найдено.');
        const nextRoles=data.roles||target.roles,nextStatus=data.status||target.status;
        transaction(()=>{
          if(target.status==='active'&&target.roles.includes('admin')&&(!nextRoles.includes('admin')||nextStatus!=='active')){
            const count=db.prepare(`SELECT count(*) AS n FROM user_roles r JOIN users u ON u.id=r.user_id WHERE r.role_id='admin' AND u.status='active'`).get().n;
            if(count<=1)throw new HttpError(409,'Нельзя отключить или понизить последнего главного администратора.');
          }
          const displayName=data.name===undefined?target.display_name:name(data.name);
          db.prepare('UPDATE users SET display_name=?,search_name=?,profile_version=profile_version+1,status=?,department_id=? WHERE id=?').run(displayName,normalizeSearch(displayName),nextStatus,data.departmentId===undefined?target.department_id:data.departmentId||null,id);
          if(data.roles){db.prepare('DELETE FROM user_roles WHERE user_id=?').run(id);for(const r of data.roles)db.prepare('INSERT INTO user_roles VALUES(?,?)').run(id,r);}
          if(data.roles||data.status||data.departmentId!==undefined||data.revokeSessions)db.prepare('DELETE FROM auth_sessions WHERE user_id=?').run(id);
          if(data.status||data.roles)db.prepare('DELETE FROM auth_challenges WHERE user_id=?').run(id);
          audit(actor.id,'staff_updated',id,{roles:nextRoles,status:nextStatus,sessionsRevoked:!!(data.roles||data.status||data.departmentId!==undefined||data.revokeSessions)});
        });
        json(res,200,{user:describeUser(db,id)});return true;
      }
      authenticated(current);throw new HttpError(404,'API не найден.');
    }catch(error){
      if(error instanceof HttpError)json(res,error.status,{error:error.message});
      else if(String(error.code||'').startsWith('ERR_SQLITE')&&/UNIQUE/.test(error.message))json(res,409,{error:url.pathname.startsWith('/api/sleep')?'На эту дату уже есть запись. Откройте её или проверьте удалённые записи.':'Такая учётная запись уже существует.'});
      else json(res,500,{error:'Не удалось выполнить действие. Повторите попытку.'});
    }
    return true;
  };
}
