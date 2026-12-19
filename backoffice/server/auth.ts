import crypto from 'crypto';
import type express from 'express';
import { dbGetKv, dbSetKv, UserRecord } from './db';

export const ADMIN_USER = (process.env.ADMIN_USER || 'admin').trim();

const isProd = process.env.NODE_ENV === 'production';
const rawAdminPass = (process.env.ADMIN_PASS || '').trim();
if (!rawAdminPass) {
  if (isProd) {
    console.error(
      '[SECURITY WARNING] ADMIN_PASS non défini dans .env en production ! Définissez ADMIN_PASS dès maintenant.'
    );
  } else {
    console.warn('[SECURITY] ADMIN_PASS absent — fallback dev temporaire utilisé.');
  }
}
export const ADMIN_PASS = rawAdminPass || 'Koda@2026';

interface PersistedSecrets {
  adminSecret: string;
  jwtSecret: string;
}

let _cachedSecrets: PersistedSecrets | null = null;

function getSecrets(): PersistedSecrets {
  if (_cachedSecrets) return _cachedSecrets;

  const envAdminSecret = (process.env.ADMIN_SECRET || '').trim();
  const envJwtSecret = (process.env.JWT_SECRET || '').trim();
  const stored = dbGetKv<Partial<PersistedSecrets>>('internal_secrets', {});

  let adminSecret = envAdminSecret || stored.adminSecret || '';
  let jwtSecret = envJwtSecret || stored.jwtSecret || '';
  let shouldPersist = false;

  if (!adminSecret) {
    adminSecret = crypto.randomBytes(32).toString('hex');
    shouldPersist = true;
  }
  if (!jwtSecret) {
    jwtSecret = crypto.randomBytes(32).toString('hex');
    shouldPersist = true;
  }

  if (shouldPersist) {
    dbSetKv('internal_secrets', {
      adminSecret: stored.adminSecret || adminSecret,
      jwtSecret: stored.jwtSecret || jwtSecret,
    });
  }

  _cachedSecrets = { adminSecret, jwtSecret };
  return _cachedSecrets;
}

function safeTimingEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(pw), salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(
  pw: string,
  storedHash: string
): { valid: boolean; needsRehash: boolean } {
  const stored = String(storedHash || '');
  if (!stored) return { valid: false, needsRehash: false };

  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) return { valid: false, needsRehash: false };
    try {
      const derived = crypto.scryptSync(String(pw), salt, 32);
      const expectedBuf = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expectedBuf.length) {
        return { valid: false, needsRehash: false };
      }
      return {
        valid: crypto.timingSafeEqual(derived, expectedBuf),
        needsRehash: false,
      };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Legacy SHA-256 verification + seamless auto-upgrade flag
  const legacyHex = crypto
    .createHash('sha256')
    .update(String(pw) + '_koda_salt_2026')
    .digest('hex');
  const valid = safeTimingEqualStr(legacyHex, stored);
  return { valid, needsRehash: valid };
}

export function createAdminToken(username: string): string {
  const { adminSecret } = getSecrets();
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + 7 * 24 * 3600 * 1000 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', adminSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token?: string): string | null {
  if (!token) return null;
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const { adminSecret } = getSecrets();
  const expected = crypto
    .createHmac('sha256', adminSecret)
    .update(payload)
    .digest('base64url');
  if (!safeTimingEqualStr(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed.u || null;
  } catch {
    return null;
  }
}

export function extractAdminToken(req: express.Request): string {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) return authHeader.slice(7).trim();
  const cookieHeader = String(req.headers.cookie || '');
  const match = cookieHeader.match(/(?:^|;\s*)koda_admin_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

export interface UserJwtPayload {
  sub: string;
  email: string;
  username: string;
  iat: number;
  exp: number;
}

export function signUserJwt(
  user: Pick<UserRecord, 'id' | 'email' | 'username'>,
  ttlSec = 30 * 86400
): string {
  const { jwtSecret } = getSecrets();
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + ttlSec;
  const headerB64 = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' })
  ).toString('base64url');
  const payloadB64 = Buffer.from(
    JSON.stringify({
      sub: String(user.id),
      email: String(user.email),
      username: String(user.username),
      iat,
      exp,
    })
  ).toString('base64url');
  const signingInput = `${headerB64}.${payloadB64}`;
  const sigB64 = crypto
    .createHmac('sha256', jwtSecret)
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${sigB64}`;
}

export function verifyUserJwt(token?: string): UserJwtPayload | null {
  if (!token) return null;
  const parts = String(token).split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const { jwtSecret } = getSecrets();
  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = crypto
    .createHmac('sha256', jwtSecret)
    .update(signingInput)
    .digest('base64url');
  if (!safeTimingEqualStr(sigB64, expectedSig)) return null;
  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    if (header?.alg !== 'HS256') return null;
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload?.sub) return null;
    if (payload.exp && Math.floor(Date.now() / 1000) > Number(payload.exp)) return null;
    return payload as UserJwtPayload;
  } catch {
    return null;
  }
}

export function extractUserJwt(req: express.Request): UserJwtPayload | null {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return null;
  const raw = authHeader.slice(7).trim();
  return verifyUserJwt(raw);
}

export type VipTier =
  | 'free'
  | 'free_premium'
  | 'trial_48h'
  | 'pass_24h'
  | 'pass_7d'
  | 'vip_monthly'
  | 'vip_annual';

export interface UserEntitlements {
  mode: 'free' | 'pro';
  tier: VipTier;
  vipActive: boolean;
  vipExpiresAt: number;
  vipRemainingMs: number;
  noAds: boolean;
  adultNoAds: boolean;
  adultZoneAccessible: boolean;
  adultDailyVideoLimit: number;
  hd4K: boolean;
  maxResolution: string;
  unlimitedDownloads: boolean;
  dailyDownloadsLimit: number;
  adultZoneUnlimited: boolean;
  pipMode: boolean;
  commercializationEnabled: boolean;
  paymentProvider: 'sasspay';
  paymentConfigured: boolean;
}

const VALID_TIERS = new Set<VipTier>([
  'free',
  'free_premium',
  'trial_48h',
  'pass_24h',
  'pass_7d',
  'vip_monthly',
  'vip_annual',
]);

export function computeUserEntitlements(user: Partial<UserRecord> | null | undefined, appConfig?: any): UserEntitlements {
  const now = Date.now();
  const storedExpiresAt = Number(user?.vipExpiresAt || 0);
  const status = String(user?.status || 'active');
  const subCfg = appConfig?.subscriptionConfig || {};
  const freeMode = subCfg.freeMode || {};
  const proMode = subCfg.proMode || {};
  const requireVipFor4K = Boolean(subCfg.requireVipFor4K);
  // Disabling commercialization in Back-Office NEVER revokes existing active PRO subscriptions
  const commercializationEnabled = subCfg.enabled !== false;
  // Premium gratuit à l'inscription (réglable au back-office) :
  // trialDays = 0 (défaut) => tout compte actif est PRO gratuitement, sans paiement.
  // trialDays > 0 => essai gratuit de N jours, puis abonnement requis. Les tiers payants restent prioritaires.
  const trialDays = Number(subCfg.trialDays ?? 0);
  const freePremium = Number.isFinite(trialDays) && trialDays <= 0;
  const rawTier = String(user?.vipTier || 'trial_48h') as VipTier;
  const PAID_TIERS = new Set<VipTier>(['pass_24h', 'pass_7d', 'vip_monthly', 'vip_annual']);
  const paidActive = status === 'active' && PAID_TIERS.has(rawTier) && storedExpiresAt > now;
  const vipActive = status === 'active' && (paidActive || freePremium || storedExpiresAt > now);
  const tier: VipTier = !vipActive
    ? 'free'
    : paidActive
      ? rawTier
      : freePremium
        ? 'free_premium'
        : VALID_TIERS.has(rawTier) && rawTier !== 'free'
          ? rawTier
          : 'trial_48h';
  const vipExpiresAt = vipActive && freePremium && !paidActive ? Math.max(storedExpiresAt, now + 365 * 86400000) : storedExpiresAt;
  const vipRemainingMs = Math.max(0, vipExpiresAt - now);

  const freeAdsEnabled = freeMode.adsEnabled !== false;
  const freeAdultAdsEnabled = freeMode.adultZoneAdsEnabled !== false;
  const freeMaxDownloads =
    typeof freeMode.maxDailyDownloads === 'number' ? freeMode.maxDailyDownloads : 2;
  const proNoAds = proMode.noAds !== false;
  const proUnlimitedDownloads = proMode.unlimitedDownloads !== false;
  const proMaxDownloads =
    typeof proMode.maxDailyDownloads === 'number' ? proMode.maxDailyDownloads : 999;

  return {
    mode: vipActive ? 'pro' : 'free',
    tier,
    vipActive,
    vipExpiresAt,
    vipRemainingMs,
    noAds: vipActive ? proNoAds : !freeAdsEnabled,
    adultNoAds: vipActive ? proNoAds : !freeAdultAdsEnabled,
    adultZoneAccessible: vipActive ? true : freeMode.adultZoneAccessible !== false,
    // Daily video quota in AdultZone permanently removed (0 = unlimited)
    adultDailyVideoLimit: 0,
    hd4K: vipActive || !requireVipFor4K,
    maxResolution: vipActive
      ? String(proMode.maxResolution || '4K')
      : String(freeMode.maxResolution || (requireVipFor4K ? '720p' : '1080p')),
    unlimitedDownloads: vipActive ? proUnlimitedDownloads : freeMaxDownloads < 0,
    dailyDownloadsLimit: vipActive
      ? proUnlimitedDownloads
        ? 999
        : Math.max(0, proMaxDownloads)
      : Math.max(0, freeMaxDownloads),
    adultZoneUnlimited: true,
    pipMode: true,
    commercializationEnabled,
    paymentProvider: 'sasspay',
    paymentConfigured: Boolean((process.env.SASPAY_API_KEY || process.env.SASSPAY_API_KEY || '').trim()),
  };
}

export function formatPublicUser(u: UserRecord, appConfig?: any) {
  const entitlements = computeUserEntitlements(u, appConfig);
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    status: u.status || 'active',
    banReason: u.banReason || '',
    vipTier: entitlements.tier,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt || u.createdAt,
    vipExpiresAt: entitlements.vipExpiresAt,
    vipActive: entitlements.vipActive,
    vipRemainingMs: entitlements.vipRemainingMs,
    entitlements,
  };
}

export function registerAdminLoginRoutes(app: express.Express): void {
  app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body || {};
    if (
      String(username || '').trim() === ADMIN_USER &&
      safeTimingEqualStr(String(password || ''), ADMIN_PASS)
    ) {
      const token = createAdminToken(ADMIN_USER);
      res.setHeader(
        'Set-Cookie',
        `koda_admin_token=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 24 * 3600}; SameSite=Lax`
      );
      return res.json({ success: true, token, username: ADMIN_USER });
    }
    return res.status(401).json({ success: false, error: 'Identifiants incorrects' });
  });

  app.get('/api/admin/verify', (req, res) => {
    const token = extractAdminToken(req);
    const user = verifyAdminToken(token);
    if (!user) return res.status(401).json({ success: false, authenticated: false });
    return res.json({ success: true, authenticated: true, username: user });
  });
}

export const adminAuthGuard: express.RequestHandler = (req, res, next) => {
  const p = req.path;
  const m = req.method.toUpperCase();
  if (m === 'OPTIONS') return next();
  if (p === '/api/admin/login' || p === '/api/admin/verify') return next();

  const isAdminNamespace = p.startsWith('/api/admin/') || p === '/api/admin';
  const isProtectedDbStats = p === '/api/system/db-stats';
  const isWriteMethod = m === 'POST' || m === 'PUT' || m === 'DELETE' || m === 'PATCH';
  const isProtectedWrite =
    isWriteMethod &&
    (p.startsWith('/api/catalog') ||
      p.startsWith('/api/sources') ||
      p.startsWith('/api/announcements') ||
      p.startsWith('/api/animes/purge') ||
      p === '/api/app-config' ||
      p === '/api/ad-config' ||
      p === '/api/mobile/ota/publish' ||
      p.startsWith('/api/mobile/apk') ||
      p === '/api/french-manga/grab' ||
      p === '/api/french-manga/batch-grab' ||
      p.startsWith('/api/adult/admin') ||
      p.startsWith('/api/system/'));

  if (!isAdminNamespace && !isProtectedDbStats && !isProtectedWrite) {
    return next();
  }

  const token = extractAdminToken(req);
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ success: false, error: 'Authentification Back-Office requise' });
  }
  return next();
};
