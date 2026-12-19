import React, { useState, useEffect, useMemo } from 'react';
import {
  Smartphone,
  Tv,
  Globe,
  Radio,
  RefreshCw,
  Search,
  Filter,
  Shield,
  Send,
  UserX,
  Play,
  Clock,
  Wifi,
  Activity,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Sparkles,
  Info,
  Copy,
  Check,
  Bell
} from 'lucide-react';

export interface LiveSessionData {
  sessionId: string;
  deviceId: string;
  deviceModel: string;
  deviceBrand: 'Samsung' | 'Apple' | 'Xiaomi' | 'Google' | 'Android TV' | 'Huawei' | 'OnePlus' | 'Web';
  os: string;
  appVersion: string;
  ip: string;
  isp: string;
  country: string;
  countryCode: string;
  flagEmoji: string;
  city: string;
  region: string;
  lat: number;
  lng: number;
  networkType: '5G' | 'Wi-Fi' | '4G+' | 'Ethernet';
  pingMs: number;
  userId?: string;
  username?: string;
  currentScreen: string;
  currentActivity: 'streaming' | 'browsing' | 'searching' | 'idle';
  playingMedia?: {
    id: string;
    title: string;
    type: string;
    seasonNumber?: number;
    episodeNumber?: number;
    serverHost: string;
    quality: string;
    playbackTime: string;
  };
  connectedAt: string;
  lastPing: number;
}

interface LiveMobileUsersDashboardProps {
  showToast?: (title: string, message: string, type?: 'success' | 'error' | 'info') => void;
}

export const LiveMobileUsersDashboard: React.FC<LiveMobileUsersDashboardProps> = ({ showToast }) => {
  const [sessions, setSessions] = useState<LiveSessionData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefreshInterval, setAutoRefreshInterval] = useState<number>(5); // seconds
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedActivity, setSelectedActivity] = useState<'all' | 'streaming' | 'browsing'>('streaming');
  const [selectedCountry, setSelectedCountry] = useState<string>('all');
  const [copiedIp, setCopiedIp] = useState<string | null>(null);

  // Notification modal state
  const [isNotifyModalOpen, setIsNotifyModalOpen] = useState(false);
  const [targetSessionForNotify, setTargetSessionForNotify] = useState<LiveSessionData | null>(null);
  const [notifyTitle, setNotifyTitle] = useState('Message de l\'administrateur');
  const [notifyMessage, setNotifyMessage] = useState('Nouveaux serveurs ultra-rapides disponibles en 1080p !');
  const [isSendingNotice, setIsSendingNotice] = useState(false);

  const fetchLiveUsers = async (showLoadingState = false) => {
    if (showLoadingState) setIsRefreshing(true);
    try {
      const res = await fetch('/api/analytics/live-users');
      const data = await res.json();
      if (data.success && Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } catch (e: any) {
      console.error('Error fetching live users:', e);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLiveUsers(true);
  }, []);

  // Polling
  useEffect(() => {
    if (autoRefreshInterval <= 0) return;
    const interval = setInterval(() => {
      fetchLiveUsers(false);
    }, autoRefreshInterval * 1000);
    return () => clearInterval(interval);
  }, [autoRefreshInterval]);

  const handleCopyIp = (ip: string) => {
    navigator.clipboard?.writeText(ip);
    setCopiedIp(ip);
    setTimeout(() => setCopiedIp(null), 2000);
    if (showToast) showToast('IP Copiée', `L'adresse IP ${ip} a été copiée dans le presse-papier.`, 'info');
  };

  const handleDisconnectUser = async (session: LiveSessionData) => {
    if (!confirm(`Voulez-vous vraiment forcer la déconnexion de l'appareil ${session.deviceModel} (${session.ip}) ?`)) {
      return;
    }
    try {
      const res = await fetch('/api/analytics/live-users/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: session.deviceId, sessionId: session.sessionId })
      });
      const data = await res.json();
      if (data.success) {
        setSessions(prev => prev.filter(s => s.sessionId !== session.sessionId && s.deviceId !== session.deviceId));
        if (showToast) showToast('Session Terminée', `L'appareil ${session.deviceModel} a été déconnecté.`, 'success');
      }
    } catch (e: any) {
      if (showToast) showToast('Erreur', e.message, 'error');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyMessage.trim()) return;
    setIsSendingNotice(true);
    try {
      const res = await fetch('/api/analytics/live-users/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: targetSessionForNotify?.deviceId,
          title: notifyTitle,
          message: notifyMessage
        })
      });
      const data = await res.json();
      if (data.success) {
        if (showToast) {
          showToast(
            'Notification Envoyée',
            targetSessionForNotify
              ? `Message transmis à ${targetSessionForNotify.deviceModel} (${targetSessionForNotify.ip})`
              : 'Notification broadcastée à tous les utilisateurs connectés en direct.',
            'success'
          );
        }
        setIsNotifyModalOpen(false);
      }
    } catch (e: any) {
      if (showToast) showToast('Erreur', e.message, 'error');
    } finally {
      setIsSendingNotice(false);
    }
  };

  // Metrics calculation
  const totalCount = sessions.length;
  const streamingCount = sessions.filter(s => s.currentActivity === 'streaming').length;
  const browsingCount = totalCount - streamingCount;
  const avgPing = totalCount > 0 ? Math.round(sessions.reduce((acc, s) => acc + s.pingMs, 0) / totalCount) : 0;
  const estimatedBandwidthMbps = (streamingCount * 4.8 + browsingCount * 0.4).toFixed(1);

  // Country aggregations
  const countryCounts = useMemo(() => {
    const map: Record<string, { code: string; name: string; flag: string; count: number }> = {};
    for (const s of sessions) {
      if (!map[s.countryCode]) {
        map[s.countryCode] = { code: s.countryCode, name: s.country, flag: s.flagEmoji, count: 0 };
      }
      map[s.countryCode].count += 1;
    }
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [sessions]);

  // Device aggregations
  const deviceCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of sessions) {
      map[s.deviceBrand] = (map[s.deviceBrand] || 0) + 1;
    }
    return map;
  }, [sessions]);

  // Filtered sessions
  const filteredSessions = useMemo(() => {
    return sessions.filter(s => {
      // Activity filter
      if (selectedActivity === 'streaming' && s.currentActivity !== 'streaming') return false;
      if (selectedActivity === 'browsing' && s.currentActivity === 'streaming') return false;

      // Country filter
      if (selectedCountry !== 'all' && s.countryCode !== selectedCountry) return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = s.playingMedia?.title.toLowerCase().includes(q);
        const matchIp = s.ip.includes(q);
        const matchCity = s.city.toLowerCase().includes(q);
        const matchCountry = s.country.toLowerCase().includes(q);
        const matchDevice = s.deviceModel.toLowerCase().includes(q) || s.os.toLowerCase().includes(q);
        const matchIsp = s.isp.toLowerCase().includes(q);
        return matchTitle || matchIp || matchCity || matchCountry || matchDevice || matchIsp;
      }

      return true;
    });
  }, [sessions, selectedActivity, selectedCountry, searchQuery]);

  const getDeviceIcon = (brand: string, model: string) => {
    if (brand === 'Android TV' || model.toLowerCase().includes('tv') || model.toLowerCase().includes('fire')) {
      return <Tv className="w-4 h-4 text-amber-400" />;
    }
    if (model.toLowerCase().includes('ipad') || model.toLowerCase().includes('tab')) {
      return <Layers className="w-4 h-4 text-purple-400" />;
    }
    return <Smartphone className="w-4 h-4 text-emerald-400" />;
  };

  const formatSessionDuration = (connectedAt: string) => {
    try {
      const diffMs = Date.now() - new Date(connectedAt).getTime();
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return 'À l\'instant';
      if (mins < 60) return `${mins} min`;
      const hours = Math.floor(mins / 60);
      const remMins = mins % 60;
      return `${hours}h ${remMins}m`;
    } catch {
      return 'Actif';
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn text-zinc-100">
      {/* Top Banner & Action Header */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-indigo-950/30 border border-emerald-900/40 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="relative p-2.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 shadow-lg shadow-emerald-600/20">
              <Radio className="w-6 h-6 animate-pulse text-emerald-400" />
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bebas text-2xl sm:text-3xl tracking-wider text-white">
                  UTILISATEURS CONNECTÉS EN TEMPS RÉEL (APPLICATION MOBILE)
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 animate-pulse">
                  ● LIVE TELEMETRY
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Surveillance en direct des sessions mobiles actives, géolocalisation par IP, modèles d'appareils, flux vidéo en cours de visionnage et ping réseau.
              </p>
            </div>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 border border-zinc-800 text-xs text-zinc-300">
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            <span>Rafraîchissement :</span>
            <select
              value={autoRefreshInterval}
              onChange={e => setAutoRefreshInterval(Number(e.target.value))}
              className="bg-zinc-800 text-emerald-400 font-semibold rounded px-1.5 py-0.5 text-xs outline-none border border-zinc-700 cursor-pointer"
            >
              <option value={3}>3 sec (Ultra Live)</option>
              <option value={5}>5 sec (Normal)</option>
              <option value={10}>10 sec (Éco)</option>
              <option value={0}>Désactivé</option>
            </select>
          </div>

          <button
            onClick={() => {
              setTargetSessionForNotify(null);
              setNotifyTitle('Annonce Officielle Koda');
              setIsNotifyModalOpen(true);
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold text-xs transition-all shadow-lg shadow-indigo-600/20 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Alerter Tous les Connectés</span>
          </button>

          <button
            onClick={() => fetchLiveUsers(true)}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700 text-xs font-semibold transition-all shadow cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Actualisation...' : 'Actualiser'}</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Live Active Users */}
        <div className="p-4 rounded-2xl bg-[#11131c] border border-zinc-800 shadow-lg relative overflow-hidden group hover:border-emerald-500/50 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-medium">Connectés en Direct</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Smartphone className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-bebas text-3xl tracking-wider text-white">
              {totalCount}
            </span>
            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              Actifs maintenant
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-zinc-800/60 flex items-center justify-between text-[11px] text-zinc-400">
            <span className="text-emerald-300 font-semibold">{streamingCount} en visionnage vidéo</span>
            <span className="text-zinc-500">{browsingCount} navigation</span>
          </div>
        </div>

        {/* Card 2: Bandwidth & Video Streams */}
        <div className="p-4 rounded-2xl bg-[#11131c] border border-zinc-800 shadow-lg relative overflow-hidden group hover:border-indigo-500/50 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-medium">Débit Streaming Estimé</span>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-bebas text-3xl tracking-wider text-indigo-300">
              {estimatedBandwidthMbps} <span className="text-sm font-sans text-zinc-400">Mbps</span>
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-zinc-800/60 flex items-center justify-between text-[11px] text-zinc-400">
            <span>Flux Haute Définition</span>
            <span className="text-indigo-400 font-medium">{streamingCount} lectures simultanées</span>
          </div>
        </div>

        {/* Card 3: Network Latency */}
        <div className="p-4 rounded-2xl bg-[#11131c] border border-zinc-800 shadow-lg relative overflow-hidden group hover:border-teal-500/50 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-medium">Latence Moyenne (Ping)</span>
            <div className="p-2 rounded-lg bg-teal-500/10 text-teal-400">
              <Wifi className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-bebas text-3xl tracking-wider text-teal-300">
              {avgPing} <span className="text-sm font-sans text-zinc-400">ms</span>
            </span>
            <span className="text-[11px] text-teal-400 font-semibold">Excellente fluidité</span>
          </div>
          <div className="mt-2 pt-2 border-t border-zinc-800/60 flex items-center justify-between text-[11px] text-zinc-400">
            <span>Réseau Mobile</span>
            <span className="text-zinc-300">5G / Wi-Fi 6 Prioritaire</span>
          </div>
        </div>

        {/* Card 4: Global Distribution */}
        <div className="p-4 rounded-2xl bg-[#11131c] border border-zinc-800 shadow-lg relative overflow-hidden group hover:border-amber-500/50 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-medium">Territoires Connectés</span>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
              <Globe className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-bebas text-3xl tracking-wider text-amber-300">
              {countryCounts.length} <span className="text-sm font-sans text-zinc-400">Pays</span>
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-zinc-800/60 flex items-center gap-1.5 text-sm overflow-x-auto">
            {countryCounts.slice(0, 5).map(c => (
              <span key={c.code} title={`${c.name} (${c.count})`} className="cursor-help">
                {c.flag}
              </span>
            ))}
            {countryCounts.length > 5 && (
              <span className="text-[10px] text-zinc-400 font-bold">+{countryCounts.length - 5}</span>
            )}
          </div>
        </div>
      </div>

      {/* Country Distribution Pills */}
      <div className="p-4 rounded-2xl bg-[#11131c] border border-zinc-800 flex items-center gap-2 overflow-x-auto">
        <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider shrink-0 flex items-center gap-1.5 mr-2">
          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
          Répartition Géographique :
        </span>
        <button
          onClick={() => setSelectedCountry('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
            selectedCountry === 'all'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
              : 'bg-zinc-800/80 text-zinc-400 hover:text-white'
          }`}
        >
          Tous ({totalCount})
        </button>
        {countryCounts.map(c => (
          <button
            key={c.code}
            onClick={() => setSelectedCountry(c.code === selectedCountry ? 'all' : c.code)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 flex items-center gap-1.5 transition-all ${
              selectedCountry === c.code
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'bg-zinc-800/80 text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <span>{c.flag}</span>
            <span>{c.name}</span>
            <span className="px-1.5 py-0.2 rounded-full bg-black/30 text-[10px] font-bold">
              {c.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search & Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#11131c] p-3.5 rounded-2xl border border-zinc-800">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Filtrer par IP, Ville, Appareil, Titre film..."
            className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs">
            <button
              onClick={() => setSelectedActivity('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                selectedActivity === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Tous ({totalCount})
            </button>
            <button
              onClick={() => setSelectedActivity('streaming')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-all ${
                selectedActivity === 'streaming'
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Play className="w-3 h-3 text-emerald-300" />
              <span>En Streaming ({streamingCount})</span>
            </button>
            <button
              onClick={() => setSelectedActivity('browsing')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                selectedActivity === 'browsing'
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Navigation ({browsingCount})
            </button>
          </div>
        </div>
      </div>

      {/* Live Sessions Table */}
      <div className="bg-[#11131c] border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bebas text-lg tracking-wider text-white">
              SESSIONS MOBILES ACTIVES EN LIGNE ({filteredSessions.length})
            </h3>
          </div>
          <span className="text-[11px] text-zinc-400">
            Délai de déconnexion automatique : 5 minutes d'inactivité
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800/80 bg-black/40 text-[11px] uppercase tracking-wider text-zinc-400 font-bold">
                <th className="py-3 px-4">Appareil & OS</th>
                <th className="py-3 px-4">Adresse IP & FAI</th>
                <th className="py-3 px-4">Localisation</th>
                <th className="py-3 px-4">Activité / Flux Vidéo</th>
                <th className="py-3 px-4">Réseau & Ping</th>
                <th className="py-3 px-4">Durée</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50 text-xs">
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <div className="max-w-md mx-auto space-y-3">
                      <div className="relative inline-flex items-center justify-center p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-500/10">
                        <Radio className="w-8 h-8 animate-pulse text-emerald-400" />
                        <span className="absolute -top-1 -right-1 flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                        </span>
                      </div>
                      <div>
                        <h4 className="font-bebas text-xl tracking-wider text-white">
                          ÉCOUTEUR TEMPS RÉEL ACTIF • 0 APPAREIL PHYSIQUE CONNECTÉ
                        </h4>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          Le serveur est en écoute permanente sur <code className="bg-black/60 px-1.5 py-0.5 rounded text-emerald-400 font-mono text-[11px]">/api/analytics/ping</code> et sur la base Firestore <code className="bg-black/60 px-1.5 py-0.5 rounded text-indigo-300 font-mono text-[11px]">active_sessions</code>.
                        </p>
                        <p className="text-xs text-zinc-500 mt-1">
                          Dès que vous lancez l'application sur votre smartphone ou TV, votre appareil apparaîtra instantanément ci-dessus avec son modèle exact, son IP réelle et son flux vidéo.
                        </p>
                      </div>

                      <div className="pt-2 flex items-center justify-center gap-2">
                        <button
                          onClick={async () => {
                            try {
                              await fetch('/api/analytics/ping', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  deviceId: 'test_device_' + Math.random().toString(36).slice(2, 7),
                                  deviceModel: 'Test Mobile Connecté',
                                  screen: 'Accueil Test',
                                  platform: 'android'
                                })
                              });
                              fetchLiveUsers(false);
                            } catch (e) {
                              // ignore
                            }
                          }}
                          className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-xs font-semibold transition-all cursor-pointer shadow"
                        >
                          Simuler un Ping Test
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredSessions.map((session) => {
                  const isStreaming = session.currentActivity === 'streaming' && session.playingMedia;
                  return (
                    <tr
                      key={session.sessionId}
                      className="hover:bg-zinc-800/30 transition-colors group"
                    >
                      {/* Appareil & OS */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-xl bg-zinc-800 border border-zinc-700/60 shrink-0">
                            {getDeviceIcon(session.deviceBrand, session.deviceModel)}
                          </div>
                          <div>
                            <div className="font-bold text-white flex items-center gap-1.5">
                              <span>{session.deviceModel}</span>
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-zinc-800 text-zinc-300 border border-zinc-700">
                                v{session.appVersion}
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              {session.os}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* IP & ISP */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-emerald-400 bg-emerald-950/40 border border-emerald-800/40 px-2 py-0.5 rounded">
                            {session.ip}
                          </span>
                          <button
                            onClick={() => handleCopyIp(session.ip)}
                            title="Copier l'adresse IP"
                            className="p-1 rounded hover:bg-zinc-700/60 text-zinc-400 hover:text-white transition-colors"
                          >
                            {copiedIp === session.ip ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                        <div className="text-[10px] text-zinc-500 mt-0.5 truncate max-w-[150px]" title={session.isp}>
                          {session.isp}
                        </div>
                      </td>

                      {/* Location */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 font-medium text-zinc-200">
                          <span className="text-base">{session.flagEmoji}</span>
                          <span>{session.city}</span>
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {session.region}, {session.country}
                        </div>
                      </td>

                      {/* Activity / Video */}
                      <td className="py-3.5 px-4">
                        {isStreaming ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                              <span className="font-bold text-emerald-300 flex items-center gap-1">
                                <Play className="w-3 h-3 text-emerald-400" />
                                {session.playingMedia?.title}
                                {session.playingMedia?.type === 'adult' && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[9px] font-black text-white">18+</span>
                                )}
                                {session.playingMedia?.seasonNumber && (
                                  <span className="text-[10px] text-zinc-400 font-normal">
                                    (S{session.playingMedia.seasonNumber}:E{session.playingMedia.episodeNumber})
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-zinc-400">
                              <span className="px-1.5 py-0.2 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-800/40 font-semibold">
                                {session.playingMedia?.serverHost}
                              </span>
                              <span>{session.playingMedia?.quality}</span>
                              <span>• {session.playingMedia?.playbackTime}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-zinc-400">
                            <span className="w-2 h-2 rounded-full bg-indigo-400" />
                            <span>{session.currentScreen}</span>
                          </div>
                        )}
                      </td>

                      {/* Network & Ping */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-800 text-zinc-200 border border-zinc-700">
                            {session.networkType}
                          </span>
                          <span
                            className={`font-semibold ${
                              session.pingMs < 25
                                ? 'text-emerald-400'
                                : session.pingMs < 50
                                ? 'text-amber-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {session.pingMs} ms
                          </span>
                        </div>
                        <div className="text-[10px] text-emerald-500 font-medium mt-0.5 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          En direct
                        </div>
                      </td>

                      {/* Duration */}
                      <td className="py-3.5 px-4 text-zinc-400 font-mono text-[11px]">
                        {formatSessionDuration(session.connectedAt)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setTargetSessionForNotify(session);
                              setNotifyTitle(`Message direct pour ${session.deviceModel}`);
                              setIsNotifyModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 hover:text-white border border-indigo-500/30 transition-all cursor-pointer"
                            title="Envoyer une notification push instantanée à cet utilisateur"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDisconnectUser(session)}
                            className="p-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 hover:text-white border border-rose-500/30 transition-all cursor-pointer"
                            title="Forcer la déconnexion de cet appareil"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Instant Notification Dispatch Modal */}
      {isNotifyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#11131c] border border-zinc-700 rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-scaleUp text-white">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bebas text-xl tracking-wider text-white">
                    {targetSessionForNotify
                      ? `NOTIFICATION DIRECTE (${targetSessionForNotify.deviceModel})`
                      : 'NOTIFICATION GÉNÉRALE (TOUS LES UTILISATEURS EN LIGNE)'}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Transmettre un toast ou une alerte plein-écran en temps réel sur l'application mobile.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsNotifyModalOpen(false)}
                className="text-zinc-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSendNotification} className="space-y-4 mt-4">
              {targetSessionForNotify && (
                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span>{targetSessionForNotify.flagEmoji}</span>
                    <span className="font-bold text-white">{targetSessionForNotify.deviceModel}</span>
                    <span className="text-zinc-500">({targetSessionForNotify.city})</span>
                  </div>
                  <span className="font-mono text-emerald-400">{targetSessionForNotify.ip}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Titre de l'Alerte / Notification
                </label>
                <input
                  type="text"
                  value={notifyTitle}
                  onChange={e => setNotifyTitle(e.target.value)}
                  placeholder="Ex: Nouveaux serveurs 4K ajoutés !"
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Message Instantané
                </label>
                <textarea
                  value={notifyMessage}
                  onChange={e => setNotifyMessage(e.target.value)}
                  rows={3}
                  placeholder="Écrivez votre message à afficher sur l'écran des utilisateurs..."
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsNotifyModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-semibold hover:bg-zinc-700 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSendingNotice}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingNotice ? 'Transmission...' : 'Envoyer en Direct'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
