import {seedPassword} from './seed-passwords.mjs';
import path from 'node:path';
import {dataDir} from '../src/server/runtime.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { migrate } from './migrate.mjs';
import { hashPassword } from '../src/server/security.mjs';
import { ensureRoles } from '../src/server/identity.mjs';
import { ensureCrmSearch, normalizeSearch } from '../src/server/crm.mjs';

if(process.env.NODE_ENV==='production')throw new Error('Demo fixtures are forbidden in production.');
const root=dataDir();mkdirSync(root,{recursive:true});
const db=new DatabaseSync(path.join(root,'krinzh.sqlite'));
try{
  migrate(db);ensureRoles(db);
  if(!db.prepare(`SELECT id FROM users WHERE id='demo-admin' AND is_demo=1`).get())throw new Error('Run npm run demo:seed first.');
  const rows=[
    {key:'1',name:'Демо: клиент программы',source:'vk',status:'new',department:'demo-dept-1',manager:'demo-sales',specialist:'demo-specialist',support:null},
    {key:'2',name:'Демо: клиент магазина',source:'site',status:'active',department:'demo-dept-2',manager:null,specialist:null,support:'demo-support'},
    {key:'3',name:'Демо: клиент без ответственного',source:'referral',status:'new',department:null,manager:null,specialist:null,support:null},
  ];
  for(const row of rows){
    const userId='demo-crm-user-'+row.key,clientId='demo-crm-client-'+row.key;
    if(db.prepare('SELECT id FROM users WHERE id=? OR email=?').get(userId,'crm'+row.key+'@krinzh.invalid'))continue;
    const hash=await hashPassword(seedPassword('crm'+row.key+'@krinzh.invalid')),at=Date.now();
    db.exec('BEGIN IMMEDIATE');
    try{
      db.prepare('INSERT INTO users(id,display_name,search_name,email,phone,created_at,is_demo) VALUES(?,?,?,?,?,?,1)').run(userId,row.name,normalizeSearch(row.name),'crm'+row.key+'@krinzh.invalid','+7000000010'+row.key,at);
      db.prepare('INSERT INTO auth_credentials(user_id,password_hash,changed_at) VALUES(?,?,?)').run(userId,hash,at);
      db.prepare('INSERT INTO user_roles VALUES(?,?)').run(userId,'client');
      db.prepare('INSERT INTO clients(id,user_id,source,status,created_at,department_id,manager_id,source_detail) VALUES(?,?,?,?,?,?,?,?)').run(clientId,userId,row.source,row.status,at,row.department,row.manager,'Демонстрационный пример источника');
      for(const kind of ['specialist','support'])if(row[kind])db.prepare('INSERT INTO client_assignments VALUES(?,?,?,?,?,NULL)').run(clientId,row[kind],kind,'demo-admin',at);
      db.prepare('INSERT INTO audit_events(id,actor_id,client_id,action,entity_type,entity_id,occurred_at) VALUES(?,?,?,?,?,?,?)').run('demo-crm-event-'+row.key,'demo-admin',clientId,'demo_client_added','client',clientId,at);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  ensureCrmSearch(db);
  console.log('Demo CRM fixtures ready. Existing cards, comments and assignments were not overwritten.');
}finally{db.close();}
