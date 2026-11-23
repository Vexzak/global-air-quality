import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

/**
 * SQLite database (Node's built-in `node:sqlite`, no native build needed).
 * The file lives in ./data and survives restarts. Delete it to start empty.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const DB_PATH = process.env.DB_PATH || path.join(dataDir, 'air_quality.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS uploads (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    filename        TEXT    NOT NULL,
    uploaded_at     TEXT    NOT NULL,
    rows_received   INTEGER NOT NULL,
    rows_inserted   INTEGER NOT NULL,
    rows_updated    INTEGER NOT NULL,
    rows_skipped    INTEGER NOT NULL,
    skipped_detail  TEXT    NOT NULL DEFAULT '{}'
  );

  CREATE TABLE IF NOT EXISTS measurements (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    date         TEXT    NOT NULL,
    city         TEXT    NOT NULL,
    country      TEXT    NOT NULL,
    continent    TEXT    NOT NULL,
    station_id   TEXT    NOT NULL,
    latitude     REAL    NOT NULL,
    longitude    REAL    NOT NULL,
    so2          REAL,
    no2          REAL,
    o3           REAL,
    co           REAL,
    pm25         REAL,
    pm10         REAL,
    aqi          REAL    NOT NULL,
    temperature  REAL,
    humidity     REAL,
    wind_speed   REAL,
    upload_id    INTEGER REFERENCES uploads(id),
    UNIQUE (station_id, date)
  );

  CREATE INDEX IF NOT EXISTS idx_measurements_date ON measurements(date);
`);
