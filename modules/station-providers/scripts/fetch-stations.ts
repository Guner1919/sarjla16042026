import fs from 'fs';
import path from 'path';
import initSqlJs, { Database } from 'sql.js';
import { fetchAllStations } from '../src/index';
import { Station } from '../src/types';

// ─── CLI Argümanları ──────────────────────────────────────────────────────────

const args = process.argv.slice(2);

function getArg(name: string, defaultVal?: string): string | undefined {
  const flag = args.find(a => a.startsWith(`--${name}=`));
  return flag ? flag.split('=').slice(1).join('=') : defaultVal;
}

const output = getArg('output', 'json') as 'json' | 'sqlite';
const outFile = getArg('file');

if (!['json', 'sqlite'].includes(output)) {
  console.error('Hata: --output json veya --output sqlite olmalı');
  process.exit(1);
}

// ─── JSON Export ──────────────────────────────────────────────────────────────

function exportJson(stations: Station[], fetchedAt: string): void {
  const defaultName = `stations_${fetchedAt.replace(/[:.]/g, '-')}.json`;
  const filePath = path.resolve(outFile ?? defaultName);

  const payload = {
    meta: {
      fetchedAt,
      totalCount: stations.length,
      providers: [...new Set(stations.map(s => s.provider))],
    },
    stations,
  };

  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf-8');
  console.log(`\nJSON kaydedildi: ${filePath} (${stations.length} istasyon)`);
}

// ─── SQLite Export ────────────────────────────────────────────────────────────

async function exportSqlite(stations: Station[], fetchedAt: string): Promise<void> {
  const filePath = path.resolve(outFile ?? 'stations.db');
  const SQL = await initSqlJs();
  const db: Database = new SQL.Database();

  db.run(`
    CREATE TABLE stations (
      id            TEXT PRIMARY KEY,
      provider      TEXT NOT NULL,
      name          TEXT NOT NULL,
      status        TEXT NOT NULL,
      latitude      REAL NOT NULL,
      longitude     REAL NOT NULL,
      address       TEXT,
      city          TEXT,
      district      TEXT,
      charger_type  TEXT NOT NULL,
      ac_count      INTEGER NOT NULL DEFAULT 0,
      ac_max_kw     REAL,
      dc_count      INTEGER NOT NULL DEFAULT 0,
      dc_max_kw     REAL,
      hpc_count     INTEGER NOT NULL DEFAULT 0,
      hpc_max_kw    REAL,
      sockets       TEXT,
      is_restricted INTEGER NOT NULL DEFAULT 0,
      is_free       INTEGER NOT NULL DEFAULT 0,
      is_open_24h   INTEGER NOT NULL DEFAULT 0,
      provider_id   TEXT NOT NULL,
      fetched_at    TEXT NOT NULL
    );

    CREATE TABLE fetch_log (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      fetched_at  TEXT NOT NULL,
      total_count INTEGER NOT NULL
    );
  `);

  const stmt = db.prepare(`
    INSERT INTO stations VALUES (
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?,
      ?, ?,
      ?, ?,
      ?, ?,
      ?,
      ?, ?, ?,
      ?, ?
    )
  `);

  for (const s of stations) {
    stmt.run([
      s.id, s.provider, s.name, s.status,
      s.location.latitude, s.location.longitude,
      s.location.address, s.location.city, s.location.district,
      s.chargerType,
      s.connectorGroups.ac.count, s.connectorGroups.ac.maxKw,
      s.connectorGroups.dc.count, s.connectorGroups.dc.maxKw,
      s.connectorGroups.hpc.count, s.connectorGroups.hpc.maxKw,
      s.sockets ? JSON.stringify(s.sockets) : null,
      s.access.isRestricted ? 1 : 0,
      s.access.isFreeOfCharge ? 1 : 0,
      s.access.isOpen24h ? 1 : 0,
      s.meta.providerStationId, s.meta.fetchedAt,
    ]);
  }
  stmt.free();

  db.run(`INSERT INTO fetch_log (fetched_at, total_count) VALUES (?, ?)`, [fetchedAt, stations.length]);

  // sql.js in-memory DB'yi binary olarak diske yaz
  const data = db.export();
  fs.writeFileSync(filePath, Buffer.from(data));
  db.close();

  console.log(`\nSQLite kaydedildi: ${filePath} (${stations.length} istasyon)`);
}

// ─── Ana Akış ─────────────────────────────────────────────────────────────────

(async () => {
  try {
    const { stations, fetchedAt, errors } = await fetchAllStations();

    if (errors.length > 0) {
      console.warn('\nBazı sağlayıcılarda hata oluştu:');
      for (const e of errors) {
        console.warn(`  [${e.provider}] ${e.error}`);
      }
    }

    if (output === 'json') {
      exportJson(stations, fetchedAt);
    } else {
      await exportSqlite(stations, fetchedAt);
    }

    console.log('Tamamlandı.');
    process.exit(0);
  } catch (err) {
    console.error('Beklenmeyen hata:', err);
    process.exit(1);
  }
})();
