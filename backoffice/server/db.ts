import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve('data');
const DB_PATH = path.join(DATA_DIR, 'koda.db');

let _db: Database.Database | null = null;
let _migrated = false;

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  status?: 'active' | 'suspended' | 'banned' | string;
  banReason?: string;
  vipTier?: string;
  vipExpiresAt?: number;
  createdAt?: string;
  lastLoginAt?: string;
  [key: string]: any;
}

export function getDb(): Database.Database {
  if (_db) return _db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('temp_store = MEMORY');
  db.pragma('cache_size = -16000');
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS catalog_media (
      id TEXT PRIMARY KEY,
      type TEXT,
      category TEXT,
      title TEXT,
      year INTEGER,
      is_published INTEGER DEFAULT 1,
      is_short_drama INTEGER DEFAULT 0,
      source_site TEXT,
      updated_at INTEGER,
      data_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_catalog_type_pub ON catalog_media(type, is_published);
    CREATE INDEX IF NOT EXISTS idx_catalog_cat_pub ON catalog_media(category, is_published);
    CREATE INDEX IF NOT EXISTS idx_catalog_title ON catalog_media(title);

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      ban_reason TEXT DEFAULT '',
      vip_tier TEXT DEFAULT 'free',
      vip_expires_at INTEGER DEFAULT 0,
      created_at TEXT,
      last_login_at TEXT,
      metadata_json TEXT DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      media_id TEXT NOT NULL,
      author TEXT NOT NULL,
      text TEXT NOT NULL,
      rating INTEGER DEFAULT 5,
      likes INTEGER DEFAULT 0,
      replies_json TEXT DEFAULT '[]',
      created_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_comments_media ON comments(media_id, created_at);

    CREATE TABLE IF NOT EXISTS adult_videos (
      id TEXT PRIMARY KEY,
      source TEXT,
      source_id TEXT,
      category_slug TEXT,
      title TEXT,
      is_published INTEGER DEFAULT 1,
      added_at TEXT,
      data_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_adult_cat_pub ON adult_videos(category_slug, is_published);
    CREATE INDEX IF NOT EXISTS idx_adult_src ON adult_videos(source);

    CREATE TABLE IF NOT EXISTS kv_store (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      device_id TEXT,
      user_id TEXT,
      media_id TEXT,
      payload_json TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_analytics_type_ts ON analytics_events(event_type, created_at);

    -- Future-ready Phase 1/2 tables (IPTV, EPG, SassPay Mobile Money, Watch Progress)
    CREATE TABLE IF NOT EXISTS iptv_channels (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      logo_url TEXT DEFAULT '',
      stream_url TEXT NOT NULL,
      backup_urls_json TEXT DEFAULT '[]',
      country TEXT DEFAULT '',
      category TEXT DEFAULT 'General',
      language TEXT DEFAULT 'FR',
      epg_id TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1,
      health_status TEXT DEFAULT 'unknown',
      last_checked_at INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS iptv_epg (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      epg_id TEXT NOT NULL,
      start_ts INTEGER NOT NULL,
      end_ts INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_epg_lookup ON iptv_epg(epg_id, start_ts, end_ts);

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      external_ref TEXT UNIQUE,
      user_id TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      amount_fcfa INTEGER NOT NULL,
      currency TEXT DEFAULT 'XAF',
      phone TEXT DEFAULT '',
      status TEXT DEFAULT 'pending',
      raw_payload_json TEXT DEFAULT '{}',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tx_user ON payment_transactions(user_id, created_at);

    CREATE TABLE IF NOT EXISTS user_entitlements_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      source TEXT NOT NULL,
      plan_id TEXT DEFAULT '',
      delta_hours INTEGER DEFAULT 0,
      expires_at INTEGER DEFAULT 0,
      note TEXT DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_watch_progress (
      user_id TEXT NOT NULL,
      media_id TEXT NOT NULL,
      episode_id TEXT DEFAULT '',
      position_sec INTEGER DEFAULT 0,
      duration_sec INTEGER DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, media_id, episode_id)
    );

    CREATE TABLE IF NOT EXISTS user_notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT DEFAULT '',
      type TEXT DEFAULT 'info',
      is_read INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_user_notif ON user_notifications(user_id, is_read, created_at);
  `);

  _db = db;
  return _db;
}

export function closeDb(): void {
  if (_db) {
    try {
      _db.pragma('wal_checkpoint(PASSIVE)');
      _db.close();
    } catch {}
    _db = null;
  }
}

function readJsonSafe(filePath: string): any {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    if (!raw.trim()) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function dbHasKv(key: string): boolean {
  const row = getDb().prepare('SELECT 1 FROM kv_store WHERE key = ?').get(key);
  return Boolean(row);
}

export function dbGetKv<T>(key: string, fallback: T): T {
  try {
    const row = getDb().prepare('SELECT value_json FROM kv_store WHERE key = ?').get(key) as
      | { value_json: string }
      | undefined;
    if (!row) return fallback;
    return JSON.parse(row.value_json) as T;
  } catch {
    return fallback;
  }
}

export function dbSetKv(key: string, value: any): void {
  const json = JSON.stringify(value);
  getDb()
    .prepare(
      `INSERT INTO kv_store (key, value_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    )
    .run(key, json, Date.now());
}

export function dbGetCatalogCount(): number {
  const row = getDb().prepare('SELECT COUNT(*) as c FROM catalog_media').get() as { c: number };
  return Number(row?.c || 0);
}

export function dbReadCatalog(): any[] {
  const rows = getDb().prepare('SELECT data_json FROM catalog_media').all() as Array<{ data_json: string }>;
  const items: any[] = [];
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.data_json);
      if (parsed && typeof parsed === 'object') items.push(parsed);
    } catch {}
  }
  return items;
}

export function dbGetMediaById(id: string): any | null {
  const row = getDb()
    .prepare('SELECT data_json FROM catalog_media WHERE id = ?')
    .get(String(id)) as { data_json: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.data_json);
  } catch {
    return null;
  }
}

export function dbReplaceCatalog(items: any[]): void {
  if (!Array.isArray(items)) return;
  const db = getDb();
  const clearStmt = db.prepare('DELETE FROM catalog_media');
  const insertStmt = db.prepare(
    `INSERT OR REPLACE INTO catalog_media
      (id, type, category, title, year, is_published, is_short_drama, source_site, updated_at, data_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const now = Date.now();
  const tx = db.transaction((list: any[]) => {
    clearStmt.run();
    for (const m of list) {
      if (!m || !m.id) continue;
      insertStmt.run(
        String(m.id),
        m.type ? String(m.type) : null,
        m.category ? String(m.category) : null,
        m.title ? String(m.title) : '',
        Number.isFinite(Number(m.year)) ? Number(m.year) : null,
        m.isPublished === false ? 0 : 1,
        m.isShortDrama === true || m.category === 'drama-short' ? 1 : 0,
        m.sourceSite ? String(m.sourceSite) : null,
        now,
        JSON.stringify(m)
      );
    }
  });
  tx(items);
}

function mapUserRow(row: any): UserRecord {
  let extra: Record<string, any> = {};
  try {
    extra = row.metadata_json ? JSON.parse(row.metadata_json) : {};
  } catch {}
  return {
    ...extra,
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    status: row.status || 'active',
    banReason: row.ban_reason || '',
    vipTier: row.vip_tier || 'free',
    vipExpiresAt: Number(row.vip_expires_at || 0),
    createdAt: row.created_at || new Date().toISOString(),
    lastLoginAt: row.last_login_at || row.created_at || new Date().toISOString(),
  };
}

export function dbReadUsers(): UserRecord[] {
  const rows = getDb().prepare('SELECT * FROM users').all();
  return rows.map(mapUserRow);
}

export function dbGetUserById(id: string): UserRecord | null {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(String(id));
  return row ? mapUserRow(row) : null;
}

export function dbGetUserByEmail(email: string): UserRecord | null {
  const row = getDb()
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
    .get(String(email || '').trim());
  return row ? mapUserRow(row) : null;
}

export function dbUpsertUser(user: UserRecord): void {
  const {
    id,
    username,
    email,
    passwordHash,
    status = 'active',
    banReason = '',
    vipTier,
    vipExpiresAt = 0,
    createdAt,
    lastLoginAt,
    ...rest
  } = user;
  const resolvedTier =
    vipTier || (Number(vipExpiresAt || 0) > Date.now() ? 'trial_48h' : 'free');
  getDb()
    .prepare(
      `INSERT INTO users
        (id, username, email, password_hash, status, ban_reason, vip_tier, vip_expires_at, created_at, last_login_at, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
        username = excluded.username,
        email = excluded.email,
        password_hash = excluded.password_hash,
        status = excluded.status,
        ban_reason = excluded.ban_reason,
        vip_tier = excluded.vip_tier,
        vip_expires_at = excluded.vip_expires_at,
        created_at = COALESCE(users.created_at, excluded.created_at),
        last_login_at = excluded.last_login_at,
        metadata_json = excluded.metadata_json`
    )
    .run(
      String(id),
      String(username),
      String(email).trim().toLowerCase(),
      String(passwordHash),
      String(status),
      String(banReason || ''),
      String(resolvedTier),
      Number(vipExpiresAt || 0),
      createdAt || new Date().toISOString(),
      lastLoginAt || createdAt || new Date().toISOString(),
      JSON.stringify(rest || {})
    );
}

export function dbDeleteUser(id: string): boolean {
  const info = getDb().prepare('DELETE FROM users WHERE id = ?').run(String(id));
  return info.changes > 0;
}

function mapCommentRow(row: any) {
  let replies: any[] = [];
  try {
    replies = row.replies_json ? JSON.parse(row.replies_json) : [];
  } catch {}
  return {
    id: String(row.id),
    author: String(row.author),
    text: String(row.text),
    rating: Number(row.rating || 5),
    createdAt: String(row.created_at || new Date().toISOString()),
    likes: Number(row.likes || 0),
    replies: Array.isArray(replies) ? replies : [],
  };
}

export function dbReadCommentsMap(): Record<string, any[]> {
  const rows = getDb()
    .prepare('SELECT * FROM comments ORDER BY created_at DESC')
    .all() as any[];
  const out: Record<string, any[]> = {};
  for (const row of rows) {
    const mid = String(row.media_id);
    if (!out[mid]) out[mid] = [];
    out[mid].push(mapCommentRow(row));
  }
  return out;
}

export function dbGetCommentsForMedia(mediaId: string): any[] {
  const rows = getDb()
    .prepare('SELECT * FROM comments WHERE media_id = ? ORDER BY created_at DESC')
    .all(String(mediaId));
  return rows.map(mapCommentRow);
}

export function dbSaveCommentsForMedia(mediaId: string, list: any[]): void {
  const db = getDb();
  const delStmt = db.prepare('DELETE FROM comments WHERE media_id = ?');
  const insStmt = db.prepare(
    `INSERT OR REPLACE INTO comments
      (id, media_id, author, text, rating, likes, replies_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const tx = db.transaction((items: any[]) => {
    delStmt.run(String(mediaId));
    for (const c of items) {
      if (!c || !c.id) continue;
      insStmt.run(
        String(c.id),
        String(mediaId),
        String(c.author || 'Visiteur'),
        String(c.text || ''),
        Number(c.rating || 5),
        Number(c.likes || 0),
        JSON.stringify(Array.isArray(c.replies) ? c.replies : []),
        String(c.createdAt || new Date().toISOString())
      );
    }
  });
  tx(Array.isArray(list) ? list : []);
}

export function dbReadAdultVideos(): any[] {
  const rows = getDb()
    .prepare('SELECT data_json FROM adult_videos ORDER BY added_at DESC')
    .all() as Array<{ data_json: string }>;
  const out: any[] = [];
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.data_json);
      if (parsed && typeof parsed === 'object') out.push(parsed);
    } catch {}
  }
  return out;
}

export function dbReplaceAdultVideos(items: any[]): void {
  if (!Array.isArray(items)) return;
  const db = getDb();
  const clearStmt = db.prepare('DELETE FROM adult_videos');
  const insertStmt = db.prepare(
    `INSERT OR REPLACE INTO adult_videos
      (id, source, source_id, category_slug, title, is_published, added_at, data_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const tx = db.transaction((list: any[]) => {
    clearStmt.run();
    for (const v of list) {
      if (!v || !v.id) continue;
      insertStmt.run(
        String(v.id),
        String(v.source || 'xvideos'),
        v.sourceId ? String(v.sourceId) : v.eid ? String(v.eid) : null,
        v.categorySlug ? String(v.categorySlug) : null,
        String(v.title || ''),
        v.isPublished === false ? 0 : 1,
        String(v.addedAt || new Date().toISOString()),
        JSON.stringify(v)
      );
    }
  });
  tx(items);
}

export function dbLogAnalyticsEvent(
  eventType: string,
  details: { deviceId?: string; userId?: string; mediaId?: string; payload?: any } = {}
): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO analytics_events (event_type, device_id, user_id, media_id, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(eventType),
        details.deviceId ? String(details.deviceId) : null,
        details.userId ? String(details.userId) : null,
        details.mediaId ? String(details.mediaId) : null,
        details.payload !== undefined ? JSON.stringify(details.payload) : null,
        Date.now()
      );
  } catch {}
}


export function dbInsertUserNotification(n: { id: string; userId: string; title: string; body?: string; type?: string }): void {
  try {
    getDb()
      .prepare(`INSERT INTO user_notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)`)
      .run(String(n.id), String(n.userId), String(n.title), String(n.body || ''), String(n.type || 'info'), Date.now());
  } catch {}
}

export function dbGetUserNotifications(userId: string, limit = 20): any[] {
  try {
    const rows = getDb()
      .prepare(`SELECT * FROM user_notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC LIMIT ?`)
      .all(String(userId), Math.max(1, Math.min(100, Number(limit) || 20))) as any[];
    return rows.map((r) => ({ id: String(r.id), title: String(r.title), body: String(r.body || ''), type: String(r.type || 'info'), createdAt: Number(r.created_at) }));
  } catch {
    return [];
  }
}

export function dbMarkUserNotificationRead(id: string, userId: string): void {
  try {
    getDb().prepare(`UPDATE user_notifications SET is_read = 1 WHERE id = ? AND user_id = ?`).run(String(id), String(userId));
  } catch {}
}

export function dbGetAnalyticsOverview(): any {
  const db = getDb();
  const now = Date.now();
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const countSince = (ms: number, types: string[]) => {
    const placeholders = types.map(() => '?').join(',');
    const row = db.prepare(`SELECT COUNT(*) AS c FROM analytics_events WHERE event_type IN (${placeholders}) AND created_at >= ?`).get(...types, ms) as any;
    return Number(row?.c || 0);
  };
  const PLAY_TYPES = ['play', 'episode_play', 'channel_play'];
  const dailyRows = db.prepare(
    `SELECT date(created_at/1000, 'unixepoch') AS d, COUNT(*) AS c FROM analytics_events WHERE created_at >= ? GROUP BY d ORDER BY d`
  ).all(now - 14 * 86400000) as any[];
  const topRows = db.prepare(
    `SELECT media_id, json_extract(payload_json, '$.title') AS title, COUNT(*) AS c FROM analytics_events
     WHERE media_id IS NOT NULL AND media_id <> '' AND event_type IN ('play','episode_play','channel_play')
     GROUP BY media_id ORDER BY c DESC LIMIT 10`
  ).all() as any[];
  const countRows = db.prepare(
    `SELECT media_id, COUNT(*) AS c FROM analytics_events
     WHERE media_id IS NOT NULL AND media_id <> '' AND event_type IN ('play','episode_play','channel_play')
     GROUP BY media_id`
  ).all() as any[];
  const mediaCounts: Record<string, number> = {};
  countRows.forEach((r: any) => { mediaCounts[String(r.media_id)] = Number(r.c || 0); });
  const onlineRow = db.prepare(
    `SELECT COUNT(DISTINCT COALESCE(user_id, device_id)) AS c FROM analytics_events WHERE created_at >= ? AND COALESCE(user_id, device_id) IS NOT NULL`
  ).get(now - 5 * 60000) as any;
  // AdultZone : lectures des vidéos adultes (type 'adult_play')
  const ADULT_TYPES = ['adult_play'];
  let adultTitleById: Record<string, string> = {};
  try {
    const rows = db.prepare(`SELECT id, title FROM adult_videos`).all() as any[];
    rows.forEach((r: any) => { adultTitleById[String(r.id)] = String(r.title || r.id); });
  } catch {}
  const adultTopRows = db.prepare(
    `SELECT media_id, json_extract(payload_json, '$.title') AS title, COUNT(*) AS c FROM analytics_events
     WHERE media_id IS NOT NULL AND media_id <> '' AND event_type IN ('adult_play')
     GROUP BY media_id ORDER BY c DESC LIMIT 10`
  ).all() as any[];
  const adultCountRows = db.prepare(
    `SELECT media_id, COUNT(*) AS c FROM analytics_events WHERE media_id IS NOT NULL AND media_id <> '' AND event_type IN ('adult_play') GROUP BY media_id`
  ).all() as any[];
  const adultCounts: Record<string, number> = {};
  adultCountRows.forEach((r: any) => { adultCounts[String(r.media_id)] = Number(r.c || 0); });
  let adultLeast: Array<{ mediaId: string; title: string; plays: number }> = [];
  try {
    const allAdult = db.prepare(`SELECT id, title FROM adult_videos`).all() as any[];
    adultLeast = allAdult
      .map((r: any) => ({ mediaId: String(r.id), title: String(r.title || r.id), plays: adultCounts[String(r.id)] || 0 }))
      .sort((a: any, b: any) => a.plays - b.plays || a.title.localeCompare(b.title))
      .slice(0, 10);
  } catch {}
  return {
    adultPlaysToday: countSince(dayStart.getTime(), ADULT_TYPES),
    adultPlays30d: countSince(now - 30 * 86400000, ADULT_TYPES),
    adultTopMedia: adultTopRows.map((r: any) => ({ mediaId: String(r.media_id), title: adultTitleById[String(r.media_id)] || (r.title ? String(r.title) : String(r.media_id)), plays: Number(r.c || 0) })),
    adultLeastMedia: adultLeast,
    playsToday: countSince(dayStart.getTime(), PLAY_TYPES),
    plays7d: countSince(now - 7 * 86400000, PLAY_TYPES),
    plays30d: countSince(now - 30 * 86400000, PLAY_TYPES),
    onlineNow: Number(onlineRow?.c || 0),
    daily: dailyRows.map((r: any) => ({ date: String(r.d), count: Number(r.c || 0) })),
    topMedia: topRows.map((r: any) => ({ mediaId: String(r.media_id), title: r.title ? String(r.title) : String(r.media_id), plays: Number(r.c || 0) })),
    mediaCounts,
  };
}

export function dbLogEntitlement(entry: {
  userId: string;
  source: string;
  planId?: string;
  deltaHours?: number;
  expiresAt?: number;
  note?: string;
}): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO user_entitlements_log (user_id, source, plan_id, delta_hours, expires_at, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(entry.userId),
        String(entry.source),
        String(entry.planId || ''),
        Number(entry.deltaHours || 0),
        Number(entry.expiresAt || 0),
        String(entry.note || ''),
        Date.now()
      );
  } catch {}
}

export function dbGetSqliteStats() {
  const db = getDb();
  const qCount = (table: string) => {
    const row = db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get() as { c: number };
    return Number(row?.c || 0);
  };
  const walRow = db.pragma('journal_mode', { simple: true });
  let dbSizeBytes = 0;
  let walSizeBytes = 0;
  try {
    if (fs.existsSync(DB_PATH)) dbSizeBytes = fs.statSync(DB_PATH).size;
    if (fs.existsSync(`${DB_PATH}-wal`)) walSizeBytes = fs.statSync(`${DB_PATH}-wal`).size;
  } catch {}

  return {
    engine: 'sqlite',
    walMode: String(walRow || 'unknown'),
    dbPath: DB_PATH,
    dbSizeBytes,
    walSizeBytes,
    counts: {
      catalog: qCount('catalog_media'),
      users: qCount('users'),
      comments: qCount('comments'),
      adultVideos: qCount('adult_videos'),
      iptvChannels: qCount('iptv_channels'),
      paymentTransactions: qCount('payment_transactions'),
      analyticsEvents: qCount('analytics_events'),
      kvKeys: qCount('kv_store'),
    },
    memoryRssMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
    uptimeSec: Math.round(process.uptime()),
  };
}

export function migrateLegacyJsonToSqlite(): void {
  if (_migrated) return;
  _migrated = true;

  const db = getDb();
  const report: string[] = [];

  const runMigration = db.transaction(() => {
    // 1. Catalog
    if (dbGetCatalogCount() === 0) {
      const catPrimary = readJsonSafe(path.resolve('catalog_db.json'));
      const catBackup = !Array.isArray(catPrimary) ? readJsonSafe(path.resolve('catalog_db_backup.json')) : null;
      const sourceList = Array.isArray(catPrimary) ? catPrimary : Array.isArray(catBackup) ? catBackup : [];
      if (sourceList.length > 0) {
        const insCat = db.prepare(
          `INSERT OR REPLACE INTO catalog_media
            (id, type, category, title, year, is_published, is_short_drama, source_site, updated_at, data_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        const now = Date.now();
        let inserted = 0;
        for (const m of sourceList) {
          if (!m || !m.id) continue;
          insCat.run(
            String(m.id),
            m.type ? String(m.type) : null,
            m.category ? String(m.category) : null,
            m.title ? String(m.title) : '',
            Number.isFinite(Number(m.year)) ? Number(m.year) : null,
            m.isPublished === false ? 0 : 1,
            m.isShortDrama === true || m.category === 'drama-short' ? 1 : 0,
            m.sourceSite ? String(m.sourceSite) : null,
            now,
            JSON.stringify(m)
          );
          inserted++;
        }
        report.push(`catalog=${inserted}`);
      }
    }

    // 2. Users
    const usersCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
    if (usersCount === 0) {
      const users = readJsonSafe(path.resolve('users_db.json'));
      if (Array.isArray(users) && users.length > 0) {
        for (const u of users) {
          if (!u || !u.id || !u.email) continue;
          dbUpsertUser(u);
        }
        report.push(`users=${users.length}`);
      }
    }

    // 3. Comments
    const commentsCount = (db.prepare('SELECT COUNT(*) as c FROM comments').get() as { c: number }).c;
    if (commentsCount === 0) {
      const cmap = readJsonSafe(path.resolve('comments_db.json'));
      if (cmap && typeof cmap === 'object' && !Array.isArray(cmap)) {
        const insCmt = db.prepare(
          `INSERT OR REPLACE INTO comments
            (id, media_id, author, text, rating, likes, replies_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        let cCount = 0;
        for (const [mediaId, list] of Object.entries(cmap)) {
          if (!Array.isArray(list)) continue;
          for (const c of list as any[]) {
            if (!c || !c.id) continue;
            insCmt.run(
              String(c.id),
              String(mediaId),
              String(c.author || 'Visiteur'),
              String(c.text || ''),
              Number(c.rating || 5),
              Number(c.likes || 0),
              JSON.stringify(Array.isArray(c.replies) ? c.replies : []),
              String(c.createdAt || new Date().toISOString())
            );
            cCount++;
          }
        }
        if (cCount > 0) report.push(`comments=${cCount}`);
      }
    }

    // 4. Adult Videos
    const adultCount = (db.prepare('SELECT COUNT(*) as c FROM adult_videos').get() as { c: number }).c;
    if (adultCount === 0) {
      const adultList = readJsonSafe(path.resolve('data/adult_catalog_db.json'));
      if (Array.isArray(adultList) && adultList.length > 0) {
        const insAdult = db.prepare(
          `INSERT OR REPLACE INTO adult_videos
            (id, source, source_id, category_slug, title, is_published, added_at, data_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        let aCount = 0;
        for (const v of adultList) {
          if (!v || !v.id) continue;
          insAdult.run(
            String(v.id),
            String(v.source || 'xvideos'),
            v.sourceId ? String(v.sourceId) : v.eid ? String(v.eid) : null,
            v.categorySlug ? String(v.categorySlug) : null,
            String(v.title || ''),
            v.isPublished === false ? 0 : 1,
            String(v.addedAt || new Date().toISOString()),
            JSON.stringify(v)
          );
          aCount++;
        }
        if (aCount > 0) report.push(`adult=${aCount}`);
      }
    }

    // 5. Key-Value configs & caches
    const kvMappings: Array<[string, string]> = [
      ['app_config', 'app_config.json'],
      ['ad_config', 'ad_config.json'],
      ['analytics_summary', 'analytics_db.json'],
      ['blocked_clients', 'blocked_clients.json'],
      ['push_notifications', 'push_notifications_db.json'],
      ['in_app_announcements', 'in_app_announcements_db.json'],
      ['push_tokens', 'data/push_tokens.json'],
      ['push_token_versions', 'push_token_versions.json'],
      ['deleted_media_ids', 'data/deleted_media_ids.json'],
      ['sources_db', 'sources_db.json'],
      ['adult_config', 'data/adult_config.json'],
      ['adult_pins', 'data/adult_pins_db.json'],
      ['adult_categories', 'data/adult_categories_db.json'],
      ['pornhub_categories', 'data/pornhub_categories_db.json'],
      ['host_health_cache', 'data/host_health_cache.json'],
    ];
    for (const [kvKey, relPath] of kvMappings) {
      if (dbHasKv(kvKey)) continue;
      const data = readJsonSafe(path.resolve(relPath));
      if (data !== null) {
        dbSetKv(kvKey, data);
        report.push(`kv:${kvKey}`);
      }
    }
  });

  runMigration();
  const stats = dbGetSqliteStats();
  if (report.length > 0) {
    console.log(`[SQLite WAL] Migration JSON -> data/koda.db terminée (${report.join(', ')})`);
  } else {
    console.log(
      `[SQLite WAL] Base prête (mode=${stats.walMode}, catalog=${stats.counts.catalog}, users=${stats.counts.users}, comments=${stats.counts.comments}, adult=${stats.counts.adultVideos})`
    );
  }
}


export interface PaymentTransactionRecord {
  id: string;
  provider: string;
  externalRef: string;
  userId: string;
  planId: string;
  amountUnits: number;
  currency: string;
  phone: string;
  status: string;
  rawPayload: Record<string, any>;
  createdAt: number;
  updatedAt: number;
}

function rowToPaymentTx(row: any): PaymentTransactionRecord {
  let rawPayload: Record<string, any> = {};
  try {
    rawPayload = JSON.parse(row.raw_payload_json || '{}');
  } catch {}
  return {
    id: String(row.id),
    provider: String(row.provider),
    externalRef: String(row.external_ref || ''),
    userId: String(row.user_id),
    planId: String(row.plan_id),
    amountUnits: Number(row.amount_fcfa || 0),
    currency: String(row.currency || 'EUR'),
    phone: String(row.phone || ''),
    status: String(row.status || 'PENDING'),
    rawPayload,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

export function dbInsertPaymentTx(tx: PaymentTransactionRecord): void {
  const db = getDb();
  db.prepare(
    `INSERT OR REPLACE INTO payment_transactions
      (id, provider, external_ref, user_id, plan_id, amount_fcfa, currency, phone, status, raw_payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    tx.id,
    tx.provider,
    tx.externalRef || null,
    tx.userId,
    tx.planId,
    Math.round(tx.amountUnits),
    tx.currency,
    tx.phone || '',
    tx.status,
    JSON.stringify(tx.rawPayload || {}),
    tx.createdAt,
    tx.updatedAt
  );
}

export function dbGetPaymentTxById(id: string): PaymentTransactionRecord | null {
  const row = getDb().prepare('SELECT * FROM payment_transactions WHERE id = ?').get(String(id));
  return row ? rowToPaymentTx(row) : null;
}

export function dbGetPaymentTxByExternalRef(externalRef: string): PaymentTransactionRecord | null {
  if (!externalRef) return null;
  const row = getDb()
    .prepare('SELECT * FROM payment_transactions WHERE external_ref = ?')
    .get(String(externalRef));
  return row ? rowToPaymentTx(row) : null;
}

export function dbUpdatePaymentTxStatus(
  id: string,
  status: string,
  patchPayload?: Record<string, any>,
  externalRef?: string
): void {
  const cur = dbGetPaymentTxById(id);
  if (!cur) return;
  const merged = { ...(cur.rawPayload || {}), ...(patchPayload || {}) };
  getDb()
    .prepare(
      `UPDATE payment_transactions
       SET status = ?, external_ref = COALESCE(?, external_ref), raw_payload_json = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(status, externalRef || null, JSON.stringify(merged), Date.now(), id);
}

export function dbMarkPaymentTxSuccessOnce(
  id: string,
  patchPayload?: Record<string, any>,
  externalRef?: string
): boolean {
  const db = getDb();
  const cur = dbGetPaymentTxById(id);
  if (!cur) return false;
  const merged = { ...(cur.rawPayload || {}), ...(patchPayload || {}) };
  const info = db
    .prepare(
      `UPDATE payment_transactions
       SET status = 'SUCCESS', external_ref = COALESCE(?, external_ref), raw_payload_json = ?, updated_at = ?
       WHERE id = ? AND UPPER(status) != 'SUCCESS'`
    )
    .run(externalRef || null, JSON.stringify(merged), Date.now(), id);
  return info.changes === 1;
}


export function dbGetPendingPaymentTxsForUser(
  userId: string,
  sinceMs = Date.now() - 24 * 3600 * 1000
): PaymentTransactionRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM payment_transactions
       WHERE user_id = ? AND UPPER(status) = 'PENDING' AND created_at >= ?
       ORDER BY created_at DESC LIMIT 10`
    )
    .all(String(userId), Number(sinceMs));
  return rows.map(rowToPaymentTx);
}

export function dbFindPaymentTxByIdempotencyKey(
  userId: string,
  idempotencyKey: string
): PaymentTransactionRecord | null {
  if (!idempotencyKey) return null;
  const rows = getDb()
    .prepare(
      `SELECT * FROM payment_transactions
       WHERE user_id = ? ORDER BY created_at DESC LIMIT 15`
    )
    .all(String(userId));
  for (const r of rows) {
    const tx = rowToPaymentTx(r);
    if (tx.rawPayload?.idempotencyKey === idempotencyKey) {
      return tx;
    }
  }
  return null;
}


export function dbReadRecentPaymentTxs(limit = 200): PaymentTransactionRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM payment_transactions
       ORDER BY created_at DESC LIMIT ?`
    )
    .all(Math.max(1, Math.min(500, Number(limit) || 200)));
  return rows.map(rowToPaymentTx);
}
