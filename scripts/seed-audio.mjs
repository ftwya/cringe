import path from 'node:path';
import {dataDir} from '../src/server/runtime.mjs';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {migrate} from './migrate.mjs';
import {normalizeSearch} from '../src/server/crm.mjs';
if(process.env.NODE_ENV==='production')throw new Error('Local audio example only.');
const db=new DatabaseSync(path.join(dataDir(),'krinzh.sqlite'));migrate(db);
const names=['Медитации перед сном','Гипнозы','Расслабление','Дыхательные практики','Звуки природы','Музыка для отдыха'];
db.exec('BEGIN IMMEDIATE');try{
 names.forEach((name,i)=>db.prepare('INSERT OR IGNORE INTO product_categories VALUES(?,?,1)').run('audio-cat-'+i,name));
 if(!db.prepare("SELECT 1 FROM products WHERE id='audio-introduction'").get()){
  const id='audio-introduction',seconds=12,rate=16000,samples=seconds*rate,bytes=Buffer.alloc(44+samples*2);bytes.write('RIFF',0);bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++){const t=i/rate,envelope=Math.min(1,t/2,(seconds-t)/2);bytes.writeInt16LE(Math.round((Math.sin(t*2*Math.PI*220)+.3*Math.sin(t*2*Math.PI*330))*1200*envelope),44+i*2);}
  const details={art:'audio',author:'Звуковой образец Кринж & co',duration:'12 секунд',format:'WAV',audioType:'Звуковой образец',audioFile:`/api/audio/${id}/stream/full`};
  db.prepare('INSERT INTO products(id,kind,title,description,price_kopecks,status,details_json,category_id,created_at,updated_at,search_title) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,'audio','Знакомство с плеером','Короткий звуковой образец для знакомства с управлением плеером. Не является медитацией или авторской практикой.',0,'published',JSON.stringify(details),'audio-cat-5',Date.now(),Date.now(),normalizeSearch('Знакомство с плеером'));
  db.prepare('INSERT INTO product_variants(id,product_id,sku) VALUES(?,?,?)').run('variant-'+id,id,'AUDIO-INTRODUCTION');
  db.prepare('INSERT INTO audio_assets VALUES(?,?,?,?)').run(id,'full','audio/wav',bytes);
 }
 db.exec('COMMIT');
}catch(e){db.exec('ROLLBACK');throw e;}finally{db.close();}
console.log('Audio categories and original 12-second sound example ready. Existing recordings unchanged.');
