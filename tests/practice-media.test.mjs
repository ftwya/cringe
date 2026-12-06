import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {migrate} from '../scripts/migrate.mjs';import {installPracticeMedia} from '../scripts/install-practice-media.mjs';import {createAudioApi} from '../src/server/audio.mjs';import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
test('private practice import is idempotent; full free audio streams and paid audio is protected',t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'krinzh-practice-'));const db=new DatabaseSync(':memory:');t.after(()=>{db.close();assert.equal(path.dirname(path.resolve(dir)),path.resolve(tmpdir()));rmSync(dir,{recursive:true,force:true});});migrate(db);
 const wav=Buffer.alloc(44+16000*2*65);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 for(const id of ['practice-first','practice-release','practice-sleep','practice-evening'])writeFileSync(path.join(dir,id+'.wav'),wav);
 installPracticeMedia(db,dir);installPracticeMedia(db,dir);assert.equal(db.prepare('SELECT count(*) n FROM audio_assets').get().n,4);
 const api=createAudioApi({db});const get=p=>api({req:{method:'GET',headers:{}},url:new URL(p,'http://localhost'),current:{user:null}});
 assert.equal(get('/api/audio/practice-first/stream/full').status,200);assert.throws(()=>get('/api/audio/practice-release/stream/full'),e=>e.status===401);
 const items=get('/api/audio').body.items;assert.equal(items.filter(p=>p.price_kopecks===10000).length,3);assert.equal(items.filter(p=>p.canPlay).length,1);assert.ok(items.every(p=>p.hasFull));
 assert.equal(db.prepare("SELECT count(*) n FROM locations WHERE kind='venue' AND status='published'").get().n,3);
});
