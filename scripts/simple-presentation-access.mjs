import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {dataDir} from '../src/server/runtime.mjs';
const root=dataDir(),marker=path.join(root,'simple-access-v1.json'),file=path.join(root,'krinzh.sqlite');
if(process.env.APP_MODE==='presentation'&&existsSync(file)&&!existsSync(marker)){
 const db=new DatabaseSync(file);db.exec('PRAGMA busy_timeout=10000');
 try{db.exec('BEGIN IMMEDIATE');
 for(const role of ['client','specialist','admin']){
 const u=db.prepare('SELECT id FROM users WHERE email=? AND is_demo=1').get(role+'@krinzh.invalid');
 if(!u)throw Error('Synthetic account missing');
 db.prepare('UPDATE auth_credentials SET password_hash=?,version=version+1,changed_at=? WHERE user_id=?').run("pbkdf2-sha256$600000$9e97373d681cb846285cd886f06b7bab$8efb60166372edf9961da92f8fb785595424d3e3152618c6032078c424ed5253",Date.now(),u.id);
 db.prepare('DELETE FROM auth_sessions WHERE user_id=?').run(u.id);
 db.prepare('DELETE FROM auth_challenges WHERE user_id=?').run(u.id);
 }
 db.exec('COMMIT');const accountsFile=path.join(root,'accounts.private.json');if(existsSync(accountsFile)){const accounts=JSON.parse(readFileSync(accountsFile,'utf8'));for(const role of ['client','specialist','admin'])delete accounts[role+'@krinzh.invalid'];writeFileSync(accountsFile,JSON.stringify(accounts,null,2),{mode:0o600});}writeFileSync(marker,JSON.stringify({appliedAt:Date.now()}));
 }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}finally{db.close();}
}
