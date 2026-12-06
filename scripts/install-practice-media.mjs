import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
// Import private media into the existing SQLite BLOB storage. Files never enter dist or Git.
export function installPracticeMedia(db,directory){
 for(const id of ['practice-first','practice-release','practice-sleep','practice-evening']){
  const file=path.join(directory,id+'.wav');
  if(!existsSync(file)||db.prepare("SELECT 1 FROM audio_assets WHERE product_id=? AND slot='full'").get(id))continue;
  const p=db.prepare('SELECT * FROM products WHERE id=?').get(id);if(!p)continue;
  const bytes=readFileSync(file);if(bytes.length>12*1024*1024||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw Error('Invalid practice WAV: '+id);
  let pos=12,seconds=0,rate=0;while(pos+8<=bytes.length){const tag=bytes.toString('ascii',pos,pos+4),size=bytes.readUInt32LE(pos+4);if(tag==='fmt ')rate=bytes.readUInt32LE(pos+16);if(tag==='data'){seconds=size/rate;break;}pos+=8+size+(size%2);}
  if(!Number.isFinite(seconds)||seconds<60||seconds>600)throw Error('Invalid practice duration: '+id);
  const details={...JSON.parse(p.details_json),author:'Кринж & co · синтезированная русская речь',audioType:'Медитация',duration:Math.floor(seconds/60)+' мин '+Math.round(seconds%60)+' с',format:'WAV',audioFile:'/api/audio/'+id+'/stream/full'};
  db.exec('BEGIN IMMEDIATE');try{
   db.prepare("INSERT INTO audio_assets VALUES(?,'full','audio/wav',?)").run(id,bytes);
   db.prepare("UPDATE products SET details_json=?,status=CASE WHEN version=1 AND status='draft' THEN 'published' ELSE status END,version=version+1,updated_at=? WHERE id=?").run(JSON.stringify(details),Date.now(),id);
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
}
