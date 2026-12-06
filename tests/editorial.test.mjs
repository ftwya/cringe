import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {migrate} from '../scripts/migrate.mjs';import {createContentApi} from '../src/server/content.mjs';import {createAppointmentApi} from '../src/server/appointments.mjs';
test('editorial sources, distinct covers and specialist profile edits respect existing permissions',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);
 const content=createContentApi({db});const get=p=>content.handle({req:{method:'GET'},url:new URL(p,'http://local'),current:{user:null}}).body;
 const articles=get('/api/content/library').materials.filter(m=>m.id.startsWith('sleep-article-'));assert.equal(articles.length,3);assert.equal(new Set(articles.map(m=>m.cover)).size,3);assert.ok(articles.every(m=>m.source_url.startsWith('https:')&&m.author_label&&m.body.length>600));
 const api=createAppointmentApi({db});const call=(path,method,user,data)=>api({req:{method},url:new URL(path,'http://local'),current:{user},data});
 const owner={id:'specialist-irina',permissions:['calendar.own']},stranger={id:'specialist-anna',permissions:['calendar.own']};const profile=call('/api/appointments/specialists','GET',owner).body.specialists.find(s=>s.id===owner.id);
 const body={version:profile.profile_version,specialty:profile.specialty,photo:profile.specialist_photo,bio:'Обновлённое описание',approach:profile.specialist_approach,focus:profile.specialist_focus};
 assert.throws(()=>call('/api/appointments/specialists/'+owner.id+'/profile','PATCH',stranger,body),e=>e.status===403);
 assert.equal(call('/api/appointments/specialists/'+owner.id+'/profile','PATCH',owner,body).status,200);assert.equal(db.prepare('SELECT specialist_bio FROM users WHERE id=?').get(owner.id).specialist_bio,'Обновлённое описание');
 assert.throws(()=>call('/api/appointments/specialists/'+owner.id+'/profile','PATCH',owner,{...body,version:body.version+1,photo:'/arbitrary-file'}),e=>e.status===400);
 const broadcasts=get('/api/content/home').highlights.broadcasts;assert.equal(broadcasts.filter(b=>b.is_mock===1&&b.status==='archived').length,3);assert.equal(new Set(broadcasts.map(b=>b.image)).size,3);const publicPeople=get('/api/content/home').highlights.specialists;assert.ok(publicPeople.every(p=>p.specialist_photo&&!('email' in p)));assert.equal(new Set(publicPeople.map(p=>p.specialist_photo)).size,publicPeople.length);
});
