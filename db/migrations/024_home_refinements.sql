-- Update the existing fictional specialist, keeping the same account and relations.
UPDATE users SET display_name='Артём Воробьев' WHERE id='demo-specialist' AND is_demo=1;
-- Restore the original published example reviews, without replacing user reviews.
INSERT OR IGNORE INTO reviews(id,client_id,product_id,rating,body,status,created_at,updated_at)
SELECT 'presentation-review-1',c.id,'course',5,'Удобная структура курса: легко вернуться к нужному уроку.','published',1796083200000,1796083200000
FROM clients c JOIN users u ON u.id=c.user_id WHERE c.id='demo-client-card' AND u.is_demo=1 AND EXISTS(SELECT 1 FROM products WHERE id='course');
INSERT OR IGNORE INTO reviews(id,client_id,product_id,rating,body,status,created_at,updated_at)
SELECT 'presentation-review-2',c.id,'mask',5,'Маска удобная, понравилась мягкая ткань.','published',1795996800000,1795996800000
FROM clients c JOIN users u ON u.id=c.user_id WHERE c.id='demo-crm-client-1' AND u.is_demo=1 AND EXISTS(SELECT 1 FROM products WHERE id='mask');
INSERT OR IGNORE INTO reviews(id,client_id,product_id,rating,body,status,created_at,updated_at)
SELECT 'presentation-review-3',c.id,'blanket',5,'Оформление заказа понятное, статус покупки виден в кабинете.','published',1795910400000,1795910400000
FROM clients c JOIN users u ON u.id=c.user_id WHERE c.id='demo-crm-client-2' AND u.is_demo=1 AND EXISTS(SELECT 1 FROM products WHERE id='blanket');
