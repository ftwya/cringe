UPDATE loyalty_settings SET earn_percent=10 WHERE id=1;
INSERT OR IGNORE INTO loyalty_ledger(id,client_id,order_id,points,reason,event_key,created_at)
SELECT 'presentation-welcome-500',c.id,NULL,500,'Приветственные бонусы','presentation-welcome-500',1796570000000 FROM clients c JOIN users u ON u.id=c.user_id WHERE u.id='demo-client' AND u.is_demo=1;
UPDATE home_blocks SET position=position*10,version=version+1;
UPDATE home_blocks SET position=(SELECT position-1 FROM home_blocks WHERE id='shop') WHERE id='specialists';
