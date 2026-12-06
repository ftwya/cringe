import {randomUUID} from 'node:crypto';
import {HttpError,fields} from './security.mjs';
import {normalizeSearch} from './crm.mjs';
const kinds=['physical','supplement','audio','course','individual','retreat'];
const detailKeys=['art','manufacturer','size','color','material','specifications','availability','composition','form','instructions','contraindications','registration','duration','author','audioFile','preview','format','audioType','priceNote','curriculum','sourceUrl'];
const str=(v,max=4000)=>{if(typeof v!=='string'||v.length>max)throw new HttpError(400,'Проверьте длину текста.');return v.trim();};
function audioUrl(value){if(!value)return '';if(/^\/(?!\/)/.test(value))return value;try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)return value;}catch{}throw new HttpError(400,'Для аудио нужна HTTPS-ссылка или локальный путь.');}
export function createCatalogApi({db,now=Date.now}){
  for(const p of db.prepare('SELECT id,title,search_title FROM products').all())if(p.search_title!==normalizeSearch(p.title))db.prepare('UPDATE products SET search_title=? WHERE id=?').run(normalizeSearch(p.title),p.id);
  const canWrite=u=>u?.permissions.includes('catalog.manage');
  const canRead=u=>canWrite(u)||u?.permissions.includes('catalog.read')||u?.permissions.includes('crm.read.all')||u?.permissions.includes('crm.department')||u?.permissions.includes('inventory.manage');
  function tx(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}
  function audit(user,id,action){db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_type,entity_id,occurred_at) VALUES(?,?,?,?,?,?)').run(randomUUID(),user.id,action,'product',id,now());}
  function dto(row,manage=false){const details=JSON.parse(row.details_json);if(!manage)delete details.audioFile;const variant=db.prepare('SELECT sku FROM product_variants WHERE product_id=? ORDER BY id LIMIT 1').get(row.id);return {...row,sku:variant?.sku||'',variants:db.prepare('SELECT id,sku,size,color FROM product_variants WHERE product_id=? ORDER BY id').all(row.id),details,images:JSON.parse(row.images_json),details_json:undefined,images_json:undefined,search_title:undefined};}
  return function catalog({url,method,data,user}){
    if(!url.pathname.startsWith('/api/catalog/'))return null;
    const manage=url.searchParams.get('manage')==='1';
    if(manage&&!canRead(user))throw new HttpError(user?403:401,'Управление каталогом недоступно.');
    const categoryMatch=url.pathname.match(/^\/api\/catalog\/categories(?:\/([^/]+))?$/);
    if(categoryMatch){
      if(method==='GET')return {status:200,body:{categories:db.prepare('SELECT * FROM product_categories'+(manage?'':' WHERE active=1')+' ORDER BY name').all()}};
      if(!canWrite(user))throw new HttpError(user?403:401,'Недостаточно прав.');
      fields(data,['name','active']);const name=str(data.name,100);if(!name)throw new HttpError(400,'Название обязательно.');
      const active=data.active===undefined?1:data.active;if(![0,1].includes(active))throw new HttpError(400,'Недопустимый статус категории.');
      const id=categoryMatch[1]||randomUUID();
      if(categoryMatch[1]&&!db.prepare('SELECT id FROM product_categories WHERE id=?').get(id))throw new HttpError(404,'Категория не найдена.');
      if(!['POST','PATCH'].includes(method)||method==='POST'&&categoryMatch[1]||method==='PATCH'&&!categoryMatch[1])throw new HttpError(405,'Метод не поддерживается.');
      tx(()=>{if(categoryMatch[1])db.prepare('UPDATE product_categories SET name=?,active=? WHERE id=?').run(name,active,id);else db.prepare('INSERT INTO product_categories VALUES(?,?,?)').run(id,name,active);audit(user,id,'category_updated');});
      return {status:200,body:{id}};
    }
    const match=url.pathname.match(/^\/api\/catalog\/products(?:\/([^/]+))?(?:\/(favorite))?$/);if(!match)throw new HttpError(404,'API не найден.');
    const id=match[1];
    if(match[2]){
      if(!user)throw new HttpError(401,'Войдите для избранного.');
      if(!db.prepare(`SELECT p.id FROM products p JOIN product_categories c ON c.id=p.category_id WHERE p.id=? AND p.status='published' AND c.active=1`).get(id))throw new HttpError(404,'Продукт не найден.');
      if(method==='PUT')db.prepare('INSERT OR IGNORE INTO product_favorites VALUES(?,?)').run(user.id,id);
      else if(method==='DELETE')db.prepare('DELETE FROM product_favorites WHERE user_id=? AND product_id=?').run(user.id,id);
      else throw new HttpError(405,'Метод не поддерживается.');
      return {status:200,body:{saved:true}};
    }
    if(method==='GET'){
      const clauses=[manage?'1=1':"p.status='published' AND c.active=1"],args=[];
      if(id){clauses.push('p.id=?');args.push(id);}
      const q=str(url.searchParams.get('q')||'',100);if(q){clauses.push("p.search_title LIKE ? ESCAPE '!'");args.push('%'+normalizeSearch(q).replace(/[!%_]/g,'!$&')+'%');}
      for(const [key,column]of [['category','category_id'],['kind','kind'],['status','status']]){const v=url.searchParams.get(key);if(v&&(manage||key!=='status')){clauses.push('p.'+column+'=?');args.push(v);}}
      if(url.searchParams.get('favorites')==='1'){if(!user)throw new HttpError(401,'Войдите для избранного.');clauses.push('EXISTS(SELECT 1 FROM product_favorites f WHERE f.product_id=p.id AND f.user_id=?)');args.push(user.id);}
      const sorts={newest:'p.created_at DESC,p.id',price_asc:'p.price_kopecks,p.id',price_desc:'p.price_kopecks DESC,p.id',name:'p.search_title,p.id'};
      const sort=url.searchParams.get('sort')||'newest';if(!Object.hasOwn(sorts,sort))throw new HttpError(400,'Сортировка недоступна: данных о популярности пока нет.');
      const rows=db.prepare(`SELECT p.*,c.name AS category_name FROM products p LEFT JOIN product_categories c ON c.id=p.category_id WHERE ${clauses.join(' AND ')} ORDER BY ${sorts[sort]}`).all(...args);
      const items=rows.map(r=>({...dto(r,manage),favorite:!!(user&&db.prepare('SELECT 1 FROM product_favorites WHERE user_id=? AND product_id=?').get(user.id,r.id))}));
      if(id&&!items.length)throw new HttpError(404,'Продукт не найден.');
      return {status:200,body:id?{product:items[0]}:{products:items,canManage:canWrite(user)}};
    }
    if(!canWrite(user))throw new HttpError(user?403:401,'Недостаточно прав.');
    if(!['POST','PATCH'].includes(method)||method==='POST'&&id||method==='PATCH'&&!id)throw new HttpError(405,'Используйте архивирование продукта.');
    fields(data,['title','description','shortDescription','kind','categoryId','priceKopecks','status','images','details','sku','version']);
    const previous=id?db.prepare('SELECT * FROM products WHERE id=?').get(id):null;if(id&&!previous)throw new HttpError(404,'Продукт не найден.');
    if(previous?.kind==='course'&&data.kind!=='course'&&db.prepare('SELECT 1 FROM courses WHERE product_id=?').get(previous.id))throw new HttpError(400,'Тип курса изменять нельзя. Можно скрыть или архивировать курс.');
    if(previous&&data.version!==previous.version)throw new HttpError(409,'Продукт изменён. Обновите список.');
    const title=str(data.title,200),description=str(data.description||''),short=str(data.shortDescription||'',300);
    if(!title||!kinds.includes(data.kind)||!['draft','published','archived'].includes(data.status)||!Number.isSafeInteger(data.priceKopecks)||data.priceKopecks<0||data.priceKopecks>1_000_000_000)throw new HttpError(400,'Проверьте название, тип, цену и статус.');
    const category=db.prepare('SELECT * FROM product_categories WHERE id=?').get(data.categoryId||'');if(!category||data.status==='published'&&!category.active)throw new HttpError(400,'Выберите активную категорию.');
    const details=data.details||{};fields(details,detailKeys);for(const[k,v]of Object.entries(details))details[k]=str(v,4000);for(const k of ['audioFile','preview'])if(details[k])audioUrl(details[k]);
    if(data.status==='published'){const required=data.kind==='supplement'?['manufacturer','composition','form','instructions','contraindications','registration']:data.kind==='audio'?['duration','author','format','audioFile']:[];if(required.some(k=>!details[k]))throw new HttpError(400,'Заполните обязательные характеристики для публикации выбранного типа.');}
    if(details.sourceUrl&&!details.sourceUrl.startsWith('https://'))throw new HttpError(400,'Для источника нужна HTTPS-ссылка.');if(details.sourceUrl)audioUrl(details.sourceUrl);
    const images=data.images||[];if(!Array.isArray(images)||images.length>6)throw new HttpError(400,'Не более шести изображений.');
    for(const image of images){if(previous&&JSON.parse(previous.images_json).includes(image))continue;if(typeof image!=='string'||image.length>300000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(image))throw new HttpError(400,'Нужны PNG, JPEG или WebP до 200 КБ.');const buffer=Buffer.from(image.split(',')[1],'base64');if(buffer.length>200000)throw new HttpError(400,'Изображение больше 200 КБ.');if(!(buffer[0]===137&&buffer.toString('ascii',1,4)==='PNG'||buffer[0]===255&&buffer[1]===216||buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP'))throw new HttpError(400,'Некорректное изображение.');}
    const productId=id||randomUUID();
    tx(()=>{
      if(id){const result=db.prepare('UPDATE products SET title=?,description=?,short_description=?,kind=?,category_id=?,price_kopecks=?,status=?,images_json=?,details_json=?,search_title=?,updated_at=?,version=version+1 WHERE id=? AND version=?').run(title,description,short,data.kind,category.id,data.priceKopecks,data.status,JSON.stringify(images),JSON.stringify(details),normalizeSearch(title),now(),id,data.version);if(!result.changes)throw new HttpError(409,'Продукт изменён.');}
      else{db.prepare('INSERT INTO products(id,title,description,short_description,kind,category_id,price_kopecks,status,images_json,details_json,search_title,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(productId,title,description,short,data.kind,category.id,data.priceKopecks,data.status,JSON.stringify(images),JSON.stringify(details),normalizeSearch(title),now(),now());db.prepare('INSERT INTO product_variants(id,product_id,sku,size,color) VALUES(?,?,?,?,?)').run(randomUUID(),productId,str(data.sku||'CAT-'+productId,100),details.size||'',details.color||'');}
      if(id&&data.sku!==undefined){const sku=str(data.sku,100);if(!sku)throw new HttpError(400,'Артикул не может быть пустым.');const v=db.prepare('SELECT id FROM product_variants WHERE product_id=? ORDER BY id LIMIT 1').get(id);if(v)db.prepare('UPDATE product_variants SET sku=?,size=?,color=? WHERE id=?').run(sku,details.size||'',details.color||'',v.id);}
      if(data.kind==='course')db.prepare('INSERT OR IGNORE INTO courses(product_id) VALUES(?)').run(productId);
      audit(user,productId,id?'product_updated':'product_created');
    });return {status:id?200:201,body:{id:productId}};
  };
}
