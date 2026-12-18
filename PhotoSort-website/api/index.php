<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function ps_json(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function ps_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        ps_json(['ok' => false, 'error' => 'รูปแบบ JSON ไม่ถูกต้อง'], 400);
    }
    return $decoded;
}

function ps_clean_dataset($value): string {
    $ds = trim((string) ($value ?? 'default'));
    if ($ds === '') {
        return 'default';
    }
    return substr($ds, 0, 120);
}

function ps_nullable_int($v): ?int {
    if ($v === null || $v === '') {
        return null;
    }
    return is_numeric($v) ? (int) $v : null;
}

function ps_route(): string {
    if (!empty($_GET['route'])) {
        return trim((string) $_GET['route'], '/');
    }
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    if (preg_match('#/api(?:/index\.php)?/([a-zA-Z0-9_-]+)#', $path, $m)) {
        return $m[1];
    }
    return 'health';
}

$route = ps_route();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = ps_pdo(true);
    $cfg = ps_db_settings();

    if ($route === 'health' && $method === 'GET') {
        $dataset = ps_clean_dataset($_GET['dataset'] ?? 'default');
        ps_json([
            'ok' => true,
            'engine' => 'mysql',
            'database' => $cfg['name'],
            'host' => $cfg['host'],
            'port' => $cfg['port'],
            'dataset' => $dataset,
            'serverVersion' => $pdo->getAttribute(PDO::ATTR_SERVER_VERSION),
            'counts' => ps_counts($pdo, $dataset),
        ]);
    }

    if ($route === 'sync' && $method === 'POST') {
        $body = ps_body();
        $dataset = ps_clean_dataset($body['dataset'] ?? 'default');
        $users = is_array($body['users'] ?? null) ? $body['users'] : [];
        $photos = is_array($body['photos'] ?? null) ? $body['photos'] : [];
        $logins = is_array($body['logins'] ?? null) ? $body['logins'] : [];
        $activity = is_array($body['activity'] ?? null) ? $body['activity'] : [];
        $audit = is_array($body['audit'] ?? null) ? $body['audit'] : [];

        $pdo->beginTransaction();
        try {
            foreach (['users', 'photos', 'logins', 'activity', 'audit'] as $tbl) {
                $del = $pdo->prepare("DELETE FROM `{$tbl}` WHERE `dataset` = ?");
                $del->execute([$dataset]);
            }

            $stUser = $pdo->prepare(
                'INSERT INTO `users` (
                    `dataset`, `uid`, `email`, `displayName`, `firstName`, `lastName`,
                    `org`, `position`, `phone`, `role`, `provider`,
                    `emailVerified`, `mfa`, `hasPasskey`, `loginCount`,
                    `createdAt`, `lastLoginAt`, `raw_json`
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            foreach ($users as $u) {
                if (!is_array($u) || empty($u['uid'])) continue;
                $stUser->execute([
                    $dataset,
                    substr((string) $u['uid'], 0, 120),
                    substr((string) ($u['email'] ?? ''), 0, 255),
                    substr((string) ($u['displayName'] ?? ''), 0, 255),
                    substr((string) ($u['firstName'] ?? ''), 0, 150),
                    substr((string) ($u['lastName'] ?? ''), 0, 150),
                    substr((string) ($u['org'] ?? ''), 0, 255),
                    substr((string) ($u['position'] ?? ''), 0, 255),
                    substr((string) ($u['phone'] ?? ''), 0, 80),
                    substr((string) ($u['role'] ?? 'member'), 0, 40),
                    substr((string) ($u['provider'] ?? ''), 0, 60),
                    !empty($u['emailVerified']) ? 1 : 0,
                    !empty($u['mfa']) ? 1 : 0,
                    !empty($u['hasPasskey']) ? 1 : 0,
                    (int) ($u['loginCount'] ?? 0),
                    ps_nullable_int($u['createdAt'] ?? null),
                    ps_nullable_int($u['lastLoginAt'] ?? null),
                    json_encode($u, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ]);
            }

            $stPhoto = $pdo->prepare(
                'INSERT INTO `photos` (
                    `dataset`, `id`, `fileName`, `indexCode`, `building`, `buildingFolder`,
                    `floor`, `zone`, `point`, `layout`, `category`, `folderPath`, `storagePath`,
                    `confidence`, `reason`, `engine`, `source`, `width`, `height`,
                    `uploadedBy`, `uploaderName`, `uploadedAt`, `updatedAt`, `fingerprint`, `raw_json`
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            foreach ($photos as $p) {
                if (!is_array($p) || empty($p['id'])) continue;
                $fp = ps_photo_fingerprint($p);
                $stPhoto->execute([
                    $dataset,
                    substr((string) $p['id'], 0, 120),
                    substr((string) ($p['fileName'] ?? ''), 0, 512),
                    substr((string) ($p['indexCode'] ?? ''), 0, 255),
                    substr((string) ($p['building'] ?? ''), 0, 100),
                    substr((string) ($p['buildingFolder'] ?? ''), 0, 255),
                    substr((string) ($p['floor'] ?? ''), 0, 60),
                    substr((string) ($p['zone'] ?? ''), 0, 100),
                    substr((string) ($p['point'] ?? ''), 0, 120),
                    substr((string) ($p['layout'] ?? ''), 0, 40),
                    substr((string) ($p['category'] ?? ''), 0, 60),
                    substr((string) ($p['folderPath'] ?? ''), 0, 700),
                    substr((string) ($p['storagePath'] ?? ''), 0, 900),
                    is_numeric($p['confidence'] ?? null) ? (float) $p['confidence'] : 0.0,
                    isset($p['reason']) ? (string) $p['reason'] : null,
                    substr((string) ($p['engine'] ?? ''), 0, 40),
                    substr((string) ($p['source'] ?? 'web'), 0, 40),
                    ps_nullable_int($p['width'] ?? null),
                    ps_nullable_int($p['height'] ?? null),
                    substr((string) ($p['uploadedBy'] ?? ''), 0, 120),
                    substr((string) ($p['uploaderName'] ?? ''), 0, 255),
                    ps_nullable_int($p['uploadedAt'] ?? null),
                    ps_nullable_int($p['updatedAt'] ?? null),
                    $fp,
                    json_encode($p, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ]);
            }

            $stLogin = $pdo->prepare(
                'INSERT INTO `logins` (
                    `dataset`, `id`, `uid`, `email`, `name`, `at`, `method`, `ok`, `sid`,
                    `device`, `os`, `browser`, `screen`, `lang`, `tz`, `raw_json`
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            foreach ($logins as $l) {
                if (!is_array($l) || empty($l['id'])) continue;
                $stLogin->execute([
                    $dataset,
                    substr((string) $l['id'], 0, 120),
                    isset($l['uid']) && $l['uid'] !== '' ? substr((string) $l['uid'], 0, 120) : null,
                    substr((string) ($l['email'] ?? ''), 0, 255),
                    substr((string) ($l['name'] ?? ''), 0, 255),
                    ps_nullable_int($l['at'] ?? null),
                    substr((string) ($l['method'] ?? ''), 0, 120),
                    !empty($l['ok']) ? 1 : 0,
                    substr((string) ($l['sid'] ?? ''), 0, 120),
                    substr((string) ($l['device'] ?? ''), 0, 255),
                    substr((string) ($l['os'] ?? ''), 0, 120),
                    substr((string) ($l['browser'] ?? ''), 0, 120),
                    substr((string) ($l['screen'] ?? ''), 0, 60),
                    substr((string) ($l['lang'] ?? ''), 0, 40),
                    substr((string) ($l['tz'] ?? ''), 0, 80),
                    json_encode($l, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ]);
            }

            $stAct = $pdo->prepare(
                'INSERT INTO `activity` (
                    `dataset`, `id`, `at`, `type`, `detail`, `uid`, `email`, `name`,
                    `visitor`, `sid`, `photoId`, `category`, `raw_json`
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            foreach ($activity as $a) {
                if (!is_array($a) || empty($a['id'])) continue;
                $stAct->execute([
                    $dataset,
                    substr((string) $a['id'], 0, 120),
                    ps_nullable_int($a['at'] ?? null),
                    substr((string) ($a['type'] ?? ''), 0, 80),
                    isset($a['detail']) ? (string) $a['detail'] : null,
                    isset($a['uid']) && $a['uid'] !== '' ? substr((string) $a['uid'], 0, 120) : null,
                    substr((string) ($a['email'] ?? ''), 0, 255),
                    substr((string) ($a['name'] ?? ''), 0, 255),
                    substr((string) ($a['visitor'] ?? ''), 0, 120),
                    substr((string) ($a['sid'] ?? ''), 0, 120),
                    isset($a['photoId']) && $a['photoId'] !== '' ? substr((string) $a['photoId'], 0, 120) : null,
                    isset($a['category']) && $a['category'] !== '' ? substr((string) $a['category'], 0, 60) : null,
                    json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ]);
            }

            $stAudit = $pdo->prepare(
                'INSERT INTO `audit` (`dataset`, `id`, `at`, `action`, `detail`, `by_user`, `raw_json`)
                 VALUES (?,?,?,?,?,?,?)'
            );
            foreach ($audit as $au) {
                if (!is_array($au) || empty($au['id'])) continue;
                $stAudit->execute([
                    $dataset,
                    substr((string) $au['id'], 0, 120),
                    ps_nullable_int($au['at'] ?? null),
                    substr((string) ($au['action'] ?? ''), 0, 120),
                    isset($au['detail']) ? (string) $au['detail'] : null,
                    substr((string) ($au['by'] ?? ''), 0, 255),
                    json_encode($au, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ]);
            }

            // Invalidate previous reviews for deleted photos or photos whose code/point/category/folder changed
            $stInv = $pdo->prepare(
                'DELETE r FROM `reviews` r
                 LEFT JOIN `photos` p
                   ON r.dataset = p.dataset AND r.id = p.id
                 WHERE r.dataset = ?
                   AND (p.id IS NULL OR r.fingerprint <> p.fingerprint)'
            );
            $stInv->execute([$dataset]);
            $invalidated = $stInv->rowCount();

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        ps_json([
            'ok' => true,
            'engine' => 'mysql',
            'database' => $cfg['name'],
            'dataset' => $dataset,
            'counts' => ps_counts($pdo, $dataset),
            'invalidatedReviews' => $invalidated,
        ]);
    }

    if ($route === 'report' && $method === 'POST') {
        $body = ps_body();
        $dataset = ps_clean_dataset($body['dataset'] ?? 'default');
        $reportKey = trim((string) ($body['report'] ?? 'photos'));
        $reports = ps_reports();

        if (!isset($reports[$reportKey])) {
            ps_json(['ok' => false, 'error' => 'ไม่พบรายงาน: ' . $reportKey], 400);
        }

        $def = $reports[$reportKey];
        $st = $pdo->prepare($def['sql']);
        $st->execute([$dataset]);
        $rows = $st->fetchAll();

        ps_json([
            'ok' => true,
            'engine' => 'mysql',
            'database' => $cfg['name'],
            'dataset' => $dataset,
            'report' => $reportKey,
            'label' => $def['label'],
            'sql' => $def['sql'],
            'columns' => $def['columns'],
            'rows' => $rows,
            'counts' => ps_counts($pdo, $dataset),
        ]);
    }

    if ($route === 'review' && $method === 'POST') {
        $body = ps_body();
        $dataset = ps_clean_dataset($body['dataset'] ?? 'default');
        $id = trim((string) ($body['id'] ?? ''));
        $reviewed = !empty($body['reviewed']);
        $reviewedBy = substr(trim((string) ($body['reviewedBy'] ?? 'admin')), 0, 255);
        $note = substr(trim((string) ($body['note'] ?? '')), 0, 500);

        if ($id === '') {
            ps_json(['ok' => false, 'error' => 'กรุณาระบุ id ของรูป'], 400);
        }

        $reviewedAt = null;
        if ($reviewed) {
            $stFind = $pdo->prepare('SELECT `fingerprint` FROM `photos` WHERE `dataset` = ? AND `id` = ?');
            $stFind->execute([$dataset, $id]);
            $fp = $stFind->fetchColumn();
            if ($fp === false) {
                ps_json(['ok' => false, 'error' => 'ไม่พบรูปนี้ในฐานข้อมูล MySQL กรุณากดซิงก์จากเว็บก่อน'], 404);
            }
            $reviewedAt = date('Y-m-d H:i:s');
            $stUp = $pdo->prepare(
                'INSERT INTO `reviews` (`dataset`, `id`, `fingerprint`, `reviewedAt`, `reviewedBy`, `note`)
                 VALUES (?,?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE
                   `fingerprint` = VALUES(`fingerprint`),
                   `reviewedAt` = VALUES(`reviewedAt`),
                   `reviewedBy` = VALUES(`reviewedBy`),
                   `note` = VALUES(`note`)'
            );
            $stUp->execute([$dataset, $id, (string) $fp, $reviewedAt, $reviewedBy, $note]);
        } else {
            $stDel = $pdo->prepare('DELETE FROM `reviews` WHERE `dataset` = ? AND `id` = ?');
            $stDel->execute([$dataset, $id]);
        }

        $reports = ps_reports();
        $def = $reports['reviews'];
        $st = $pdo->prepare($def['sql']);
        $st->execute([$dataset]);
        $rows = $st->fetchAll();

        ps_json([
            'ok' => true,
            'engine' => 'mysql',
            'database' => $cfg['name'],
            'dataset' => $dataset,
            'id' => $id,
            'reviewed' => $reviewed,
            'reviewedAt' => $reviewedAt,
            'sql' => $def['sql'],
            'columns' => $def['columns'],
            'rows' => $rows,
            'counts' => ps_counts($pdo, $dataset),
        ]);
    }

    ps_json(['ok' => false, 'error' => 'ไม่พบ endpoint: ' . $route], 404);
} catch (PDOException $e) {
    ps_json([
        'ok' => false,
        'error' => 'เชื่อมต่อ XAMPP MySQL ไม่สำเร็จ กรุณาเปิด MySQL ใน XAMPP Control Panel แล้วลองใหม่',
        'detail' => $e->getMessage(),
    ], 500);
} catch (Throwable $e) {
    ps_json([
        'ok' => false,
        'error' => $e->getMessage(),
    ], 500);
}
