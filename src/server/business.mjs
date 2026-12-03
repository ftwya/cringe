import {randomUUID} from 'node:crypto';
import {HttpError} from './security.mjs';
export function business({db,now=Date.now}){
 const has=(u,p)=>!!u?.permissions?.includes(p);
 const client=id=>db.prepare('SELECT c.*,u.display_name,u.phone,u.email FROM clients c JOIN users u ON u.id=c.user_id WHERE c.id=?').get(typeof id==='string'?id:'');
 const own=u=>{if(!u)throw new HttpError(401,'Войдите.');const c=db.prepare('SELECT * FROM clients WHERE user_id=?').get(u.id);if(!c)throw new HttpError(403,'Нужен клиентский аккаунт.');return c;};
 const scope=(u,id,write=false)=>{const c=client(id);return !!u&&!!c&&(has(u,'crm.all')||!write&&has(u,'crm.read.all')||has(u,'crm.department')&&!!u.department_id&&c.department_id===u.department_id||has(u,'crm.assigned')&&c.manager_id===u.id);};
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}};
 const audit=(u,action,type,id,clientId=null,metadata={})=>db.prepare('INSERT INTO audit_events(id,actor_id,client_id,action,entity_type,entity_id,occurred_at,metadata_json) VALUES(?,?,?,?,?,?,?,?)').run(randomUUID(),u?.id||null,clientId,action,type,id,now(),JSON.stringify(metadata));
 const text=(v,max=4000)=>{if(typeof v!=='string'||v.length>max)throw new HttpError(400,'Проверьте текстовые поля.');return v.trim();};
 const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>{if(!Number.isSafeInteger(v)||v<min||v>max)throw new HttpError(400,'Проверьте числовое значение.');return v;};
 return {db,now,has,client,own,scope,tx,audit,text,int};
}
