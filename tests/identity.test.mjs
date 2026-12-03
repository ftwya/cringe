import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../scripts/migrate.mjs';
import { createIdentityApi } from '../src/server/identity.mjs';
import { hashPassword, verifyPassword } from '../src/server/security.mjs';
import { roleDefinitions } from '../src/server/permissions.mjs';

const password='TestSleep!2026';
const passwordHash=await hashPassword(password);
const origin='http://127.0.0.1:5173';
function fixture(t,options={}){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
  let time=1_000_000;
  const config={db,allowedOrigins:[origin],demoMode:true,now:()=>time,...options};
  let handle=createIdentityApi(config);
  db.exec(`INSERT INTO departments VALUES('a','Тест А'),('b','Тест Б')`);
  for(const role of Object.keys(roleDefinitions)){
    db.prepare('INSERT INTO users(id,display_name,email,created_at,department_id,is_demo) VALUES(?,?,?,?,?,1)').run(role,'Тест '+role,role+'@example.invalid',time,role==='warehouse'?'b':'a');
    db.prepare('INSERT INTO auth_credentials(user_id,password_hash,changed_at) VALUES(?,?,?)').run(role,passwordHash,time);
    db.prepare('INSERT INTO user_roles VALUES(?,?)').run(role,role);
  }
  function browser(){
    let cookie='',csrf='';
    return {
      async request(path,data,method=data?'POST':'GET',headers={}){
        const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);
        req.method=method;req.url=path;req.socket={remoteAddress:'127.0.0.1'};
        req.headers={host:'127.0.0.1:5173',cookie,...(data?{'content-type':'application/json',origin,'x-csrf-token':csrf}:{}),...headers};
        const response={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},writeHead(s,h){this.status=s;for(const[k,v]of Object.entries(h))this.headers[k.toLowerCase()]=v;},end(text){this.body=JSON.parse(text);}};
        await handle(req,response,new URL(path,origin));
        if(response.headers['set-cookie'])cookie=response.headers['set-cookie'].split(';')[0];
        if(response.body.csrf)csrf=response.body.csrf;
        return response;
      },
      async login(role){await this.request('/api/session');return this.request('/api/auth/login',{identifier:role+'@example.invalid',password});},
      get cookie(){return cookie;},get csrf(){return csrf;},
    };
  }
  return {db,browser,advance(ms){time+=ms;},restart(){handle=createIdentityApi(config);}};
}

test('password storage uses salted slow hash and verifies without plaintext',async()=>{
  assert.match(passwordHash,/^pbkdf2-sha256\$600000\$/);
  assert.equal(passwordHash.includes(password),false);
  assert.notEqual(await hashPassword(password),passwordHash);
  assert.equal(await verifyPassword(password,passwordHash),true);
  assert.equal(await verifyPassword('wrong',passwordHash),false);
});
test('anonymous session has HttpOnly SameSite cookie; protected APIs return 401',async t=>{
  const{browser}=fixture(t),b=browser();const r=await b.request('/api/session');
  assert.equal(r.status,200);assert.equal(r.body.user,null);assert.match(r.headers['set-cookie'],/HttpOnly; SameSite=Lax/);
  assert.equal((await b.request('/api/staff')).status,401);
});
test('cross-origin, invalid host, missing CSRF and role injection are rejected',async t=>{
  const{browser}=fixture(t),b=browser();await b.request('/api/session');
  const login={identifier:'client@example.invalid',password};
  assert.equal((await b.request('/api/auth/login',login,'POST',{origin:'http://evil.invalid'})).status,403);
  assert.equal((await b.request('/api/auth/login',login,'POST',{'x-csrf-token':'forged'})).status,403);
  assert.equal((await b.request('/api/session',null,'GET',{host:'evil.invalid'})).status,403);
  assert.equal((await b.request('/api/auth/login',{...login,roles:['admin']})).status,400);
});
test('login rotates session, returns role, and logout invalidates copied cookie',async t=>{
  const{browser}=fixture(t),b=browser(),copied=browser();await b.request('/api/session');const old=b.cookie;
  const r=await b.login('specialist');assert.equal(r.status,200);assert.equal(r.body.user.interface,'specialist');assert.notEqual(b.cookie,old);
  const signed=b.cookie;await b.request('/api/auth/logout',{});
  assert.equal((await copied.request('/api/me',null,'GET',{cookie:signed})).status,401);
});
test('all nine roles are determined by server, never by login request',async t=>{
  const{browser}=fixture(t);
  for(const[role,definition]of Object.entries(roleDefinitions)){
    const b=browser(),r=await b.login(role);assert.equal(r.status,200,role);assert.equal(r.body.user.interface,definition.interface,role);
    assert.deepEqual(r.body.user.roles,[role]);
    assert.equal(r.body.user.permissions.includes('staff.manage'),role==='admin');
    assert.equal(r.body.user.permissions.includes('sleep.own'),role==='client');
  }
});
test('registration creates client and consent atomically and cannot assign admin',async t=>{
  const{browser,db}=fixture(t),b=browser();await b.request('/api/session');
  const data={name:'Тестовая регистрация',phone:'+7 (000) 000-00-20',email:'New@Example.invalid',password,consent:true,demoAcknowledged:true};
  assert.equal((await b.request('/api/auth/register',{...data,roles:['admin']})).status,400);
  assert.equal((await b.request('/api/auth/register',{...data,consent:false})).status,400);
  const r=await b.request('/api/auth/register',data);assert.equal(r.status,201);
  assert.deepEqual(r.body.user.roles,['client']);assert.equal(r.body.user.phone,'+70000000020');assert.equal(r.body.user.email,'new@example.invalid');
  assert.equal(db.prepare('SELECT count(*) AS n FROM clients WHERE user_id=?').get(r.body.user.id).n,1);
  assert.equal(db.prepare('SELECT count(*) AS n FROM user_consents WHERE user_id=?').get(r.body.user.id).n,1);
  const other=browser();await other.request('/api/session');assert.equal((await other.request('/api/auth/register',data)).status,409);
});
test('phone login accepts normalized Russian format and client cannot use staff entry',async t=>{
  const{browser,db}=fixture(t);db.prepare('UPDATE users SET phone=? WHERE id=?').run('+70000000020','client');
  const b=browser();await b.request('/api/session');
  assert.equal((await b.request('/api/auth/login',{identifier:'8 (000) 000-00-20',password,staff:true})).status,401);
  assert.equal((await b.request('/api/auth/login',{identifier:'+7 000 000-00-20',password})).status,200);
});
test('brute force is limited and survives API instance recreation',async t=>{
  const{browser,db,restart}=fixture(t,{loginLimit:2}),b=browser();await b.request('/api/session');
  for(let i=0;i<2;i++)assert.equal((await b.request('/api/auth/login',{identifier:'client@example.invalid',password:'incorrect'})).status,401);
  restart();assert.equal((await b.request('/api/auth/login',{identifier:'client@example.invalid',password})).status,429);
  assert.ok(db.prepare('SELECT count(*) AS n FROM auth_rate_limits').get().n>0);
});
test('non-manager roles cannot list or mutate staff, director is read only',async t=>{
  const{browser}=fixture(t);
  for(const role of ['client','specialist','sales','content','support','warehouse']){
    const b=browser();await b.login(role);assert.equal((await b.request('/api/staff')).status,403,role);
    assert.equal((await b.request('/api/staff/admin',{roles:['sales']},'PATCH')).status,403,role);
  }
  const director=browser();await director.login('director');const r=await director.request('/api/staff');
  assert.equal(r.status,200);assert.equal(r.body.canManage,false);assert.equal(r.body.staff.length,8);
  assert.equal((await director.request('/api/staff/admin',{status:'blocked'},'PATCH')).status,403);
});
test('department head sees only own department and cannot grant rights',async t=>{
  const{browser}=fixture(t),b=browser();await b.login('department_head');const r=await b.request('/api/staff');
  assert.equal(r.status,200);assert.ok(r.body.staff.every(s=>s.department_id==='a'));assert.equal(r.body.staff.some(s=>s.id==='warehouse'),false);
  assert.equal((await b.request('/api/staff/department_head',{roles:['admin']},'PATCH')).status,403);
});
test('admin creates employee and a second login sees persisted assignment',async t=>{
  const{browser}=fixture(t),admin=browser();await admin.login('admin');
  const r=await admin.request('/api/staff',{name:'Демо: новый сотрудник',email:'new-staff@example.invalid',password,roles:['content','support'],departmentId:'b'});
  assert.equal(r.status,201);const user=browser();await user.request('/api/session');
  const login=await user.request('/api/auth/login',{identifier:'new-staff@example.invalid',password,staff:true});
  assert.equal(login.status,200);assert.deepEqual(login.body.user.roles,['content','support']);assert.equal(login.body.user.department_id,'b');
});
test('blocking and revoking sessions invalidate employee immediately',async t=>{
  const{browser}=fixture(t),admin=browser(),employee=browser();await admin.login('admin');await employee.login('sales');
  assert.equal((await admin.request('/api/staff/sales',{revokeSessions:true},'PATCH')).status,200);
  assert.equal((await employee.request('/api/me')).status,401);
  await employee.login('sales');await admin.request('/api/staff/sales',{status:'blocked'},'PATCH');
  assert.equal((await employee.request('/api/me')).status,401);
  assert.equal((await employee.login('sales')).status,401);
  await admin.request('/api/staff/sales',{status:'active'},'PATCH');assert.equal((await employee.login('sales')).status,200);
});
test('role changes revoke sessions and last admin cannot be blocked or demoted',async t=>{
  const{browser}=fixture(t),admin=browser(),employee=browser();await admin.login('admin');await employee.login('sales');
  assert.equal((await admin.request('/api/staff/admin',{status:'blocked'},'PATCH')).status,409);
  assert.equal((await admin.request('/api/staff/admin',{roles:['sales']},'PATCH')).status,409);
  await admin.request('/api/staff/sales',{roles:['warehouse']},'PATCH');assert.equal((await employee.request('/api/me')).status,401);
  const login=await employee.login('sales');assert.deepEqual(login.body.user.roles,['warehouse']);
});
test('foreign profiles return 404, APIs never serialize password/session hashes',async t=>{
  const{browser}=fixture(t),b=browser();await b.login('client');
  assert.equal((await b.request('/api/profiles/admin')).status,404);
  const r=await b.request('/api/profiles/client');assert.equal(r.status,200);
  assert.doesNotMatch(JSON.stringify(r.body),/password_hash|token_hash|pbkdf2/);
});
test('demo code is bound to anonymous session and can be consumed only once',async t=>{
  const{browser}=fixture(t),b=browser(),other=browser();await b.request('/api/session');await other.request('/api/session');
  const c=(await b.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'login'})).body;
  assert.match(c.demoCode,/^\d{6}$/);
  assert.equal((await other.request('/api/auth/verify',{challengeId:c.challengeId,code:c.demoCode})).status,400);
  const r=await b.request('/api/auth/verify',{challengeId:c.challengeId,code:c.demoCode});assert.equal(r.status,200);assert.equal(r.body.user.id,'client');
  assert.equal((await b.request('/api/auth/verify',{challengeId:c.challengeId,code:c.demoCode})).status,400);
});
test('codes expire, limit guesses and never expose codes for non-demo users',async t=>{
  const{browser,advance,db}=fixture(t),b=browser();await b.request('/api/session');
  let c=(await b.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'login'})).body;
  for(let i=0;i<5;i++)assert.equal((await b.request('/api/auth/verify',{challengeId:c.challengeId,code:'000000'})).status,400);
  assert.equal((await b.request('/api/auth/verify',{challengeId:c.challengeId,code:c.demoCode})).status,400);
  c=(await b.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'login'})).body;advance(600_001);
  assert.equal((await b.request('/api/auth/verify',{challengeId:c.challengeId,code:c.demoCode})).status,400);
  db.exec(`UPDATE users SET is_demo=0 WHERE id='client'`);
  const real=await b.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'reset'});
  assert.equal(real.body.demoCode,undefined);assert.equal(real.body.deliveryMode,'unavailable');
});
test('password recovery revokes all signed sessions and invalidates old password',async t=>{
  const{browser}=fixture(t),first=browser(),second=browser(),reset=browser();await first.login('client');await second.login('client');await reset.request('/api/session');
  const c=(await reset.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'reset'})).body;
  const newPassword='Replacement!2026';
  assert.equal((await reset.request('/api/auth/verify',{challengeId:c.challengeId,code:c.demoCode,newPassword})).status,200);
  assert.equal((await first.request('/api/me')).status,401);assert.equal((await second.request('/api/me')).status,401);
  assert.equal((await reset.request('/api/auth/login',{identifier:'client@example.invalid',password})).status,401);
  assert.equal((await reset.request('/api/auth/login',{identifier:'client@example.invalid',password:newPassword})).status,200);
});
test('password change requires current password and rotates own session',async t=>{
  const{browser}=fixture(t),b=browser(),other=browser();await b.login('specialist');await other.login('specialist');const before=b.cookie;
  assert.equal((await b.request('/api/auth/password',{currentPassword:'wrong',newPassword:'Replacement!2026'})).status,400);
  assert.equal((await b.request('/api/auth/password',{currentPassword:password,newPassword:'Replacement!2026'})).status,200);
  assert.notEqual(b.cookie,before);assert.equal((await other.request('/api/me')).status,401);assert.equal((await b.request('/api/me')).status,200);
});
test('idle timeout expires session and identity audit excludes passwords/codes',async t=>{
  const{browser,advance,db}=fixture(t),b=browser();await b.login('client');advance(30*60_000+1);
  assert.equal((await b.request('/api/me')).status,401);
  const audit=JSON.stringify(db.prepare('SELECT * FROM audit_events').all());assert.doesNotMatch(audit,/TestSleep|password_hash|csrf_token|token_hash/);
});
test('session health polling cannot extend idle timeout',async t=>{
  const{browser,advance}=fixture(t),b=browser();await b.login('client');
  advance(20*60_000);assert.equal((await b.request('/api/session')).body.user.id,'client');
  advance(11*60_000);assert.equal((await b.request('/api/session')).body.user,null);
});
test('concurrent duplicate registrations create only one complete client',async t=>{
  const{browser,db}=fixture(t),a=browser(),b=browser();await a.request('/api/session');await b.request('/api/session');
  const data={name:'Демо: параллельная регистрация',phone:'+70000000021',password,consent:true,demoAcknowledged:true};
  const results=await Promise.all([a.request('/api/auth/register',data),b.request('/api/auth/register',data)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
  assert.equal(db.prepare(`SELECT count(*) AS n FROM clients c JOIN users u ON u.id=c.user_id WHERE u.phone='+70000000021'`).get().n,1);
  assert.equal(db.prepare(`SELECT count(*) AS n FROM user_consents c JOIN users u ON u.id=c.user_id WHERE u.phone='+70000000021'`).get().n,1);
});
test('reset invalidates previously issued login codes and new code supersedes old',async t=>{
  const{browser}=fixture(t),login=browser(),reset=browser();await login.request('/api/session');await reset.request('/api/session');
  const old=(await login.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'login'})).body;
  const newer=(await login.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'login'})).body;
  assert.equal((await login.request('/api/auth/verify',{challengeId:old.challengeId,code:old.demoCode})).status,400);
  const recovery=(await reset.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'reset'})).body;
  assert.equal((await reset.request('/api/auth/verify',{challengeId:recovery.challengeId,code:recovery.demoCode,newPassword:'Replacement!2026'})).status,200);
  assert.equal((await login.request('/api/auth/verify',{challengeId:newer.challengeId,code:newer.demoCode})).status,400);
});
test('demo codes cannot survive replacement of the in-memory OTP secret',async t=>{
  const{browser,restart}=fixture(t),b=browser();await b.request('/api/session');
  const code=(await b.request('/api/auth/challenge',{identifier:'client@example.invalid',purpose:'login'})).body;
  restart();assert.equal((await b.request('/api/auth/verify',{challengeId:code.challengeId,code:code.demoCode})).status,400);
});
