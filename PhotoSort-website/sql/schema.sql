-- PhotoSort SQL Lab schema for XAMPP MySQL / MariaDB
-- Import in phpMyAdmin or let api/config.php auto-create it on first request.

CREATE DATABASE IF NOT EXISTS `photosort_lab`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `photosort_lab`;

CREATE TABLE IF NOT EXISTS `users` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `photos` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `logins` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `activity` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit` (
  `dataset` VARCHAR(120) NOT NULL,
  `id` VARCHAR(120) NOT NULL,
  `at` BIGINT NULL,
  `action` VARCHAR(120) NOT NULL DEFAULT '',
  `detail` TEXT NULL,
  `by_user` VARCHAR(255) NOT NULL DEFAULT '',
  `raw_json` LONGTEXT NULL,
  PRIMARY KEY (`dataset`, `id`),
  KEY `idx_audit_at` (`dataset`, `at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Stores manual review confirmations separately from synced photos.
-- If a photo's fileName/indexCode/point/category/folderPath changes on sync,
-- its fingerprint changes and the old review is automatically invalidated.
CREATE TABLE IF NOT EXISTS `reviews` (
  `dataset` VARCHAR(120) NOT NULL,
  `id` VARCHAR(120) NOT NULL,
  `fingerprint` CHAR(64) NOT NULL,
  `reviewedAt` DATETIME NOT NULL,
  `reviewedBy` VARCHAR(255) NOT NULL DEFAULT '',
  `note` VARCHAR(500) NOT NULL DEFAULT '',
  PRIMARY KEY (`dataset`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
