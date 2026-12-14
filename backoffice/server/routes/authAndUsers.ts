import type express from 'express';
import {
  dbDeleteUser,
  dbGetCommentsForMedia,
  dbGetSqliteStats,
  dbGetUserByEmail,
  dbGetUserById,
  dbLogAnalyticsEvent,
  dbLogEntitlement,
  dbReadCommentsMap,
  dbReadUsers,
  dbSaveCommentsForMedia,
  dbUpsertUser,
} from '../db';
import {
  computeUserEntitlements,
  extractAdminToken,
  extractUserJwt,
  formatPublicUser,
  hashPassword,
  signUserJwt,
  verifyAdminToken,
  verifyPassword,
} from '../auth';

export interface AuthRoutesDeps {
  readCatalogDb: () => any[];
  readAppConfig: () => any;
  broadcastMobileSync: (eventType: string, payload: any) => void;
  safeFirestoreSet?: (col: string, docId: string, data: any) => void;
  onDeleteFirestoreUser?: (userId: string) => void;
}

export function registerAuthAndUserRoutes(app: express.Express, deps: AuthRoutesDeps): void {
  const { readCatalogDb, readAppConfig, broadcastMobileSync, safeFirestoreSet, onDeleteFirestoreUser } = deps;

  // --- Comments (SQLite WAL) ---
  app.get('/api/comments/:mediaId', (req, res) => {
    const mediaId = decodeURIComponent(req.params.mediaId || '');
    const list = dbGetCommentsForMedia(mediaId);
    res.json({ success: true, comments: list });
  });

  app.post('/api/comments/:mediaId', (req, res) => {
    const mediaId = decodeURIComponent(req.params.mediaId || '');
    const { author, text, rating = 5, parentId } = req.body || {};
    const cleanText = String(text || '').trim();
    if (!mediaId || !cleanText) {
      return res.status(400).json({ success: false, error: 'Commentaire vide.' });
    }
    const list = dbGetCommentsForMedia(mediaId);
    const cleanAuthor = String(author || 'Visiteur').trim().slice(0, 40) || 'Visiteur';
    const entry = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      author: cleanAuthor,
      text: cleanText.slice(0, 800),
      rating: Number(rating) || 5,
      createdAt: new Date().toISOString(),
      likes: 0,
      replies: [] as any[],
    };

    if (parentId) {
      const parent = list.find((c: any) => c.id === parentId);
      if (parent) {
        if (!Array.isArray(parent.replies)) parent.replies = [];
        parent.replies.push({
          id: entry.id,
          author: entry.author,
          text: entry.text,
          createdAt: entry.createdAt,
          likes: 0,
        });
      } else {
        list.unshift(entry);
      }
    } else {
      list.unshift(entry);
    }

    dbSaveCommentsForMedia(mediaId, list);
    res.json({ success: true, comments: list });
  });

  app.post('/api/comments/:mediaId/:commentId/like', (req, res) => {
    const mediaId = decodeURIComponent(req.params.mediaId || '');
    const commentId = req.params.commentId;
    const list = dbGetCommentsForMedia(mediaId);
    for (const c of list) {
      if (c.id === commentId) {
        c.likes = (c.likes || 0) + 1;
        break;
      }
      if (Array.isArray(c.replies)) {
        const rep = c.replies.find((r: any) => r.id === commentId);
        if (rep) {
          rep.likes = (rep.likes || 0) + 1;
          break;
        }
      }
    }
    dbSaveCommentsForMedia(mediaId, list);
    res.json({ success: true, comments: list });
  });

  // --- Mobile Auth + Server-Verified Entitlements ---
  app.post('/api/auth/register', (req, res) => {
    const { username, email, password } = req.body || {};
    const cleanName = String(username || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    if (!cleanName || !cleanEmail || cleanPass.length < 4) {
      return res.status(400).json({
        success: false,
        error: "Nom d'utilisateur, email et mot de passe (4+ caractères) requis.",
      });
    }

    if (dbGetUserByEmail(cleanEmail)) {
      return res.status(409).json({
        success: false,
        error: 'Un compte existe déjà avec cet email. Connectez-vous.',
      });
    }

    const now = Date.now();
    const vipExpiresAt = now + 48 * 3600 * 1000;
    const newUser = {
      id: `usr_${now}_${Math.random().toString(36).slice(2, 7)}`,
      username: cleanName,
      email: cleanEmail,
      passwordHash: hashPassword(cleanPass),
      status: 'active',
      banReason: '',
      vipTier: 'trial_48h',
      createdAt: new Date(now).toISOString(),
      lastLoginAt: new Date(now).toISOString(),
      vipExpiresAt,
    };

    dbUpsertUser(newUser);
    dbLogEntitlement({
      userId: newUser.id,
      source: 'register_trial_48h',
      planId: 'trial_48h',
      deltaHours: 48,
      expiresAt: vipExpiresAt,
      note: 'Essai VIP 48h à la création du compte',
    });
    dbLogAnalyticsEvent('user_register', { userId: newUser.id });

    const appConfig = readAppConfig();
    const publicUser = formatPublicUser(newUser, appConfig);
    safeFirestoreSet?.('users', newUser.id, { ...publicUser, passwordHash: newUser.passwordHash });

    const emailWebhook = process.env.EMAIL_WEBHOOK_URL || '';
    if (emailWebhook) {
      fetch(emailWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: cleanEmail,
          subject: 'Mode VIP Koda activé pendant 48h',
          text: `Bienvenue ${cleanName} ! Votre mode VIP est activé pendant 48h dans votre application Koda.`,
        }),
      }).catch(() => {});
    }

    return res.json({
      success: true,
      message: `Bienvenue, ${newUser.username} ! Votre essai VIP de 48h est activé.`,
      emailSent: Boolean(emailWebhook),
      token: signUserJwt(newUser),
      user: publicUser,
      entitlements: publicUser.entitlements,
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');

    const user = dbGetUserByEmail(cleanEmail);
    const pwCheck = user ? verifyPassword(cleanPass, user.passwordHash) : { valid: false, needsRehash: false };

    if (!user || !pwCheck.valid) {
      return res.status(401).json({ success: false, error: 'Email ou mot de passe incorrect.' });
    }
    if (user.status === 'banned') {
      return res.status(403).json({
        success: false,
        banned: true,
        error: `Votre compte a été banni${user.banReason ? ` : ${user.banReason}` : '.'}`,
      });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        suspended: true,
        error: `Votre compte est temporairement suspendu${user.banReason ? ` : ${user.banReason}` : '.'}`,
      });
    }

    if (pwCheck.needsRehash) {
      user.passwordHash = hashPassword(cleanPass);
    }
    user.lastLoginAt = new Date().toISOString();
    dbUpsertUser(user);
    dbLogAnalyticsEvent('user_login', { userId: user.id });

    const publicUser = formatPublicUser(user, readAppConfig());
    return res.json({
      success: true,
      message: `Bienvenue, ${user.username} !`,
      token: signUserJwt(user),
      user: publicUser,
      entitlements: publicUser.entitlements,
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const jwtPayload = extractUserJwt(req);
    const userId = jwtPayload?.sub || String(req.query.userId || '').trim();
    if (!userId) return res.status(400).json({ success: false, error: 'userId ou JWT requis' });
    const user = dbGetUserById(userId);
    if (!user) return res.status(404).json({ success: false, error: 'Compte introuvable' });

    const publicUser = formatPublicUser(user, readAppConfig());
    return res.json({
      success: true,
      authenticatedByJwt: Boolean(jwtPayload),
      user: publicUser,
      entitlements: publicUser.entitlements,
    });
  });

  // Security Closure: Public client cannot self-toggle VIP for free anymore
  app.post('/api/auth/vip', (req, res) => {
    const adminUser = verifyAdminToken(extractAdminToken(req));
    if (!adminUser) {
      return res.status(403).json({
        success: false,
        requiresPayment: true,
        provider: 'sasspay',
        error:
          "L'activation VIP gratuite côté client est désactivée. Passez par Mobile Money (SassPay) ou demandez une activation administrateur.",
      });
    }

    const { userId, active, hours = 720, vipTier = 'vip_monthly' } = req.body || {};
    if (!userId) return res.status(400).json({ success: false, error: 'userId requis' });
    const user = dbGetUserById(String(userId));
    if (!user) return res.status(404).json({ success: false, error: 'Compte introuvable' });

    const now = Date.now();
    const nextExp = active ? now + Math.max(1, Number(hours)) * 3600 * 1000 : 0;
    user.vipExpiresAt = nextExp;
    user.vipTier = active ? String(vipTier) : 'free';
    dbUpsertUser(user);
    dbLogEntitlement({
      userId: user.id,
      source: `admin:${adminUser}`,
      planId: user.vipTier,
      deltaHours: active ? Number(hours) : 0,
      expiresAt: nextExp,
      note: active ? 'Activation VIP via /api/auth/vip admin' : 'Désactivation VIP admin',
    });

    const publicUser = formatPublicUser(user, readAppConfig());
    safeFirestoreSet?.('users', user.id, { ...publicUser, passwordHash: user.passwordHash });
    return res.json({ success: true, user: publicUser, entitlements: publicUser.entitlements });
  });

  // --- Payment Hooks (Ready for SassPay API Integration) ---
  app.get('/api/payments/config', (_req, res) => {
    const configured = Boolean((process.env.SASSPAY_API_KEY || '').trim());
    const subCfg = readAppConfig()?.subscriptionConfig || {};
    const currency = String(subCfg.currency || '€');
    const referencePrice = Number(subCfg.referencePrice ?? 1.99);
    const commercializationEnabled = subCfg.enabled !== false;
    const dynamicPlans = Array.isArray(subCfg.plans)
      ? subCfg.plans
          .filter((p: any) => p && p.id !== 'free' && p.enabled !== false)
          .map((p: any) => ({
            id: String(p.id),
            label: String(p.name || 'Koda PRO'),
            priceAmount: Number(p.priceAmount ?? referencePrice),
            price: String(p.price || `${referencePrice.toFixed(2).replace('.', ',')} ${currency} / mois`),
            currency,
            durationHours: Number(p.durationHours || 720),
          }))
      : [
          {
            id: 'vip-monthly',
            label: 'Koda PRO',
            priceAmount: referencePrice,
            price: `${referencePrice.toFixed(2).replace('.', ',')} ${currency} / mois`,
            currency,
            durationHours: 720,
          },
        ];

    res.json({
      success: true,
      provider: 'sasspay',
      configured,
      commercializationEnabled,
      methods: ['MTN MoMo', 'Orange Money', 'Carte bancaire'],
      currency,
      referencePrice,
      plans: dynamicPlans,
    });
  });

  app.post('/api/payments/initiate', (req, res) => {
    const subCfg = readAppConfig()?.subscriptionConfig || {};
    if (subCfg.enabled === false) {
      return res.status(403).json({
        success: false,
        error:
          'La commercialisation des nouveaux abonnements est temporairement désactivée par l’administrateur. Les abonnements PRO déjà actifs restent valables.',
      });
    }
    const jwtPayload = extractUserJwt(req);
    if (!jwtPayload) {
      return res.status(401).json({
        success: false,
        error: 'Connexion compte requise pour initier un paiement Mobile Money.',
      });
    }
    const configured = Boolean((process.env.SASSPAY_API_KEY || '').trim());
    if (!configured) {
      return res.status(503).json({
        success: false,
        configured: false,
        provider: 'sasspay',
        error: 'Passerelle de paiement SassPay en attente de configuration API.',
      });
    }
    return res.status(501).json({
      success: false,
      configured: true,
      provider: 'sasspay',
      error: 'Flux de requête SassPay prêt à être finalisé avec la documentation officielle.',
    });
  });

  app.post('/api/payments/webhook/sasspay', (_req, res) => {
    return res.status(501).json({
      success: false,
      provider: 'sasspay',
      error: 'Webhook SassPay en attente de configuration des clés et signature API.',
    });
  });

  // --- ADMIN: Users & Moderation (Protected by adminAuthGuard) ---
  app.get('/api/admin/users', (_req, res) => {
    const appConfig = readAppConfig();
    const users = dbReadUsers();
    const formatted = users
      .map((u) => formatPublicUser(u, appConfig))
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    res.json({
      success: true,
      total: formatted.length,
      vipCount: formatted.filter((u) => u.vipActive).length,
      bannedCount: formatted.filter((u) => u.status === 'banned').length,
      users: formatted,
    });
  });

  app.put('/api/admin/users/:id', (req, res) => {
    const { id } = req.params;
    const { username, email, status, banReason, vipHours, vipExpiresAt, vipTier } = req.body || {};
    const u = dbGetUserById(id);
    if (!u) return res.status(404).json({ success: false, error: 'Compte introuvable' });

    if (username !== undefined) u.username = String(username).trim() || u.username;
    if (email !== undefined) u.email = String(email).trim().toLowerCase() || u.email;
    if (status && ['active', 'suspended', 'banned'].includes(status)) u.status = status;
    if (banReason !== undefined) u.banReason = String(banReason);
    if (vipTier && typeof vipTier === 'string') u.vipTier = vipTier;

    if (typeof vipHours === 'number') {
      u.vipExpiresAt =
        vipHours <= 0
          ? 0
          : Math.max(Date.now(), Number(u.vipExpiresAt || 0)) + vipHours * 3600 * 1000;
      u.vipTier = vipHours <= 0 ? 'free' : u.vipTier && u.vipTier !== 'free' ? u.vipTier : 'vip_monthly';
      dbLogEntitlement({
        userId: u.id,
        source: 'admin_manual',
        planId: u.vipTier,
        deltaHours: vipHours,
        expiresAt: u.vipExpiresAt,
        note: vipHours <= 0 ? 'VIP révoqué par admin' : `Prolongation admin +${vipHours}h`,
      });
    } else if (vipExpiresAt !== undefined) {
      u.vipExpiresAt = Number(vipExpiresAt) || 0;
    }

    dbUpsertUser(u);
    const publicUser = formatPublicUser(u, readAppConfig());
    safeFirestoreSet?.('users', u.id, { ...publicUser, passwordHash: u.passwordHash });
    broadcastMobileSync('user_status_updated', {
      userId: u.id,
      status: u.status,
      vipActive: publicUser.vipActive,
      entitlements: computeUserEntitlements(u, readAppConfig()),
    });
    res.json({ success: true, user: publicUser });
  });

  app.delete('/api/admin/users/:id', (req, res) => {
    const { id } = req.params;
    const removed = dbDeleteUser(id);
    if (!removed) {
      return res.status(404).json({ success: false, error: 'Compte introuvable' });
    }
    onDeleteFirestoreUser?.(id);
    res.json({ success: true });
  });

  // --- ADMIN: Comments ---
  app.get('/api/admin/comments', (_req, res) => {
    const cmap = dbReadCommentsMap();
    const catalog = readCatalogDb();
    const titleMap = new Map<string, string>(
      catalog.map((m: any) => [String(m.id), String(m.title || m.id)])
    );
    const all: any[] = [];
    for (const [mediaId, list] of Object.entries(cmap)) {
      if (!Array.isArray(list)) continue;
      for (const c of list) {
        all.push({
          ...c,
          mediaId,
          mediaTitle: titleMap.get(mediaId) || mediaId,
        });
      }
    }
    all.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    res.json({ success: true, total: all.length, comments: all });
  });

  app.put('/api/admin/comments/:mediaId/:commentId', (req, res) => {
    const mediaId = decodeURIComponent(req.params.mediaId || '');
    const { commentId } = req.params;
    const { text } = req.body || {};
    const cleanText = String(text || '').trim();
    if (!cleanText) return res.status(400).json({ success: false, error: 'Texte requis' });

    const list = dbGetCommentsForMedia(mediaId);
    let found = false;
    for (const c of list) {
      if (c.id === commentId) {
        c.text = cleanText;
        found = true;
        break;
      }
      if (Array.isArray(c.replies)) {
        const rep = c.replies.find((r: any) => r.id === commentId);
        if (rep) {
          rep.text = cleanText;
          found = true;
          break;
        }
      }
    }
    if (!found) return res.status(404).json({ success: false, error: 'Commentaire introuvable' });
    dbSaveCommentsForMedia(mediaId, list);
    res.json({ success: true });
  });

  app.delete('/api/admin/comments/:mediaId/:commentId', (req, res) => {
    const mediaId = decodeURIComponent(req.params.mediaId || '');
    const { commentId } = req.params;
    const list = dbGetCommentsForMedia(mediaId);
    const beforeLen = list.length;
    let nextList = list.filter((c: any) => c.id !== commentId);
    if (nextList.length === beforeLen) {
      nextList = list.map((c: any) => ({
        ...c,
        replies: Array.isArray(c.replies) ? c.replies.filter((r: any) => r.id !== commentId) : [],
      }));
    }
    dbSaveCommentsForMedia(mediaId, nextList);
    res.json({ success: true });
  });

  // --- System DB & Runtime Telemetry (Protected by adminAuthGuard) ---
  app.get('/api/system/db-stats', (_req, res) => {
    const stats = dbGetSqliteStats();
    res.json({
      success: true,
      ...stats,
      runtime: process.argv[1]?.endsWith('.cjs') ? 'dist-server.cjs' : 'tsx',
    });
  });
}
