export function createCatalogUi({api,escape:e,heading,button,art,getPage,getRole,getUser,render,showDialog,closeDialog}){
 let state={},epoch=0;
 const money=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:2}).format(n/100);
 const types={physical:'Товары для сна',supplement:'БАДы и добавки',audio:'Аудиопродукт',course:'Курс',individual:'Индивидуальная программа',retreat:'Выездная программа'};
 const statuses={draft:'Черновик',published:'Опубликован',archived:'В архиве'};
 const labels={manufacturer:'Производитель',size:'Размер',color:'Цвет',material:'Материал',specifications:'Характеристики',availability:'Наличие',composition:'Состав',form:'Форма выпуска',instructions:'Инструкция',contraindications:'Противопоказания',registration:'Регистрация и обязательные сведения',duration:'Продолжительность',author:'Автор / специалист',audioFile:'Полный аудиофайл (закрытая ссылка)',preview:'Ознакомительный фрагмент',format:'Формат аудио',audioType:'Тип аудио',priceNote:'Примечание к цене',curriculum:'Программа обучения',sourceUrl:'Источник сведений'};
 const manage=()=>getPage()==='catalog';
 const select=(values,current)=>Object.entries(values).map(([v,n])=>`<option value="${e(v)}" ${v===current?'selected':''}>${e(n)}</option>`).join('');
 function prepare(page,params){epoch++;const preview=document.querySelector('[data-product-preview]');if(preview?.closest('dialog')?.open)closeDialog();state={...state,id:params.get('product'),error:null};if(!state.filters)state.filters={};}
 async function load(){const ticket=++epoch,page=getPage();if(!['shop','catalog','favorites'].includes(page))return;state.loading=true;render();try{
  const query=new URLSearchParams({...state.filters,...(manage()?{manage:'1'}:{}),...(page==='favorites'?{favorites:'1'}:{})});
  const [categories,result]=await Promise.all([api('/api/catalog/categories'+(manage()?'?manage=1':'')),api('/api/catalog/products'+'?'+query)]);
  if(ticket===epoch){state.categories=categories.categories;Object.assign(state,result);state.error=null;}
 }catch(err){if(ticket===epoch)state.error=err.message;}finally{if(ticket===epoch){state.loading=false;render();const id=state.id;state.id=null;if(id&&!manage())openProduct(id);}}}
 function picture(p){return p.images?.length?`<img src="${e(p.images[0])}" alt="${e(p.title)}" style="width:100%;height:190px;object-fit:cover">`:art(p.details?.art||({physical:'pillow',audio:'audio',course:'course',retreat:'retreat',individual:'individual'})[p.kind]||'individual');}
 function filters(){return `<form data-cat-form="search" class="toolbar"><input name="q" aria-label="Поиск по названию" placeholder="Поиск по названию" value="${e(state.filters.q||'')}" maxlength="100"><select name="category" aria-label="Категория"><option value="">Все категории</option>${(state.categories||[]).map(c=>`<option value="${e(c.id)}" ${state.filters.category===c.id?'selected':''}>${e(c.name)}</option>`).join('')}</select><select name="sort" aria-label="Сортировка">${select({newest:'Сначала новые',price_asc:'Цена по возрастанию',price_desc:'Цена по убыванию',name:'По названию'},state.filters.sort||'newest')}</select>${manage()?`<select name="status" aria-label="Публикация"><option value="">Все статусы</option>${select(statuses,state.filters.status)}</select>`:''}<button type="submit" class="button">Найти</button>${button('cat-clear','Сбросить','outline')}</form>`;}
 function purchaseButton(p){return ['individual','retreat'].includes(p.kind)?`<a class="button small purchase-button" href="#/client/learning?program=${e(p.id)}">Купить</a>`:p.kind==='audio'&&p.price_kopecks===0?`<a class="button small" href="#/client/audio?product=${e(p.id)}">Бесплатно</a>`:button('cat-buy','Купить','small purchase-button',`data-id="${e(p.id)}"`);}
 async function openProduct(id){
  showDialog('Товар', '<div data-product-preview><p role="status">Загружаем карточку…</p></div>');
  const preview=document.querySelector('[data-product-preview]');
  const dialog=preview.closest('dialog');
  try{
   const {product:p}=await api('/api/catalog/products/'+encodeURIComponent(id));
   if(!preview.isConnected||!dialog.open)return;
   dialog.querySelector('#dialog-title').textContent=p.title;
   const variants=p.variants||[];
   const details=Object.entries(p.details||{}).filter(([k,v])=>v&&labels[k]&&!['audioFile','preview','priceNote','sourceUrl'].includes(k)&&(k!=='availability'||!/^не задан[оа]?\.?$/i.test(String(v).trim())));
   preview.innerHTML=`<div class="product-preview-summary"><div class="product-preview-image">${picture(p)}</div><div><strong class="product-preview-price">${p.price_kopecks?money(p.price_kopecks):'Бесплатно'}</strong>${p.short_description?`<p>${e(p.short_description)}</p>`:''}</div></div>
    ${p.kind==='supplement'?'<p class="supplement-caption">БАД. Не является лекарственным средством.</p>':''}
    ${p.description||details.length?`<details class="product-preview-details"><summary>Описание и характеристики</summary>${p.description?`<p>${e(p.description)}</p>`:''}${details.length?`<dl>${details.map(([k,v])=>`<dt>${labels[k]}</dt><dd>${e(v)}</dd>`).join('')}</dl>`:''}${p.details?.sourceUrl?`<a class="text-link" href="${e(p.details.sourceUrl)}" target="_blank" rel="noopener noreferrer">Источник сведений</a>`:''}</details>`:''}
    ${['individual','retreat'].includes(p.kind)?`<a class="button" href="#/client/learning?program=${e(p.id)}">Открыть программу</a>`:p.kind==='audio'&&!p.price_kopecks?`<a class="button" href="#/client/audio?product=${e(p.id)}">Слушать бесплатно</a>`:`<div class="product-preview-purchase">${variants.length>1?`<label>Вариант<select data-product-variant>${variants.map(v=>`<option value="${e(v.id)}">${e([v.size,v.color].filter(Boolean).join(' · ')||v.sku)}</option>`).join('')}</select></label>`:''}<p class="form-error" role="alert"></p>${button('cat-cart','Добавить в корзину','',`data-id="${e(p.id)}"`)}</div>`}`;
  }catch(err){
   if(preview.isConnected&&dialog.open)preview.innerHTML=`<p role="alert">${e(err.message)}</p>`;
  }
 }
 function page(){
 const admin=manage();let content=heading(admin?'Управление каталогом':getPage()==='favorites'?'Избранное':'Каталог',admin?'Единая база физических и цифровых продуктов.':'Всё для спокойных вечеров и доброго утра.',admin&&getUser()?.permissions.includes('catalog.manage')?button('cat-new','Добавить продукт',''): '');
 if(state.error)return content+`<div class="notice" role="alert">${e(state.error)}</div>`;
 if(admin&&state.categories&&getUser()?.permissions.includes('catalog.manage'))content+=`<section class="card settings-card" style="margin-bottom:20px"><h2>Категории</h2><div class="chips" style="margin-top:15px">${state.categories.map(c=>button('cat-category',c.name+(c.active?'':' (скрыта)'),'outline small',`data-id="${c.id}"`)).join('')}${button('cat-category','Новая категория','outline small')}</div></section>`;
 content+=filters();if(state.loading&&!state.products)return content+'<p>Загружаем каталог…</p>';
 if(admin)return content+`<div class="card table-wrap"><table><thead><tr><th>Название</th><th>Тип</th><th>Цена</th><th>Статус</th><th>Действие</th></tr></thead><tbody>${(state.products||[]).map(p=>`<tr><td>${e(p.title)}</td><td>${types[p.kind]}</td><td>${p.price_kopecks?money(p.price_kopecks):"Бесплатно"}</td><td>${statuses[p.status]}</td><td>${state.canManage?button('cat-edit','Редактировать','outline small',`data-id="${p.id}"`):'Только чтение'}</td></tr>`).join('')}</tbody></table></div>`;
 return content+`<div class="grid grid-3 catalog-grid">${[...(state.products||[]).filter(p=>['course','retreat','individual'].includes(p.id)).sort((a,b)=>['course','retreat','individual'].indexOf(a.id)-['course','retreat','individual'].indexOf(b.id)),...(state.products||[]).filter(p=>!['course','retreat','individual'].includes(p.id))].map(p=>`<article class="card">${picture(p)}<div class="card-body"><span class="tag">${e(p.category_name||types[p.kind])}</span><h3>${e(p.title)}</h3><p>${e(p.short_description)}</p>${p.kind==='supplement'?'<p class="supplement-caption">БАД. Не является лекарственным средством.</p>':''}<div class="card-bottom"><strong>${p.price_kopecks?money(p.price_kopecks):"Бесплатно"}</strong>${purchaseButton(p)}</div><div class="catalog-secondary"><button type="button" class="text-link" data-action="cat-buy" data-id="${e(p.id)}">Подробнее</button>${button('cat-favorite',p.favorite?'В избранном':'В избранное','outline small',`data-id="${p.id}" data-favorite="${p.favorite}"`)}</div></div></article>`).join('')||'<p class="muted">Подходящих продуктов нет.</p>'}</div>`;
 }
 function edit(p={}){const d=p.details||{};showDialog(p.id?'Редактировать продукт':'Новый продукт',`<form data-cat-form="product" data-id="${p.id||''}" data-version="${p.version||''}" class="auth-form"><label>Название<input name="title" maxlength="200" value="${e(p.title||'')}" required></label><label>Тип<select name="kind" aria-label="Тип">${select(types,p.kind||'physical')}</select></label><label>Категория<select name="categoryId" required>${(state.categories||[]).map(c=>`<option value="${c.id}" ${p.category_id===c.id?'selected':''}>${e(c.name)}</option>`).join('')}</select></label><label>Цена в рублях<input type="number" name="price" min="0" max="10000000" step="0.01" value="${(p.price_kopecks||0)/100}" required></label><label>Краткое описание<textarea name="shortDescription" maxlength="300">${e(p.short_description||'')}</textarea></label><label>Полное описание<textarea name="description" maxlength="4000">${e(p.description||'')}</textarea></label><label>Публикация<select name="status">${select(statuses,p.status||'draft')}</select></label><label>Артикул<input name="sku" maxlength="100" value="${e(p.sku||'')}" placeholder="Если пусто — создаётся автоматически"></label><label>Фотографии: PNG/JPEG/WebP, до 200 КБ каждая, не более 6<input type="file" name="photos" accept="image/png,image/jpeg,image/webp" multiple></label><label class="check-label"><input type="checkbox" name="clearImages"><span>Удалить ранее загруженные изображения</span></label><fieldset><legend>Характеристики по типу</legend><p class="crm-small">Заполняйте поля соответствующего типа. Для БАДов укажите обязательные сведения; для аудио — фрагмент и метаданные.</p>${Object.entries(labels).map(([k,label])=>`<label data-kinds="${['priceNote','sourceUrl'].includes(k)?'all':['curriculum'].includes(k)?'course individual retreat':['manufacturer'].includes(k)?'physical supplement':['size','color','material','specifications','availability'].includes(k)?'physical':['composition','form','instructions','contraindications','registration'].includes(k)?'supplement':'audio'}">${label}<textarea name="detail_${k}" rows="2" maxlength="4000">${e(d[k]||'')}</textarea></label>`).join('')}</fieldset><p class="form-error" role="alert"></p><button class="button" type="submit">Сохранить продукт</button></form>`);const form=document.querySelector('[data-cat-form="product"]');form._product=p;typeFields(form);}
 function typeFields(form){for(const label of form.querySelectorAll('[data-kinds]'))label.hidden=label.dataset.kinds!=='all'&&!label.dataset.kinds.split(' ').includes(form.elements.kind.value);}
 document.addEventListener('change',event=>{if(event.target.name==='kind'&&event.target.closest('[data-cat-form=product]'))typeFields(event.target.form);});
 document.addEventListener('click',async event=>{const t=event.target.closest('[data-action]');if(!t)return;const a=t.dataset.action;
 if(a==='cat-new')edit();if(a==='cat-edit')edit(state.products.find(p=>p.id===t.dataset.id));
 if(a==='cat-clear'){state.filters={};load();}
 if(a==='cat-category'){const c=state.categories.find(c=>c.id===t.dataset.id)||{};showDialog('Категория',`<form data-cat-form="category" data-id="${c.id||''}" class="auth-form"><label>Название<input name="name" value="${e(c.name||'')}" maxlength="100" required></label><label class="check-label"><input type="checkbox" name="active" ${c.active===0?'':'checked'}><span>Показывать клиентам (скрытие категории скрывает её продукты)</span></label><p class="form-error" role="alert"></p><button class="button" type="submit">Сохранить категорию</button></form>`);}
 if(a==='cat-buy'){event.preventDefault();await openProduct(t.dataset.id);return;}
 if(a==='cat-cart'){
  const purchase=t.closest('.product-preview-purchase');
  if(!purchase||t.disabled)return;
  const error=purchase.querySelector('.form-error');
  t.disabled=true;error.textContent='';
  try{
   await api('/api/cart/items',{productId:t.dataset.id,variantId:purchase.querySelector('[data-product-variant]')?.value,quantity:1});
   window.dispatchEvent(new Event('cart-updated'));
   if(purchase.isConnected&&purchase.closest('dialog').open){
    purchase.innerHTML=`<p role="status" tabindex="-1">Добавлено в корзину</p><a class="button" href="#/${getRole()}/cart" data-action="close-dialog">Открыть корзину</a>`;
    purchase.querySelector('[role=status]').focus();
   }
  }catch(err){error.textContent=err.message;}finally{t.disabled=false;}
 }
 if(a==='cat-favorite'){try{await api('/api/catalog/products/'+t.dataset.id+'/favorite',{},t.dataset.favorite==='true'?'DELETE':'PUT');load();}catch(err){showDialog('Избранное',`<p>${e(err.message)}</p>`);}}
 });
 document.addEventListener('submit',async event=>{const f=event.target.closest('[data-cat-form]');if(!f)return;event.preventDefault();if(f.dataset.busy)return;const values=Object.fromEntries(new FormData(f)),type=f.dataset.catForm;
 if(type==='search'){state.filters=values;load();return;}
 f.dataset.busy='1';const submit=f.querySelector('[type=submit]');submit.disabled=true;
 try{if(type==='category')await api('/api/catalog/categories'+(f.dataset.id?'/'+f.dataset.id:''),{name:values.name,active:values.active?1:0},f.dataset.id?'PATCH':'POST');
 if(type==='product'){
  const p=f._product,details={};for(const k of Object.keys(labels))if(values['detail_'+k])details[k]=values['detail_'+k];if(p.details?.art)details.art=p.details.art;
  const images=values.clearImages?[]:[...(p.images||[])];for(const file of f.elements.photos.files){if(file.size>200000)throw new Error('Файл должен быть не больше 200 КБ.');images.push(await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);}));}
  await api('/api/catalog/products'+(f.dataset.id?'/'+f.dataset.id:''),{title:values.title,kind:values.kind,categoryId:values.categoryId,priceKopecks:Math.round(Number(values.price)*100),shortDescription:values.shortDescription,description:values.description,status:values.status,images,details,...(f.dataset.id?{version:Number(f.dataset.version),sku:values.sku}:{sku:values.sku})},f.dataset.id?'PATCH':'POST');
 }closeDialog();load();}catch(err){f.querySelector('.form-error').textContent=err.message;}finally{delete f.dataset.busy;submit.disabled=false;}
 });
 return {prepare,load,page,reset(){epoch++;state={};}};
}
