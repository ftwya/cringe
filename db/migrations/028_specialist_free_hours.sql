-- Fill only the four existing fictional specialists' uncovered future hours.
-- Booked and blocked times continue to be filtered by the appointments API.
WITH RECURSIVE days(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM days WHERE n<28),
periods AS (
 SELECT u.id specialist_id,n,
 ((unixepoch()+10800)/86400)*86400000-10800000+n*86400000+14*3600000 starts_at,
 ((unixepoch()+10800)/86400)*86400000-10800000+n*86400000+18*3600000 ends_at
 FROM days CROSS JOIN users u
 WHERE u.id IN ('demo-specialist','specialist-irina','specialist-mikhail','specialist-anna') AND u.is_demo=1 AND u.status='active'
)
INSERT OR IGNORE INTO availability_windows(id,specialist_id,starts_at,ends_at,format,slot_minutes)
SELECT 'sample-weekly-'||specialist_id||'-'||starts_at,specialist_id,starts_at,ends_at,'online',60
FROM periods p WHERE strftime('%w',p.starts_at/1000+10800,'unixepoch') NOT IN ('0','6')
AND NOT EXISTS(SELECT 1 FROM availability_windows w WHERE w.specialist_id=p.specialist_id AND w.active=1 AND w.starts_at<p.ends_at AND w.ends_at>p.starts_at);
