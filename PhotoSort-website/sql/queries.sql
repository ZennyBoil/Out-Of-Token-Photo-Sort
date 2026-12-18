-- PhotoSort SQL Lab: Sample Queries for phpMyAdmin (MySQL / MariaDB)
-- Replace 'default' with your dataset name if you changed it in lab.html.

USE `photosort_lab`;

-- 1) รายการรูป (photos)
SELECT indexCode, point, category, folderPath,
  ROUND(confidence * 100) AS score
FROM photos
WHERE dataset = 'default'
ORDER BY uploadedAt DESC;

-- 2) ตึกและหมวด (summary)
SELECT buildingFolder, category, COUNT(*) AS total
FROM photos
WHERE dataset = 'default'
GROUP BY buildingFolder, category
ORDER BY buildingFolder, category;

-- 3) ความมั่นใจต่ำ (low)
SELECT fileName, indexCode, category, confidence
FROM photos
WHERE dataset = 'default'
  AND (confidence < 0.70 OR indexCode = '' OR indexCode IS NULL);

-- 4) ผู้ใช้ (users)
SELECT u.firstName, u.lastName, u.role, COUNT(p.id) AS photos
FROM users u
LEFT JOIN photos p
  ON u.dataset = p.dataset AND u.uid = p.uploadedBy
WHERE u.dataset = 'default'
GROUP BY u.dataset, u.uid, u.firstName, u.lastName, u.role
ORDER BY photos DESC;

-- 5) เข้าสู่ระบบ (logins)
SELECT FROM_UNIXTIME(at / 1000) AS loginTime, email, name, method,
  CASE WHEN ok = 1 THEN 'สำเร็จ' ELSE 'ไม่สำเร็จ' END AS result,
  device, os, browser
FROM logins
WHERE dataset = 'default'
ORDER BY at DESC;

-- 6) กิจกรรม (activity)
SELECT type, COUNT(*) AS events
FROM activity
WHERE dataset = 'default'
GROUP BY type
ORDER BY events DESC;

-- 7) ประวัติแก้ไข (audit)
SELECT FROM_UNIXTIME(at / 1000) AS auditTime, action, detail, by_user AS `by`
FROM audit
WHERE dataset = 'default'
ORDER BY at DESC;

-- 8) ตรวจงาน (reviews)
SELECT p.fileName, p.category,
  CASE WHEN r.id IS NULL THEN 'รอตรวจ' ELSE 'ตรวจแล้ว' END AS status,
  r.reviewedAt
FROM photos p
LEFT JOIN reviews r
  ON r.dataset = p.dataset AND r.id = p.id
WHERE p.dataset = 'default'
ORDER BY p.uploadedAt DESC;

-- Extra: check row counts across all tables
SELECT 'users' AS table_name, COUNT(*) AS rows_count FROM users WHERE dataset = 'default'
UNION ALL SELECT 'photos', COUNT(*) FROM photos WHERE dataset = 'default'
UNION ALL SELECT 'logins', COUNT(*) FROM logins WHERE dataset = 'default'
UNION ALL SELECT 'activity', COUNT(*) FROM activity WHERE dataset = 'default'
UNION ALL SELECT 'audit', COUNT(*) FROM audit WHERE dataset = 'default'
UNION ALL SELECT 'reviews', COUNT(*) FROM reviews WHERE dataset = 'default';
