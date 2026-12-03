import path from 'node:path';
import {dataDir} from '../src/server/runtime.mjs';
import {DatabaseSync} from 'node:sqlite';import {fileURLToPath} from 'node:url';import {migrate} from './migrate.mjs';
if(process.env.NODE_ENV==='production')throw new Error('Demo settings only.');
const db=new DatabaseSync(path.join(dataDir(),'krinzh.sqlite'));migrate(db);
for(const row of [['courier','Демо: курьер',35000],['pickup','Демо: самовывоз',0],['point','Демо: пункт выдачи',20000]])db.prepare('INSERT OR IGNORE INTO delivery_methods VALUES(?,?,?,1)').run(...row);
db.prepare("INSERT OR IGNORE INTO promo_codes(code,kind,amount,starts_at,ends_at,max_uses,minimum_kopecks,active) VALUES('SLEEP10','percent',10,0,?,100,0,1)").run(Date.now()+365*86400000);
db.close();console.log('Demo tariffs and SLEEP10 ready; existing settings unchanged.');
