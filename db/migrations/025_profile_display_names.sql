-- Keep seeded profile names consistent in CRM, reviews and account screens.
UPDATE users SET display_name='Наталья Миронова',search_name='наталья миронова' WHERE id='demo-crm-user-1' AND is_demo=1 AND display_name LIKE 'Демо:%';
UPDATE users SET display_name='Дмитрий Зайцев',search_name='дмитрий зайцев' WHERE id='demo-crm-user-2' AND is_demo=1 AND display_name LIKE 'Демо:%';
UPDATE users SET search_name='артём воробьев' WHERE id='demo-specialist' AND is_demo=1 AND display_name='Артём Воробьев';
