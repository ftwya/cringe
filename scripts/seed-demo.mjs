import {seedPassword} from './seed-passwords.mjs';
import path from 'node:path';
import {dataDir} from '../src/server/runtime.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { migrate } from './migrate.mjs';
import { hashPassword } from '../src/server/security.mjs';
import { ensureRoles } from '../src/server/identity.mjs';
import { roleDefinitions } from '../src/server/permissions.mjs';

if(process.env.NODE_ENV==='production')throw new Error('Demo accounts are forbidden in production.');
const directory=dataDir();mkdirSync(directory,{recursive:true});
const db=new DatabaseSync(path.join(directory,'krinzh.sqlite'));
try{
  migrate(db);ensureRoles(db);
  db.exec(`INSERT OR IGNORE INTO departments VALUES('demo-dept-1','Демо: основное подразделение'),('demo-dept-2','Демо: второе подразделение')`);
  let index=0;
  for(const [role,definition] of Object.entries(roleDefinitions)){
    index++;const id=`demo-${role}`,email=`${role}@krinzh.invalid`;
    if(db.prepare('SELECT id FROM users WHERE id=? OR email=?').get(id,email))continue;
    const password=await hashPassword(seedPassword(email));
    db.exec('BEGIN IMMEDIATE');
    try{
      db.prepare('INSERT INTO users(id,display_name,phone,email,created_at,department_id,is_demo) VALUES(?,?,?,?,?,?,1)')
        .run(id,`Демо: ${definition.name}`,`+7000000000${index}`,email,Date.now(),role==='warehouse'?'demo-dept-2':'demo-dept-1');
      db.prepare('INSERT INTO auth_credentials(user_id,password_hash,changed_at) VALUES(?,?,?)').run(id,password,Date.now());
      db.prepare('INSERT INTO user_roles VALUES(?,?)').run(id,role);
      if(role==='client')db.prepare('INSERT INTO clients(id,user_id,created_at) VALUES(?,?,?)').run('demo-client-card',id,Date.now());
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  console.log('Demo accounts are ready. See docs/stage-3.md. Existing accounts/passwords were not reset.');
}finally{db.close();}
