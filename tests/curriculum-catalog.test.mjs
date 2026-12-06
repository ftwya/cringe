import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {migrate} from '../scripts/migrate.mjs';
import {createCatalogApi} from '../src/server/catalog.mjs';

test('curriculum installs without replacing edited lessons; supplements have distinct covers and editable retained images',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());migrate(db);db.exec("INSERT INTO users(id,display_name,email,created_at) VALUES('a','Редактор','a@example.invalid',1)");
 const api=createCatalogApi({db}),admin={id:'a',permissions:['catalog.manage']};
 const call=(path,method='GET',data,user=null)=>api({url:new URL(path,'http://localhost'),method,data,user});
 const products=call('/api/catalog/products?kind=supplement').body.products;
 assert.equal(products.length,3);assert.equal(new Set(products.flatMap(p=>p.images)).size,3);
 for(const p of products){assert.ok(p.details.sourceUrl.startsWith('https://shop.evalar.ru/'));assert.match(p.details.registration,/требуют проверки/);assert.equal(db.prepare('SELECT on_hand FROM inventory_balances b JOIN product_variants v ON v.id=b.variant_id WHERE v.product_id=?').get(p.id).on_hand,20);}
 const p=products[0],body={title:p.title,kind:p.kind,categoryId:p.category_id,priceKopecks:p.price_kopecks,status:p.status,description:p.description,details:p.details,images:p.images,version:p.version};
 assert.equal(call('/api/catalog/products/'+p.id,'PATCH',body,admin).status,200);
 assert.throws(()=>call('/api/catalog/products/'+p.id,'PATCH',{...body,version:p.version+1,images:['/assets/untrusted.svg']},admin),e=>e.status===400);
 db.exec("INSERT INTO products(id,title,description,kind,price_kopecks,status) VALUES('course','Здоровый сон','','course',1400000,'published')");
 const sql=readFileSync(new URL('../db/migrations/022_curriculum_and_supplements.sql',import.meta.url),'utf8');db.exec(sql);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM course_modules WHERE course_id='course'").get().n,8);
 const lessons=db.prepare("SELECT l.* FROM course_lessons l JOIN course_modules m ON m.id=l.module_id WHERE m.course_id='course'").all();assert.equal(lessons.length,16);
 for(const l of lessons){assert.ok(l.body.length>250);assert.equal(JSON.parse(l.questions_json).length,1);}
 db.prepare('UPDATE course_lessons SET body=? WHERE id=?').run('Материал автора','healthy-sleep-1-theory');db.exec(sql);
 assert.equal(db.prepare('SELECT body FROM course_lessons WHERE id=?').get('healthy-sleep-1-theory').body,'Материал автора');assert.equal(db.prepare('SELECT count(*) n FROM course_lessons').get().n,16);
 assert.equal(db.prepare("SELECT access_days FROM courses WHERE product_id='course'").get().access_days,null);
});
