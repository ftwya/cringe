import {dataDir} from '../src/server/runtime.mjs';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,copyFileSync,rmSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import path from 'node:path';

const root=dataDir();
export function verifyRestore(filename){
  // Restore into a new isolated file, never over the working database.
  const directory=path.join(root,'restore-check');mkdirSync(directory,{recursive:true});
  const restored=path.join(directory,randomUUID()+'.sqlite');copyFileSync(filename,restored);
  let db;
  try{
    db=new DatabaseSync(restored);db.exec('PRAGMA foreign_keys=ON');
    const integrity=db.prepare('PRAGMA integrity_check').all();
    if(integrity.length!==1||integrity[0].integrity_check!=='ok')throw Error('Backup integrity check failed');
    if(db.prepare('PRAGMA foreign_key_check').all().length)throw Error('Backup has broken references');
    const tables=['schema_migrations','users','clients','orders','payments','entitlements','appointments','sleep_entries'];
    return Object.fromEntries(tables.map(table=>[table,db.prepare(`SELECT count(*) n FROM ${table}`).get().n]));
  }finally{db?.close();rmSync(restored,{force:true});}
}
export function backup(source=path.join(root,'krinzh.sqlite')){
  if(!existsSync(source))throw Error('Working database not found');
  const directory=path.join(root,'backups');mkdirSync(directory,{recursive:true});
  const filename=path.join(directory,new Date().toISOString().replaceAll(':','-')+'-'+randomUUID()+'.sqlite');
  const db=new DatabaseSync(source,{readOnly:true});
  try{db.exec('PRAGMA busy_timeout=10000');db.prepare('VACUUM INTO ?').run(filename);}finally{db.close();}
  const counts=verifyRestore(filename);return {filename,restoredAndVerified:true,counts};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv[2]==='--verify'){
    if(!process.argv[3])throw Error('Specify a backup filename');
    console.log(JSON.stringify({restoredAndVerified:true,counts:verifyRestore(path.resolve(process.argv[3]))},null,2));
  }else console.log(JSON.stringify(backup(),null,2));
}
