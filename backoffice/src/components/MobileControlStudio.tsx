import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  ShieldAlert,
  Download,
  Bell,
  Crown,
  Users,
  Eye,
  TrendingUp,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Radio,
  ExternalLink,
  Save,
  Clock,
  Sparkles,
  Play,
  Film
} from 'lucide-react';

function bumpPatchVersion(v: string): string {
  const parts = String(v || '1.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  parts[2] += 1;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

interface AppConfig {
  appName: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  minAppVersion: string;
  latestAppVersion: string;
  latestVersionCode?: number;
  apkPublishedAt?: string;
  updateUrl: string;
  forceUpdate: boolean;
  updateChangelog: string;
  announcement: {
    enabled: boolean;
    title: string;
    message: string;
    type: 'info' | 'warning' | 'promo';
    dismissible: boolean;
    actionUrl: string;
  };
  liveTvConfig?: {
    enabled: boolean;
    status: 'coming_soon' | 'live';
    title: string;
    message: string;
  };
  subscriptionConfig: {
    enabled: boolean;
    currency: string;
    referencePrice?: number;
    requireVipFor4K: boolean;
    trialDays: number;
    freeMode?: {
      adsEnabled: boolean;
      adultZoneAccessible: boolean;
      adultZoneAdsEnabled: boolean;
      adultDailyVideoLimit: number;
      maxResolution: string;
      maxDailyDownloads: number;
    };
    proMode?: {
      noAds: boolean;
      adultZoneUnlimited: boolean;
      maxResolution: string;
      unlimitedDownloads: boolean;
      maxDailyDownloads: number;
    };
    plans: Array<{
      id: string;
      name: string;
      priceAmount?: number;
      price: string;
      billingPeriod?: string;
      badge: string;
      popular?: boolean;
      enabled?: boolean;
      durationHours?: number;
      features: string[];
    }>;
  };
  support: {
    email: string;
    telegram: string;
    discord: string;
  };
}

interface AnalyticsStats {
  activeVisitorsCount: number;
  activeVisitorsList: Array<{
    deviceId: string;
    platform: string;
    appVersion: string;
    screen: string;
    lastPing: number;
  }>;
  totalViews: number;
  dailyViews: Record<string, number>;
  deviceStats: { android: number; ios: number; web: number; other: number };
  topMedia: Array<{ id: string; title: string; views: number; lastViewed: string }>;
}

interface MobileControlStudioProps {
  showToast: (msg: string) => void;
  onNavigateToPushStudio?: () => void;
  onNavigateToPlayerStudio?: () => void;
}

export const MobileControlStudio: React.FC<MobileControlStudioProps> = ({ showToast, onNavigateToPushStudio, onNavigateToPlayerStudio }) => {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'maintenance' | 'updates' | 'announcements' | 'vip'>('overview');
  const [otaVersion, setOtaVersion] = useState('1.0.11');
  const [otaNotes, setOtaNotes] = useState('Nouvelles fonctionnalités, améliorations visuelles et corrections.');
  const [isPublishingOta, setIsPublishingOta] = useState(false);
  const [currentOtaManifest, setCurrentOtaManifest] = useState<{ version: string; publishedAt: string; notes?: string; fileCount?: number } | null>(null);
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [apkDirectUrl, setApkDirectUrl] = useState('');
  const [apkVersion, setApkVersion] = useState('1.0.11');
  const [apkChangelog, setApkChangelog] = useState('Nouvelle version Koda disponible : notifications style DramaBox, lecteur et performances.');
  const [apkForceUpdate, setApkForceUpdate] = useState(true);
  const [isUploadingApk, setIsUploadingApk] = useState(false);
  const [apkUploadProgress, setApkUploadProgress] = useState(0);
  const [apkUploadStatus, setApkUploadStatus] = useState('');
  const [pushDevices, setPushDevices] = useState<{ totalRegistered: number; outdatedCount: number; upToDateCount: number } | null>(null);
  const [lastApkPushStats, setLastApkPushStats] = useState<{
    sent: number;
    targeted: number;
    skippedUpToDate: number;
    failed: number;
    prunedDeadTokens: number;
    legacyNotifSent: number;
    errors: string[];
  } | null>(null);
  const [isResendingApkPush, setIsResendingApkPush] = useState(false);
  const [txList, setTxList] = useState<any[]>([]);
  const [txSummary, setTxSummary] = useState<{ total: number; success: number; pending: number; failed: number; cancelled: number }>({
    total: 0,
    success: 0,
    pending: 0,
    failed: 0,
    cancelled: 0,
  });
  const [txFilter, setTxFilter] = useState<'ALL' | 'SUCCESS' | 'PENDING' | 'FAILED' | 'CANCELLED'>('ALL');
  const [isLoadingTx, setIsLoadingTx] = useState(false);

  const loadPaymentTransactions = async (statusFilter = txFilter) => {
    setIsLoadingTx(true);
    try {
      const res = await fetch(`/api/admin/payments/transactions?limit=150&status=${encodeURIComponent(statusFilter)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setTxList(Array.isArray(data.transactions) ? data.transactions : []);
          if (data.summary) setTxSummary(data.summary);
        }
      }
    } catch {}
    setIsLoadingTx(false);
  };

  useEffect(() => {
    if (activeTab === 'vip') {
      loadPaymentTransactions(txFilter);
    }
  }, [activeTab, txFilter]);
  const didInitVersionsRef = React.useRef(false);

  const formatPushStatsSummary = (ps: any) => {
    if (!ps) return '';
    const parts = [`${ps.sent ?? 0}/${ps.targeted ?? 0} téléphone(s) notifié(s)`];
    if (ps.skippedUpToDate > 0) parts.push(`${ps.skippedUpToDate} déjà à jour ignoré(s)`);
    if (ps.prunedDeadTokens > 0) parts.push(`${ps.prunedDeadTokens} token(s) expiré(s) nettoyé(s)`);
    return parts.join(', ');
  };

  const handleResendApkNotification = async () => {
    setIsResendingApkPush(true);
    try {
      const res = await fetch('/api/mobile/apk/notify', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setLastApkPushStats(data.pushStats || null);
        const summary = formatPushStatsSummary(data.pushStats);
        showToast(`🔔 Notification APK v${data.version} envoyée (${summary}) !`);
        fetchData();
      } else {
        showToast('❌ ' + (data.error || 'Échec envoi notification'));
      }
    } catch (e: any) {
      showToast('❌ Erreur réseau : ' + e.message);
    } finally {
      setIsResendingApkPush(false);
    }
  };

  const handleUploadApkFromUrl = async () => {
    if (!apkDirectUrl.trim() || !/^https?:\/\//i.test(apkDirectUrl.trim())) {
      showToast('⚠️ Collez un lien direct http(s):// vers le fichier .apk');
      return;
    }
    setIsUploadingApk(true);
    setApkUploadProgress(35);
    setApkUploadStatus('Téléchargement direct de l\'APK par le serveur VPS...');
    try {
      const res = await fetch('/api/mobile/apk/publish-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apkUrl: apkDirectUrl.trim(),
          version: apkVersion,
          changelog: apkChangelog,
          forceUpdate: apkForceUpdate,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setApkUploadProgress(100);
        setLastApkPushStats(data.pushStats || null);
        setApkVersion(bumpPatchVersion(data.version));
        const pushNote = data.pushStats ? ` • ${formatPushStatsSummary(data.pushStats)}` : '';
        setApkUploadStatus(`APK v${data.version} publié${pushNote}`);
        const detectedNote = data.detectedVersion ? ` (auto-détectée : v${data.detectedVersion})` : '';
        showToast(`🚀 APK v${data.version} publié (${Math.round(data.sizeBytes / 1024 / 1024)} Mo)${detectedNote}${pushNote} !`);
        setApkDirectUrl('');
        fetchData();
      } else {
        const errMsg = data.error || 'Échec';
        setApkUploadProgress(0);
        setApkUploadStatus('Refusé : ' + errMsg);
        showToast('❌ Erreur publication par lien : ' + errMsg);
      }
    } catch (e: any) {
      setApkUploadProgress(0);
      setApkUploadStatus('Échec : ' + e.message);
      showToast('❌ Erreur publication par lien : ' + e.message);
    } finally {
      setIsUploadingApk(false);
    }
  };

  const handleUploadApk = async () => {
    if (!apkFile) {
      showToast('⚠️ Sélectionnez d\'abord un fichier .apk');
      return;
    }
    setIsUploadingApk(true);
    setApkUploadProgress(1);
    setApkUploadStatus('Initialisation de l\'envoi...');
    try {
      // 1. Cleanly initialize .part file on VPS so parallel chunks never truncate each other
      const initRes = await fetch('/api/mobile/apk/init', { method: 'POST' });
      if (!initRes.ok) {
        throw new Error(`Échec initialisation serveur (HTTP ${initRes.status})`);
      }

      // 2. Small 64 KB chunks with 6 parallel workers (avoids TCP stalls on high-latency links!)
      const CHUNK_SIZE = 64 * 1024;
      const CONCURRENCY = 6;
      const totalChunks = Math.ceil(apkFile.size / CHUNK_SIZE);
      let completedChunks = 0;
      let uploadedBytes = 0;
      let nextChunkIndex = 0;
      const startedAt = Date.now();
      let fatalError: any = null;

      const uploadSingleChunk = async (i: number) => {
        const start = i * CHUNK_SIZE;
        const end = Math.min(apkFile.size, start + CHUNK_SIZE);
        const chunk = apkFile.slice(start, end);

        let lastErr: any = null;
        for (let attempt = 1; attempt <= 6; attempt++) {
          if (fatalError) return;
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 60000);
            const chunkRes = await fetch('/api/mobile/apk/upload-chunk', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/octet-stream',
                'x-chunk-index': String(i),
                'x-chunk-offset': String(start),
              },
              body: chunk,
              signal: controller.signal,
            });
            clearTimeout(timer);
            const chunkData = await chunkRes.json().catch(() => ({}));
            if (chunkRes.ok && chunkData.success) {
              completedChunks++;
              uploadedBytes += (end - start);
              const pct = Math.min(99, Math.max(1, Math.round((completedChunks / totalChunks) * 100)));
              const elapsedSec = Math.max(0.5, (Date.now() - startedAt) / 1000);
              const speedKbps = Math.round(uploadedBytes / 1024 / elapsedSec);
              const mbSent = (uploadedBytes / 1024 / 1024).toFixed(1);
              const mbTotal = (apkFile.size / 1024 / 1024).toFixed(1);
              setApkUploadProgress(pct);
              setApkUploadStatus(`${mbSent} / ${mbTotal} Mo • ${speedKbps} Ko/s • bloc ${completedChunks}/${totalChunks}`);
              return;
            }
            lastErr = new Error(chunkData.error || `HTTP ${chunkRes.status} sur bloc ${i + 1}/${totalChunks}`);
          } catch (err: any) {
            lastErr = err;
          }
          await new Promise((r) => setTimeout(r, Math.min(4000, attempt * 700)));
        }
        throw lastErr || new Error(`Échec envoi bloc ${i + 1}/${totalChunks}`);
      };

      const worker = async () => {
        while (!fatalError) {
          const i = nextChunkIndex++;
          if (i >= totalChunks) break;
          try {
            await uploadSingleChunk(i);
          } catch (err) {
            fatalError = err;
            throw err;
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, totalChunks) }, () => worker()));
      if (fatalError) throw fatalError;

      setApkUploadStatus('Finalisation et notification des téléphones...');
      const finRes = await fetch('/api/mobile/apk/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: apkVersion,
          changelog: apkChangelog,
          forceUpdate: apkForceUpdate,
        }),
      });
      const data = await finRes.json();
      if (data.success) {
        setApkUploadProgress(100);
        setLastApkPushStats(data.pushStats || null);
        setApkVersion(bumpPatchVersion(data.version));
        const pushNote = data.pushStats ? ` • ${formatPushStatsSummary(data.pushStats)}` : '';
        setApkUploadStatus(`APK v${data.version} publié avec succès${pushNote}`);
        const detectedNote = data.detectedVersion ? ` (auto-détectée : v${data.detectedVersion})` : '';
        showToast(`🚀 APK v${data.version} publié (${Math.round(data.sizeBytes / 1024 / 1024)} Mo)${detectedNote}${pushNote} !`);
        fetchData();
      } else {
        const errMsg = data.error || 'Échec';
        setApkUploadProgress(0);
        setApkUploadStatus('Refusé : ' + errMsg);
        showToast('❌ ' + errMsg);
      }
    } catch (e: any) {
      showToast('❌ Erreur upload APK : ' + e.message);
      setApkUploadStatus('Échec : ' + e.message);
    } finally {
      setIsUploadingApk(false);
    }
  };

  const handleRemoteCommand = async (command: string, deviceId = 'all') => {
    try {
      const res = await fetch('/api/analytics/live-users/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, command }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`✅ Commande "${command}" envoyée (${deviceId === 'all' ? 'Tous les appareils' : deviceId})`);
      }
    } catch {}
  };

  const handleToggleBlockDevice = async (deviceId: string, ip: string, isBlocked: boolean) => {
    try {
      const endpoint = isBlocked ? '/api/analytics/live-users/unblock' : '/api/analytics/live-users/block';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, ip }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(isBlocked ? `🔓 Appareil ${deviceId} débloqué` : `🚫 Appareil ${deviceId} (${ip}) bloqué !`);
        fetchData();
      }
    } catch {}
  };

  const handlePublishOta = async () => {
    setIsPublishingOta(true);
    try {
      const res = await fetch('/api/mobile/ota/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: otaVersion, notes: otaNotes })
      });
      const data = await res.json();
      if (data.success) {
        setCurrentOtaManifest({
          version: data.manifest.version,
          publishedAt: data.manifest.publishedAt,
          notes: data.manifest.notes,
          fileCount: data.fileCount,
        });
        setOtaVersion(bumpPatchVersion(data.manifest.version));
        showToast(`🚀 Mise à jour OTA v${data.manifest.version} publiée (${data.fileCount} fichiers) et envoyée aux téléphones !`);
      } else {
        showToast('❌ Erreur OTA : ' + (data.error || 'Échec'));
      }
    } catch (e: any) {
      showToast('❌ Erreur OTA : ' + e.message);
    } finally {
      setIsPublishingOta(false);
    }
  };

  // Load configuration and stats
  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [configRes, statsRes, otaRes] = await Promise.all([
        fetch('/api/app-config'),
        fetch('/api/analytics/stats'),
        fetch('/api/mobile/ota/manifest')
      ]);

      let latestApkVer = '';
      if (configRes.ok) {
        const cData = await configRes.json();
        if (cData.success) {
          setConfig(cData.config);
          if (cData.pushDevices) setPushDevices(cData.pushDevices);
          latestApkVer = String(cData.config?.latestAppVersion || '').trim();
        }
      }

      let latestOtaVer = '';
      if (otaRes.ok) {
        const oData = await otaRes.json();
        if (oData.success && oData.manifest) {
          setCurrentOtaManifest({
            version: oData.manifest.version,
            publishedAt: oData.manifest.publishedAt,
            notes: oData.manifest.notes,
            fileCount: oData.fileCount,
          });
          latestOtaVer = String(oData.manifest.version || '').trim();
        }
      }

      if (!didInitVersionsRef.current) {
        didInitVersionsRef.current = true;
        if (latestApkVer) setApkVersion(bumpPatchVersion(latestApkVer));
        if (latestOtaVer) setOtaVersion(bumpPatchVersion(latestOtaVer));
      }

      if (statsRes.ok) {
        const sData = await statsRes.json();
        if (sData.success) setStats(sData);
      }
    } catch (err) {
      console.error('Erreur chargement données mobile:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Auto-refresh telemetry every 15 seconds
    const interval = setInterval(async () => {
      try {
        const statsRes = await fetch('/api/analytics/stats');
        if (statsRes.ok) {
          const sData = await statsRes.json();
          if (sData.success) setStats(sData);
        }
      } catch (e) {
        // silence background polling errors
      }
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleSaveConfig = async () => {
    if (!config) return;
    try {
      setIsSaving(true);
      const res = await fetch('/api/app-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config })
      });
      const data = await res.json();
      if (data.success) {
        setConfig(data.config);
        showToast('✅ Configuration Mobile mise à jour et synchronisée avec tous les smartphones !');
      } else {
        showToast('❌ Erreur lors de la sauvegarde : ' + (data.error || 'Inconnue'));
      }
    } catch (err: any) {
      showToast('❌ Erreur réseau : ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !config) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-4">
        <RefreshCw className="w-8 h-8 text-red-500 animate-spin" />
        <p className="text-zinc-400 text-sm">Connexion à la passerelle de pilotage mobile...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-red-600/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-red-500/20 text-red-400 border border-red-500/30 flex items-center gap-1.5">
                <Radio className="w-3 h-3 text-red-400 animate-pulse" />
                CONTRÔLE MOBILE À DISTANCE
              </span>
              {config.maintenanceMode && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  ⚠️ MODE MAINTENANCE ACTIF
                </span>
              )}
            </div>
            <h1 className="font-bebas text-3xl sm:text-4xl text-white tracking-wider">
              PILOTAGE KODA MOBILE & TÉLÉMÉTRIE
            </h1>
            <p className="text-xs text-zinc-400 max-w-2xl mt-1">
              Pilotez en direct l'application mobile de vos utilisateurs : activez la maintenance, imposez des mises à jour APK, diffusez des annonces pop-up, gérez les abonnements VIP et observez les visiteurs en direct.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 text-xs font-semibold flex items-center gap-2 transition-all"
              title="Rafraîchir les statistiques en temps réel"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Actualiser</span>
            </button>
            <button
              onClick={handleSaveConfig}
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-red-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Enregistrement...' : 'Sauvegarder & Diffuser'}</span>
            </button>
          </div>
        </div>

        {/* Live Counters Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-zinc-800/80">
          <div className="bg-black/40 border border-zinc-800/80 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
              <span>Visiteurs en Ligne</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            </div>
            <div className="font-bebas text-2xl text-emerald-400">
              {(stats as any)?.liveSessionsCount ?? stats?.activeVisitorsCount ?? 0}
            </div>
            <span className="text-[10px] text-zinc-500">Actifs dans les 90 dernières secondes</span>
          </div>

          <div className="bg-black/40 border border-zinc-800/80 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
              <span>Vues Vidéo Totales</span>
              <Eye className="w-3.5 h-3.5 text-red-400" />
            </div>
            <div className="font-bebas text-2xl text-white">
              {stats?.totalViews ?? 0}
            </div>
            <span className="text-[10px] text-zinc-500">Lectures depuis le mobile</span>
          </div>

          <div className="bg-black/40 border border-zinc-800/80 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
              <span>Version App Publiée</span>
              <Smartphone className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <div className="font-bebas text-2xl text-sky-400">
              v{config.latestAppVersion}
            </div>
            <span className="text-[10px] text-zinc-500">Min. requise : v{config.minAppVersion}</span>
          </div>

          <div className="bg-black/40 border border-zinc-800/80 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
              <span>Statut Système</span>
              {config.maintenanceMode ? (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
            </div>
            <div className={`font-bebas text-2xl ${config.maintenanceMode ? 'text-amber-400' : 'text-emerald-400'}`}>
              {config.maintenanceMode ? 'EN MAINTENANCE' : 'EN LIGNE (24/7)'}
            </div>
            <span className="text-[10px] text-zinc-500">Application mobile active</span>
          </div>
        </div>
      </div>

      {/* Universal Mobile Player Callout Banner */}
      <div className="bg-gradient-to-r from-red-950/40 via-zinc-900 to-black border border-red-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
            <Play className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h4 className="font-bebas text-lg text-white tracking-wide">
              NOUVEAU : LECTEUR MOBILE UNIVERSEL (REMPLACE LE LECTEUR NATIF BUGGÉ)
            </h4>
            <p className="text-xs text-zinc-400">
              Diffusez directement notre lecteur sur votre application mobile : décodage Vidzy VF automatique, blocage des pubs, sauter l'intro (+85s) et compatibilité 100%.
            </p>
          </div>
        </div>

        {onNavigateToPlayerStudio && (
          <button
            type="button"
            onClick={onNavigateToPlayerStudio}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bebas text-sm tracking-wider flex items-center gap-2 shadow-lg shadow-red-600/20 shrink-0 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Intégrer le Lecteur Mobile</span>
          </button>
        )}
      </div>

      {/* Tabs Selector */}
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'overview'
              ? 'bg-zinc-800 text-white border border-zinc-700'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5 text-red-400" />
          <span>Statistiques & Vues en Direct</span>
        </button>

        <button
          onClick={() => setActiveTab('maintenance')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'maintenance'
              ? 'bg-zinc-800 text-white border border-zinc-700'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
          <span>Mode Maintenance</span>
        </button>

        <button
          onClick={() => setActiveTab('updates')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'updates'
              ? 'bg-zinc-800 text-white border border-zinc-700'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
          }`}
        >
          <Download className="w-3.5 h-3.5 text-sky-400" />
          <span>Mises à Jour & APK</span>
        </button>

        <button
          onClick={() => setActiveTab('announcements')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'announcements'
              ? 'bg-zinc-800 text-white border border-zinc-700'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
          }`}
        >
          <Bell className="w-3.5 h-3.5 text-emerald-400" />
          <span>Annonce & Pop-up Mobile</span>
        </button>

        <button
          onClick={() => setActiveTab('vip')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'vip'
              ? 'bg-zinc-800 text-white border border-zinc-700'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
          }`}
        >
          <Crown className="w-3.5 h-3.5 text-yellow-400" />
          <span>Pass VIP & Abonnements</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW & REAL-TIME ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Top 10 Most Viewed Media */}
            <div className="lg:col-span-2 bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                  <Film className="w-4 h-4 text-red-500" />
                  TOP FILMS & SÉRIES LES PLUS VISIONNÉS SUR MOBILE
                </h3>
                <span className="text-[11px] text-zinc-500">Temps réel</span>
              </div>

              {(!stats?.topMedia || stats.topMedia.length === 0) ? (
                <div className="text-center py-10 text-zinc-500 text-xs">
                  Aucune vue enregistrée pour le moment. Lancez une vidéo sur l'application mobile pour observer les compteurs grimper !
                </div>
              ) : (
                <div className="space-y-2.5">
                  {stats.topMedia.map((m, idx) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-zinc-800/60 hover:border-zinc-700 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-bebas text-xs font-bold ${
                          idx === 0 ? 'bg-amber-500 text-black' : idx === 1 ? 'bg-zinc-300 text-black' : idx === 2 ? 'bg-amber-700 text-white' : 'bg-zinc-800 text-zinc-400'
                        }`}>
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-white line-clamp-1">{m.title}</p>
                          <p className="text-[10px] text-zinc-500 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            Dernière vue : {new Date(m.lastViewed).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/20">
                          {m.views} {m.views > 1 ? 'vues' : 'vue'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Devices & Active Screen breakdown */}
            <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
              <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-sky-400" />
                APPAREILS MOBILES CONNECTÉS
              </h3>

              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-xs text-white">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>Android (Smartphones & TV)</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-emerald-400">
                    {stats?.deviceStats?.android ?? 0} lectures
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-xs text-white">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                    <span>iOS & iPadOS</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-sky-400">
                    {stats?.deviceStats?.ios ?? 0} lectures
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-xs text-white">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                    <span>Navigateur Mobile Web</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-purple-400">
                    {stats?.deviceStats?.web ?? 0} lectures
                  </span>
                </div>
              </div>

              {/* Active visitors list */}
              <div className="pt-3 border-t border-zinc-800">
                <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Sessions Utilisateurs en Direct ({stats?.activeVisitorsCount ?? 0})
                </p>
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {(!stats?.activeVisitorsList || stats.activeVisitorsList.length === 0) ? (
                    <p className="text-[11px] text-zinc-600 italic">En attente de connexion d'un smartphone...</p>
                  ) : (
                    stats.activeVisitorsList.map((v, i) => (
                      <div key={i} className="flex items-center justify-between text-[11px] p-2 rounded-lg bg-zinc-900/60 border border-zinc-800/50">
                        <span className="font-mono text-zinc-300 truncate max-w-[110px]">{v.deviceId}</span>
                        <span className="text-zinc-500">v{v.appVersion}</span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/10 text-emerald-400 font-semibold">
                          {v.screen}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* LIVE SESSIONS TABLE: IP, DEVICE, GEO, CURRENTLY WATCHING & BLOCK CONTROL */}
          <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" />
                  UTILISATEURS EN LIGNE EN DIRECT ({((stats as any)?.liveSessions || []).length})
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Surveillez en temps réel chaque appareil connecté : adresse IP, localisation, modèle, contenu regardé et contrôle à distance.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleRemoteCommand('refresh_catalog')}
                  className="px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[11px] font-bold hover:bg-sky-500/25 cursor-pointer"
                >
                  🔄 Rafraîchir Catalogue Mobile
                </button>
                <button
                  onClick={() => handleRemoteCommand('clear_cache')}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold hover:bg-amber-500/25 cursor-pointer"
                >
                  🧹 Vider Cache Mobile
                </button>
              </div>
            </div>

            {(!((stats as any)?.liveSessions) || (stats as any).liveSessions.length === 0) ? (
              <div className="text-center py-8 text-zinc-500 text-xs">
                Aucun appareil mobile actif détecté dans les dernières 90 secondes.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400 text-[10px] uppercase">
                      <th className="py-2 pr-3">Appareil</th>
                      <th className="py-2 pr-3">IP & Localisation</th>
                      <th className="py-2 pr-3">Activité / Lecture en cours</th>
                      <th className="py-2 pr-3">Version</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {((stats as any).liveSessions as any[]).map((sess) => {
                      const blocked = (stats as any)?.blockedClients;
                      const isBlocked = Boolean(
                        blocked?.deviceIds?.includes(sess.deviceId) || blocked?.ips?.includes(sess.ip)
                      );
                      return (
                        <tr key={sess.deviceId} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 pr-3">
                            <div className="font-bold text-white">{sess.deviceModel}</div>
                            <div className="text-[10px] text-zinc-500 font-mono">{sess.os} • {sess.deviceId}</div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-mono text-sky-300">{sess.ip}</div>
                            <div className="text-[10px] text-zinc-400">
                              {sess.flagEmoji} {sess.city}, {sess.country} ({sess.networkType})
                            </div>
                          </td>
                          <td className="py-2.5 pr-3">
                            {sess.playingMedia ? (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold text-[10px]">
                                  ▶ {sess.playingMedia.title}
                                  {sess.playingMedia.episodeNumber ? ` (Ép. ${sess.playingMedia.episodeNumber})` : ''}
                                </span>
                                <div className="text-[10px] text-zinc-500 mt-0.5">{sess.currentScreen}</div>
                              </div>
                            ) : (
                              <span className="text-zinc-300">{sess.currentScreen || 'Navigation'}</span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-zinc-400">v{sess.appVersion}</td>
                          <td className="py-2.5 text-right space-x-1.5">
                            <button
                              onClick={() => handleToggleBlockDevice(sess.deviceId, sess.ip, isBlocked)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                isBlocked
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              }`}
                            >
                              {isBlocked ? 'Débloquer' : 'Bloquer'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MAINTENANCE MODE */}
      {activeTab === 'maintenance' && (
        <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-6 max-w-3xl">
          <div>
            <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
              GESTION DU MODE MAINTENANCE
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Activez ce mode pour suspendre temporairement l'accès à l'application mobile (lors d'une maintenance de serveurs ou d'un ajout massif de films). Les utilisateurs verront un écran de maintenance poli et ne pourront pas faire planter l'application.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-black/50 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">Activer le Mode Maintenance</span>
                <span className="text-[11px] text-zinc-400">Bloque immédiatement l'application mobile avec un écran d'attente.</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.maintenanceMode}
                  onChange={(e) => setConfig({ ...config, maintenanceMode: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500" />
              </label>
            </div>

            <div className="space-y-2 pt-3 border-t border-zinc-800/80">
              <label className="block text-xs font-bold text-zinc-300">Message affiché aux utilisateurs sur mobile :</label>
              <textarea
                value={config.maintenanceMessage}
                onChange={(e) => setConfig({ ...config, maintenanceMessage: e.target.value })}
                rows={3}
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-amber-500 font-sans"
              />
            </div>
          </div>

        </div>
      )}

      {/* TAB 3: APP UPDATES & APK DOWNLOAD */}
      {activeTab === 'updates' && (
        <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-6 max-w-3xl">
          <div>
            <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
              <Download className="w-5 h-5 text-sky-400" />
              GESTION DES MISES À JOUR & LIENS APK
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Contrôlez les versions de l'application. Si vous sortez une nouvelle version avec des correctifs, l'application mobile affichera automatiquement une fenêtre invitant l'utilisateur à installer la mise à jour.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-zinc-300">Dernière version disponible (ex: 1.1.0) :</label>
              <input
                type="text"
                value={config.latestAppVersion}
                onChange={(e) => setConfig({ ...config, latestAppVersion: e.target.value })}
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-zinc-300">Version minimale requise :</label>
              <input
                type="text"
                value={config.minAppVersion}
                onChange={(e) => setConfig({ ...config, minAppVersion: e.target.value })}
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-black/50 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">Forcer la mise à jour (Obligatoire)</span>
                <span className="text-[11px] text-zinc-400">Si activé, l'utilisateur ne pourra pas continuer sans avoir téléchargé la nouvelle version.</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.forceUpdate}
                  onChange={(e) => setConfig({ ...config, forceUpdate: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-500" />
              </label>
            </div>

            <div className="space-y-2 pt-3 border-t border-zinc-800/80">
              <label className="block text-xs font-bold text-zinc-300">Lien de téléchargement du nouvel APK (ou Play Store) :</label>
              <input
                type="url"
                value={config.updateUrl}
                onChange={(e) => setConfig({ ...config, updateUrl: e.target.value })}
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-sky-500"
                placeholder="https://..."
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-zinc-300">Nouveautés de la mise à jour (Changelog) :</label>
              <textarea
                value={config.updateChangelog}
                onChange={(e) => setConfig({ ...config, updateChangelog: e.target.value })}
                rows={3}
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* UPLOAD DIRECT APK VERS LE SERVEUR */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-sky-950/40 via-[#12141d] to-indigo-950/30 border border-sky-500/30 space-y-4">
            <div>
              <h4 className="text-sm font-black text-sky-300 flex items-center gap-2">
                <Download className="w-4 h-4" />
                PUBLIER UN NOUVEL APK DIRECTEMENT AUX UTILISATEURS
              </h4>
              <p className="text-xs text-zinc-300 mt-1">
                Uploadez le fichier <code className="text-sky-300">.apk</code> compilé ici. La version intégrée dans l'APK est détectée automatiquement, et seuls les téléphones ayant une version inférieure recevront l'alerte et la notification.
              </p>
              {config.latestAppVersion && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-[11px] text-sky-200 font-mono">
                    <span>Actuellement publié : <strong>v{config.latestAppVersion}</strong></span>
                    {config.latestVersionCode ? <span>(code {config.latestVersionCode})</span> : null}
                    {config.apkPublishedAt && (
                      <span className="text-sky-300/70">• {new Date(config.apkPublishedAt).toLocaleString('fr-FR')}</span>
                    )}
                  </div>
                  {pushDevices && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 font-mono">
                      <span>{pushDevices.totalRegistered} appareil(s) enregistré(s)</span>
                      <span>•</span>
                      <span className={pushDevices.outdatedCount > 0 ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                        {pushDevices.outdatedCount} non à jour
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleResendApkNotification}
                    disabled={isResendingApkPush}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Bell className={`w-3.5 h-3.5 ${isResendingApkPush ? 'animate-pulse' : ''}`} />
                    <span>{isResendingApkPush ? 'Envoi en cours...' : '🔔 Renvoyer la notification de mise à jour'}</span>
                  </button>
                </div>
              )}
              {lastApkPushStats && (
                <div className="mt-2 px-3 py-2 rounded-lg bg-black/50 border border-sky-500/30 text-[11px] text-sky-200 font-mono space-y-0.5">
                  <div>
                    📨 Push FCM : <strong className="text-emerald-300">{lastApkPushStats.sent}/{lastApkPushStats.targeted} envoyé(s)</strong>
                    {lastApkPushStats.skippedUpToDate > 0 ? ` • ${lastApkPushStats.skippedUpToDate} déjà à jour ignoré(s)` : ''}
                    {lastApkPushStats.prunedDeadTokens > 0 ? ` • ${lastApkPushStats.prunedDeadTokens} ancien(s) token(s) nettoyé(s)` : ''}
                    {lastApkPushStats.failed > lastApkPushStats.prunedDeadTokens ? ` • ${lastApkPushStats.failed - lastApkPushStats.prunedDeadTokens} erreur(s)` : ''}
                  </div>
                  {lastApkPushStats.errors?.length > 0 && (
                    <div className="text-rose-300">Détail : {lastApkPushStats.errors.join(' | ')}</div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Version du nouvel APK :</label>
                <input
                  type="text"
                  value={apkVersion}
                  onChange={(e) => setApkVersion(e.target.value)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white text-xs font-mono"
                  placeholder="1.0.2"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Fichier APK (.apk) :</label>
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  onChange={(e) => setApkFile(e.target.files?.[0] || null)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2 text-zinc-300 text-xs file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-sky-500 file:text-black file:font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1">Message / Nouveautés affiché sur le téléphone :</label>
              <input
                type="text"
                value={apkChangelog}
                onChange={(e) => setApkChangelog(e.target.value)}
                className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white text-xs"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs font-bold text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={apkForceUpdate}
                  onChange={(e) => setApkForceUpdate(e.target.checked)}
                  className="rounded accent-sky-500"
                />
                <span>Bloquer l'application jusqu'à l'installation</span>
              </label>

              <button
                onClick={handleUploadApk}
                disabled={isUploadingApk || !apkFile}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-400 hover:brightness-110 text-black font-black text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isUploadingApk ? `Envoi de l'APK (${apkUploadProgress}%)...` : 'Publier l\'APK vers tous les téléphones'}</span>
              </button>
            </div>

            {(isUploadingApk || apkUploadStatus) && (
              <div className="space-y-1.5 pt-2">
                <div className="w-full h-2.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, apkUploadProgress))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-sky-300 font-mono">
                  <span>{apkUploadStatus}</span>
                  <span className="font-bold">{apkUploadProgress}%</span>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-sky-500/20 space-y-2">
              <label className="block text-[11px] font-bold text-sky-300/90">
                ⚡ Alternative ultra-rapide (2s) : Coller un lien direct vers l'APK (GitHub / Cloud) pour téléchargement direct par le VPS :
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={apkDirectUrl}
                  onChange={(e) => setApkDirectUrl(e.target.value)}
                  placeholder="https://.../koda-v1.0.6.apk"
                  className="flex-1 bg-black/60 border border-zinc-700 rounded-xl px-3 py-2 text-white text-xs font-mono"
                />
                <button
                  onClick={handleUploadApkFromUrl}
                  disabled={isUploadingApk || !apkDirectUrl.trim()}
                  className="px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-bold text-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  Publier depuis ce lien
                </button>
              </div>
            </div>
          </div>

          {/* OTA LIVE UPDATE CARD (SANS RECOMPILER L'APK) */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-[#12141d] to-sky-950/30 border border-emerald-500/30 space-y-4">
            <div>
              <h4 className="text-sm font-black text-emerald-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                MISE À JOUR INSTANTANÉE EN ARRIÈRE-PLAN (OTA) — SANS RECOMPILER L'APK
              </h4>
              <p className="text-xs text-zinc-300 mt-1">
                Compile le front-end mobile et pousse la mise à jour vers tous les téléphones. L'utilisateur clique simplement sur « Mettre à jour » dans Koda sans télécharger d'APK.
              </p>
              {currentOtaManifest?.version && (
                <div className="mt-2 inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 font-mono">
                  <span>OTA actuel : <strong>v{currentOtaManifest.version}</strong></span>
                  {typeof currentOtaManifest.fileCount === 'number' && <span>({currentOtaManifest.fileCount} fichiers)</span>}
                  {currentOtaManifest.publishedAt && (
                    <span className="text-emerald-300/70">• {new Date(currentOtaManifest.publishedAt).toLocaleString('fr-FR')}</span>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Numéro de version OTA :</label>
                <input
                  type="text"
                  value={otaVersion}
                  onChange={(e) => setOtaVersion(e.target.value)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white text-xs font-mono"
                  placeholder="1.0.1"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Description pour l'utilisateur :</label>
                <input
                  type="text"
                  value={otaNotes}
                  onChange={(e) => setOtaNotes(e.target.value)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white text-xs"
                />
              </div>
            </div>

            <button
              onClick={handlePublishOta}
              disabled={isPublishingOta}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-black font-black text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isPublishingOta ? 'animate-spin' : ''}`} />
              <span>{isPublishingOta ? 'Compilation & envoi OTA en cours...' : 'Publier la mise à jour OTA vers les téléphones'}</span>
            </button>
          </div>

        </div>
      )}

      {/* TAB 4: ANNOUNCEMENTS & POPUP BANNER */}
      {activeTab === 'announcements' && (
        <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-6 max-w-3xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
                <Bell className="w-5 h-5 text-emerald-400" />
                ANNONCE EN POP-UP OU BANDEAU SUR SMARTPHONE
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Diffusez instantanément un message à tous les utilisateurs lorsqu'ils ouvrent l'application mobile (information sur de nouveaux films, nouveau canal Telegram, événement spécial).
              </p>
            </div>
            {onNavigateToPushStudio && (
              <button
                type="button"
                onClick={onNavigateToPushStudio}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bebas text-sm tracking-wider shadow-lg shadow-red-600/30 flex items-center gap-2 shrink-0 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Ouvrir Studio Push & In-App Complet</span>
              </button>
            )}
          </div>

          <div className="p-4 rounded-xl bg-black/50 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">Activer la diffusion de l'annonce</span>
                <span className="text-[11px] text-zinc-400">Affiche une pop-up élégante à l'ouverture de l'application mobile.</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.announcement.enabled}
                  onChange={(e) => setConfig({
                    ...config,
                    announcement: { ...config.announcement, enabled: e.target.checked }
                  })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-zinc-800/80">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">Titre de l'annonce :</label>
                <input
                  type="text"
                  value={config.announcement.title}
                  onChange={(e) => setConfig({
                    ...config,
                    announcement: { ...config.announcement, title: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">Type de message :</label>
                <select
                  value={config.announcement.type}
                  onChange={(e) => setConfig({
                    ...config,
                    announcement: { ...config.announcement, type: e.target.value as any }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value="promo">🎉 Promotion / Nouveauté</option>
                  <option value="info">ℹ️ Information Générale</option>
                  <option value="warning">⚠️ Avertissement Serveur</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">Contenu du message :</label>
              <textarea
                value={config.announcement.message}
                onChange={(e) => setConfig({
                  ...config,
                  announcement: { ...config.announcement, message: e.target.value }
                })}
                rows={3}
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">Lien du bouton d'action (optionnel, ex: Telegram ou site web) :</label>
              <input
                type="url"
                value={config.announcement.actionUrl}
                onChange={(e) => setConfig({
                  ...config,
                  announcement: { ...config.announcement, actionUrl: e.target.value }
                })}
                placeholder="https://t.me/..."
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

        </div>
      )}

      {/* TAB 5: VIP SUBSCRIPTIONS, FREE/PRO MODES & LIVE TV READINESS */}
      {activeTab === 'vip' && (() => {
        const sub = config.subscriptionConfig;
        const currency = sub.currency || '€';
        const refPrice = typeof sub.referencePrice === 'number' ? sub.referencePrice : 1.99;
        const freeMode = {
          adsEnabled: sub.freeMode?.adsEnabled !== false,
          adultZoneAccessible: sub.freeMode?.adultZoneAccessible !== false,
          adultZoneAdsEnabled: sub.freeMode?.adultZoneAdsEnabled !== false,
          adultDailyVideoLimit: 0,
          maxResolution: sub.freeMode?.maxResolution || '720p',
          maxDailyDownloads: typeof sub.freeMode?.maxDailyDownloads === 'number' ? sub.freeMode.maxDailyDownloads : 2,
        };
        const proMode = {
          noAds: sub.proMode?.noAds !== false,
          adultZoneUnlimited: sub.proMode?.adultZoneUnlimited !== false,
          maxResolution: sub.proMode?.maxResolution || '4K',
          unlimitedDownloads: sub.proMode?.unlimitedDownloads !== false,
          maxDailyDownloads: typeof sub.proMode?.maxDailyDownloads === 'number' ? sub.proMode.maxDailyDownloads : 999,
        };
        const liveTv = {
          enabled: config.liveTvConfig?.enabled !== false,
          status: (config.liveTvConfig?.status || 'coming_soon') as 'coming_soon' | 'live',
          title: config.liveTvConfig?.title || 'La télévision en direct arrive bientôt !',
          message:
            config.liveTvConfig?.message ||
            'Préparez-vous à découvrir des milliers de chaînes du monde entier : actualités, divertissement, sport, cinéma et bien plus encore, dans plusieurs langues.',
        };

        const formatPriceLabel = (amount: number, cur: string, period = 'par mois') => {
          const formatted = amount === 0 ? '0' : amount.toFixed(2).replace('.', ',');
          const suffix = period.includes('an') ? '/ an' : period.includes('sem') ? '/ sem.' : '/ mois';
          return `${formatted} ${cur} ${suffix}`;
        };

        const updateSub = (patch: Partial<AppConfig['subscriptionConfig']>) => {
          setConfig({
            ...config,
            subscriptionConfig: { ...sub, ...patch },
          });
        };

        const updatePlan = (idx: number, patch: Partial<AppConfig['subscriptionConfig']['plans'][number]>) => {
          const nextPlans = sub.plans.map((p, i) => (i === idx ? { ...p, ...patch } : p));
          updateSub({ plans: nextPlans });
        };

        return (
          <div className="space-y-6 max-w-4xl">
            <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
                    <Crown className="w-5 h-5 text-yellow-400" />
                    ABONNEMENTS DYNAMIQUES &amp; MODES GRATUIT / PRO
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Pilotez le prix de référence (1,99 € par défaut), la devise, la commercialisation et les droits Gratuit / PRO sans modifier le code source.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Enregistrement...' : 'Enregistrer les offres'}
                </button>
              </div>

              {/* Global Commercialization & Pricing Controls */}
              <div className="p-4 rounded-xl bg-black/50 border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-white block">Activer la commercialisation des abonnements PRO</span>
                    <span className="text-[11px] text-zinc-400">
                      Désactiver masque les nouveaux achats mais ne supprime ni ne révoque jamais les abonnements PRO déjà actifs.
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={sub.enabled}
                      onChange={(e) => updateSub({ enabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-zinc-800 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-yellow-500" />
                  </label>
                </div>

                <div className="pt-3 border-t border-zinc-800/80">
                  <label className="block text-[11px] font-bold text-zinc-300 mb-1">
                    Premium gratuit à l'inscription (jours d'essai)
                  </label>
                  <p className="text-[11px] text-zinc-400 mb-2">
                    0 = tout compte créé passe immédiatement en PRO gratuit, sans paiement. 30 = 1 mois gratuit, puis abonnement requis.
                  </p>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={typeof sub.trialDays === 'number' ? sub.trialDays : 0}
                    onChange={(e) => updateSub({ trialDays: Math.max(0, parseInt(e.target.value) || 0) })}
                    className="w-full sm:w-40 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-white font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-zinc-800/80">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-300 mb-1">
                      Prix de référence PRO
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={refPrice}
                      onChange={(e) => {
                        const val = Math.max(0, parseFloat(e.target.value) || 0);
                        const nextPlans = sub.plans.map((p) =>
                          p.id !== 'free' && (p.id.includes('month') || p.id === 'vip')
                            ? { ...p, priceAmount: val, price: formatPriceLabel(val, currency, p.billingPeriod || 'par mois') }
                            : p
                        );
                        updateSub({ referencePrice: val, plans: nextPlans });
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-300 mb-1">
                      Devise affichée
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => {
                        const nextCur = e.target.value;
                        const nextPlans = sub.plans.map((p) => {
                          const amt = typeof p.priceAmount === 'number' ? p.priceAmount : p.id === 'free' ? 0 : refPrice;
                          return { ...p, price: formatPriceLabel(amt, nextCur, p.billingPeriod || 'par mois') };
                        });
                        updateSub({ currency: nextCur, plans: nextPlans });
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-white"
                    >
                      <option value="€">Euro (€)</option>
                      <option value="$">Dollar ($)</option>
                      <option value="FCFA">FCFA</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-300 mb-1">
                      Réserver la 4K aux membres PRO
                    </label>
                    <button
                      type="button"
                      onClick={() => updateSub({ requireVipFor4K: !sub.requireVipFor4K })}
                      className={`w-full px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        sub.requireVipFor4K
                          ? 'bg-yellow-500/20 border-yellow-500/40 text-yellow-300'
                          : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                      }`}
                    >
                      {sub.requireVipFor4K ? 'Oui (4K réservée PRO)' : 'Non (4K ouverte à tous)'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Two Modes Configuration: Gratuit vs PRO */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-black/45 border border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-white">Mode Gratuit</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      Zone Adulte illimitée + Pubs
                    </span>
                  </div>

                  <label className="flex items-center justify-between text-xs text-zinc-300">
                    <span>Publicités actives (appli globale)</span>
                    <input
                      type="checkbox"
                      checked={freeMode.adsEnabled}
                      onChange={(e) => updateSub({ freeMode: { ...freeMode, adsEnabled: e.target.checked } })}
                      className="accent-yellow-500 w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs text-zinc-300">
                    <span>Zone adulte accessible en mode gratuit</span>
                    <input
                      type="checkbox"
                      checked={freeMode.adultZoneAccessible}
                      onChange={(e) => updateSub({ freeMode: { ...freeMode, adultZoneAccessible: e.target.checked } })}
                      className="accent-yellow-500 w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs text-zinc-300">
                    <span>Diffuser des publicités en Zone Adulte</span>
                    <input
                      type="checkbox"
                      checked={freeMode.adultZoneAdsEnabled}
                      onChange={(e) => updateSub({ freeMode: { ...freeMode, adultZoneAdsEnabled: e.target.checked } })}
                      className="accent-yellow-500 w-4 h-4"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[10px] text-zinc-400 mb-1">Résolution max gratuite</label>
                      <select
                        value={freeMode.maxResolution}
                        onChange={(e) => updateSub({ freeMode: { ...freeMode, maxResolution: e.target.value } })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                      >
                        <option value="480p">480p</option>
                        <option value="720p">720p HD</option>
                        <option value="1080p">1080p Full HD</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-400 mb-1">Téléchargements / jour</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={freeMode.maxDailyDownloads}
                        onChange={(e) =>
                          updateSub({
                            freeMode: { ...freeMode, maxDailyDownloads: Math.max(0, parseInt(e.target.value, 10) || 0) },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-emerald-400/90">
                    Aucune limite quotidienne de visionnage en Zone Adulte (accès libre avec publicités).
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-gradient-to-b from-yellow-950/20 to-black/60 border border-yellow-500/35 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-yellow-300 flex items-center gap-1.5">
                      <Crown className="w-4 h-4" />
                      Mode PRO
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-yellow-500/20 text-yellow-300">
                      Vérifié côté serveur
                    </span>
                  </div>

                  <label className="flex items-center justify-between text-xs text-zinc-200">
                    <span>Suppression totale des publicités (appli + Zone Adulte)</span>
                    <input
                      type="checkbox"
                      checked={proMode.noAds}
                      onChange={(e) => updateSub({ proMode: { ...proMode, noAds: e.target.checked } })}
                      className="accent-yellow-500 w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs text-zinc-200">
                    <span>Accès illimité sans pub à la Zone Adulte</span>
                    <input
                      type="checkbox"
                      checked={proMode.adultZoneUnlimited}
                      onChange={(e) => updateSub({ proMode: { ...proMode, adultZoneUnlimited: e.target.checked } })}
                      className="accent-yellow-500 w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs text-zinc-200">
                    <span>Téléchargements hors-ligne illimités</span>
                    <input
                      type="checkbox"
                      checked={proMode.unlimitedDownloads}
                      onChange={(e) => updateSub({ proMode: { ...proMode, unlimitedDownloads: e.target.checked } })}
                      className="accent-yellow-500 w-4 h-4"
                    />
                  </label>

                  <div className="pt-1">
                    <label className="block text-[10px] text-zinc-400 mb-1">Résolution maximale PRO</label>
                    <select
                      value={proMode.maxResolution}
                      onChange={(e) => updateSub({ proMode: { ...proMode, maxResolution: e.target.value } })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                    >
                      <option value="1080p">1080p Full HD</option>
                      <option value="4K">4K Ultra HD</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Editable Subscription Plans */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-300">
                    Offres affichées dans l&apos;application mobile
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const nextId = `pro-plan-${Date.now()}`;
                      updateSub({
                        plans: [
                          ...sub.plans,
                          {
                            id: nextId,
                            name: 'Koda PRO Annuel',
                            priceAmount: Number((refPrice * 10).toFixed(2)),
                            price: formatPriceLabel(Number((refPrice * 10).toFixed(2)), currency, 'par an'),
                            billingPeriod: 'par an',
                            badge: 'Économie',
                            enabled: true,
                            durationHours: 8760,
                            features: [
                              'Zéro publicité dans toute l’application',
                              'Zone adulte illimitée sans publicité',
                              'Résolutions 4K Ultra HD & téléchargements illimités',
                            ],
                          },
                        ],
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold text-white cursor-pointer"
                  >
                    + Ajouter une offre
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sub.plans.map((plan, pIdx) => (
                    <div
                      key={plan.id}
                      className={`p-4 rounded-2xl border ${
                        plan.id !== 'free'
                          ? 'bg-gradient-to-b from-yellow-950/20 to-black border-yellow-500/40'
                          : 'bg-black/40 border-zinc-800'
                      } space-y-3`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={plan.name}
                          onChange={(e) => updatePlan(pIdx, { name: e.target.value })}
                          className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-sm font-bold text-white w-full"
                        />
                        <label className="flex items-center gap-1 text-[10px] text-zinc-300 shrink-0">
                          <input
                            type="checkbox"
                            checked={plan.enabled !== false}
                            onChange={(e) => updatePlan(pIdx, { enabled: e.target.checked })}
                            className="accent-yellow-500"
                          />
                          Actif
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-zinc-400 mb-0.5">Prix affiché</label>
                          <input
                            type="text"
                            value={plan.price}
                            onChange={(e) => updatePlan(pIdx, { price: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-mono text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-400 mb-0.5">Badge</label>
                          <input
                            type="text"
                            value={plan.badge || ''}
                            onChange={(e) => updatePlan(pIdx, { badge: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-yellow-300"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-0.5">
                          Avantages (1 ligne = 1 avantage)
                        </label>
                        <textarea
                          rows={4}
                          value={(plan.features || []).join('\n')}
                          onChange={(e) =>
                            updatePlan(pIdx, {
                              features: e.target.value
                                .split('\n')
                                .map((l) => l.trim())
                                .filter(Boolean),
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-200 leading-relaxed"
                        />
                      </div>

                      {plan.id !== 'free' && sub.plans.length > 2 && (
                        <button
                          type="button"
                          onClick={() => updateSub({ plans: sub.plans.filter((_, i) => i !== pIdx) })}
                          className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                        >
                          Supprimer cette offre
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Payment Transactions History Card */}
            <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-emerald-400" />
                    HISTORIQUE DES TRANSACTIONS SASPAY ({txSummary.total})
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Suivi complet en temps réel : paiements réussis, en attente, échoués et annulés avec détails client et abonnement.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadPaymentTransactions(txFilter)}
                  disabled={isLoadingTx}
                  className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingTx ? 'animate-spin' : ''}`} />
                  <span>Actualiser</span>
                </button>
              </div>

              {/* KPI Summary Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[
                  { key: 'ALL' as const, label: 'Toutes', count: txSummary.total, cls: 'bg-zinc-900 border-zinc-700 text-white' },
                  { key: 'SUCCESS' as const, label: 'Réussies', count: txSummary.success, cls: 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300' },
                  { key: 'PENDING' as const, label: 'En attente', count: txSummary.pending, cls: 'bg-amber-950/50 border-amber-500/40 text-amber-300' },
                  { key: 'FAILED' as const, label: 'Échouées', count: txSummary.failed, cls: 'bg-rose-950/50 border-rose-500/40 text-rose-300' },
                  { key: 'CANCELLED' as const, label: 'Annulées', count: txSummary.cancelled, cls: 'bg-zinc-900/70 border-zinc-700 text-zinc-300' },
                ].map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setTxFilter(pill.key)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${pill.cls} ${
                      txFilter === pill.key ? 'ring-2 ring-yellow-400/70' : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">{pill.label}</div>
                    <div className="text-lg font-black font-mono mt-0.5">{pill.count}</div>
                  </button>
                ))}
              </div>

              {/* Transactions Table */}
              {isLoadingTx ? (
                <div className="py-10 text-center text-xs text-zinc-400">Chargement de l&apos;historique...</div>
              ) : txList.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500 bg-black/30 rounded-xl border border-zinc-800">
                  Aucune transaction enregistrée pour ce filtre.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-800">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-black/70 text-[10px] uppercase tracking-wider text-zinc-400 border-b border-zinc-800">
                        <th className="py-2.5 px-3">Date &amp; Heure</th>
                        <th className="py-2.5 px-3">Client</th>
                        <th className="py-2.5 px-3">Abonnement &amp; Montant</th>
                        <th className="py-2.5 px-3">Opérateur / Mode</th>
                        <th className="py-2.5 px-3">Statut &amp; Détails</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/80 bg-black/30">
                      {txList.map((tx) => {
                        const dt = tx.createdAt ? new Date(tx.createdAt) : null;
                        const statusColor =
                          tx.status === 'SUCCESS'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : tx.status === 'PENDING'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              : tx.status === 'FAILED'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : 'bg-zinc-700/40 text-zinc-300 border-zinc-600';
                        const statusLabel =
                          tx.status === 'SUCCESS'
                            ? 'RÉUSSI'
                            : tx.status === 'PENDING'
                              ? 'EN ATTENTE'
                              : tx.status === 'FAILED'
                                ? 'ÉCHOUÉ'
                                : 'ANNULÉ';
                        return (
                          <tr key={tx.id} className="hover:bg-white/[0.02] align-top">
                            <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-zinc-300">
                              <div>{dt ? dt.toLocaleDateString('fr-FR') : '-'}</div>
                              <div className="text-[10px] text-zinc-500">{dt ? dt.toLocaleTimeString('fr-FR') : ''}</div>
                              <div className="text-[9px] text-zinc-600 mt-0.5">{tx.id.slice(0, 18)}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-white">{tx.user?.username || 'Client'}</div>
                              <div className="text-[11px] text-zinc-400">{tx.user?.email || '—'}</div>
                              {tx.phone && (
                                <div className="text-[10.5px] font-mono text-cyan-300 mt-0.5">{tx.phone}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-yellow-300">{tx.planName}</div>
                              <div className="font-mono text-white font-bold">{tx.amountDisplay}</div>
                              {(tx.charged || tx.netAmount) && (
                                <div className="text-[10px] text-zinc-400 mt-0.5">
                                  {tx.charged ? `Débité: ${tx.charged} ${tx.providerCurrency}` : ''}
                                  {tx.netAmount ? ` • Net: ${tx.netAmount} ${tx.providerCurrency}` : ''}
                                </div>
                              )}
                              {tx.user?.vipExpiresAt > Date.now() && (
                                <div className="text-[10px] text-emerald-400 mt-0.5">
                                  PRO jusqu&apos;au {new Date(tx.user.vipExpiresAt).toLocaleDateString('fr-FR')}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 text-[10px] font-bold uppercase">
                                {tx.mode === 'softpay' ? 'Mobile Money' : 'Checkout'}
                              </span>
                              {(tx.country || tx.network) && (
                                <div className="text-[10.5px] text-zinc-400 mt-1 font-mono">
                                  {tx.country} {tx.network ? `• ${tx.network}` : ''}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-black ${statusColor}`}>
                                {statusLabel}
                              </span>
                              {tx.failureReason && (
                                <div className="text-[10.5px] text-rose-300 mt-1 max-w-[200px]">
                                  {tx.failureReason}
                                </div>
                              )}
                              {tx.status === 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await fetch(`/api/payments/${encodeURIComponent(tx.id)}/verify`);
                                    loadPaymentTransactions(txFilter);
                                    showToast('Statut vérifié auprès de SasPay');
                                  }}
                                  className="mt-1.5 block px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-bold cursor-pointer"
                                >
                                  Vérifier sur SasPay
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Live TV (IPTV) Readiness Card */}
            <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
                    <Radio className="w-5 h-5 text-emerald-400" />
                    RUBRIQUE TÉLÉVISION EN DIRECT (IPTV)
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Contrôlez l&apos;affichage de la rubrique Télévision en direct dans le menu latéral et son message d&apos;attente avant le déploiement IPTV.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={liveTv.enabled}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        liveTvConfig: { ...liveTv, enabled: e.target.checked },
                      })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-zinc-800 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-300 mb-1">Statut</label>
                  <select
                    value={liveTv.status}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        liveTvConfig: { ...liveTv, status: e.target.value as 'coming_soon' | 'live' },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                  >
                    <option value="coming_soon">Bientôt disponible</option>
                    <option value="live">Actif (LIVE)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-zinc-300 mb-1">Titre affiché</label>
                  <input
                    type="text"
                    value={liveTv.title}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        liveTvConfig: { ...liveTv, title: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-300 mb-1">Message de présentation</label>
                <textarea
                  rows={2}
                  value={liveTv.message}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      liveTvConfig: { ...liveTv, message: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-zinc-200"
                />
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
