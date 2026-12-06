ALTER TABLE users ADD COLUMN specialist_bio TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN specialist_approach TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN specialist_focus TEXT NOT NULL DEFAULT '';
ALTER TABLE library_materials ADD COLUMN author_label TEXT NOT NULL DEFAULT '';
ALTER TABLE library_materials ADD COLUMN source_url TEXT NOT NULL DEFAULT '';
ALTER TABLE library_materials ADD COLUMN cover TEXT NOT NULL DEFAULT '';
UPDATE products SET images_json='["/assets/original-course.svg"]',version=version+1 WHERE id='course';
UPDATE products SET images_json='["/assets/original-pillow.svg"]',version=version+1 WHERE id='pillow';
UPDATE products SET images_json='["/assets/original-blanket.svg"]',version=version+1 WHERE id='blanket';
UPDATE products SET images_json='["/assets/original-mask.svg"]',version=version+1 WHERE id='mask';
UPDATE products SET images_json='["/assets/original-individual.svg"]',version=version+1 WHERE id='individual';
UPDATE products SET images_json='["/assets/original-retreat.svg"]',version=version+1 WHERE id='retreat';
UPDATE products SET images_json='["/assets/practice-first.svg"]',version=version+1 WHERE id='practice-first';
UPDATE products SET images_json='["/assets/practice-release.svg"]',version=version+1 WHERE id='practice-release';
UPDATE products SET images_json='["/assets/practice-sleep.svg"]',version=version+1 WHERE id='practice-sleep';
UPDATE products SET images_json='["/assets/practice-evening.svg"]',version=version+1 WHERE id='practice-evening';
INSERT OR IGNORE INTO roles(id,name) VALUES('specialist','Специалист');
UPDATE users SET specialty='Привычки сна и дневник',specialist_bio='Помогает структурировать наблюдения за сном: время отхода ко сну, пробуждения, самочувствие утром и вечерние привычки. На встрече можно сформулировать понятные вопросы и выбрать небольшой шаг для следующей недели.',specialist_approach='Бережный разбор дневника без оценки и давления. Рекомендации обсуждаются с учётом вашего распорядка.',specialist_focus='Режим дня · Дневник сна · Постепенные изменения',specialist_photo=CASE WHEN specialist_photo='' THEN '/assets/specialist-elena.jpg' ELSE specialist_photo END,profile_version=profile_version+1 WHERE id='demo-specialist' AND is_demo=1;
INSERT OR IGNORE INTO users(id,display_name,email,created_at,is_demo,search_name) VALUES('specialist-irina','Ирина Соколова','specialist-irina@krinzh.invalid',1796500000000,1,'ирина соколова');
INSERT OR IGNORE INTO user_roles(user_id,role_id) VALUES('specialist-irina','specialist');
UPDATE users SET specialty='Вечерние практики расслабления',specialist_bio='Сопровождает знакомство с простыми практиками внимания к дыханию и ощущениям тела. Помогает подобрать удобную длительность вечерней паузы и встроить её в обычный день.',specialist_approach='Можно заниматься сидя, с открытыми глазами и в собственном темпе. Практику всегда можно остановить.',specialist_focus='Расслабление · Внимание к телу · Спокойный вечер',specialist_photo=CASE WHEN specialist_photo='' THEN '/assets/specialist-irina.jpg' ELSE specialist_photo END,profile_version=profile_version+1 WHERE id='specialist-irina' AND is_demo=1;
INSERT OR IGNORE INTO users(id,display_name,email,created_at,is_demo,search_name) VALUES('specialist-mikhail','Михаил Орлов','specialist-mikhail@krinzh.invalid',1796500000000,1,'михаил орлов');
INSERT OR IGNORE INTO user_roles(user_id,role_id) VALUES('specialist-mikhail','specialist');
UPDATE users SET specialty='Комфортное пространство для отдыха',specialist_bio='Помогает составить список изменений в спальне: освещение, шум, проветривание и удобство спального места. Вместе с клиентом расставляет приоритеты, начиная с доступных бытовых решений.',specialist_approach='Практичный подход: сначала меняем одну привычку или деталь комнаты, затем наблюдаем за результатом.',specialist_focus='Свет и шум · Уютная спальня · Вечерняя среда',specialist_photo=CASE WHEN specialist_photo='' THEN '/assets/specialist-mikhail.jpg' ELSE specialist_photo END,profile_version=profile_version+1 WHERE id='specialist-mikhail' AND is_demo=1;
INSERT OR IGNORE INTO users(id,display_name,email,created_at,is_demo,search_name) VALUES('specialist-anna','Анна Лебедева','specialist-anna@krinzh.invalid',1796500000000,1,'анна лебедева');
INSERT OR IGNORE INTO user_roles(user_id,role_id) VALUES('specialist-anna','specialist');
UPDATE users SET specialty='Личный маршрут заботы о себе',specialist_bio='Помогает сориентироваться в курсах, аудиопрактиках и форматах встреч. Обсуждает ожидания от программы и удобный темп участия, чтобы выбранный формат соответствовал реальной повседневной жизни.',specialist_approach='Совместный выбор небольших достижимых шагов. Можно задавать вопросы и менять темп по ходу программы.',specialist_focus='Выбор программы · Поддержка привычек · План заботы о себе',specialist_photo=CASE WHEN specialist_photo='' THEN '/assets/specialist-anna.jpg' ELSE specialist_photo END,profile_version=profile_version+1 WHERE id='specialist-anna' AND is_demo=1;
INSERT OR IGNORE INTO library_materials(id,title,category,body,kind,url,mime,status,author_label,source_url,cover,created_at) VALUES('sleep-article-rhythm','Сколько сна нужно и что говорит ваше утро','Основы здорового сна','Сон — это не только количество часов

Для взрослых 18–60 лет ориентир CDC — не менее семи часов сна в сутки. При этом длительность не заменяет качество: важно, насколько непрерывным был отдых и как вы чувствуете себя после пробуждения.

С чего начать

Несколько дней записывайте время засыпания и подъёма, ночные пробуждения и бодрость утром. Не пытайтесь получить «идеальную оценку»: дневник нужен, чтобы увидеть собственный ритм. Выберите посильное время подъёма и старайтесь сохранять его каждый день.

Одна привычка на неделю

Можно начать с небольшого изменения: отключать устройства за полчаса до сна, избегать обильной еды и алкоголя перед сном или перенести кофеин на более раннее время. Наблюдайте за самочувствием, а не только за часами.

Когда нужна помощь

Если трудности со сном повторяются или усталость сохраняется при достаточном времени отдыха, обсудите это с врачом. Дневник поможет описать проблему, но не поставит диагноз.

Материал подготовлен редакцией на основе рекомендаций CDC. Экспертный источник указан ниже.','text','','','published','Редакция Кринж & co · по рекомендациям CDC','https://www.cdc.gov/sleep/about/','/assets/article-rhythm.svg',1796550000000);
INSERT OR IGNORE INTO library_materials(id,title,category,body,kind,url,mime,status,author_label,source_url,cover,created_at) VALUES('sleep-article-evening','Как перейти от дел к спокойному засыпанию','Вечерние привычки','Вечеру нужен переход

NHS рекомендует выделять перед сном спокойное время — например, для чтения или тёплой ванны. Выберите привычный сигнал завершения дня: приглушите свет, уберите рабочие уведомления и оставьте дела до утра.

Не заставляйте себя уснуть

Ложитесь, когда появляется сонливость. Старайтесь вставать примерно в одно время, даже после неудачной ночи. Попытка «отоспаться» с сильным сдвигом подъёма может мешать привычному распорядку.

Что можно пересмотреть

Посмотрите, не попадают ли на поздний вечер кофе, чай, алкоголь, большая порция еды или активное использование телефона. Не меняйте всё сразу: выберите один фактор и понаблюдайте за ним несколько дней. Подготовьте удобные подушку, одеяло и матрас.

Поддержка вместо обещаний

Спокойная практика может стать приятной частью вечера, но не гарантирует быстрое засыпание. Если проблемы длятся месяцами, изменения привычек не помогают или недосып мешает справляться с днём, обратитесь к врачу. Не садитесь за руль при сонливости.

Это редакционный обзор рекомендаций NHS, а не индивидуальное назначение.','text','','','published','Редакция Кринж & co · по рекомендациям NHS','https://www.nhs.uk/conditions/insomnia/','/assets/article-evening.svg',1796550000001);
INSERT OR IGNORE INTO library_materials(id,title,category,body,kind,url,mime,status,author_label,source_url,cover,created_at) VALUES('sleep-article-room','Спальня, в которой легче настроиться на отдых','Пространство для сна','Три ориентира: темно, тихо, прохладно

NHLBI рекомендует поддерживать в спальне спокойную, тёмную и прохладную обстановку. Не обязательно начинать с покупок: сначала оцените, какие детали мешают именно вам.

Свет

Уменьшите яркость освещения перед сном. Если в окно попадает свет, подумайте о шторах или маске. Когда нужен ночник, выбирайте неяркий свет, достаточный для безопасного движения.

Звуки

Послушайте комнату вечером: шумит ли техника, слышна ли улица, приходят ли уведомления? Устраните доступные источники помех. Не делайте громкую музыку обязательным условием сна.

Температура и воздух

Проветрите комнату, если это безопасно и комфортно. Подберите одежду и одеяло, под которыми не жарко. Универсальная температура подходит не всем: ориентируйтесь на удобство и условия дома.

Маленький эксперимент

Меняйте по одной детали и отмечайте ощущения утром. Так легче понять, что действительно оказалось полезным. Если трудности сохраняются, одной настройки комнаты может быть недостаточно — обсудите сон со специалистом здравоохранения.

Материал редакции по рекомендациям NHLBI / NIH; ссылка на первоисточник — ниже.','text','','','published','Редакция Кринж & co · по рекомендациям NHLBI / NIH','https://www.nhlbi.nih.gov/health/sleep-deprivation/healthy-sleep-habits','/assets/article-room.svg',1796550000002);
