<?php
// XAMPP MySQL configuration for PhotoSort SQL Lab
// Adjust these values if your XAMPP MySQL uses a custom port or password.

const PS_DB_HOST = '127.0.0.1';
const PS_DB_PORT = 3306;
const PS_DB_NAME = 'photosort_lab';
const PS_DB_USER = 'root';
const PS_DB_PASS = '';

// Allow overriding via environment variables (optional)
function ps_env(string $key, string $default): string {
    $v = getenv($key);
    return ($v !== false && $v !== '') ? $v : $default;
}

function ps_db_settings(): array {
    return [
        'host' => ps_env('PS_DB_HOST', PS_DB_HOST),
        'port' => (int) ps_env('PS_DB_PORT', (string) PS_DB_PORT),
        'name' => ps_env('PS_DB_NAME', PS_DB_NAME),
        'user' => ps_env('PS_DB_USER', PS_DB_USER),
        'pass' => getenv('PS_DB_PASS') !== false ? (string) getenv('PS_DB_PASS') : PS_DB_PASS,
    ];
}

function ps_pdo(bool $autoInit = true): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $cfg = ps_db_settings();
    if (!preg_match('/^[a-zA-Z0-9_]+$/', $cfg['name'])) {
        throw new RuntimeException('Invalid database name');
    }

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    if ($autoInit) {
        $dsnServer = sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $cfg['host'], $cfg['port']);
        $server = new PDO($dsnServer, $cfg['user'], $cfg['pass'], $options);
        $server->exec(
            'CREATE DATABASE IF NOT EXISTS `' . $cfg['name'] . '` ' .
            'CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
        );
        $server = null;
    }

    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['host'], $cfg['port'], $cfg['name']);
    $pdo = new PDO($dsn, $cfg['user'], $cfg['pass'], $options);

    if ($autoInit) {
        ps_ensure_schema($pdo);
    }

    return $pdo;
}

function ps_ensure_schema(PDO $pdo): void {
    $statements = [
        "CREATE TABLE IF NOT EXISTS `users` (
          `dataset` VARCHAR(120) NOT NULL,
          `uid` VARCHAR(120) NOT NULL,
          `email` VARCHAR(255) NOT NULL DEFAULT '',
          `displayName` VARCHAR(255) NOT NULL DEFAULT '',
          `firstName` VARCHAR(150) NOT NULL DEFAULT '',
          `lastName` VARCHAR(150) NOT NULL DEFAULT '',
          `org` VARCHAR(255) NOT NULL DEFAULT '',
          `position` VARCHAR(255) NOT NULL DEFAULT '',
          `phone` VARCHAR(80) NOT NULL DEFAULT '',
          `role` VARCHAR(40) NOT NULL DEFAULT 'member',
          `provider` VARCHAR(60) NOT NULL DEFAULT '',
          `emailVerified` TINYINT(1) NOT NULL DEFAULT 0,
          `mfa` TINYINT(1) NOT NULL DEFAULT 0,
          `hasPasskey` TINYINT(1) NOT NULL DEFAULT 0,
          `loginCount` INT NOT NULL DEFAULT 0,
          `createdAt` BIGINT NULL,
          `lastLoginAt` BIGINT NULL,
          `raw_json` LONGTEXT NULL,
          PRIMARY KEY (`dataset`, `uid`),
          KEY `idx_users_email` (`dataset`, `email`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS `photos` (
          `dataset` VARCHAR(120) NOT NULL,
          `id` VARCHAR(120) NOT NULL,
          `fileName` VARCHAR(512) NOT NULL DEFAULT '',
          `indexCode` VARCHAR(255) NOT NULL DEFAULT '',
          `building` VARCHAR(100) NOT NULL DEFAULT '',
          `buildingFolder` VARCHAR(255) NOT NULL DEFAULT '',
          `floor` VARCHAR(60) NOT NULL DEFAULT '',
          `zone` VARCHAR(100) NOT NULL DEFAULT '',
          `point` VARCHAR(120) NOT NULL DEFAULT '',
          `layout` VARCHAR(40) NOT NULL DEFAULT '',
          `category` VARCHAR(60) NOT NULL DEFAULT '',
          `folderPath` VARCHAR(700) NOT NULL DEFAULT '',
          `storagePath` VARCHAR(900) NOT NULL DEFAULT '',
          `confidence` DOUBLE NOT NULL DEFAULT 0,
          `reason` TEXT NULL,
          `engine` VARCHAR(40) NOT NULL DEFAULT '',
          `source` VARCHAR(40) NOT NULL DEFAULT 'web',
          `width` INT NULL,
          `height` INT NULL,
          `uploadedBy` VARCHAR(120) NOT NULL DEFAULT '',
          `uploaderName` VARCHAR(255) NOT NULL DEFAULT '',
          `uploadedAt` BIGINT NULL,
          `updatedAt` BIGINT NULL,
          `fingerprint` CHAR(64) NOT NULL DEFAULT '',
          `raw_json` LONGTEXT NULL,
          PRIMARY KEY (`dataset`, `id`),
          KEY `idx_photos_building_cat` (`dataset`, `buildingFolder`(120), `category`),
          KEY `idx_photos_uploader` (`dataset`, `uploadedBy`),
          KEY `idx_photos_uploaded_at` (`dataset`, `uploadedAt`),
          KEY `idx_photos_confidence` (`dataset`, `confidence`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS `logins` (
          `dataset` VARCHAR(120) NOT NULL,
          `id` VARCHAR(120) NOT NULL,
          `uid` VARCHAR(120) NULL,
          `email` VARCHAR(255) NOT NULL DEFAULT '',
          `name` VARCHAR(255) NOT NULL DEFAULT '',
          `at` BIGINT NULL,
          `method` VARCHAR(120) NOT NULL DEFAULT '',
          `ok` TINYINT(1) NOT NULL DEFAULT 0,
          `sid` VARCHAR(120) NOT NULL DEFAULT '',
          `device` VARCHAR(255) NOT NULL DEFAULT '',
          `os` VARCHAR(120) NOT NULL DEFAULT '',
          `browser` VARCHAR(120) NOT NULL DEFAULT '',
          `screen` VARCHAR(60) NOT NULL DEFAULT '',
          `lang` VARCHAR(40) NOT NULL DEFAULT '',
          `tz` VARCHAR(80) NOT NULL DEFAULT '',
          `raw_json` LONGTEXT NULL,
          PRIMARY KEY (`dataset`, `id`),
          KEY `idx_logins_at` (`dataset`, `at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS `activity` (
          `dataset` VARCHAR(120) NOT NULL,
          `id` VARCHAR(120) NOT NULL,
          `at` BIGINT NULL,
          `type` VARCHAR(80) NOT NULL DEFAULT '',
          `detail` TEXT NULL,
          `uid` VARCHAR(120) NULL,
          `email` VARCHAR(255) NOT NULL DEFAULT '',
          `name` VARCHAR(255) NOT NULL DEFAULT '',
          `visitor` VARCHAR(120) NOT NULL DEFAULT '',
          `sid` VARCHAR(120) NOT NULL DEFAULT '',
          `photoId` VARCHAR(120) NULL,
          `category` VARCHAR(60) NULL,
          `raw_json` LONGTEXT NULL,
          PRIMARY KEY (`dataset`, `id`),
          KEY `idx_activity_type` (`dataset`, `type`),
          KEY `idx_activity_at` (`dataset`, `at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS `audit` (
          `dataset` VARCHAR(120) NOT NULL,
          `id` VARCHAR(120) NOT NULL,
          `at` BIGINT NULL,
          `action` VARCHAR(120) NOT NULL DEFAULT '',
          `detail` TEXT NULL,
          `by_user` VARCHAR(255) NOT NULL DEFAULT '',
          `raw_json` LONGTEXT NULL,
          PRIMARY KEY (`dataset`, `id`),
          KEY `idx_audit_at` (`dataset`, `at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS `reviews` (
          `dataset` VARCHAR(120) NOT NULL,
          `id` VARCHAR(120) NOT NULL,
          `fingerprint` CHAR(64) NOT NULL,
          `reviewedAt` DATETIME NOT NULL,
          `reviewedBy` VARCHAR(255) NOT NULL DEFAULT '',
          `note` VARCHAR(500) NOT NULL DEFAULT '',
          PRIMARY KEY (`dataset`, `id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
    ];

    foreach ($statements as $sql) {
        $pdo->exec($sql);
    }
}

function ps_photo_fingerprint(array $p): string {
    $parts = [
        trim((string) ($p['fileName'] ?? '')),
        trim((string) ($p['indexCode'] ?? '')),
        trim((string) ($p['point'] ?? '')),
        trim((string) ($p['category'] ?? '')),
        trim((string) ($p['folderPath'] ?? '')),
    ];
    return hash('sha256', implode('|', $parts));
}

function ps_counts(PDO $pdo, string $dataset): array {
    $out = [];
    foreach (['users', 'photos', 'logins', 'activity', 'audit'] as $tbl) {
        $st = $pdo->prepare("SELECT COUNT(*) FROM `{$tbl}` WHERE `dataset` = ?");
        $st->execute([$dataset]);
        $out[$tbl] = (int) $st->fetchColumn();
    }
    return $out;
}

function ps_reports(): array {
    return [
        'photos' => [
            'label' => 'รายการรูป',
            'sql' => "SELECT indexCode, point, category, folderPath,\n  ROUND(confidence * 100) AS score\nFROM photos WHERE dataset = ?\nORDER BY uploadedAt DESC",
            'columns' => ['indexCode', 'point', 'category', 'folderPath', 'score'],
        ],
        'summary' => [
            'label' => 'ตึกและหมวด',
            'sql' => "SELECT buildingFolder, category, COUNT(*) AS total\nFROM photos WHERE dataset = ?\nGROUP BY buildingFolder, category\nORDER BY buildingFolder, category",
            'columns' => ['buildingFolder', 'category', 'total'],
        ],
        'low' => [
            'label' => 'ความมั่นใจต่ำ',
            'sql' => "SELECT fileName, indexCode, category, confidence\nFROM photos WHERE dataset = ?\nAND (confidence < 0.70 OR indexCode = '' OR indexCode IS NULL)",
            'columns' => ['fileName', 'indexCode', 'category', 'confidence'],
        ],
        'users' => [
            'label' => 'ผู้ใช้',
            'sql' => "SELECT u.firstName, u.lastName, u.role, COUNT(p.id) AS photos\nFROM users u LEFT JOIN photos p\nON u.dataset = p.dataset AND u.uid = p.uploadedBy\nWHERE u.dataset = ? GROUP BY u.dataset, u.uid, u.firstName, u.lastName, u.role\nORDER BY photos DESC",
            'columns' => ['firstName', 'lastName', 'role', 'photos'],
        ],
        'logins' => [
            'label' => 'เข้าสู่ระบบ',
            'sql' => "SELECT FROM_UNIXTIME(at / 1000) AS loginTime, email, method,\n  CASE WHEN ok = 1 THEN 'สำเร็จ' ELSE 'ไม่สำเร็จ' END AS result,\n  device, os, browser\nFROM logins WHERE dataset = ?\nORDER BY at DESC",
            'columns' => ['loginTime', 'email', 'method', 'result', 'device', 'os', 'browser'],
        ],
        'activity' => [
            'label' => 'กิจกรรม',
            'sql' => "SELECT type, COUNT(*) AS events\nFROM activity WHERE dataset = ?\nGROUP BY type ORDER BY events DESC",
            'columns' => ['type', 'events'],
        ],
        'audit' => [
            'label' => 'ประวัติแก้ไข',
            'sql' => "SELECT FROM_UNIXTIME(at / 1000) AS auditTime, action, detail, by_user AS `by`\nFROM audit WHERE dataset = ?\nORDER BY at DESC",
            'columns' => ['auditTime', 'action', 'detail', 'by'],
        ],
        'reviews' => [
            'label' => 'ตรวจงาน',
            'sql' => "SELECT p.id, p.fileName, p.category,\n  CASE WHEN r.id IS NULL THEN 'รอตรวจ' ELSE 'ตรวจแล้ว' END AS status,\n  r.reviewedAt\nFROM photos p LEFT JOIN reviews r ON r.dataset = p.dataset AND r.id = p.id\nWHERE p.dataset = ? ORDER BY p.uploadedAt DESC",
            'columns' => ['fileName', 'category', 'status', 'reviewedAt'],
        ],
    ];
}
