import {refreshAtmosphere} from './atmosphere.js';
import {createReportsUi} from './reports-ui.js';
import {createNotificationsUi} from './notifications-ui.js';
import {createContentUi} from './content-ui.js';
import {createCareUi} from './care-ui.js';
import {createInventoryUi} from './inventory-ui.js';
import {createSalesUi} from './sales-ui.js';
import {createProgramsUi} from './programs-ui.js';
import {createAppointmentsUi} from './appointments-ui.js';
import {createSleepUi} from './sleep-ui.js';
import {createAudioUi} from './audio-ui.js';
import {createCourseUi} from './courses-ui.js';
import { createCommerceUi } from './commerce-ui.js';
import { createCatalogUi } from './catalog-ui.js';
import { createCrmUi } from './crm-ui.js';

const icons = {
  home:'<path d="m3 10 9-7 9 7v10H4V10"/><path d="M9 20v-7h6v7"/>',
  bag:'<path d="M5 7h14l2 14H3L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
  moon:'<path d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/>',
  book:'<path d="M12 5C8 2 4 3 2 4v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-3-1-6-2-10 1Z"/><path d="M12 5v15"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  bell:'<path d="M5 16V9a7 7 0 0 1 14 0v7l2 2H3l2-2Z"/><path d="M10 21h4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  headphones:'<path d="M3 15v-3a9 9 0 0 1 18 0v3M3 13h4v8H3v-8Zm14 0h4v8h-4v-8Z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h1m6 0h1"/>',
  heart:'<path d="M20 5c-3-3-6-1-8 1-2-2-5-4-8-1-4 4 1 9 8 15 7-6 12-11 8-15Z"/>',
  chat:'<path d="M21 11a9 9 0 0 1-9 9H4l-2 2V11a9 9 0 0 1 19 0Z"/><path d="M7 10h10M7 14h6"/>',
  settings:'<path d="m9 3-1 3-3 1-2 3 2 2-1 4 3 2 3-1 2 4 3-1 1-3 4-1 1-3-3-3 1-3-4-1-2-3-3 1Z"/><circle cx="12" cy="12" r="3"/>',
  chart:'<path d="M4 3v18h17M8 16v-4m5 4V8m5 8V5"/>',
  users:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 3a4 4 0 0 1 0 8m2 3a6 6 0 0 1 3 6"/>',
  layers:'<path d="m12 3 10 5-10 5L2 8l10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  star:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/>',
  location:'<path d="M19 10c0 6-7 12-7 12S5 16 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  play:'<path d="m9 5 11 7-11 7V5Z"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
  shield:'<path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Z"/><path d="m8 12 3 3 5-6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.layers}</svg>`;
const displayName = s => ({'Демо: Специалист':'Специалист','Демо: клиент — проверка CRM':'Клиент','Демо: Клиент':'Клиент'}[s]||s);
const escape = s => String(displayName(s)).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roles = {client:'Клиент',specialist:'Специалист',admin:'Администратор'};
const navs = {
  client:[['home','Главная','home'],['shop','Каталог','bag'],['sleep','Мой сон','moon'],['learning','Курсы и программы','book'],['audio','Медитации и аудио','headphones'],['appointments','Запись к специалисту','calendar'],['library','Библиотека','layers'],['broadcasts','Прямые эфиры','play'],['locations','Места для отдыха','location']],
  specialist:[['sleep-shared','Дневники по согласию','moon'],['home','Сегодня','home'],['calendar','Календарь','calendar'],['clients','Мои клиенты','users'],['reviews','Отзывы','star']],
  admin:[['site','Главная и публикации','layers'],['home','Обзор компании','chart'],['crm','CRM и сделки','layers'],['clients','Клиенты','users'],['tasks','Задачи','check'],['orders','Заказы и продажи','bag'],['inventory','Склад','layers'],['catalog','Каталог','bag'],['courses','Управление курсами','book'],['audio','Аудиоматериалы','headphones'],['calendar','Календарь','calendar'],['programs','Программы','heart'],['library','Библиотека','book'],['locations','Точки и площадки','location'],['reviews','Отзывы','star'],['broadcasts','Эфиры VK','play'],['campaigns','Рассылки','bell'],['returns','Возвраты','bag'],['support','Поддержка','chat'],['reports','Финансы и отчёты','chart'],['staff','Сотрудники','users'],['journal','Журнал действий','shield']],
};
const pageInfo = {
  shop:[5,'Каталог','Всё для спокойных вечеров и доброго утра.'],
  sleep:[10,'Мой сон','Прислушивайтесь к себе. Замечайте, что помогает отдыхать.'],
  learning:[8,'Моё обучение','Небольшие шаги к новым привычкам.'],
  audio:[9,'Медитации и аудио','Время замедлиться и побыть с собой.'],
  appointments:[11,'Мои записи','Личная поддержка на пути к полноценному отдыху.'],
  programs:[12,'Программы заботы о себе','Выберите подходящий вам ритм и формат.'],
  library:[16,'Бесплатная библиотека','Понятные материалы, к которым можно возвращаться.'],
  broadcasts:[16,'Прямые эфиры','Встречаемся, обсуждаем и учимся вместе.'],
  locations:[16,'Наши центры','Волгоград и Волгоградская область.'],
  calendar:[11,'Рабочий календарь','Расписание встреч и свободное время.'],
  clients:[4,'Клиенты','Карточки и история взаимодействия.'],
  notes:[11,'Рабочие заметки','Личное пространство специалиста.'],
  reviews:[15,'Отзывы','Обратная связь после покупок и консультаций.'],
  stats:[11,'Моя статистика','Встречи, повторные обращения и оценки.'],
  tasks:[13,'Задачи','План работы и следующие шаги по клиентам.'],
  orders:[7,'Заказы и продажи','Покупки, оплаты и исполнение заказов.'],
  inventory:[14,'Склад','Остатки, резервы и движение товаров.'],
  catalog:[5,'Управление каталогом','Физические и цифровые продукты в одном магазине.'],
  courses:[8,'Конструктор курсов','Программы, модули, уроки и задания.'],
  campaigns:[17,'Рассылки','Полезные сообщения с учётом интересов и согласий.'],
  returns:[14,'Отказы и возвраты','Рассмотрение заявок и история решений.'],
  support:[15,'Поддержка','Поможем разобраться и найти решение.'],
  reports:[18,'Финансы и отчёты','Показатели компании на основе её операций.'],
  staff:[3,'Сотрудники','Доступ к системе и полномочия команды.'],
  journal:[4,'Журнал действий','История изменений и ответственных сотрудников.'],
  notifications:[17,'Уведомления','Важные события в одном месте.'],
  favorites:[5,'Избранное','То, к чему хочется вернуться.'],
  cart:[6,'Корзина','Физические товары и цифровые материалы в одном заказе.'],
};
const products = [
  {id:'course',title:'Здоровый сон',kind:'Обучение',price:'14 000 ₽',tag:'Онлайн-курс',art:'course',subtitle:'8 модулей · в своём темпе',description:'Разберитесь в вечерних привычках и создайте свой ритуал отдыха. Видеоуроки, аудиоматериалы, методички и практические задания.',details:['8 обучающих модулей','Бессрочный доступ после покупки','Прогресс и практические задания'],stage:8},
  {id:'retreat',title:'Три дня для себя',kind:'Программы',price:'28 000 ₽',tag:'Выездная программа',art:'retreat',subtitle:'3 дня · Волгоградская область',description:'Групповая программа отдыха с занятиями и работой со специалистами. Место проведения, даты и свободные места будут опубликованы после настройки программы.',details:['Продолжительность — 3 дня','Групповые занятия и отдых','Даты и база пока не заданы'],stage:12},
  {id:'individual',title:'Ваш путь к отдыху',kind:'Программы',price:'48 000 ₽',tag:'Индивидуально',art:'individual',subtitle:'Один на один со специалистом',description:'Персональный формат работы с вашим запросом. Специалист и удобное время согласуются после рассмотрения заявки.',details:['Персональная программа','Работа со специалистом один на один','Запись после подтверждения заявки'],stage:12},
  {id:'pillow',title:'Анатомическая подушка',kind:'Товары',price:'7 400 ₽',tag:'Ориентировочная цена',art:'pillow',subtitle:'Для комфортного отдыха',description:'Подушка анатомической формы для комфортного положения головы во время отдыха. Указана округлённая цена сопоставимой модели; окончательные характеристики и цену определит компания.',details:['Рыночный ориентир: Askona Immuno Technology 2.0 L — 7 403 ₽','Цена каталога округлена до 7 400 ₽','Наличие и поставщик пока не заданы'],priceSource:'https://market.yandex.ru/card/podushka-anatomicheskaya-askona-askona-immuno-seriya-technology-20-l/103168965908',sourceLabel:'Askona на Яндекс Маркете',stage:5},
  {id:'blanket',title:'Утяжелённое одеяло',kind:'Товары',price:'5 800 ₽',tag:'Ориентировочная цена',art:'blanket',subtitle:'140 × 200 см · 7 кг',description:'Утяжелённое одеяло для спокойного отдыха. Для примера выбрана комплектация 140 × 200 см, 7 кг. Указана округлённая рыночная цена сопоставимой модели, а не утверждённое предложение компании.',details:['Рыночный ориентир: Medsleep «Дефорте», 7 кг — 5 806 ₽','Цена каталога округлена до 5 800 ₽','Наличие и поставщик пока не заданы'],priceSource:'https://market.yandex.ru/card/medsleep-utyazhelennoye-odeyalo-7-kg-deforte-polutornoye-140kh200-steklyannyye-granuly/6131743491',sourceLabel:'Medsleep на Яндекс Маркете',stage:5},
  {id:'mask',title:'Маска для сна',kind:'Товары',price:'1 500 ₽',tag:'Ориентировочная цена',art:'mask',subtitle:'Мягкая шёлковая маска',description:'Маска для сна помогает укрыться от света дома и в поездке. Для примера выбрана шёлковая модель. Цена основана на сопоставимом предложении магазина и подлежит утверждению компанией.',details:['Рыночный ориентир: шёлковая маска HOFF «Астор» — 1 499 ₽','Цена каталога округлена до 1 500 ₽','Наличие и поставщик пока не заданы'],priceSource:'https://hoff.ru/catalog/tovary_dlya_doma/aksessuary_dlya_vannoy/aksessuary_dlya_krasoty_i_zdorovya/maska_dlya_sna_astor_id11564846/?articul=80816604',sourceLabel:'HOFF: маска «Астор»',stage:5},
  {id:'quiet',title:'Тишина внутри',kind:'Аудио',price:'Цена не задана',tag:'Образец аудио',art:'audio',subtitle:'Вечерняя практика',description:'Визуальный пример аудиоматериала. Запись, продолжительность, автор и стоимость будут добавлены на этапе аудиобиблиотеки.',details:['Аудиозапись не загружена','Без выдуманных авторов и длительности'],stage:9},
];
const defaultPrefs = {theme:'day',scale:100,accessible:false,contrast:false,motion:false};
let prefs = {...defaultPrefs};
let storageAvailable = true;
try { const stored=JSON.parse(localStorage.getItem('krinzh.ui.v1')||'null'); if(stored && typeof stored==='object') prefs={theme:['day','night','auto'].includes(stored.theme)?stored.theme:'day',scale:[100,115,130].includes(stored.scale)?stored.scale:100,accessible:stored.accessible===true,contrast:stored.contrast===true,motion:stored.motion===true}; } catch { storageAvailable=false; }
const media = window.matchMedia('(prefers-color-scheme: dark)');
const narrowMedia = window.matchMedia('(max-width: 760px)');
const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
let lastFocus;
let menuOpen=false;
let role='client', page='home';
let identityState={user:null,csrf:null,demoMode:false,loading:true,offline:location.protocol==='file:',error:null};
let authMode='password',authChallenge=null,staffData=null,staffError=null,staffLoading=false;
let shopCategory='Все', query='';
const dateParts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
const part=n=>dateParts.find(p=>p.type===n).value;
const today=`${part('year')}-${part('month')}-${part('day')}`;
let selectedDate=today;
let calendarMonth=new Date(`${today}T12:00:00Z`);

function applyPrefs(){
  const root=document.documentElement;
  root.dataset.theme=prefs.theme==='auto'?(media.matches?'night':'day'):prefs.theme;
  root.dataset.contrast=prefs.contrast?'high':'normal';
  root.dataset.accessible=String(prefs.accessible);
  root.dataset.reduceMotion=String(prefs.motion||prefs.accessible);
  root.style.fontSize=`${prefs.scale}%`;
  document.querySelector('meta[name=theme-color]').content=root.dataset.theme==='night'?'#182238':'#faf7f0';
}
function savePrefs(){
  try {localStorage.setItem('krinzh.ui.v1',JSON.stringify(prefs));storageAvailable=true;}catch{storageAvailable=false;}
  applyPrefs();
  document.querySelector('#announcement').textContent=storageAvailable?'Настройки сохранены.':'Настройки применены. Браузер не разрешил их сохранить.';
}
media.addEventListener('change',()=>{if(prefs.theme==='auto')applyPrefs();});
applyPrefs();

const link=(route,label,cls='')=>`<a href="#/${role}/${route}" class="${cls}">${label}</a>`;
const button=(action,label,cls='outline',extra='')=>`<button class="button ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const iconButton=(action,name,label,cls='')=>`<button class="icon-btn ${cls}" data-action="${action}" aria-label="${label}">${icon(name)}<span class="action-label">${label}</span></button>`;
const stageNote=(stage,desc='')=>`<div class="stage-note"><span class="tag">Этап ${stage}</span><strong>Предпросмотр раздела.</strong> ${desc||'Работа с данными появится на соответствующем этапе. Сейчас можно проверить структуру и навигацию.'}</div>`;
const heading=(title,desc,action='')=>`<div class="page-heading"><div><h1>${title}</h1>${desc?`<p>${desc}</p>`:''}</div>${action}</div>`;
const empty=(name,title,desc,action='')=>`<div class="empty"><div class="empty-icon">${icon(name)}</div><h3>${title}</h3><p>${desc}</p>${action}</div>`;
const metric=(name,label,unit='')=>`<div class="metric"><div class="metric-label">${icon(name)}${label}</div><div class="metric-value">—${unit?` <span style="font-size:1rem">${unit}</span>`:''}</div><small>Данные ещё не подключены</small></div>`;

function moonArt(){return `<svg viewBox="0 0 460 350" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="274" cy="160" r="144" stroke="#5d6480" stroke-opacity=".35"/><circle cx="274" cy="160" r="117" stroke="#5d6480" stroke-opacity=".4"/><circle cx="274" cy="160" r="89" stroke="#5d6480" stroke-opacity=".35"/><path d="M302 61c-66-4-112 77-69 129 27 34 71 35 103 13-65 9-98-82-34-142Z" fill="#E9BD70"/><path d="m356 76 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" fill="#d5c6e7"/><path d="m173 120 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#e9bd70"/><path d="m304 242 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" fill="#f4e9d3"/><circle cx="392" cy="162" r="2" fill="#e9bd70"/><circle cx="208" cy="50" r="2" fill="#e9bd70"/><circle cx="166" cy="213" r="1.5" fill="#e9bd70"/><circle cx="345" cy="32" r="1.5" fill="#d5c6e7"/><path d="M72 350c51-91 101-121 185-80s123 17 203-24v104Z" fill="#3e4362"/><path d="M155 350c66-66 144-47 198-67s72-26 107-19v86Z" fill="#6b6487"/><path d="M273 350c67-31 125-24 187-60v60Z" fill="#a99bcb"/></svg>`;}
function art(type){
  const forms={
    course:`<rect width="500" height="230" fill="#ddd5e9"/><circle cx="380" cy="68" r="45" fill="#f5ebd7"/><path d="M0 180Q90 60 190 150T390 150T550 120V230H0Z" fill="#b2a1c9"/><path d="M0 220Q100 130 210 197T500 160V230H0Z" fill="#8c7ea6"/><path d="M200 45c-18 25-8 49 20 52-36 11-63-31-39-55Z" fill="#faf2dd"/><path d="m270 70 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" fill="#faf2dd"/>`,
    retreat:`<rect width="500" height="230" fill="#e6dfc9"/><circle cx="355" cy="65" r="38" fill="#e9bd70"/><path d="M0 153Q90 113 190 147T500 114V230H0Z" fill="#a9b5a2"/><path d="m40 195 80-112 80 112Z" fill="#4c6b5b"/><path d="m65 178 55-78 55 78Z" fill="#6f8872"/><path d="m308 160 42-85 42 85Z" fill="#607964"/><path d="M0 230q100-55 240-28t260-12v40Z" fill="#7f9989"/><path d="M240 230c32-21 73-43 50-67" stroke="#f2ead8" stroke-width="15" fill="none"/>`,
    individual:`<rect width="500" height="230" fill="#e6caa7"/><circle cx="370" cy="65" r="40" fill="#f4e9d3"/><path d="M0 205q135-41 250 0t250-4v29H0Z" fill="#c59c7d"/><path d="M125 196v-67a50 50 0 0 1 100 0v67" fill="#9c765f"/><path d="M270 196v-85a36 36 0 0 1 72 0v85" fill="#b68c6e"/><path d="M170 197V99m135 98v-95" stroke="#f4e9d3" stroke-width="2"/><path d="M170 140c-30-13-37-35-32-53 28 8 39 28 32 53Zm0 26c25-9 39-27 33-46-27 4-40 23-33 46Z" fill="#d5c3a2"/><path d="m305 146-24-30m24 13 22-29" stroke="#f4e9d3" stroke-width="2"/>`,
    pillow:`<rect width="500" height="230" fill="#e9e3da"/><ellipse cx="250" cy="184" rx="135" ry="17" fill="#c9c0b4"/><path d="M122 91q36-29 128-17t127 20l-7 81q-62 16-129 1t-116-4Z" fill="#faf7f1"/><path d="M127 96q51-13 121-4t119 10m-232 58q67-7 111 3t110 1" fill="none" stroke="#d5cabe" stroke-width="2"/>`,
    blanket:`<rect width="500" height="230" fill="#ddd5e9"/><ellipse cx="250" cy="190" rx="147" ry="14" fill="#b5a8c6"/><path d="m117 57 225 5 44 117-239 9Z" fill="#817596"/><path d="m117 57 27 100 242 22-12-30-227-9Z" fill="#a99bcb"/><path d="m149 76 189 6m-179 20 189 6m-181 20 189 6m-169-57 23 62m23-60 22 63m24-60 23 64m24-61 23 65" fill="none" stroke="#c9bfd9" stroke-width="2"/><path d="m147 188 239-9-3-10-238 9Z" fill="#655b7a"/>`,
    mask:`<rect width="500" height="230" fill="#e6dfc9"/><ellipse cx="250" cy="176" rx="119" ry="12" fill="#c8bea9"/><path d="M159 95c-70-68-76 83-5 41m192-41c70-68 76 83 5 41" fill="none" stroke="#9b87b4" stroke-width="13"/><path d="M148 88c21-26 67-28 102-8 35-20 81-18 102 8 24 30 9 77-24 79-31 2-55-29-78-29s-47 31-78 29c-33-2-48-49-24-79Z" fill="#a99bcb"/><path d="M157 95c19-20 57-22 93-3 36-19 74-17 93 3m-176 58c34-3 52-28 83-28s49 25 83 28" fill="none" stroke="#d7cce5" stroke-width="2"/>`,
    audio:`<rect width="500" height="230" fill="#344b50"/><circle cx="250" cy="115" r="80" stroke="#688583"/><circle cx="250" cy="115" r="58" stroke="#8aa49a"/><circle cx="250" cy="115" r="36" fill="#c5d0ba"/><path d="m244 104 18 11-18 11Z" fill="#344b50"/><path d="M94 111v9m12-21v33m12-42v51m264-30v9m12-21v33m12-42v51" stroke="#9db6a6" stroke-width="3" stroke-linecap="round"/>`,
  };
  return `<div class="card-art"><svg viewBox="0 0 500 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${forms[type]||forms.course}</svg></div>`;
}
function productCard(p){return `<article class="card">${art(p.art)}<div class="card-body"><span class="tag">${p.tag}</span><h3>${p.title}</h3><p>${p.subtitle}</p><div class="card-bottom"><span class="price">${p.price}</span>${button('product','Подробнее','outline small',`data-product="${p.id}"`)}</div></div></article>`;}

function sidebar(){return `<aside class="sidebar ${menuOpen?'open':''}" id="sidebar" aria-label="Боковая навигация"><a class="brand" href="#/${role}/home" aria-label="Кринж & co — главная"><img src="./assets/mark.svg" alt="" width="39" height="39"><div><div class="brand-name">Кринж <span>& co</span></div><small>Центр здорового сна</small></div></a><label class="sidebar-role">Просмотр интерфейса<select data-role-select aria-label="Просмотр интерфейса">${Object.entries(roles).map(([v,n])=>`<option value="${v}" ${v===role?'selected':''}>${n}</option>`).join('')}</select></label><div class="nav-label">${role==='client'?'Ваше пространство':role==='specialist'?'Рабочее пространство':'Управление компанией'}</div><nav class="nav">${navs[role].map(([route,label,name])=>`<a href="#/${role}/${route}" class="${page===route?'active':''}" ${page===route?'aria-current="page"':''}>${icon(name)}<span>${label}</span></a>`).join('')}</nav><div class="sidebar-bottom"><nav class="nav" aria-label="Помощь и настройки">${[['support','Поддержка','chat'],['settings','Настройки','settings']].filter(([p])=>!navs[role].some(n=>n[0]===p)).map(([route,label,name])=>`<a href="#/${role}/${route}" class="${page===route?'active':''}" ${page===route?'aria-current="page"':''}>${icon(name)}<span>${label}</span></a>`).join('')}</nav></div></aside>`;}
function mobileNav(){const items=role==='client'?[['home','Главная','home'],['shop','Магазин','bag'],['sleep','Мой сон','moon'],['learning','Обучение','book'],['profile','Профиль','user']]:role==='specialist'?[['home','Сегодня','home'],['calendar','Календарь','calendar'],['clients','Клиенты','users'],['reviews','Отзывы','star'],['settings','Настройки','settings']]:[['home','Обзор','chart'],['crm','CRM','layers'],['orders','Заказы','bag'],['calendar','Календарь','calendar'],['settings','Настройки','settings']];return `<nav class="mobile-nav" aria-label="Основные разделы">${items.map(([p,t,i])=>`<a href="#/${role}/${p}" class="${page===p?'active':''}" ${page===p?'aria-current="page"':''}>${icon(i)}<span>${t}</span></a>`).join('')}</nav>`;}
function communityLink(place){return `<a class="community-link community-${place}" href="https://vk.ru/club242005593" target="_blank" rel="noopener noreferrer" aria-label="Наше сообщество ВКонтакте (откроется в новой вкладке)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="6" fill="currentColor"/><path d="M5.2 7.5h2.5c.2 3.2 1.5 4.5 2.5 4.8V7.5h2.3v2.8c1-.1 2.1-1.4 2.5-2.8h2.4c-.4 1.7-1.7 3-2.6 3.5 1 .5 2.5 1.7 3.1 3.6h-2.6c-.5-1.4-1.7-2.5-2.8-2.6v2.6h-.3c-4.1 0-6.5-2.8-7-7.1Z" fill="var(--vk-icon-ink,#fff)"/></svg><span>Мы ВКонтакте</span></a>`;}
function shell(content){
  document.body.dataset.screen=`${role}/${page}`;
  requestAnimationFrame(refreshAtmosphere);
  const date=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long',weekday:'long'}).format(new Date());
  app.innerHTML=`${sidebar()}${menuOpen?'<div class="menu-backdrop" data-action="close-menu"></div>':''}<div class="shell"><header class="topbar">${iconButton('menu','menu','Открыть меню','menu-button')}<div class="topbar-greet"><div class="greeting">${role==='client'?'Добро пожаловать!':role==='specialist'?'Пространство специалиста':'Кабинет администратора'}</div><div class="topbar-date">${date} · Волгоград</div></div><div class="top-actions">${communityLink('header')}<label class="role-control">Просмотр интерфейса<select class="role-select" data-role-select>${Object.entries(roles).map(([v,n])=>`<option value="${v}" ${v===role?'selected':''}>${n}</option>`).join('')}</select></label>${iconButton('theme',document.documentElement.dataset.theme==='night'?'sun':'moon','Сменить тему','theme-toggle')}<a class="icon-btn cart-top" href="#/${role}/${role==='client'?'cart':'notifications'}" aria-label="${role==='client'?'Корзина':'Уведомления'}">${icon(role==='client'?'bag':'bell')}<span class="action-label">${role==='client'?'Корзина':'Уведомления'}</span></a><a href="#/${role}/profile" class="avatar profile-action" aria-label="Профиль">${icon('user')}</a></div></header><main class="main" id="main" tabindex="-1">${content}</main><footer class="footer site-footer">${communityLink('footer')}<span class="footer-copyright">© ${part('year')} Кринж & co · Пространство здорового сна</span><nav class="footer-links" aria-label="Ссылки в подвале">${link('settings','Доступность и оформление')}${link('privacy','Конфиденциальность')}${link('about','О приложении')}</nav></footer></div>${mobileNav()}`;
  const menuButton=app.querySelector('[data-action=menu]');if(menuButton){menuButton.setAttribute('aria-expanded',String(menuOpen));menuButton.setAttribute('aria-controls','sidebar');}
  const drawer=app.querySelector('.sidebar');
  drawer.insertAdjacentHTML('afterbegin',iconButton('close-menu','close','Закрыть меню','drawer-close'));
  syncDrawer();
  decorateIdentity();
  commerceUi.badge();notificationsUi.badge();
}

function syncDrawer(){
  const drawer=app.querySelector('.sidebar');if(!drawer)return;
  drawer.inert=narrowMedia.matches&&!menuOpen;
  drawer.setAttribute('aria-hidden',String(narrowMedia.matches&&!menuOpen));
  if(narrowMedia.matches&&menuOpen){drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');}
  else{drawer.removeAttribute('role');drawer.removeAttribute('aria-modal');}
  app.querySelector('.shell').inert=narrowMedia.matches&&menuOpen;
  app.querySelector('.mobile-nav').inert=narrowMedia.matches&&menuOpen;
}
narrowMedia.addEventListener('change',()=>{menuOpen=false;render();});

function clientHome(){return `<section class="hero"><div class="hero-copy"><div class="eyebrow">${icon('star')} Ваше время заботиться о себе</div><h1>Пора вернуть<br>себе сон</h1><p>Забота о себе начинается<br>с полноценного отдыха.</p>${link('programs','Подобрать программу','button gold')}</div><div class="hero-art">${moonArt()}</div><span class="hero-caption">ХОРОШАЯ НОЧЬ НАЧИНАЕТСЯ ДНЁМ</span></section><p class="intro-line">${icon('heart')} Уже 15 лет помогаем находить время для полноценного отдыха.</p><section class="section"><div class="grid grid-3 quick-grid">${[['sleep','moon','Мой сон','Узнайте свой ритм отдыха','Открыть дневник'],['learning','book','Моё обучение','Знания для полезных привычек','Перейти к обучению'],['audio','headphones','Минуты тишины','Практики для спокойного вечера','Открыть аудиобиблиотеку']].map(([r,i,t,d,a])=>`<a class="quick-card" href="#/client/${r}"><span class="round-icon">${icon(i)}</span><div><h3>${t}</h3><p>${d}</p><span class="tiny-action">${a}</span></div></a>`).join('')}</div></section><section class="section"><div class="section-heading"><h2>Найдите свой путь к отдыху</h2>${link('programs','Все программы','text-link')}</div><div class="grid grid-3 program-grid">${products.slice(0,3).map(productCard).join('')}</div></section><section class="section two-panels"><div class="ritual"><div class="ritual-mark" aria-hidden="true">☾</div><div><h3>Маленький вечерний ритуал</h3><p>Отложите дела. Приглушите свет.<br>Дайте себе разрешение отдохнуть.</p>${link('audio','Найти практику для себя')}</div></div><div class="library-callout">${icon('book')}<div><h3>Знания, которыми делимся</h3><p>Памятки и простые шаги к полезным привычкам.</p>${link('library','Открыть бесплатную библиотеку')}</div></div></section><section class="section"><div class="section-heading"><h2>Рядом, когда нужно</h2></div><div class="grid grid-3 link-grid">${[['appointments','calendar','Встреча со специалистом'],['locations','location','Наши центры'],['broadcasts','play','Эфиры и сообщество VK']].map(([r,i,t])=>link(r,`${icon(i)}<span>${t}</span>`)).join('')}</div></section>`;}

function calendar(){
  const y=calendarMonth.getUTCFullYear(),m=calendarMonth.getUTCMonth();
  const title=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(calendarMonth);
  const offset=(new Date(Date.UTC(y,m,1)).getUTCDay()+6)%7;
  const days=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  return `<div class="card"><div class="calendar-head"><h2 style="font-size:1.15rem;text-transform:capitalize">${title}</h2><div style="display:flex;gap:7px">${iconButton('prev-month','left','Предыдущий месяц')}${iconButton('next-month','right','Следующий месяц')}</div></div><div class="calendar-week">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>`<span>${d}</span>`).join('')}</div><div class="calendar-days">${'<span class="calendar-day blank"></span>'.repeat(offset)}${Array.from({length:days},(_,i)=>{const date=`${y}-${String(m+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`;return `<button class="calendar-day ${date===today?'today':''} ${date===selectedDate?'selected':''}" data-action="select-date" data-date="${date}" aria-label="${i+1} ${title}${date===today?', сегодня':''}" aria-pressed="${date===selectedDate}">${i+1}</button>`;}).join('')}</div><div class="calendar-selection">${new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${selectedDate}T12:00:00Z`))} · расписание ещё не подключено</div></div>`;
}
function specialistHome(){return `${heading('Всё важное на сегодня','Спокойный ритм работы начинается с понятного плана.')}${stageNote(11,'Здесь будут встречи, назначенные клиенты и статистика специалиста.')}<div class="grid grid-3">${metric('calendar','Встречи сегодня')}${metric('users','Назначенные клиенты')}${metric('star','Средняя оценка')}</div><section class="section grid grid-2">${calendar()}<div class="card"><div class="panel-header"><h2>Ближайшая встреча</h2>${link('calendar','Календарь','text-link')}</div>${empty('calendar','Здесь появится ваша встреча','После подключения записи вы увидите клиента, время, формат и статус консультации.')}</div></section><section class="section"><div class="section-heading"><h2>Рабочее пространство</h2></div><div class="grid grid-3 link-grid">${[['clients','users','Назначенные клиенты'],['reviews','star','Обратная связь']].map(([r,i,t])=>link(r,`${icon(i)}<span>${t}</span>`)).join('')}</div></section>`;}
function adminHome(){const available=navs.admin.filter(([r])=>identityState.user?.pages.includes('*')||identityState.user?.pages.includes(r));return heading('Рабочее пространство','Доступные разделы вашей роли.')+'<div class="grid grid-3 link-grid">'+available.filter(([r])=>r!=='home').map(([r,t,i])=>link(r,icon(i)+'<span>'+t+'</span>')).join('')+'</div>';}

function settings(){return `${heading('Настройки','Сделайте пространство удобным для себя.')}<div class="settings-stack"><section class="card settings-card"><h2>Оформление</h2><p>Дневной, ночной или системный режим.</p><div class="option-row">${[['day','sun','Дневная'],['night','moon','Ночная'],['auto','settings','Автоматически']].map(([v,i,t])=>`<button class="choice" data-action="set-theme" data-value="${v}" aria-pressed="${prefs.theme===v}">${icon(i)}${t}</button>`).join('')}</div></section><section class="card settings-card"><h2>Доступность</h2><p>Настройки сохраняются в этом браузере. Масштаб устройства также поддерживается.</p>${switchRow('accessible','Версия для слабовидящих','Крупные элементы, подписи к иконкам и меньше анимации.',prefs.accessible)}<div style="padding:18px 0"><label style="margin-bottom:12px">Размер текста</label><div class="option-row">${[100,115,130].map(v=>`<button class="choice" data-action="scale" data-value="${v}" aria-pressed="${prefs.scale===v}">${v}%</button>`).join('')}</div></div>${switchRow('contrast','Повышенный контраст','Более чёткие границы и контрастный текст.',prefs.contrast)}${switchRow('motion','Снизить анимацию','Без плавных переходов и прокрутки.',prefs.motion||prefs.accessible)}</section><section class="card settings-card"><h2>Просмотр кабинетов</h2><p>На этапе дизайна можно свободно изучить три интерфейса. Это не вход в систему и не изменение прав пользователя.</p><div class="option-row">${Object.entries(roles).map(([v,n])=>`<a class="choice" href="#/${v}/home" ${v===role?'aria-current="true"':''}>${n}</a>`).join('')}</div></section><section class="card settings-card"><h2>Сброс оформления</h2><p>Вернуть дневную тему и стандартный размер текста.</p>${button('reset-settings','Вернуть стандартные настройки','outline')}${!storageAvailable?'<p class="storage-warning">Браузер не разрешил сохранить настройки. Они действуют до перезагрузки.</p>':''}</section></div>`;}
function switchRow(id,title,desc,on){return `<div class="switch-row"><div><strong id="label-${id}">${title}</strong><p id="desc-${id}">${desc}</p></div><button class="switch" role="switch" aria-checked="${on}" aria-labelledby="label-${id}" aria-describedby="desc-${id}" data-action="toggle-pref" data-value="${id}"></button></div>`;}

function catalogPage(isPrograms=false){return `${heading(isPrograms?'Программы заботы о себе':'Магазин сна',isPrograms?'Разные форматы. Одна цель — больше времени для отдыха.':'Всё для спокойных вечеров и доброго утра.')}${stageNote(isPrograms?12:5,isPrograms?'Показаны примеры программ. Покупки и заявки пока недоступны. Цены программ взяты из ТЗ.':'Цены товаров — округлённые рыночные ориентиры, проверенные 02.12.2026. Источники указаны в карточках. Наличие и покупка пока не подключены.')}<div class="toolbar"><div class="search-wrap">${icon('search')}<input type="search" id="catalog-search" placeholder="${isPrograms?'Найти программу':'Поиск по примерам карточек'}" value="${escape(query)}" aria-label="Поиск по примерам карточек"></div></div>${!isPrograms?`<div class="chips" aria-label="Категории примеров">${['Все','Товары','Аудио','Обучение','Программы'].map(v=>`<button class="chip" aria-pressed="${shopCategory===v}" data-action="category" data-value="${v}">${v}</button>`).join('')}</div>`:''}<p class="sr-only" role="status" id="search-status"></p><div id="product-grid" class="grid grid-3 program-grid">${filteredProducts(isPrograms)}</div>`;}
function filteredProducts(isPrograms){const list=products.filter(p=>(!isPrograms||['course','retreat','individual'].includes(p.id))&&(isPrograms||shopCategory==='Все'||p.kind===shopCategory)&&`${p.title} ${p.subtitle}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')));return list.length?list.map(productCard).join(''):`<div class="card" style="grid-column:1/-1">${empty('search','Ничего не найдено','Попробуйте другое название или категорию.',button('clear-search','Сбросить поиск','outline small'))}</div>`;}

function sleepPage(){return `${heading('Мой сон','Ваш личный дневник отдыха. Без оценок и спешки.')}${stageNote(10,'Записи и статистика пока не подключены. Дневник будет доступен только вам; передача специалисту потребует отдельного согласия.')}<div class="grid grid-3">${metric('moon','Последний сон','ч')}${metric('clock','Средняя продолжительность','ч')}${metric('star','Самочувствие')}</div><section class="section grid grid-2"><div class="card"><div class="panel-header"><h2>Как прошла ваша ночь?</h2></div>${empty('moon','Здесь начнётся ваш дневник','Добавление записей и анализ привычек появятся на этапе 10.',button('stage-info','О дневнике','outline','data-stage="10"'))}</div><div class="card"><div class="panel-header"><h2>Ваш ритм сна</h2><span class="tag">Личные данные</span></div><div class="chart-empty"><p>Нужны ваши записи о сне</p></div></div></section><section class="section"><div class="ritual">${icon('shield')}<div><h3>Пространство только для вас</h3><p>Дневник не передаётся сотрудникам автоматически. Это инструмент наблюдения за привычками, а не медицинская диагностика.</p>${link('privacy','Подробнее о приватности')}</div></div></section>`;}

function crm(){const steps=['Новый контакт','Новая заявка','Первый контакт','Выявление потребности','Подбор продукта','Коммерческое предложение','Ожидает решения','Ожидает оплаты','Успешная продажа','Отказ'];return `${heading('CRM и сделки','Общая история клиента — от первого обращения до покупки.',link('clients','Открыть клиентскую базу','button'))}${stageNote(13,'Клиентская база и карточки уже работают. Создание сделок, перемещение по воронке и автоматизации появятся на этапе 13.')}<div class="kanban" tabindex="0" role="region" aria-label="Воронка продаж, прокручивается по горизонтали">${steps.map(s=>`<section class="kanban-col"><h3>${s}<span class="count">—</span></h3><p>Сделки ещё не подключены</p></section>`).join('')}</div>`;}
function profile(){return `${heading('Мой профиль','Ваши материалы, записи и настройки в одном месте.')}${stageNote(3,'Вход и данные профиля появятся на этапе авторизации. Реальная учётная запись сейчас не используется.')}<div class="grid grid-2"><section class="card"><div class="profile-block"><span class="avatar">${icon('user')}</span><div><h2>Гостевой просмотр</h2><p class="muted">${roles[role]} · предпросмотр интерфейса</p></div></div>${[['orders','bag','Мои заказы'],['learning','book','Моё обучение'],['audio','headphones','Мои аудио'],['appointments','calendar','Мои записи'],['favorites','heart','Избранное']].filter(([r])=>role==='client'||r==='orders'&&role==='admin').map(([r,i,t])=>link(r,`<span>${icon(i)}${t}</span>`,'list-link')).join('')}</section><section class="card"><div class="panel-header"><h2>Удобство и помощь</h2></div>${[['settings','settings','Оформление и доступность'],['notifications','bell','Уведомления'],['support','chat','Поддержка'],['privacy','shield','Приватность']].map(([r,i,t])=>link(r,`<span>${icon(i)}${t}</span>`,'list-link')).join('')}</section></div>`;}

function generic(){
  const [stage,title,desc]=pageInfo[page]||[3,'Раздел',''];
  if(page==='calendar')return `${heading(title,desc)}${stageNote(stage)}<div style="max-width:680px">${calendar()}</div>`;
  if(page==='broadcasts')return `${heading(title,desc)}${stageNote(stage,'Расписание и записи эфиров ещё не добавлены. Официальное сообщество можно открыть уже сейчас.')}<div class="card">${empty('play','Встречаемся во ВКонтакте','Здесь появятся анонсы и архив трансляций компании.','<a class="button" href="https://vk.ru/club242005593" target="_blank" rel="noopener noreferrer">Перейти в сообщество VK</a>')}</div>`;
  if(page==='locations')return `${heading(title,desc)}${stageNote(stage,'Предусмотрено 12 точек. Реальные адреса, контакты и координаты ещё не внесены.')}<div class="card">${empty('location','Здесь появятся наши центры','После заполнения справочника будут доступны карта, адреса, контакты и часы работы.')}</div>`;
  if(page==='audio'&&role==='client')return `${heading(title,desc)}${stageNote(stage,'Плеер и приобретённые аудио появятся на этапе 9. Ниже — пример оформления материала.')}<div class="grid grid-3">${productCard(products.find(p=>p.id==='quiet'))}</div>`;
  if(page==='learning')return `${heading(title,desc)}${stageNote(stage)}<div class="card">${empty('book','Ваши знания будут здесь','После покупки курс появится в этом разделе вместе с уроками и прогрессом.',link('programs','Посмотреть программы','button outline'))}</div>`;
  const tables={clients:['Клиент','Контакт','Ответственный','Статус'],tasks:['Задача','Клиент','Срок','Статус'],orders:['Заказ','Дата','Состав','Сумма','Статус'],inventory:['Товар','Артикул','На складе','Резерв','Доступно'],catalog:['Продукт','Категория','Стоимость','Публикация'],courses:['Курс','Модули','Доступ','Публикация'],staff:['Сотрудник','Роль','Подразделение','Доступ'],returns:['Заявка','Заказ','Причина','Статус'],journal:['Время','Сотрудник','Действие','Объект']};
  const table=tables[page];
  return `${heading(title,desc)}${stageNote(stage)}${['reports','stats'].includes(page)?`<div class="grid grid-3">${metric('chart','Показатели периода')}${metric('users','Клиенты')}${metric('calendar','Встречи')}</div><section class="section card"><div class="chart-empty"><p>Показатели появятся после подключения операций</p></div></section>`:table?`<div class="card table-wrap"><table><caption class="sr-only">${title} — каркас таблицы, данные не подключены</caption><thead><tr>${table.map(c=>`<th scope="col">${c}</th>`).join('')}</tr></thead><tbody><tr><td class="table-empty" colspan="${table.length}">Данные ещё не подключены · этап ${stage}</td></tr></tbody></table></div>`:`<div class="card">${empty(page==='cart'?'bag':page==='support'?'chat':page==='notifications'?'bell':page==='reviews'?'star':'layers',page==='cart'?'Ваша корзина пока пуста':page==='favorites'?'Сохраните то, что нравится':page==='support'?'Мы будем рядом':page==='notifications'?'Важные события появятся здесь':'Здесь появятся ваши материалы',page==='cart'?'Добавление товаров и оформление заказа появятся на этапе 6.':`Этот раздел подключим на этапе ${stage}. Сейчас доступен просмотр структуры.`,page==='cart'||page==='favorites'?link('shop','Посмотреть магазин','button outline'):'')}</div>`}`;
}

function about(){return `${heading('Что работает сейчас','Этапы 1–19 реализованы и проверены в локальном режиме.')}<div class="settings-stack"><section class="card settings-card"><h2>Работающие разделы</h2><ul><li>Вход, регистрация, роли, сотрудники и серверные сессии.</li><li>Клиентская база, CRM, профиль и история событий.</li><li>Единый каталог, корзина, промокоды и заказы.</li><li>Оплата картой и СБП без списания денег, возвраты и цифровые доступы.</li><li>Конструктор курсов, уроки, задания, результаты и прогресс.</li><li>Аудиобиблиотека, плеер, таймер, избранное и история.</li><li>Дневник сна, календарь, статистика и передача выбранных сведений специалисту по отдельному согласию.</li><li>Расписание специалистов, запись, подтверждение, перенос, отмена и личные рабочие заметки.</li><li>Индивидуальные заявки, выездные программы и бронь мест.</li><li>Воронка CRM, задачи, коммуникации, сегменты, импорт и автоматизация.</li><li>Склад, доставка, частичные возвраты и бонусы.</li><li>Поддержка, отзывы, управление главной, библиотекой, эфирами и точками.</li><li>Уведомления, рассылки по согласию и аналитика с Excel.</li></ul></section><section class="card settings-card"><h2>Ограничения</h2><p>Реальные списания и отправка SMS не подключены. Авторские учебные и аудиоматериалы необходимо загрузить. Реальные адреса точек и остатки вносит владелец. SMS, телефония, внешние календари, доставка, VK API и фоновый push требуют настройки.</p></section></div>`;}
function privacy(){return `${heading('Ваши данные — под вашим контролем','Принципы будущей системы и границы текущего просмотра.')}<div class="settings-stack"><section class="card settings-card"><h2>На этапе дизайна</h2><p>Этот интерфейс не запрашивает телефон, пароль, банковские реквизиты или записи о сне. Локально в браузере сохраняются только настройки оформления и доступности. Они не являются профилем клиента.</p></section><section class="card settings-card"><h2>Дневник сна</h2><p>По принятой архитектуре дневник доступен только владельцу. Для передачи конкретной записи назначенному специалисту потребуется отдельное согласие со сроком действия. Администратор приложения не получает автоматический доступ.</p></section><section class="card settings-card"><h2>Перед реальным запуском</h2><p>Окончательная политика обработки данных, сведения об операторе и тексты согласий будут подготовлены до приёма реальных персональных данных. Эта страница описывает принципы приложения и не заменяет утверждённые документы компании.</p></section></div>`;}

function render(){
  if(identityState.loading){shell(empty('shield','Проверяем сеанс','Подключаемся к локальному серверу.'));return;}
  if(identityState.error){role='client';shell(`${heading('Сервер недоступен','Для текущей версии нужен работающий локальный сервер.')}<div class="card">${empty('shield','Запустите приложение','Откройте start-app.cmd в каталоге проекта, затем обновите страницу.',button('auth-retry','Повторить подключение','outline'))}</div>`);return;}
  if(!identityState.offline&&!identityState.user&&(role!=='client'||['profile','auth'].includes(page))){role='client';shell(authPage());return;}
  if(identityState.user&&role!==identityState.user.interface&&['home','auth'].includes(page)){go(`#/${identityState.user.interface}/home`);return;}
  if(identityState.user&&(role!==identityState.user.interface||!allowedPage(page)||page==='denied')){role=identityState.user.interface;page='denied';shell(`${heading('Нет доступа','Этот раздел не входит в ваши полномочия.')}<div class="card">${empty('shield','Данные не открыты','Права определяются сервером. Обратитесь к главному администратору, если нужен другой доступ.',link('home','В свой кабинет','button outline'))}</div>`);return;}
  const connectedCrm=identityState.user&&['clients','profile','journal'].includes(page)?crmUi.renderPage(page):null;
  const catalogContent=['shop','catalog','favorites'].includes(page)?catalogUi.page():null;
  const commerceContent=['cart','checkout','orders','pay','payments','access'].includes(page)?commerceUi.page():null;
  const courseContent=['courses','learning'].includes(page)?courseUi.page()+(page==='learning'&&!new URLSearchParams(location.hash.split('?')[1]||'').has('course')?'<section class="section" id="program-offers">'+programsUi.page()+'</section>':''):null;
  const audioContent=page==='audio'?audioUi.page():null;
  const sleepContent=['sleep','sleep-shared'].includes(page)?sleepUi.page():null;
  const appointmentContent=(page==='appointments'||page==='calendar'||role==='specialist'&&page==='home')?appointmentsUi.page():null;
  const programsContent=page==='programs'?programsUi.page():null;
  const salesContent=(['crm','tasks'].includes(page)&&role==='admin'||page==='messages'&&role==='client')?salesUi.page():null;
  const inventoryContent=['inventory','returns','loyalty'].includes(page)?inventoryUi.page():null;
  const careContent=['support','reviews'].includes(page)?careUi.page():null;
  const publicationContent=(page==='home'&&role==='client'||['site','library','broadcasts','locations'].includes(page))?contentUi.page():null;
  const noticesContent=['notifications','campaigns'].includes(page)?notificationsUi.page():null;
  const reportContent=(page==='reports'||page==='home'&&role==='admin'&&identityState.user?.permissions.some(p=>p.startsWith('reports.')))?reportsUi.page():null;
  const content=reportContent??noticesContent??publicationContent??careContent??inventoryContent??salesContent??programsContent??appointmentContent??sleepContent??audioContent??courseContent??commerceContent??catalogContent??connectedCrm??(page==='auth'?authPage():page==='staff'&&identityState.user?staffPage():page==='home'?(role==='client'?clientHome():role==='specialist'?specialistHome():adminHome()):page==='settings'?settings():page==='shop'?catalogPage():page==='programs'&&role==='client'?catalogPage(true):page==='sleep'?sleepPage():page==='crm'?crm():page==='profile'?(identityState.user?liveProfile():profile()):page==='about'?about():page==='privacy'?privacy():generic());
  shell(content);
  document.title=`${page==='home'?'Главная':page==='settings'?'Настройки':page==='profile'?'Профиль':page==='crm'?'CRM':pageInfo[page]?.[1]||'Кринж & co'} · Кринж & co`;
}
function navigate(){
  const [route,queryString='']=location.hash.replace(/^#\/?/,'').split('?');
  const [nextRole,nextPage]=route.split('/');
  if(nextRole==='specialist'&&['notes','stats'].includes(nextPage)){location.replace('#/specialist/calendar');return;}
  const signedIn=identityState.user;
  if(signedIn&&(!route||['home','auth'].includes(nextPage)&&nextRole!==signedIn.interface)){history.replaceState(null,'',`#/${signedIn.interface}/home`);navigate();return;}
  if(signedIn&&nextPage==='auth'){history.replaceState(null,'',`#/${signedIn.interface}/home`);navigate();return;}
  const allowed=new Set([...navs[nextRole||'client']||[],['checkout'],['pay'],['payments'],['access'],['profile'],['auth'],['settings'],['about'],['privacy'],['notifications'],['support'],...(nextRole==='client'?[['programs'],['cart'],['favorites'],['orders'],['messages'],['returns'],['loyalty'],['reviews']]:[])].map(v=>v[0]));
  if(!Object.hasOwn(roles,nextRole)||!allowed.has(nextPage)){location.replace('#/client/home');return;}
  role=nextRole;page=nextPage;menuOpen=false;query='';shopCategory='Все';
  if(page==='auth')authMode=new URLSearchParams(queryString).get('mode')==='register'?'register':'password';
  crmUi.prepare(page,new URLSearchParams(queryString));
  catalogUi.prepare(page,new URLSearchParams(queryString));
  commerceUi.prepare(page,new URLSearchParams(queryString));
  courseUi.prepare(page,new URLSearchParams(queryString));
  audioUi.prepare(page,new URLSearchParams(queryString));
  sleepUi.prepare(page,new URLSearchParams(queryString));
  appointmentsUi.prepare(page,new URLSearchParams(queryString));
  programsUi.prepare(page,new URLSearchParams(queryString));
  salesUi.prepare(page,new URLSearchParams(queryString));
  inventoryUi.prepare(page,new URLSearchParams(queryString));
  careUi.prepare(page,new URLSearchParams(queryString));
  contentUi.prepare(page,new URLSearchParams(queryString));
  notificationsUi.prepare(page,new URLSearchParams(queryString));
  reportsUi.prepare(page,new URLSearchParams(queryString));
  render();window.scrollTo({top:0,behavior:'instant'});
  document.querySelector('#main').focus({preventScroll:true});
  if(['shop','catalog','favorites'].includes(page))catalogUi.load();
  if(['cart','checkout','orders','pay','payments','access'].includes(page))commerceUi.load();
  if(['courses','learning'].includes(page))courseUi.load();
  if(page==='audio')audioUi.load();
  if(page==='programs'||page==='learning'&&!new URLSearchParams(queryString).has('course'))programsUi.load();
  if(page==='reports'||page==='home'&&role==='admin'&&identityState.user?.permissions.some(p=>p.startsWith('reports.')))reportsUi.load();
  if(['notifications','campaigns'].includes(page))notificationsUi.load();
  if(page==='home'&&role==='client'||['site','library','broadcasts','locations'].includes(page))contentUi.load();
  if(['support','reviews'].includes(page))careUi.load();
  if(['inventory','returns','loyalty'].includes(page))inventoryUi.load();
  if(['crm','tasks'].includes(page)&&role==='admin'||page==='messages'&&role==='client')salesUi.load();
  if(['sleep','sleep-shared'].includes(page))sleepUi.load();
  if(page==='appointments'||page==='calendar'||role==='specialist'&&page==='home')appointmentsUi.load();
  if(page==='staff'&&identityState.user&&allowedPage('staff'))loadStaff();
  if(['clients','profile','journal'].includes(page)&&identityState.user&&allowedPage(page))crmUi.load(page);
}
function showDialog(title,body){
  lastFocus=document.activeElement;
  modal.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${title}</h2>${iconButton('close-dialog','close','Закрыть окно')}</div><div class="dialog-body">${body}</div>`;
  modal.showModal();
}
function go(hash){
  if(location.hash!==hash)history.pushState(null,'',hash);
  navigate();
  commerceUi.refreshBadge();notificationsUi.refresh();
}
modal.addEventListener('close',()=>{if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();}});

function rerenderKeepingFocus(action,value){
  render();
  const match=[...app.querySelectorAll(`[data-action="${action}"]`)].find(el=>!value||el.dataset.value===value);
  match?.focus({preventScroll:true});
}
document.addEventListener('click',event=>{
  if(event.target.closest('.skip-link')){event.preventDefault();document.querySelector('#main').focus();document.querySelector('#main').scrollIntoView();return;}
  const target=event.target.closest('[data-action]');if(!target)return;
  const action=target.dataset.action,value=target.dataset.value;
  if(action==='close-dialog'){modal.close();return;}
  if(action==='menu'||action==='close-menu'){menuOpen=action==='menu'?!menuOpen:false;render();(menuOpen?document.querySelector('.sidebar a'):document.querySelector('[data-action=menu]'))?.focus();return;}
  if(action==='theme'){prefs.theme=document.documentElement.dataset.theme==='night'?'day':'night';savePrefs();rerenderKeepingFocus(action);return;}
  if(action==='set-theme'){prefs.theme=value;savePrefs();rerenderKeepingFocus(action,value);return;}
  if(action==='scale'){prefs.scale=Number(value);savePrefs();rerenderKeepingFocus(action,value);return;}
  if(action==='toggle-pref'){
    if(value==='motion'&&prefs.accessible){prefs.motion=false;prefs.accessible=false;}else prefs[value]=!prefs[value];
    if(value==='accessible'){prefs.scale=prefs.accessible?115:100;prefs.contrast=prefs.accessible;}
    savePrefs();rerenderKeepingFocus(action,value);return;
  }
  if(action==='reset-settings'){prefs={...defaultPrefs};savePrefs();rerenderKeepingFocus(action);return;}
  if(action==='category'){shopCategory=value;render();document.querySelector(`[data-action=category][data-value="${value}"]`)?.focus();return;}
  if(action==='clear-search'){query='';shopCategory='Все';render();document.querySelector('#catalog-search')?.focus();return;}
  if(action==='prev-month'||action==='next-month'){calendarMonth=new Date(Date.UTC(calendarMonth.getUTCFullYear(),calendarMonth.getUTCMonth()+(action==='next-month'?1:-1),1));rerenderKeepingFocus(action);return;}
  if(action==='select-date'){selectedDate=target.dataset.date;render();document.querySelector(`[data-date="${selectedDate}"]`)?.focus();return;}
  if(action==='product'){
    const p=products.find(p=>p.id===target.dataset.product);if(!p)return;
    const priceReference=p.priceSource?`<p style="margin-top:12px;font-size:.875rem"><a class="text-link" href="${escape(p.priceSource)}" target="_blank" rel="noopener noreferrer">${escape(p.sourceLabel)}</a><br><span class="muted">Проверено 02.12.2026. Цена у продавца может измениться.</span></p>`:'';
    showDialog(p.title,`${art(p.art)}<span class="tag">${p.tag}</span><p style="margin-top:15px">${p.description}</p><ul>${p.details.map(d=>`<li>${d}</li>`).join('')}</ul><p class="price">${p.price}</p>${priceReference}<div class="notice">Предпросмотр карточки. Покупка или заявка появится на соответствующем этапе. Полный раздел — этап ${p.stage}.</div><a class="button" href="#/${role}/${p.kind==='Аудио'?'audio':p.kind==='Товары'?'shop':role==='client'?'programs':'catalog'}" data-action="close-dialog">Открыть раздел</a>`);return;
  }
  if(action==='stage-info')showDialog('Личный дневник сна','<p>На этапе 10 можно будет добавлять записи, смотреть календарь и статистику за 7, 30, 90 дней и год.</p><p>Дневник помогает замечать привычки. Он не ставит диагнозов и не заменяет консультацию специалиста.</p><div class="notice">Сейчас открыт визуальный каркас. Записи не создаются.</div>');
});
document.addEventListener('input',event=>{
  if(event.target.id==='catalog-search'){
    query=event.target.value;
    document.querySelector('#product-grid').innerHTML=filteredProducts(page==='programs');
    document.querySelector('#search-status').textContent=`Результатов: ${document.querySelectorAll('#product-grid article').length}`;
  }
});
document.addEventListener('change',event=>{if(event.target.matches('[data-role-select]'))location.hash=`#/${event.target.value}/home`;});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&menuOpen){menuOpen=false;render();document.querySelector('[data-action=menu]')?.focus();return;}
  if(event.key==='Tab'&&menuOpen&&narrowMedia.matches){
    const items=[...document.querySelector('.sidebar').querySelectorAll('a,button,select')].filter(el=>el.getClientRects().length&&!el.disabled);
    const first=items[0],last=items.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
});
window.addEventListener('hashchange',navigate);
// Stage 3 identity: all credentials and permissions are handled by the HTTP API.
function allowedPage(route){if(route==='payments'||route==='pay')return identityState.user?.pages.includes('orders')||identityState.user?.pages.includes('*');if(route==='access')return role==='client';return ['checkout','profile','auth','settings','about','privacy','notifications','support','denied'].includes(route)||identityState.user?.pages.includes('*')||identityState.user?.pages.includes(route);}
function decorateIdentity(){
  if(identityState.offline)return;
  app.querySelectorAll('.role-control,.sidebar-role').forEach(el=>el.remove());
  const user=identityState.user;
  const header=user?`${role!=='client'?`<span class="identity-label">${escape(user.roleLabel)}</span>`:''}${button('auth-logout','Выйти','outline small')}`:`<a class="button outline small" href="#/client/auth">Войти</a>`;
  app.querySelector('.top-actions')?.insertAdjacentHTML('afterbegin',header);
  app.querySelector('.prototype-bar')?.remove();
  if(user){if(role!=='client')app.querySelector('.cart-top')?.remove();if(!app.querySelector('.notice-link'))app.querySelector('.top-actions').insertAdjacentHTML('beforeend',`<a class="icon-btn notice-link" href="#/${role}/notifications" aria-label="Уведомления">${icon('bell')}<span class="notice-count"></span></a>`);
    app.querySelector('.greeting').textContent=displayName(user.display_name);
    app.querySelectorAll('.nav a,.mobile-nav a').forEach(el=>{const route=el.getAttribute('href').split('/').at(-1);if(!allowedPage(route))el.remove();});
  }
  app.querySelectorAll('.settings-card').forEach(el=>{if(el.querySelector('h2')?.textContent==='Просмотр кабинетов')el.remove();});
  if(page==='privacy')app.querySelector('.settings-card p').textContent='Приложение сохраняет учётные записи, хеши паролей, согласия и журнал действий в серверной базе. Браузер получает HttpOnly cookie сеанса и хранит настройки оформления. Реальные SMS не отправляются. Используйте вымышленные контакты: документы компании и рабочая инфраструктура ещё не подготовлены к реальным персональным данным.';
}
async function api(url,data,method){
  let response;
  try{response=await fetch(url,{method:method||(data?'POST':'GET'),credentials:'same-origin',headers:data?{'Content-Type':'application/json','X-CSRF-Token':identityState.csrf||''}:{},...(data?{body:JSON.stringify(data)}:{})});}
  catch{throw new Error('Нет соединения с сервером. Проверьте подключение и повторите попытку.');}
  let result;try{result=await response.json();}catch{throw new Error('Сервер авторизации недоступен. Попробуйте позже.');}
  if(!response.ok){const error=new Error(result.error||'Не удалось выполнить действие.');error.status=response.status;throw error;}
  return result;
}
function adoptSession(result){
  if(identityState.user?.id!==result.user?.id){staffData=null;staffError=null;authChallenge=null;crmUi.reset();catalogUi.reset();commerceUi.reset();courseUi.reset();audioUi.reset();sleepUi.reset();appointmentsUi.reset();programsUi.reset();salesUi.reset();inventoryUi.reset();careUi.reset();contentUi.reset();notificationsUi.reset();reportsUi.reset();}
  identityState={...identityState,...result,loading:false,error:null};
}
async function bootIdentity(){
  if(identityState.offline){identityState.loading=false;navigate();return;}
  try{adoptSession(await api('/api/session'));}catch(error){identityState.loading=false;identityState.error=error.message;}
  navigate();
  commerceUi.refreshBadge();notificationsUi.refresh();
}
function authPage(){
  if(identityState.user)return `${heading('Вы уже вошли',identityState.user.roleLabel)}${link('home','Открыть кабинет','button')}`;
  const isRegister=authMode==='register',isReset=authMode==='reset',isCode=authMode==='code';
  const title=isRegister?'Добро пожаловать':isReset?'Восстановить доступ':'Рады видеть вас снова';
  return `<div class="auth-layout"><section class="auth-welcome"><span class="eyebrow">Кринж & co</span><h1>Ваше пространство<br>заботы о себе</h1><p>Знания, поддержка и маленькие шаги к полноценному отдыху.</p><div class="auth-moon">${moonArt()}</div></section><section class="card auth-card"><h2>${title}</h2><p class="muted">${isRegister?'Создайте аккаунт, чтобы сохранять покупки и свой прогресс.':isReset?'Восстановите доступ к своему аккаунту.':'Войдите, чтобы продолжить.'}</p><div class="auth-tabs">${[['password','По паролю'],...(!identityState.presentation?[['code','По коду']]:[])].map(([v,n])=>`<button data-action="auth-mode" data-value="${v}" class="chip" aria-pressed="${authMode===v}">${n}</button>`).join('')}</div>${authChallenge?`<form data-auth-form="verify" class="auth-form"><label>Код подтверждения<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" required></label>${isReset?'<label>Новый пароль<input type="password" name="newPassword" autocomplete="new-password" minlength="10" maxlength="128" required></label>':''}${authChallenge.demoCode?`<div class="demo-code">Код подтверждения: <strong>${escape(authChallenge.demoCode)}</strong><small>Действует 10 минут. SMS не отправляется.</small></div>`:'<div class="notice">Отправка SMS не подключена. Используйте вход по паролю.</div>'}<p class="form-error" role="alert"></p><button class="button" type="submit">${isReset?'Сохранить новый пароль':'Подтвердить вход'}</button><button type="button" class="text-link" data-action="auth-mode" data-value="${authMode}">Запросить другой код</button></form>`:`<form data-auth-form="${isRegister?'register':isReset||isCode?'challenge':'login'}" class="auth-form">${isRegister?'<label>Имя<input name="name" autocomplete="name" minlength="2" maxlength="100" required></label><label>Телефон<input name="phone" type="tel" autocomplete="tel" placeholder="+7 000 000-00-20" required></label><label>Email (необязательно)<input name="email" type="email" autocomplete="email" placeholder="name@example.invalid"></label>':'<label>Телефон или email<input name="identifier" autocomplete="username" placeholder="client@krinzh.invalid" maxlength="254" required></label>'}${!isReset&&!isCode?`<label>Пароль<input type="password" name="password" autocomplete="${isRegister?'new-password':'current-password'}" minlength="${isRegister?'10':'1'}" maxlength="128" required></label>`:''}${isRegister?'<label class="check-label"><input type="checkbox" name="consent" required><span>Согласен на обработку указанных данных для создания аккаунта. <a class="text-link" href="#/client/privacy">Как хранятся данные</a></span></label><label class="check-label"><input type="checkbox" name="demoAcknowledged" required><span>Указываю вымышленные контактные данные.</span></label>':''}<p class="form-error" role="alert"></p><button class="button" type="submit">${isRegister?'Зарегистрироваться':isReset||isCode?'Получить код':'Войти'}</button></form>`}<div class="auth-links"><button class="text-link" data-action="auth-mode" data-value="${isRegister?'password':'register'}">${isRegister?'Уже есть аккаунт':'Создать аккаунт'}</button><button class="text-link" data-action="auth-mode" data-value="reset">Забыли пароль?</button></div></section></div>`;
}
function liveProfile(){const user=identityState.user;return `${heading('Мой профиль','Сведения вашей учётной записи.')}<div class="grid grid-2"><section class="card settings-card"><div class="profile-block"><span class="avatar">${icon('user')}</span><div><h2>${escape(user.display_name)}</h2>${role!=='client'?`<p class="muted">${escape(user.roleLabel)}</p>`:''}</div></div><dl class="profile-details"><dt>Телефон</dt><dd>${escape(user.phone||'Не указан')}</dd><dt>Email</dt><dd>${escape(user.email||'Не указан')}</dd></dl>${!identityState.presentation?button('password-dialog','Сменить пароль','outline'):''}${button('auth-logout','Выйти','outline')}</section><section class="card"><div class="panel-header"><h2>Удобство и помощь</h2></div>${[['settings','settings','Настройки'],['support','chat','Поддержка'],['privacy','shield','Приватность']].map(([r,i,t])=>link(r,`<span>${icon(i)}${t}</span>`,'list-link')).join('')}</section></div>`;}
function staffPage(){
  const manage=staffData?.canManage;
  return `${heading('Сотрудники','Роли, подразделения и доступ к приложению.',manage?button('staff-create','Добавить сотрудника',''): '')}<div class="stage-note">Изменение ролей, подразделения или статуса завершает сеансы сотрудника. Содержание дневника сна в этом разделе недоступно.</div>${staffError?`<div class="card">${empty('shield','Не удалось открыть список',escape(staffError),button('staff-reload','Повторить','outline'))}</div>`:!staffData?empty('users','Загружаем сотрудников','Проверяем ваши полномочия на сервере.'):`<div class="card table-wrap"><table><caption class="sr-only">Сотрудники и доступ</caption><thead><tr><th>Сотрудник</th><th>Роли</th><th>Подразделение</th><th>Доступ</th>${manage?'<th>Действия</th>':''}</tr></thead><tbody>${staffData.staff.map(u=>`<tr><td><strong>${escape(u.display_name)}</strong><br><span class="muted">${escape(u.email||u.phone)}</span></td><td>${u.roles.map(r=>escape(staffData.roles.find(x=>x.id===r)?.name||r)).join('<br>')}</td><td>${escape(staffData.departments.find(d=>d.id===u.department_id)?.name||'Вся компания')}</td><td><span class="tag ${u.status==='active'?'lav':''}">${u.status==='active'?'Активен':'Отключён'}</span></td>${manage?`<td><div class="staff-actions">${button('staff-edit','Изменить','outline small',`data-id="${escape(u.id)}"`)}${button('staff-status',u.status==='active'?'Отключить':'Включить','outline small',`data-id="${escape(u.id)}"`)}${button('staff-revoke','Завершить сеансы','outline small',`data-id="${escape(u.id)}"`)}</div></td>`:''}</tr>`).join('')||`<tr><td colspan="5" class="table-empty">Сотрудники не найдены в вашей области доступа.</td></tr>`}</tbody></table></div>`}`;
}
async function loadStaff(){
  if(staffLoading)return;const userId=identityState.user?.id;if(!userId)return;
  staffLoading=true;
  try{const result=await api('/api/staff');if(identityState.user?.id===userId){staffData=result;staffError=null;}}
  catch(error){staffError=error.message;if(error.status===401){adoptSession(await api('/api/session'));}}
  finally{staffLoading=false;if(['shop','catalog','favorites'].includes(page))catalogUi.load();
  if(page==='staff')render();}
}
function staffDialog(id){
  const user=id?staffData.staff.find(u=>u.id===id):null;
  showDialog(user?'Изменить сотрудника':'Новый сотрудник',`<form data-auth-form="staff" data-id="${escape(id||'')}" class="auth-form"><label>Имя<input name="name" value="${escape(user?.display_name||'')}" minlength="2" maxlength="100" required></label>${!user?'<label>Email<input name="email" type="email" autocomplete="off" placeholder="employee@example.invalid" required></label><label>Начальный пароль<input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="128" required></label>':''}<fieldset><legend>Роли</legend>${staffData.roles.map(r=>`<label class="check-label"><input type="checkbox" name="roles" value="${r.id}" ${user?.roles.includes(r.id)?'checked':''}><span>${escape(r.name)}</span></label>`).join('')}</fieldset><label>Подразделение<select name="departmentId"><option value="">Вся компания</option>${staffData.departments.map(d=>`<option value="${escape(d.id)}" ${user?.department_id===d.id?'selected':''}>${escape(d.name)}</option>`).join('')}</select></label><p class="form-error" role="alert"></p><button class="button" type="submit">Сохранить</button></form>`);
}
document.addEventListener('click',async event=>{
  const target=event.target.closest('[data-action]');if(!target)return;
  const action=target.dataset.action;
  if(action==='auth-mode'){authMode=target.dataset.value;authChallenge=null;if(page!=='auth')go('#/client/auth');else render();}
  if(action==='auth-retry'){identityState.loading=true;identityState.error=null;render();await bootIdentity();}
  if(action==='auth-logout'){try{adoptSession(await api('/api/auth/logout',{}));authMode='password';go('#/client/auth');}catch(error){showDialog('Не удалось выйти',`<p>${escape(error.message)}</p>`);}}
  if(action==='password-dialog')showDialog('Сменить пароль','<form data-auth-form="password" class="auth-form"><label>Текущий пароль<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>Новый пароль<input name="newPassword" type="password" autocomplete="new-password" minlength="10" maxlength="128" required></label><p class="muted">Другие сеансы будут завершены.</p><p class="form-error" role="alert"></p><button class="button" type="submit">Сохранить пароль</button></form>');
  if(action==='staff-create')staffDialog();
  if(action==='staff-edit')staffDialog(target.dataset.id);
  if(action==='staff-reload')loadStaff();
  if(action==='staff-status'||action==='staff-revoke'){
    const user=staffData.staff.find(u=>u.id===target.dataset.id);
    showDialog(action==='staff-revoke'?'Завершить сеансы':user.status==='active'?'Отключить доступ':'Включить доступ',`<p>${escape(user.display_name)}</p><p>Текущие сеансы будут завершены. ${action==='staff-status'&&user.status==='active'?'Повторный вход будет недоступен до включения.':'При активном доступе сотрудник сможет войти заново.'}</p><form data-auth-form="staff-access" data-id="${escape(user.id)}" data-operation="${action}" data-status="${user.status}" class="auth-form"><p class="form-error" role="alert"></p><button class="button" type="submit">Подтвердить</button></form>`);
  }
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('[data-auth-form]');if(!form)return;event.preventDefault();
  const values=Object.fromEntries(new FormData(form)),type=form.dataset.authForm,submit=form.querySelector('[type=submit]'),errorBox=form.querySelector('.form-error');
  if(form.dataset.busy)return;form.dataset.busy='true';submit.disabled=true;errorBox.textContent='';
  try{
    if(type==='login'){adoptSession(await api('/api/auth/login',values));go(`#/${identityState.user.interface}/home`);}
    if(type==='register'){const utm=JSON.parse(sessionStorage.getItem('krinzh_utm')||'{}');adoptSession(await api('/api/auth/register',{...values,utm,consent:values.consent==='on',demoAcknowledged:values.demoAcknowledged==='on'}));go('#/client/home');}
    if(type==='challenge'){authChallenge=await api('/api/auth/challenge',{identifier:values.identifier,purpose:authMode==='reset'?'reset':'login'});render();}
    if(type==='verify'){
      const result=await api('/api/auth/verify',{...values,challengeId:authChallenge.challengeId});adoptSession(result);authChallenge=null;
      if(result.reset){authMode='password';render();showDialog('Пароль обновлён','<p>Все предыдущие сеансы завершены. Войдите с новым паролем.</p>');}
      else{go(`#/${identityState.user.interface}/home`);}
    }
    if(type==='password'){adoptSession(await api('/api/auth/password',values));modal.close();render();showDialog('Пароль обновлён','<p>Пароль изменён, остальные сеансы завершены.</p>');}
    if(type==='staff'){
      const body={name:values.name,departmentId:values.departmentId,roles:new FormData(form).getAll('roles')};
      if(!form.dataset.id){body.email=values.email;body.password=values.password;}
      await api(`/api/staff${form.dataset.id?'/'+encodeURIComponent(form.dataset.id):''}`,body,form.dataset.id?'PATCH':'POST');modal.close();await loadStaff();
    }
    if(type==='staff-access'){await api('/api/staff/'+encodeURIComponent(form.dataset.id),form.dataset.operation==='staff-revoke'?{revokeSessions:true}:{status:form.dataset.status==='active'?'blocked':'active'},'PATCH');modal.close();await loadStaff();}
  }catch(error){errorBox.textContent=error.message;}
  finally{delete form.dataset.busy;submit.disabled=false;}
});
async function checkIdentity(){
  if(identityState.offline||identityState.loading||!identityState.user||document.visibilityState==='hidden')return;
  try{const before=JSON.stringify(identityState.user),result=await api('/api/session');adoptSession(result);if(JSON.stringify(identityState.user)!==before){if(!result.user){authMode='password';location.hash='#/client/auth';}render();}}
  catch{ /* A temporary network error does not pretend the user logged out. */ }
}
window.addEventListener('focus',checkIdentity);
document.addEventListener('visibilitychange',checkIdentity);
setInterval(checkIdentity,30_000);
const crmUi=createCrmUi({api,escape,icon,button,heading,empty,showDialog,closeDialog:()=>modal.close(),getUser:()=>identityState.user,getRole:()=>role,getPage:()=>page,render,adoptUser:adoptSession,onUnauthorized:async()=>{adoptSession(await api('/api/session'));if(!identityState.user)go('#/client/auth');}});
const catalogUi=createCatalogUi({api,escape,heading,button,art,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog,closeDialog:()=>modal.close()});
const reportsUi=createReportsUi({api,escape,heading,button,render,getUser:()=>identityState.user});
const notificationsUi=createNotificationsUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog});
const contentUi=createContentUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog});
const careUi=createCareUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog});
const inventoryUi=createInventoryUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,render,showDialog});
const salesUi=createSalesUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog});
const programsUi=createProgramsUi({api,escape,heading,button,getUser:()=>identityState.user,getRole:()=>role,render,showDialog});
const appointmentsUi=createAppointmentsUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog,dialog:modal});
const sleepUi=createSleepUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog});
const audioUi=createAudioUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog});
const courseUi=createCourseUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog});
const commerceUi=createCommerceUi({api,escape,heading,button,getPage:()=>page,getRole:()=>role,getUser:()=>identityState.user,render,showDialog});
try{const params=new URLSearchParams(location.search),utm={};for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'])if(params.get(k))utm[k]=params.get(k).slice(0,300);if(Object.keys(utm).length)sessionStorage.setItem('krinzh_utm',JSON.stringify(utm));}catch{}
bootIdentity();

if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js').catch(()=>{});
