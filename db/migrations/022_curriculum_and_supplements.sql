INSERT OR IGNORE INTO courses(product_id,access_days) SELECT id,NULL FROM products WHERE id='course' AND kind='course';
INSERT OR IGNORE INTO course_modules(id,course_id,title,position) SELECT 'healthy-sleep-module-1','course','Знакомство со своим сном',0 WHERE EXISTS(SELECT 1 FROM courses WHERE product_id='course');
UPDATE course_modules SET title='Знакомство со своим сном' WHERE id='healthy-sleep-module-1' AND title='Модуль 1';
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-1-theory','healthy-sleep-module-1','Что будем наблюдать',1,1,1,'Что изучаем

Курс начинается не с требования спать идеально, а с знакомства с собственными привычками. Разделите наблюдения и оценки: «поздно закончил работу» — наблюдение, «я всё делаю неправильно» — оценка. Полезно замечать время отдыха, вечерние занятия и самочувствие утром, не пытаясь немедленно изменить всё.

Результат блока: вы сформулируете личный запрос и выберете один понятный ориентир. Курс носит образовательный характер: он не ставит диагнозов, не заменяет обследование и не назначает лечение. Если проблемы со сном стойкие или мешают повседневной жизни, стоит обсудить их с врачом.','[{"id": "check-1", "type": "choice", "prompt": "С чего разумнее начать знакомство со своим сном?", "options": ["С одного наблюдения и понятного личного запроса", "С требования немедленно спать идеально", "С самостоятельного подбора снотворных"], "answer": 0}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-1');
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-1-practice','healthy-sleep-module-1','Мой запрос на обучение',2,1,0,'Практическое задание

Запишите в двух-трёх предложениях, зачем вы пришли на курс. Затем выберите одну привычку, которую готовы наблюдать без оценки: например, время завершения работы или вечернее использование телефона. Не обещайте себе изменить весь режим за один день.

Шаблон: «Хочу лучше понять … . На этой неделе буду замечать … . Мне поможет …».

Итог: небольшой личный запрос и один наблюдаемый показатель. Вернуться к нему можно в заключительном модуле.','[{"id": "practice-1", "type": "practice", "prompt": "Опишите свой выбранный шаг и короткий вывод по заданию.", "options": [], "answer": null}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-1');
INSERT OR IGNORE INTO course_modules(id,course_id,title,position) SELECT 'healthy-sleep-module-2','course','Ритм дня и вечерние привычки',1 WHERE EXISTS(SELECT 1 FROM courses WHERE product_id='course');
UPDATE course_modules SET title='Ритм дня и вечерние привычки' WHERE id='healthy-sleep-module-2' AND title='Модуль 2';
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-2-theory','healthy-sleep-module-2','Как увидеть свой распорядок',0,1,0,'Что изучаем

Нарисуйте обычный день: подъём, работа или учёба, отдых, вечерние дела и подготовка ко сну. Это карта повседневности, а не строгий график. Отметьте, какие части дня зависят от вас, а какие заданы работой, семьёй или поездками.

Выберите небольшую точку опоры, которую реально повторять. Например, завершать рабочую переписку перед вечерним отдыхом. Если день проходит иначе, отметьте причину и вернитесь к выбранной привычке, когда сможете. Важно наблюдение за устойчивостью распорядка, а не наказание себя за отклонения.','[{"id": "check-2", "type": "choice", "prompt": "Какой план легче проверить на практике?", "options": ["Поменять все привычки одновременно", "Выбрать один небольшой повторяемый шаг", "Сравнивать себя с чужим идеальным графиком"], "answer": 1}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-2');
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-2-practice','healthy-sleep-module-2','Карта моего вечера',1,1,0,'Практическое задание

Разделите лист на три колонки: «обычно делаю», «помогает замедлиться», «хочу пересмотреть». Внесите по три коротких пункта. Выберите один выполнимый шаг на ближайшие дни.

Пример: «После завершения работы убираю ноутбук и переключаюсь на спокойное занятие». Продумайте облегчённый вариант для загруженного дня.

Итог: основной и запасной вариант вечерней привычки.','[{"id": "practice-2", "type": "practice", "prompt": "Опишите свой выбранный шаг и короткий вывод по заданию.", "options": [], "answer": null}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-2');
INSERT OR IGNORE INTO course_modules(id,course_id,title,position) SELECT 'healthy-sleep-module-3','course','Спальня и комфорт',2 WHERE EXISTS(SELECT 1 FROM courses WHERE product_id='course');
UPDATE course_modules SET title='Спальня и комфорт' WHERE id='healthy-sleep-module-3' AND title='Модуль 3';
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-3-theory','healthy-sleep-module-3','Свет, звуки и удобство',0,1,0,'Что изучаем

Посмотрите на спальню как на пространство отдыха. Что вы видите, слышите и ощущаете, когда ложитесь? Запишите доступные изменения: освещение, уведомления, шум техники, проветривание, удобство подушки и одеяла. Не обязательно начинать с покупки вещей.

Разделите список на «могу попробовать сегодня» и «нужно согласовать». Если живёте с другими людьми, обсудите удобные правила вместе. Выбирайте комфортные и безопасные решения. Одна изменённая деталь и спокойное наблюдение полезнее длинного списка обязательных покупок.','[{"id": "check-3", "type": "choice", "prompt": "С чего стоит начать настройку спальни?", "options": ["С покупки всех товаров из каталога", "С игнорирования комфорта других людей", "С одной доступной помехи и небольшого изменения"], "answer": 2}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-3');
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-3-practice','healthy-sleep-module-3','Аудит спальни без покупок',1,1,0,'Практическое задание

Выберите три категории: свет, звуки, удобство. Для каждой запишите одну помеху и одно доступное решение. Не указывайте универсальную «правильную» температуру: ориентируйтесь на комфорт и условия дома.

Попробуйте только одно изменение. Утром отметьте, стало ли удобнее, и решите, стоит ли его сохранить.

Итог: короткий список изменений спальни с собственными приоритетами.','[{"id": "practice-3", "type": "practice", "prompt": "Опишите свой выбранный шаг и короткий вывод по заданию.", "options": [], "answer": null}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-3');
INSERT OR IGNORE INTO course_modules(id,course_id,title,position) SELECT 'healthy-sleep-module-4','course','Дневник сна и наблюдение',3 WHERE EXISTS(SELECT 1 FROM courses WHERE product_id='course');
UPDATE course_modules SET title='Дневник сна и наблюдение' WHERE id='healthy-sleep-module-4' AND title='Модуль 4';
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-4-theory','healthy-sleep-module-4','Как вести дневник без оценок',0,1,0,'Что изучаем

Дневник помогает собрать наблюдения в одном месте. Заполняйте его так, как вам удобно: приблизительные сведения лучше, чем отказ от записи из-за неточности. Отмечайте ночь и утреннее самочувствие, а не пытайтесь доказать, что каждая ночь была успешной.

Откройте раздел «Мой сон» и познакомьтесь с полями. Необязательные параметры можно оставить пустыми. По нескольким записям можно заметить вопросы, которые захочется обсудить на консультации. Дневник не устанавливает причину нарушения сна и не заменяет медицинскую диагностику.','[{"id": "check-4", "type": "choice", "prompt": "Для чего нужен дневник в этом курсе?", "options": ["Чтобы собрать наблюдения и вопросы", "Чтобы самостоятельно поставить диагноз", "Чтобы сравнить свою оценку с другими учениками"], "answer": 0}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-4');
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-4-practice','healthy-sleep-module-4','Первая неделя наблюдений',1,1,0,'Практическое задание

Создайте первую запись в разделе «Мой сон». В комментарии кратко отметьте, что отличало этот вечер от обычного. Если не помните точное время, укажите приблизительное.

Через несколько записей ответьте себе: что повторяется, какие данные трудно вспомнить, какой вопрос появился? В ответе к заданию достаточно описать вывод о привычке, без копирования личного дневника целиком.

Итог: удобный способ вести записи и один вопрос для дальнейшего наблюдения.','[{"id": "practice-4", "type": "practice", "prompt": "Опишите свой выбранный шаг и короткий вывод по заданию.", "options": [], "answer": null}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-4');
INSERT OR IGNORE INTO course_modules(id,course_id,title,position) SELECT 'healthy-sleep-module-5','course','Переход от дел к отдыху',4 WHERE EXISTS(SELECT 1 FROM courses WHERE product_id='course');
UPDATE course_modules SET title='Переход от дел к отдыху' WHERE id='healthy-sleep-module-5' AND title='Модуль 5';
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-5-theory','healthy-sleep-module-5','Как завершать насыщенный день',0,1,0,'Что изучаем

Вечерний переход можно сделать простым и узнаваемым. Выберите действие, которое обозначает окончание дел: закрыть рабочие вкладки, записать задачу на завтра, убрать вещи со стола. Затем переключитесь на спокойное занятие, которое вам подходит.

Если мысли возвращаются к делам, не нужно спорить с ними. Можно кратко записать мысль и напомнить себе, когда вы к ней вернётесь. Это организационный приём, а не требование полностью очистить голову. Практика не должна становиться ещё одним обязательством, из-за которого вы переживаете.','[{"id": "check-5", "type": "choice", "prompt": "Как относиться к вечернему ритуалу?", "options": ["Как к экзамену, который нельзя провалить", "Как к гибкому и удобному переходу к отдыху", "Как к гарантии мгновенного засыпания"], "answer": 1}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-5');
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-5-practice','healthy-sleep-module-5','Мой ритуал завершения дня',1,1,0,'Практическое задание

Составьте последовательность из трёх простых действий. Первое завершает дела, второе готовит пространство, третье позволяет сделать паузу. Выберите короткий вариант, который можно выполнить даже в загруженный день.

Пример: записать задачу на завтра, приглушить свет, почитать несколько страниц. Это пример, а не обязательный рецепт.

Итог: личный вечерний ритуал и его облегчённая версия.','[{"id": "practice-5", "type": "practice", "prompt": "Опишите свой выбранный шаг и короткий вывод по заданию.", "options": [], "answer": null}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-5');
INSERT OR IGNORE INTO course_modules(id,course_id,title,position) SELECT 'healthy-sleep-module-6','course','Расслабление в своём темпе',5 WHERE EXISTS(SELECT 1 FROM courses WHERE product_id='course');
UPDATE course_modules SET title='Расслабление в своём темпе' WHERE id='healthy-sleep-module-6' AND title='Модуль 6';
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-6-theory','healthy-sleep-module-6','Знакомство с практиками внимания',0,1,0,'Что изучаем

В этом блоке знакомимся с короткой паузой внимания к опоре, естественному дыханию и ощущениям тела. Можно сидеть, лежать или оставлять глаза открытыми. Не нужно задерживать дыхание, добиваться особых ощущений или терпеть дискомфорт.

Откройте бесплатную практику «Первые минуты тишины» в аудиобиблиотеке. Выберите небольшую громкость и безопасное место. Не слушайте расслабляющую запись за рулём. Если занятие не подходит, остановитесь. Цель знакомства — понять, комфортен ли вам такой формат, а не обязательно заснуть.','[{"id": "check-6", "type": "choice", "prompt": "Что делать, если практика вызывает дискомфорт?", "options": ["Продолжать любой ценой", "Увеличить громкость и задержать дыхание", "Остановиться и выбрать более комфортный формат"], "answer": 2}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-6');
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-6-practice','healthy-sleep-module-6','Выбор комфортной практики',1,1,0,'Практическое задание

Попробуйте короткую аудиопрактику или одну спокойную минуту без записи. После этого отметьте: удобная ли была поза, подходила ли длительность, захотелось ли продолжить? Любой ответ допустим.

Сформулируйте правило для себя: «Мне подходит …», «Я остановлюсь, если …», «В следующий раз попробую …».

Итог: выбранный безопасный формат паузы и понимание своих границ комфорта.','[{"id": "practice-6", "type": "practice", "prompt": "Опишите свой выбранный шаг и короткий вывод по заданию.", "options": [], "answer": null}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-6');
INSERT OR IGNORE INTO course_modules(id,course_id,title,position) SELECT 'healthy-sleep-module-7','course','Сон при изменениях распорядка',6 WHERE EXISTS(SELECT 1 FROM courses WHERE product_id='course');
UPDATE course_modules SET title='Сон при изменениях распорядка' WHERE id='healthy-sleep-module-7' AND title='Модуль 7';
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-7-theory','healthy-sleep-module-7','Поездки и необычные дни',0,1,0,'Что изучаем

Поездки, гости, смена места и рабочие события могут менять обычный распорядок. Вместо идеального графика подготовьте несколько гибких опор: знакомое спокойное действие, удобные вещи для отдыха, возможность заранее завершить часть дел.

Подумайте, что реально контролировать в новой обстановке. Одна тихая пауза или договорённость с близкими может оказаться удобнее сложного плана. Этот блок не даёт схем приёма добавок и не назначает средства для адаптации к часовым поясам. Вопросы о лекарствах и выраженных трудностях со сном нужно обсуждать с врачом.','[{"id": "check-7", "type": "choice", "prompt": "Какой подход подходит для необычного дня?", "options": ["Небольшой основной план и запасной вариант", "Требование полностью сохранить все условия дома", "Самостоятельная схема приёма препаратов"], "answer": 0}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-7');
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-7-practice','healthy-sleep-module-7','План для нестандартного дня',1,1,0,'Практическое задание

Выберите ближайшую ситуацию, в которой привычный вечер может измениться. Запишите три пункта: что изменится, какая небольшая опора останется, как вы вернётесь к обычным делам после события.

Добавьте запасной вариант на случай, если первоначальный план не получится выполнить. Не включайте в него самостоятельное назначение препаратов.

Итог: гибкий план без требования контролировать все обстоятельства.','[{"id": "practice-7", "type": "practice", "prompt": "Опишите свой выбранный шаг и короткий вывод по заданию.", "options": [], "answer": null}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-7');
INSERT OR IGNORE INTO course_modules(id,course_id,title,position) SELECT 'healthy-sleep-module-8','course','Личный план и следующие шаги',7 WHERE EXISTS(SELECT 1 FROM courses WHERE product_id='course');
UPDATE course_modules SET title='Личный план и следующие шаги' WHERE id='healthy-sleep-module-8' AND title='Модуль 8';
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-8-theory','healthy-sleep-module-8','Что забираем из курса',0,1,0,'Что изучаем

Вернитесь к запросу первого модуля. Что вы узнали о своём распорядке? Какие изменения оказались удобными, а какие не подошли? Отделите наблюдаемый результат от ожиданий и разрешите себе сохранить только полезное.

Составьте небольшой план продолжения: одна привычка, один способ наблюдения и дата пересмотра плана. Если трудности сохраняются или заметно мешают днём, подготовьте вопросы врачу. Сильная дневная сонливость, замеченные остановки дыхания или другие тревожащие симптомы не стоит объяснять только «неправильными привычками».','[{"id": "check-8", "type": "choice", "prompt": "Что считается полезным итогом курса?", "options": ["Обещание никогда больше не испытывать трудностей со сном", "Личный выполнимый план и понимание границ самопомощи", "Отказ от обращения к врачу при стойких трудностях"], "answer": 1}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-8');
INSERT OR IGNORE INTO course_lessons(id,module_id,title,position,published,preview,body,questions_json) SELECT 'healthy-sleep-8-practice','healthy-sleep-module-8','Мой план после обучения',1,1,0,'Практическое задание

Заполните четыре строки: «Сохраняю …», «Продолжаю наблюдать …», «Обсужу со специалистом …», «Пересмотрю план …». Выберите реалистичный срок для возвращения к своим записям.

В ответе к заданию опишите выбранный шаг и способ проверить его удобство. Не нужно обещать, что теперь каждая ночь станет идеальной.

Итог: личный план заботы о себе и понимание, где получить дальнейшую помощь.','[{"id": "practice-8", "type": "practice", "prompt": "Опишите свой выбранный шаг и короткий вывод по заданию.", "options": [], "answer": null}]' WHERE EXISTS(SELECT 1 FROM course_modules WHERE id='healthy-sleep-module-8');
UPDATE course_lessons SET body='Добро пожаловать в «Здоровый сон». Здесь восемь модулей: знакомство со своим сном, распорядок, спальня, дневник, вечерний переход, расслабление, изменения режима и личный план.

В каждом блоке есть текстовый разбор, вопрос для самопроверки и практическое задание. Начните с наблюдения, двигайтесь в своём темпе. После занятия отметьте урок завершённым; ответы и прогресс сохраняются в вашем аккаунте.

Ознакомительные уроки открыты бесплатно. Остальные материалы доступны после подтверждённой оплаты курса. Курс образовательный: он не ставит диагнозов и не заменяет медицинскую помощь.' WHERE id='healthy-sleep-intro' AND body LIKE 'Выберите урок в списке модулей.%';
UPDATE products SET details_json=json_set(details_json,'$.curriculum','Этап 1. Знакомство и запрос
Обсуждаем ожидания, удобный формат и границы работы. Формулируем один понятный запрос.

Этап 2. Наблюдение за распорядком
Знакомимся с дневником сна и вечерними привычками. Выбираем, что удобно отмечать самостоятельно.

Этап 3. Пространство отдыха
Разбираем освещение, звуки и комфорт спального места. Составляем список доступных бытовых изменений.

Этап 4. Вечерние практики
Пробуем подходящий формат спокойной паузы. Учитываем личный комфорт и возможность остановить занятие.

Этап 5. Личный маршрут
Выбираем небольшие шаги и способ наблюдения. Темп и количество встреч согласуются после заявки.

Этап 6. Подведение итогов
Обсуждаем удобство выбранных привычек, дальнейшие вопросы и границы самопомощи. Медицинская диагностика и назначения в программу не входят.'),version=version+1 WHERE id='individual' AND NOT EXISTS(SELECT 1 FROM json_each(products.details_json) WHERE key='curriculum');
UPDATE products SET details_json=json_set(details_json,'$.curriculum','День 1. Приезд и переключение
Знакомство с группой и правилами участия. Личный запрос на отдых. Спокойная прогулка по желанию, знакомство с дневником и вечерняя пауза.

День 2. Привычки и комфорт
Разговор о распорядке и пространстве для сна. Практикум «Мой спокойный вечер», короткая практика внимания и свободное время. Участие в упражнениях добровольное.

День 3. Возвращение к своему ритму
Обсуждение наблюдений, личный план после выезда и ответы на вопросы. Каждый выбирает один небольшой шаг для дома.

Что унесёте с собой
Черновик личного плана, список удобных вечерних действий и вопросы для дальнейшей консультации.

Условия
Конкретные даты, площадка, размещение, питание и итоговый распорядок публикуются в карточке заезда. Программа не является лечением; медицинские процедуры в неё не включены.'),version=version+1 WHERE id='retreat' AND NOT EXISTS(SELECT 1 FROM json_each(products.details_json) WHERE key='curriculum');
INSERT OR IGNORE INTO product_categories(id,name,active) VALUES('cat-2','БАДы и добавки',1);
INSERT OR IGNORE INTO products(id,kind,title,description,price_kopecks,status,details_json,category_id,short_description,created_at,updated_at,search_title,images_json) VALUES('supp-magnesium-b','supplement','Магний + витамины группы B, Эвалар','Витаминно-минеральный комплекс. Не является снотворным и не гарантирует улучшения сна. Потребность в дополнительном приёме оценивается индивидуально.',45000,'published','{"art": "supplement", "manufacturer": "Эвалар, Россия", "composition": "Магний, фосфор, витамины B1, B2, B6, B9 и B12. Полный состав — в инструкции производителя.", "form": "15 шипучих таблеток", "instructions": "Сверьте актуальную инструкцию на упаковке и сайте производителя. Приложение не назначает дозировки и индивидуальную схему приёма.", "contraindications": "Возможна индивидуальная непереносимость. При беременности, кормлении грудью, хронических заболеваниях или приёме лекарств согласуйте применение с врачом. Полный перечень ограничений — в инструкции производителя.", "registration": "Номер СГР в презентационный каталог не внесён. Регистрационные документы и соответствие конкретной упаковки требуют проверки перед реальными продажами.", "priceNote": "Цена каталога для презентации, не оферта производителя. Источник сведений: https://shop.evalar.ru/catalog/vitaminy-i-mineraly/magniy-vitaminy-gruppy-v-v1-v2-v6-v9-v12/offer-1297088/", "sourceUrl": "https://shop.evalar.ru/catalog/vitaminy-i-mineraly/magniy-vitaminy-gruppy-v-v1-v2-v6-v9-v12/offer-1297088/", "availability": "Условия поставки уточняются."}','cat-2','15 шипучих таблеток · БАД, не лекарство',1796570000000,1796570000000,'магний + витамины группы b, эвалар','["/assets/supp-magnesium.svg"]');
INSERT OR IGNORE INTO product_variants(id,product_id,sku) VALUES('variant-supp-magnesium-b','supp-magnesium-b','SUPP-MAGNESIUM-B');
INSERT OR IGNORE INTO inventory_balances(variant_id,on_hand,reserved,version) VALUES('variant-supp-magnesium-b',20,0,1);
INSERT OR IGNORE INTO products(id,kind,title,description,price_kopecks,status,details_json,category_id,short_description,created_at,updated_at,search_title,images_json) VALUES('supp-b-complex','supplement','B-комплекс от B1 до B12, Эвалар','Комплекс витаминов группы B. Это дополнительный источник нутриентов, а не средство лечения бессонницы. Не следует самостоятельно сочетать несколько комплексов с одинаковыми компонентами.',53000,'published','{"art": "supplement", "manufacturer": "Эвалар, Россия", "composition": "Витамины B1, B2, B3, B5, B6, B9 и B12. Полный состав и вспомогательные компоненты — в инструкции производителя.", "form": "90 таблеток", "instructions": "Сверьте актуальную инструкцию на упаковке и сайте производителя. Приложение не назначает дозировки и индивидуальную схему приёма.", "contraindications": "Возможна индивидуальная непереносимость. При беременности, кормлении грудью, хронических заболеваниях или приёме лекарств согласуйте применение с врачом. Полный перечень ограничений — в инструкции производителя.", "registration": "Номер СГР в презентационный каталог не внесён. Регистрационные документы и соответствие конкретной упаковки требуют проверки перед реальными продажами.", "priceNote": "Цена каталога для презентации, не оферта производителя. Источник сведений: https://shop.evalar.ru/catalog/vitaminy-i-mineraly/v-kompleks-ot-v1-do-v12/offer-1334063/", "sourceUrl": "https://shop.evalar.ru/catalog/vitaminy-i-mineraly/v-kompleks-ot-v1-do-v12/offer-1334063/", "availability": "Условия поставки уточняются."}','cat-2','90 таблеток · БАД, не лекарство',1796570000000,1796570000000,'b-комплекс от b1 до b12, эвалар','["/assets/supp-b-complex.svg"]');
INSERT OR IGNORE INTO product_variants(id,product_id,sku) VALUES('variant-supp-b-complex','supp-b-complex','SUPP-B-COMPLEX');
INSERT OR IGNORE INTO inventory_balances(variant_id,on_hand,reserved,version) VALUES('variant-supp-b-complex',20,0,1);
INSERT OR IGNORE INTO products(id,kind,title,description,price_kopecks,status,details_json,category_id,short_description,created_at,updated_at,search_title,images_json) VALUES('supp-sleep-formula','supplement','Формула сна, Эвалар','Растительно-витаминный комплекс из линейки производителя для вечернего отдыха. Не является лекарственным средством; применение не заменяет обследование при устойчивых трудностях со сном.',55000,'published','{"art": "supplement", "manufacturer": "Эвалар, Россия", "composition": "Экстракты пустырника, эшшольции и хмеля, магний, витамины B1, B6 и B12. Полный состав — в инструкции производителя.", "form": "40 таблеток", "instructions": "Сверьте актуальную инструкцию на упаковке и сайте производителя. Приложение не назначает дозировки и индивидуальную схему приёма.", "contraindications": "Возможна индивидуальная непереносимость. При беременности, кормлении грудью, хронических заболеваниях или приёме лекарств согласуйте применение с врачом. Полный перечень ограничений — в инструкции производителя.", "registration": "Номер СГР в презентационный каталог не внесён. Регистрационные документы и соответствие конкретной упаковки требуют проверки перед реальными продажами.", "priceNote": "Цена каталога для презентации, не оферта производителя. Источник сведений: https://shop.evalar.ru/catalog/zdorovyy-son/formula-sna/offer-5254/", "sourceUrl": "https://shop.evalar.ru/catalog/zdorovyy-son/formula-sna/offer-5254/", "availability": "Условия поставки уточняются."}','cat-2','40 таблеток · БАД, не лекарство',1796570000000,1796570000000,'формула сна, эвалар','["/assets/supp-sleep-formula.svg"]');
INSERT OR IGNORE INTO product_variants(id,product_id,sku) VALUES('variant-supp-sleep-formula','supp-sleep-formula','SUPP-SLEEP-FORMULA');
INSERT OR IGNORE INTO inventory_balances(variant_id,on_hand,reserved,version) VALUES('variant-supp-sleep-formula',20,0,1);
UPDATE courses SET author_name=CASE WHEN author_name='' AND author_id IS NULL THEN 'Редакция Кринж & co · образовательные материалы' ELSE author_name END,version=version+1 WHERE product_id='course';
UPDATE products SET description='Восемь учебных модулей о привычках сна, пространстве отдыха, дневнике и спокойном вечере. Текстовые уроки, практические задания и самопроверка. Образовательный курс без медицинских назначений; бессрочный доступ после покупки.',version=version+1 WHERE id='course' AND description LIKE 'Разберитесь в вечерних привычках%';
