import type express from 'express';
import crypto from 'crypto';
import https from 'https';
import {
  dbDeleteUser,
  dbFindPaymentTxByIdempotencyKey,
  dbGetCommentsForMedia,
  dbGetPaymentTxByExternalRef,
  dbGetPaymentTxById,
  dbGetPendingPaymentTxsForUser,
  dbGetSqliteStats,
  dbGetUserByEmail,
  dbGetUserById,
  dbInsertPaymentTx,
  dbLogAnalyticsEvent,
  dbLogEntitlement,
  dbMarkPaymentTxSuccessOnce,
  dbReadCommentsMap,
  dbReadRecentPaymentTxs,
  dbReadUsers,
  dbSaveCommentsForMedia,
  dbUpdatePaymentTxStatus,
  dbUpsertUser,
  PaymentTransactionRecord,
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
    const regConfig = readAppConfig();
    const regTrialDays = Number(regConfig?.subscriptionConfig?.trialDays ?? 0);
    const isFreePremium = !(regTrialDays > 0);
    const vipExpiresAt = isFreePremium ? now + 365 * 86400000 : now + regTrialDays * 86400000;
    const registerTier = isFreePremium ? 'free_premium' : 'trial_48h';
    const newUser = {
      id: `usr_${now}_${Math.random().toString(36).slice(2, 7)}`,
      username: cleanName,
      email: cleanEmail,
      passwordHash: hashPassword(cleanPass),
      status: 'active',
      banReason: '',
      vipTier: registerTier,
      createdAt: new Date(now).toISOString(),
      lastLoginAt: new Date(now).toISOString(),
      vipExpiresAt,
    };

    dbUpsertUser(newUser);
    dbLogEntitlement({
      userId: newUser.id,
      source: isFreePremium ? 'register_free_premium' : 'register_trial',
      planId: registerTier,
      deltaHours: isFreePremium ? 8760 : regTrialDays * 24,
      expiresAt: vipExpiresAt,
      note: isFreePremium ? 'Compte créé en mode premium gratuit (trialDays=0)' : `Essai VIP ${regTrialDays} jour(s) à la création du compte`,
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
          subject: isFreePremium ? 'Votre mode VIP gratuit Koda est activé' : 'Mode VIP Koda activé',
          text: isFreePremium ? `Bienvenue ${cleanName} ! Votre compte est en mode VIP gratuitement dans votre application Koda (4K, zéro pub, téléchargements illimités).` : `Bienvenue ${cleanName} ! Votre mode VIP est activé pendant ${regTrialDays} jour(s) dans votre application Koda.`,
        }),
      }).catch(() => {});
    }

    return res.json({
      success: true,
      message: isFreePremium ? `Bienvenue, ${newUser.username} ! Votre compte est en mode VIP gratuitement.` : `Bienvenue, ${newUser.username} ! Votre essai VIP de ${regTrialDays} jour(s) est activé.`,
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

  // --- SasPay REST v1 Integration (https://api.saspay.me/api/v1) ---
  const getSasPayKey = () =>
    String(process.env.SASPAY_API_KEY || process.env.SASSPAY_API_KEY || '').trim();
  const getSasPayWebhookSecret = () =>
    String(process.env.SASPAY_WEBHOOK_SECRET || process.env.SASSPAY_WEBHOOK_SECRET || '').trim();
  const getPublicAppUrl = () =>
    String(process.env.APP_URL || 'https://koda-edge-api.koda-app-stream.workers.dev').replace(/\/+$/, '');

  const mapCurrencyToIso = (rawCurrency: string): string => {
    const c = String(rawCurrency || 'EUR').trim().toUpperCase();
    if (c === '€' || c === 'EUR') return 'EUR';
    if (c === '$' || c === 'USD') return 'USD';
    if (c === 'FCFA' || c === 'XOF' || c === 'CFA') return 'XOF';
    if (c === 'XAF') return 'XAF';
    return c;
  };

  const saspayRequestV4 = (
    method: 'GET' | 'POST',
    apiPath: string,
    payload?: Record<string, any>,
    extraHeaders?: Record<string, string>
  ): Promise<{ status: number; data: any }> => {
    return new Promise((resolve, reject) => {
      const apiKey = getSasPayKey();
      const bodyStr = payload ? JSON.stringify(payload) : '';
      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        ...(bodyStr ? { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(bodyStr)) } : {}),
        ...(extraHeaders || {}),
      };
      const req = https.request(
        {
          hostname: 'api.saspay.me',
          path: `/api/v1${apiPath}`,
          method,
          family: 4,
          timeout: 15000,
          headers,
        },
        (resp) => {
          const chunks: Buffer[] = [];
          resp.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          resp.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8');
            let parsed: any = {};
            try {
              parsed = raw ? JSON.parse(raw) : {};
            } catch {
              parsed = { raw };
            }
            resolve({ status: resp.statusCode || 500, data: parsed });
          });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('SasPay API timeout'));
      });
      req.on('error', (err) => reject(err));
      if (bodyStr) req.write(bodyStr);
      req.end();
    });
  };

  const grantProEntitlementOnce = (
    tx: PaymentTransactionRecord,
    providerDetails: Record<string, any>,
    sourceLabel: string
  ) => {
    const charged = providerDetails.charged ?? providerDetails.amount ?? tx.rawPayload?.amountDecimal;
    const netAmount = providerDetails.net_amount ?? providerDetails.netAmount ?? null;
    const firstTime = dbMarkPaymentTxSuccessOnce(
      tx.id,
      {
        charged,
        net_amount: netAmount,
        verifiedAt: Date.now(),
        providerDetails,
      },
      providerDetails.payment_id || providerDetails.id || tx.externalRef
    );

    const user = dbGetUserById(tx.userId);
    if (!user) return { delivered: false, user: null };

    if (firstTime) {
      const durationHours = Math.max(1, Number(tx.rawPayload?.durationHours || 720));
      const now = Date.now();
      const baseExp = Math.max(now, Number(user.vipExpiresAt || 0));
      const nextExp = baseExp + durationHours * 3600 * 1000;
      const tier = tx.planId.includes('year') || tx.planId.includes('annual') ? 'vip_annual' : 'vip_monthly';
      user.vipExpiresAt = nextExp;
      user.vipTier = tier;
      dbUpsertUser(user);
      dbLogEntitlement({
        userId: user.id,
        source: sourceLabel,
        planId: tier,
        deltaHours: durationHours,
        expiresAt: nextExp,
        note: `SasPay ${tx.id} (charged=${charged ?? ''}, net=${netAmount ?? ''})`,
      });
      const publicUser = formatPublicUser(user, readAppConfig());
      safeFirestoreSet?.('users', user.id, { ...publicUser, passwordHash: user.passwordHash });
      return { delivered: true, user: publicUser };
    }

    return { delivered: false, user: formatPublicUser(user, readAppConfig()) };
  };

  app.get('/api/payments/config', (_req, res) => {
    const configured = Boolean(getSasPayKey());
    const webhookConfigured = Boolean(getSasPayWebhookSecret());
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
            isoCurrency: mapCurrencyToIso(currency),
            durationHours: Number(p.durationHours || 720),
          }))
      : [
          {
            id: 'vip-monthly',
            label: 'Koda PRO',
            priceAmount: referencePrice,
            price: `${referencePrice.toFixed(2).replace('.', ',')} ${currency} / mois`,
            currency,
            isoCurrency: mapCurrencyToIso(currency),
            durationHours: 720,
          },
        ];

    res.json({
      success: true,
      provider: 'saspay',
      configured,
      webhookConfigured,
      commercializationEnabled,
      methods: ['MTN MoMo', 'Orange Money', 'Wave', 'Carte bancaire'],
      currency,
      isoCurrency: mapCurrencyToIso(currency),
      referencePrice,
      plans: dynamicPlans,
    });
  });

  app.get('/api/payments/health', async (_req, res) => {
    const configured = Boolean(getSasPayKey());
    if (!configured) {
      return res.status(503).json({ success: false, configured: false, error: 'SASPAY_API_KEY manquante' });
    }
    try {
      const rates = await saspayRequestV4('GET', '/pricing/my-rates/');
      const count = Array.isArray(rates.data?.data) ? rates.data.data.length : 0;
      return res.json({
        success: rates.status >= 200 && rates.status < 300,
        configured: true,
        webhookConfigured: Boolean(getSasPayWebhookSecret()),
        httpStatus: rates.status,
        availableNetworksCount: count,
      });
    } catch (err: any) {
      return res.status(502).json({ success: false, configured: true, error: err?.message || 'SasPay unreachable' });
    }
  });

  app.post('/api/payments/initiate', async (req, res) => {
    const subCfg = readAppConfig()?.subscriptionConfig || {};
    if (subCfg.enabled === false) {
      return res.status(403).json({
        success: false,
        error:
          'La commercialisation des nouveaux abonnements est temporairement désactivée par l’administrateur. Les abonnements PRO déjà actifs restent valables.',
      });
    }
    const jwtPayload = extractUserJwt(req);
    const fallbackUserId = String(req.body?.userId || '').trim();
    const effectiveUserId = jwtPayload?.sub || fallbackUserId;
    if (!effectiveUserId) {
      return res.status(401).json({
        success: false,
        error: 'Connexion compte requise pour initier un paiement.',
      });
    }
    const user = dbGetUserById(effectiveUserId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'Compte utilisateur introuvable.' });
    }
    if (!getSasPayKey()) {
      return res.status(503).json({
        success: false,
        configured: false,
        provider: 'saspay',
        error: 'Passerelle de paiement SasPay en attente de configuration API.',
      });
    }

    const requestedPlanId = String(req.body?.planId || 'vip-monthly').trim();
    const plans: any[] = Array.isArray(subCfg.plans) ? subCfg.plans : [];
    const matchedPlan =
      plans.find((p) => p && String(p.id) === requestedPlanId && p.id !== 'free' && p.enabled !== false) ||
      plans.find((p) => p && p.id !== 'free' && p.enabled !== false);

    const priceAmount = Number(matchedPlan?.priceAmount ?? subCfg.referencePrice ?? 1.99);
    const amountDecimal = Math.max(0.01, priceAmount).toFixed(2);
    const isoCurrency = mapCurrencyToIso(String(subCfg.currency || 'EUR'));
    const durationHours = Number(matchedPlan?.durationHours || 720);
    const planId = String(matchedPlan?.id || requestedPlanId || 'vip-monthly');
    const planName = String(matchedPlan?.name || 'Koda PRO');

    const txId = `koda_tx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const idempotencyKey = crypto.randomUUID();
    const returnUrl = `${getPublicAppUrl()}/app/?payment_tx=${encodeURIComponent(txId)}`;

    try {
      const payload: Record<string, any> = {
        amount: amountDecimal,
        currency: isoCurrency,
        description: `Abonnement ${planName} (${txId})`,
        customer_email: user.email || `${user.username}@koda.app`,
        customer_name: user.username || 'Client Koda',
        return_url: returnUrl,
        metadata: {
          txId,
          userId: user.id,
          planId,
          durationHours,
        },
      };
      if (req.body?.phone) {
        payload.customer_phone = String(req.body.phone).trim();
      }
      if (req.body?.country) {
        payload.country = String(req.body.country).trim().toUpperCase();
      }

      const resp = await saspayRequestV4('POST', '/checkout-sessions/', payload, {
        'Idempotency-Key': idempotencyKey,
      });

      if (resp.status === 401 || resp.status === 403) {
        return res.status(502).json({
          success: false,
          error: 'Configuration API SasPay refusée côté serveur. Contactez le support.',
        });
      }
      if (resp.status === 429) {
        return res.status(429).json({
          success: false,
          error: 'Trop de requêtes de paiement. Veuillez patienter quelques secondes.',
        });
      }
      if (resp.status < 200 || resp.status >= 300) {
        const msg =
          resp.data?.error?.message ||
          resp.data?.detail ||
          (typeof resp.data === 'object' ? JSON.stringify(resp.data).slice(0, 200) : 'Erreur SasPay');
        return res.status(resp.status >= 400 && resp.status < 500 ? 400 : 502).json({
          success: false,
          error: `Impossible de créer la session de paiement : ${msg}`,
        });
      }

      const sessionData = resp.data?.data || resp.data || {};
      const sessionId = String(sessionData.id || sessionData.slug || '');
      const checkoutUrl = String(sessionData.checkout_url || sessionData.url || '');
      if (!checkoutUrl) {
        return res.status(502).json({
          success: false,
          error: 'URL de paiement SasPay absente dans la réponse.',
        });
      }

      const now = Date.now();
      dbInsertPaymentTx({
        id: txId,
        provider: 'saspay',
        externalRef: sessionId || txId,
        userId: user.id,
        planId,
        amountUnits: Math.round(priceAmount * 100),
        currency: isoCurrency,
        phone: String(req.body?.phone || ''),
        status: 'PENDING',
        rawPayload: {
          idempotencyKey,
          amountDecimal,
          durationHours,
          sessionId,
          slug: sessionData.slug || '',
          checkoutUrl,
        },
        createdAt: now,
        updatedAt: now,
      });

      return res.json({
        success: true,
        provider: 'saspay',
        txId,
        sessionId,
        checkoutUrl,
        amount: amountDecimal,
        currency: isoCurrency,
        planId,
        planName,
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        error: err?.message || 'Erreur réseau vers la passerelle SasPay.',
      });
    }
  });

  // Cached live SasPay Mobile Money pay-in networks (10 min TTL)
  let _cachedNetworks: { expiresAt: number; countries: any[] } | null = null;

  app.get('/api/payments/networks', async (_req, res) => {
    if (!getSasPayKey()) {
      return res.status(503).json({ success: false, countries: [], error: 'SasPay non configuré' });
    }
    const now = Date.now();
    if (_cachedNetworks && _cachedNetworks.expiresAt > now) {
      return res.json({ success: true, cached: true, countries: _cachedNetworks.countries });
    }
    try {
      const rates = await saspayRequestV4('GET', '/pricing/my-rates/');
      if (rates.status < 200 || rates.status >= 300) {
        return res.status(502).json({ success: false, countries: [], error: 'Impossible de charger les réseaux SasPay' });
      }
      const rawList: any[] = Array.isArray(rates.data?.data) ? rates.data.data : [];
      const byCountry = new Map<string, any>();
      for (const item of rawList) {
        if (!item?.payin?.available) continue;
        const cc = String(item.country_code || '').toUpperCase();
        if (!cc) continue;
        if (!byCountry.has(cc)) {
          byCountry.set(cc, {
            code: cc,
            name: String(item.country_name || cc),
            currency: String(item.currency || 'XOF'),
            networks: [],
          });
        }
        byCountry.get(cc).networks.push({
          code: String(item.network_code || ''),
          name: String(item.network_name || item.network_code || ''),
          otpRequired: Boolean(item.payin?.otp_required),
          otpInstructions: String(item.payin?.otp_instructions || ''),
        });
      }
      const countries = Array.from(byCountry.values()).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      _cachedNetworks = { expiresAt: now + 10 * 60 * 1000, countries };
      return res.json({ success: true, cached: false, countries });
    } catch (err: any) {
      return res.status(502).json({ success: false, countries: [], error: err?.message || 'Erreur réseau SasPay' });
    }
  });

  // In-App Mobile Money Softpay (POST /payments/softpay/ with Idempotency-Key)
  app.post('/api/payments/softpay', async (req, res) => {
    const subCfg = readAppConfig()?.subscriptionConfig || {};
    if (subCfg.enabled === false) {
      return res.status(403).json({
        success: false,
        error:
          'La commercialisation des nouveaux abonnements est temporairement désactivée. Les abonnements PRO déjà actifs restent valables.',
      });
    }
    const jwtPayload = extractUserJwt(req);
    const effectiveUserId = jwtPayload?.sub || String(req.body?.userId || '').trim();
    if (!effectiveUserId) {
      return res.status(401).json({ success: false, error: 'Connexion compte requise.' });
    }
    const user = dbGetUserById(effectiveUserId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'Compte utilisateur introuvable.' });
    }
    if (!getSasPayKey()) {
      return res.status(503).json({ success: false, error: 'Passerelle SasPay non configurée.' });
    }

    const country = String(req.body?.country || '').trim().toUpperCase();
    const network = String(req.body?.network || '').trim();
    const phone = String(req.body?.phone || '').trim().replace(/\s+/g, '');
    const otp = String(req.body?.otp || '').trim();
    const clientIdempotencyKey = String(req.body?.idempotencyKey || '').trim() || crypto.randomUUID();

    if (!country || !network || !phone || phone.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Pays, opérateur Mobile Money et numéro de téléphone valide requis (ex: +2376...).',
      });
    }

    // Prevent double-charge on accidental double-click or network retry
    const existingTx = dbFindPaymentTxByIdempotencyKey(user.id, clientIdempotencyKey);
    if (existingTx) {
      return res.json({
        success: true,
        duplicatePrevented: true,
        provider: 'saspay',
        mode: 'softpay',
        txId: existingTx.id,
        paymentId: existingTx.externalRef,
        status: existingTx.status,
        checkoutUrl: existingTx.rawPayload?.checkoutUrl || '',
        amount: existingTx.rawPayload?.amountDecimal || '',
        currency: existingTx.currency,
      });
    }

    const requestedPlanId = String(req.body?.planId || 'vip-monthly').trim();
    const plans: any[] = Array.isArray(subCfg.plans) ? subCfg.plans : [];
    const matchedPlan =
      plans.find((p) => p && String(p.id) === requestedPlanId && p.id !== 'free' && p.enabled !== false) ||
      plans.find((p) => p && p.id !== 'free' && p.enabled !== false);

    const priceAmount = Number(matchedPlan?.priceAmount ?? subCfg.referencePrice ?? 1.99);
    const amountDecimal = Math.max(0.01, priceAmount).toFixed(2);
    const isoCurrency = mapCurrencyToIso(String(subCfg.currency || 'EUR'));
    const durationHours = Number(matchedPlan?.durationHours || 720);
    const planId = String(matchedPlan?.id || requestedPlanId || 'vip-monthly');
    const planName = String(matchedPlan?.name || 'Koda PRO');

    const txId = `koda_sp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const nameParts = String(user.username || 'Client Koda').trim().split(/\s+/);
    const firstName = String(req.body?.firstName || nameParts[0] || 'Client').trim();
    const lastName = String(req.body?.lastName || nameParts.slice(1).join(' ') || 'Koda').trim();

    try {
      const payload: Record<string, any> = {
        amount: amountDecimal,
        currency: isoCurrency,
        country,
        network,
        description: `Abonnement ${planName} (${txId})`,
        customer: {
          email: user.email || `${user.username}@koda.app`,
          first_name: firstName,
          last_name: lastName,
          phone,
        },
        metadata: {
          txId,
          userId: user.id,
          planId,
          durationHours,
        },
      };
      if (otp) payload.otp = otp;

      const resp = await saspayRequestV4('POST', '/payments/softpay/', payload, {
        'Idempotency-Key': clientIdempotencyKey,
      });

      if (resp.status === 401 || resp.status === 403) {
        return res.status(502).json({ success: false, error: 'Configuration SasPay refusée côté serveur.' });
      }
      if (resp.status === 409) {
        return res.status(409).json({
          success: false,
          error: 'Une demande de paiement identique est déjà en cours de traitement. Patientez quelques secondes.',
        });
      }
      if (resp.status === 429) {
        return res.status(429).json({
          success: false,
          error: 'Trop de tentatives. Veuillez patienter 10 secondes avant de réessayer.',
        });
      }
      if (resp.status === 422) {
        const errCode = String(resp.data?.error?.code || '');
        const errMsg = String(resp.data?.error?.message || 'Paiement refusé par l’opérateur.');
        return res.status(422).json({
          success: false,
          errorCode: errCode,
          requiresOtp: errCode === 'prepayment_otp_missing',
          error:
            errCode === 'prepayment_otp_missing'
              ? 'Cet opérateur exige un code OTP généré avant le paiement. Saisissez votre code OTP puis validez.'
              : errMsg,
        });
      }
      if (resp.status < 200 || resp.status >= 300) {
        const msg =
          resp.data?.error?.message ||
          resp.data?.detail ||
          (typeof resp.data === 'object' ? JSON.stringify(resp.data).slice(0, 200) : 'Erreur SasPay');
        return res.status(resp.status >= 400 && resp.status < 500 ? 400 : 502).json({
          success: false,
          error: `Échec de l’initialisation Mobile Money : ${msg}`,
        });
      }

      const payData = resp.data?.data || resp.data || {};
      const paymentId = String(payData.id || payData.payment_id || '');
      const status = String(payData.status || 'PENDING').toUpperCase();
      const checkoutUrl = String(payData.checkout_url || '');

      const now = Date.now();
      dbInsertPaymentTx({
        id: txId,
        provider: 'saspay',
        externalRef: paymentId || txId,
        userId: user.id,
        planId,
        amountUnits: Math.round(priceAmount * 100),
        currency: isoCurrency,
        phone,
        status: status === 'SUCCESS' ? 'PENDING' : status,
        rawPayload: {
          mode: 'softpay',
          idempotencyKey: clientIdempotencyKey,
          amountDecimal,
          durationHours,
          paymentId,
          country,
          network,
          checkoutUrl,
        },
        createdAt: now,
        updatedAt: now,
      });

      return res.json({
        success: true,
        provider: 'saspay',
        mode: 'softpay',
        txId,
        paymentId,
        status,
        checkoutUrl,
        amount: amountDecimal,
        currency: isoCurrency,
        planId,
        planName,
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        error: err?.message || 'Délai dépassé vers la passerelle SasPay. Réessayez.',
      });
    }
  });

  // Post-push OTP confirmation (POST /payments/{payment_id}/confirm-otp/)
  app.post('/api/payments/:txId/confirm-otp', async (req, res) => {
    const tx = dbGetPaymentTxById(String(req.params.txId || ''));
    if (!tx) return res.status(404).json({ success: false, error: 'Transaction introuvable.' });
    const paymentId = String(tx.rawPayload?.paymentId || tx.externalRef || '');
    const otp = String(req.body?.otp || '').trim();
    if (!paymentId || !otp) {
      return res.status(400).json({ success: false, error: 'Code OTP requis.' });
    }
    try {
      const resp = await saspayRequestV4(
        'POST',
        `/payments/${encodeURIComponent(paymentId)}/confirm-otp/`,
        { otp }
      );
      if (resp.status < 200 || resp.status >= 300) {
        return res.status(400).json({
          success: false,
          error: resp.data?.error?.message || 'Code OTP refusé. Vérifiez le code et réessayez.',
        });
      }
      return res.json({ success: true, data: resp.data?.data || resp.data });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Erreur confirmation OTP.' });
    }
  });

  // Retry failed payment without creating duplicate transaction (POST /payments/{payment_id}/retry/)
  app.post('/api/payments/:txId/retry', async (req, res) => {
    const tx = dbGetPaymentTxById(String(req.params.txId || ''));
    if (!tx) return res.status(404).json({ success: false, error: 'Transaction introuvable.' });
    const paymentId = String(tx.rawPayload?.paymentId || tx.externalRef || '');
    if (!paymentId) {
      return res.status(400).json({ success: false, error: 'Paiement non réessayable.' });
    }
    const retryKey = String(req.body?.idempotencyKey || '').trim() || `retry-${tx.id}-${Date.now()}`;
    try {
      const resp = await saspayRequestV4(
        'POST',
        `/payments/${encodeURIComponent(paymentId)}/retry/`,
        {},
        { 'Idempotency-Key': retryKey }
      );
      if (resp.status < 200 || resp.status >= 300) {
        return res.status(400).json({
          success: false,
          error: resp.data?.error?.message || 'Impossible de relancer ce paiement. Initiez une nouvelle demande.',
        });
      }
      dbUpdatePaymentTxStatus(tx.id, 'PENDING', { retriedAt: Date.now() });
      return res.json({ success: true, txId: tx.id, paymentId, status: 'PENDING' });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Erreur lors de la relance.' });
    }
  });

  // Automatic Reconciliation for any pending transactions of the logged-in user (e.g. after network drop)
  app.get('/api/payments/reconcile', async (req, res) => {
    const jwtPayload = extractUserJwt(req);
    const effectiveUserId = jwtPayload?.sub || String(req.query.userId || '').trim();
    if (!effectiveUserId || !getSasPayKey()) {
      return res.json({ success: true, reconciledCount: 0, activated: false });
    }
    const pendingList = dbGetPendingPaymentTxsForUser(effectiveUserId);
    let activated = false;
    let updatedUser: any = null;
    for (const tx of pendingList.slice(0, 5)) {
      try {
        const isSoftpay = tx.rawPayload?.mode === 'softpay';
        const refId = String(tx.rawPayload?.paymentId || tx.rawPayload?.sessionId || tx.externalRef || '');
        if (!refId) continue;
        let status = 'PENDING';
        let pData: Record<string, any> = {};
        if (isSoftpay) {
          const r = await saspayRequestV4('GET', `/payments/${encodeURIComponent(refId)}/verify/`);
          if (r.status >= 200 && r.status < 300) {
            pData = r.data?.data || r.data || {};
            status = String(pData.status || 'PENDING').toUpperCase();
          }
        } else {
          const sr = await saspayRequestV4('GET', `/checkout-sessions/${encodeURIComponent(refId)}/status/`);
          if (sr.status >= 200 && sr.status < 300) {
            const sd = sr.data?.data || sr.data || {};
            pData = sd;
            const pid = String(sd.payment_id || sd.payment?.id || '');
            if (pid) {
              const pr = await saspayRequestV4('GET', `/payments/${encodeURIComponent(pid)}/verify/`);
              if (pr.status >= 200 && pr.status < 300) {
                pData = { ...sd, ...(pr.data?.data || pr.data || {}), payment_id: pid };
                status = String(pData.status || 'PENDING').toUpperCase();
              }
            } else {
              status = String(sd.status || sd.payment_status || 'PENDING').toUpperCase();
            }
          }
        }
        if (status === 'SUCCESS') {
          const granted = grantProEntitlementOnce(tx, pData, 'saspay:reconcile');
          activated = true;
          updatedUser = granted.user;
        } else if (status === 'FAILED' || status === 'CANCELLED' || status === 'EXPIRED') {
          dbUpdatePaymentTxStatus(tx.id, status, { reconciledData: pData });
        }
      } catch {}
    }
    return res.json({
      success: true,
      checked: pendingList.length,
      activated,
      user: updatedUser,
      entitlements: updatedUser?.entitlements || null,
    });
  });

  // Cancel a pending payment transaction cleanly (called on user Cancel/Back or timeout)
  app.post('/api/payments/:txId/cancel', async (req, res) => {
    const txId = String(req.params.txId || '').trim();
    const tx = dbGetPaymentTxById(txId) || dbGetPaymentTxByExternalRef(txId);
    if (!tx) {
      return res.status(404).json({ success: false, error: 'Transaction introuvable.' });
    }
    const curStatus = String(tx.status || '').toUpperCase();
    if (curStatus === 'SUCCESS') {
      return res.status(409).json({
        success: false,
        status: 'SUCCESS',
        error: 'Cette transaction est déjà confirmée et ne peut pas être annulée.',
      });
    }
    if (curStatus !== 'FAILED' && curStatus !== 'CANCELLED') {
      const reason = String(req.body?.reason || 'Annulé par l’utilisateur');
      dbUpdatePaymentTxStatus(tx.id, 'CANCELLED', {
        cancelledAt: Date.now(),
        failureReason: reason,
      });
      // If hosted checkout session, also cancel on SasPay best-effort
      if (tx.rawPayload?.mode !== 'softpay' && tx.rawPayload?.sessionId && getSasPayKey()) {
        saspayRequestV4(
          'POST',
          `/checkout-sessions/${encodeURIComponent(String(tx.rawPayload.sessionId))}/cancel/`,
          {}
        ).catch(() => {});
      }
    }
    return res.json({ success: true, txId: tx.id, status: 'CANCELLED' });
  });

  app.get('/api/payments/:txId/verify', async (req, res) => {
    const txId = String(req.params.txId || '').trim();
    const tx = dbGetPaymentTxById(txId) || dbGetPaymentTxByExternalRef(txId);
    if (!tx) {
      return res.status(404).json({ success: false, error: 'Transaction introuvable.' });
    }
    const localStatus = String(tx.status || '').toUpperCase();
    if (localStatus === 'SUCCESS') {
      const user = dbGetUserById(tx.userId);
      const publicUser = user ? formatPublicUser(user, readAppConfig()) : null;
      return res.json({
        success: true,
        status: 'SUCCESS',
        delivered: true,
        txId: tx.id,
        user: publicUser,
        entitlements: publicUser?.entitlements || null,
      });
    }
    if (localStatus === 'FAILED' || localStatus === 'CANCELLED' || localStatus === 'EXPIRED') {
      const failureReason =
        tx.rawPayload?.webhookData?.failure_reason ||
        tx.rawPayload?.providerData?.failure_reason ||
        tx.rawPayload?.failureReason ||
        (localStatus === 'CANCELLED' ? 'Transaction annulée.' : 'Paiement refusé par l’opérateur.');
      return res.json({
        success: true,
        status: localStatus,
        delivered: false,
        txId: tx.id,
        failureReason,
      });
    }

    if (!getSasPayKey()) {
      return res.status(503).json({ success: false, error: 'SasPay non configuré.' });
    }

    try {
      const isSoftpay = tx.rawPayload?.mode === 'softpay';
      const paymentIdDirect = String(tx.rawPayload?.paymentId || '');
      const sessionId = String(tx.rawPayload?.sessionId || tx.externalRef || '');
      let verifiedStatus = 'PENDING';
      let providerData: Record<string, any> = {};

      if (isSoftpay && (paymentIdDirect || tx.externalRef)) {
        const pid = paymentIdDirect || tx.externalRef;
        const payResp = await saspayRequestV4(
          'GET',
          `/payments/${encodeURIComponent(pid)}/verify/`
        );
        if (payResp.status >= 200 && payResp.status < 300) {
          const pData = payResp.data?.data || payResp.data || {};
          providerData = { ...providerData, ...pData, payment_id: pid };
          verifiedStatus = String(pData.status || 'PENDING').toUpperCase();
        }
      } else if (sessionId) {
        const sessResp = await saspayRequestV4(
          'GET',
          `/checkout-sessions/${encodeURIComponent(sessionId)}/status/`
        );
        if (sessResp.status >= 200 && sessResp.status < 300) {
          const sData = sessResp.data?.data || sessResp.data || {};
          providerData = { ...providerData, ...sData };
          const paymentId = String(sData.payment_id || sData.payment?.id || '');
          const sStatus = String(sData.status || sData.payment_status || '').toUpperCase();

          if (paymentId) {
            const payResp = await saspayRequestV4(
              'GET',
              `/payments/${encodeURIComponent(paymentId)}/verify/`
            );
            if (payResp.status >= 200 && payResp.status < 300) {
              const pData = payResp.data?.data || payResp.data || {};
              providerData = { ...providerData, ...pData, payment_id: paymentId };
              verifiedStatus = String(pData.status || sStatus || 'PENDING').toUpperCase();
            }
          } else if (sStatus === 'SUCCESS' || sStatus === 'COMPLETED' || sStatus === 'PAID') {
            verifiedStatus = 'SUCCESS';
          } else if (sStatus === 'FAILED' || sStatus === 'EXPIRED' || sStatus === 'CANCELLED') {
            verifiedStatus = sStatus;
          }
        }
      }

      if (verifiedStatus === 'SUCCESS') {
        const granted = grantProEntitlementOnce(tx, providerData, 'saspay:verify');
        return res.json({
          success: true,
          status: 'SUCCESS',
          delivered: true,
          txId: tx.id,
          user: granted.user,
          entitlements: granted.user?.entitlements || null,
        });
      }

      if (verifiedStatus === 'FAILED' || verifiedStatus === 'CANCELLED' || verifiedStatus === 'EXPIRED') {
        const failureReason =
          providerData.failure_reason ||
          providerData.reason ||
          providerData.error_message ||
          (verifiedStatus === 'CANCELLED' ? 'Transaction annulée.' : 'Paiement refusé par l’opérateur.');
        dbUpdatePaymentTxStatus(tx.id, verifiedStatus, { providerData, failureReason });
        return res.json({
          success: true,
          status: verifiedStatus,
          delivered: false,
          txId: tx.id,
          failureReason,
        });
      }

      return res.json({
        success: true,
        status: verifiedStatus,
        delivered: false,
        txId: tx.id,
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        error: err?.message || 'Erreur lors de la vérification du paiement.',
      });
    }
  });

  const handleSasPayWebhook = (req: express.Request, res: express.Response) => {
    const secret = getSasPayWebhookSecret();
    const signature = String(req.headers['x-webhook-signature'] || '').trim().toLowerCase();
    const timestamp = String(req.headers['x-webhook-timestamp'] || '').trim();
    const eventName = String(req.headers['x-webhook-event'] || req.body?.event || '').trim();
    console.log(
      `[SasPay Webhook IN] method=${req.method} event=${eventName || 'none'} hasSig=${Boolean(signature)} hasTs=${Boolean(timestamp)}`
    );

    // Allow SasPay's unsigned reachability/creation probe (never grants entitlements or mutates DB)
    if (!signature && (!eventName || eventName === 'webhook.test' || eventName === 'ping')) {
      return res.status(200).json({ success: true, status: 'ready', probe: true });
    }

    if (!secret) {
      return res.status(503).json({
        success: false,
        error: 'SASPAY_WEBHOOK_SECRET non configuré sur le serveur.',
      });
    }

    const rawBody: Buffer =
      (req as any).rawBody && Buffer.isBuffer((req as any).rawBody)
        ? (req as any).rawBody
        : Buffer.from(JSON.stringify(req.body || {}), 'utf8');

    const tsNum = Number(timestamp);
    if (!signature || !timestamp || !Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) {
      console.warn(`[SasPay Webhook] Rejected (timestamp/sig missing or expired): event=${eventName} ts=${timestamp}`);
      return res.status(401).json({ success: false, error: 'Timestamp ou signature webhook invalide' });
    }

    const signedBuffer = Buffer.concat([Buffer.from(`${timestamp}.`, 'utf8'), rawBody]);
    const expectedSig = crypto.createHmac('sha256', secret).update(signedBuffer).digest('hex').toLowerCase();
    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      console.warn(`[SasPay Webhook] Rejected (HMAC mismatch): event=${eventName}`);
      return res.status(401).json({ success: false, error: 'Signature HMAC webhook invalide' });
    }

    // Respond quickly 2xx then process idempotently
    res.status(200).json({ success: true, received: true, event: eventName });

    setImmediate(() => {
      try {
        if (eventName === 'webhook.test') {
          console.log('[SasPay Webhook] webhook.test vérifié avec succès.');
          return;
        }
        const data = req.body?.data || {};
        const meta = data.metadata || {};
        const txId = String(meta.txId || '');
        const extRef = String(data.checkout_session_id || data.session_id || data.id || '');
        const tx = (txId ? dbGetPaymentTxById(txId) : null) || (extRef ? dbGetPaymentTxByExternalRef(extRef) : null);
        if (!tx) {
          console.warn(`[SasPay Webhook] Transaction non trouvée pour event=${eventName} ref=${extRef || txId}`);
          return;
        }
        if (eventName === 'transaction.success' || String(data.status || '').toUpperCase() === 'SUCCESS') {
          const granted = grantProEntitlementOnce(tx, data, 'saspay:webhook');
          console.log(`[SasPay Webhook] transaction.success tx=${tx.id} delivered=${granted.delivered}`);
        } else if (eventName === 'transaction.failed' || eventName === 'transaction.cancelled') {
          dbUpdatePaymentTxStatus(tx.id, eventName === 'transaction.cancelled' ? 'CANCELLED' : 'FAILED', { webhookData: data });
        }
      } catch (err) {
        console.error('[SasPay Webhook] Erreur traitement asynchrone:', err);
      }
    });
  };

  app.get(['/api/payments/webhook/sasspay', '/api/payments/webhook/saspay'], (_req, res) => {
    return res.status(200).json({ success: true, status: 'ready', provider: 'saspay' });
  });
  app.head(['/api/payments/webhook/sasspay', '/api/payments/webhook/saspay'], (_req, res) => {
    return res.status(200).end();
  });
  app.post('/api/payments/webhook/sasspay', handleSasPayWebhook);
  app.post('/api/payments/webhook/saspay', handleSasPayWebhook);

  // --- ADMIN: Payment Transactions History (Protected by adminAuthGuard) ---
  app.get('/api/admin/payments/transactions', (req, res) => {
    const limit = Math.min(500, Math.max(10, Number(req.query.limit) || 150));
    const statusFilter = String(req.query.status || 'all').toUpperCase();
    const appConfig = readAppConfig();
    const users = dbReadUsers();
    const userMap = new Map(users.map((u) => [u.id, formatPublicUser(u, appConfig)]));
    const plans: any[] = Array.isArray(appConfig?.subscriptionConfig?.plans)
      ? appConfig.subscriptionConfig.plans
      : [];
    const planMap = new Map(plans.map((p) => [String(p.id), p]));

    const allTxs = dbReadRecentPaymentTxs(limit);
    const enriched = allTxs.map((tx) => {
      const u = userMap.get(tx.userId) || null;
      const plan = planMap.get(tx.planId) || null;
      const raw = tx.rawPayload || {};
      const wh = raw.webhookData || raw.providerDetails || raw.providerData || {};
      const status = String(tx.status || 'PENDING').toUpperCase();
      return {
        id: tx.id,
        provider: tx.provider,
        externalRef: tx.externalRef,
        status,
        mode: raw.mode || 'checkout',
        planId: tx.planId,
        planName: plan?.name || (tx.planId.includes('year') ? 'Koda PRO Annuel' : 'Koda PRO'),
        durationHours: Number(raw.durationHours || plan?.durationHours || 720),
        amountDisplay: raw.amountDecimal ? `${raw.amountDecimal} ${tx.currency}` : `${(tx.amountUnits / 100).toFixed(2)} ${tx.currency}`,
        currency: tx.currency,
        charged: wh.charged || null,
        netAmount: wh.net_amount || raw.net_amount || null,
        fee: wh.fee || null,
        providerCurrency: wh.currency || tx.currency,
        country: raw.country || wh.country || '',
        network: raw.network || wh.network || '',
        phone: tx.phone || wh.msisdn || '',
        failureReason: wh.failure_reason || raw.failureReason || '',
        createdAt: tx.createdAt,
        updatedAt: tx.updatedAt,
        user: u
          ? {
              id: u.id,
              username: u.username,
              email: u.email,
              vipActive: u.vipActive,
              vipTier: u.vipTier,
              vipExpiresAt: u.vipExpiresAt,
            }
          : { id: tx.userId, username: 'Utilisateur inconnu', email: '', vipActive: false, vipTier: 'free', vipExpiresAt: 0 },
      };
    });

    const filtered =
      statusFilter && statusFilter !== 'ALL'
        ? enriched.filter((t) => t.status === statusFilter)
        : enriched;

    const summary = {
      total: enriched.length,
      success: enriched.filter((t) => t.status === 'SUCCESS').length,
      pending: enriched.filter((t) => t.status === 'PENDING').length,
      failed: enriched.filter((t) => t.status === 'FAILED').length,
      cancelled: enriched.filter((t) => t.status === 'CANCELLED' || t.status === 'EXPIRED').length,
    };

    res.json({ success: true, summary, transactions: filtered });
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
