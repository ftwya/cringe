import path from 'node:path';
import {dataDir} from '../src/server/runtime.mjs';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {migrate} from './migrate.mjs';
if(process.env.NODE_ENV==='production')throw new Error('Local course structure only.');
const db=new DatabaseSync(path.join(dataDir(),'krinzh.sqlite'));migrate(db);
db.exec('BEGIN IMMEDIATE');try{
 const p=db.prepare("SELECT id FROM products WHERE id='course' AND kind='course'").get();if(!p)throw new Error('First run seed-catalog.mjs.');
 db.prepare("UPDATE products SET price_kopecks=1400000,title='Здоровый сон',version=version+1 WHERE id='course' AND (price_kopecks<>1400000 OR title<>'Здоровый сон')").run();
 db.prepare("INSERT OR IGNORE INTO courses(product_id,access_days) VALUES('course',NULL)").run();
 const count=db.prepare("SELECT count(*) n FROM course_modules WHERE course_id='course'").get().n;
 if(count===0)for(let i=1;i<=8;i++)db.prepare('INSERT INTO course_modules VALUES(?,?,?,?)').run('healthy-sleep-module-'+i,'course','Модуль '+i,i-1);
 const first=db.prepare("SELECT id FROM course_modules WHERE course_id='course' ORDER BY position,id LIMIT 1").get();
 if(first&&!db.prepare('SELECT 1 FROM course_lessons WHERE module_id=?').get(first.id))db.prepare('INSERT INTO course_lessons(id,module_id,title,position,published,preview,body) VALUES(?,?,?,0,1,1,?)').run('healthy-sleep-intro',first.id,'Как проходить обучение','Выберите урок в списке модулей. После просмотра или чтения нажмите «Урок завершён». Прогресс и результаты заданий сохраняются в вашем профиле. К обучению можно вернуться позже с того же места.');
 // Remove an old QA-only label from the seeded demo account, preserving all other users.
 db.prepare("UPDATE users SET display_name='Клиент',search_name='клиент' WHERE email='client@krinzh.invalid' AND is_demo=1 AND display_name='Демо: клиент — проверка CRM'").run();
 db.exec('COMMIT');
}catch(e){db.exec('ROLLBACK');throw e;}finally{db.close();}
console.log('Healthy sleep: 14,000 RUB, 8 modules, unlimited access. Add author lessons in the course builder.');
