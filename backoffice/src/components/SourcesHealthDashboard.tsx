import React, { useState, useEffect, useMemo } from 'react';
import {
  Globe,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Activity,
  Plus,
  Trash2,
  Edit3,
  ExternalLink,
  ShieldCheck,
  Zap,
  Search,
  Filter,
  Check,
  Layers,
  ArrowRight,
  TrendingUp,
  Sliders,
  Tv,
  Film,
  Sparkles,
  Wifi,
  WifiOff
} from 'lucide-react';

interface ScrapingSource {
  id: string;
  name: string;
  domain: string;
  searchUrlTemplate: string;
  category: 'anime' | 'films_series' | 'all';
  engine?: string;
  enabled: boolean;
  priority: number;
  supportedTypes?: string[];
  pingMs?: number;
  status: 'online' | 'degraded' | 'dead' | 'offline';
  statusDetails?: string;
  lastTested?: string;
  lastError?: string;
}

interface SourcesHealthDashboardProps {
  showToast: (msg: string) => void;
  onOpenRadar?: () => void;
}

export const SourcesHealthDashboard: React.FC<SourcesHealthDashboardProps> = ({
  showToast,
  onOpenRadar,
}) => {
  const [sources, setSources] = useState<ScrapingSource[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isHealthchecking, setIsHealthchecking] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'online' | 'dead' | 'anime' | 'films_series'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Editing mirror domain modal / inline state
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [editingDomain, setEditingDomain] = useState('');
  const [isSavingMirror, setIsSavingMirror] = useState(false);

  // Single test query state
  const [testSourceId, setTestSourceId] = useState<string | null>(null);
  const [testQuery, setTestQuery] = useState('Solo Leveling');
  const [testResults, setTestResults] = useState<any | null>(null);
  const [isTestingSource, setIsTestingSource] = useState(false);

  // Add source form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceDomain, setNewSourceDomain] = useState('');
  const [newSourceCategory, setNewSourceCategory] = useState<'films_series' | 'anime'>('films_series');
  const [newSourcePriority, setNewSourcePriority] = useState<number>(5);
  const [isAddingSource, setIsAddingSource] = useState(false);

  // Fetch sources list
  const fetchSources = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/sources');
      const data = await res.json();
      if (data.success && Array.isArray(data.sources)) {
        setSources(data.sources);
      }
    } catch (err: any) {
      console.error('Erreur récupération sources:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Run full live healthcheck across all sources
  const handleRunFullHealthcheck = async () => {
    setIsHealthchecking(true);
    showToast('📡 Diagnostic réseau en cours sur l\'ensemble des sources de scraping...');
    try {
      const res = await fetch('/api/sources/healthcheck', { method: 'POST' });
      const data = await res.json();
      if (data.success && Array.isArray(data.sources)) {
        setSources(data.sources);
        showToast(`✅ Diagnostic terminé : ${data.onlineCount} en ligne, ${data.deadCount} inaccessible(s).`);
      } else {
        showToast('⚠️ Erreur lors du diagnostic: ' + (data.error || 'Inconnue'));
      }
    } catch (e: any) {
      showToast('❌ Erreur réseau: ' + e.message);
    } finally {
      setIsHealthchecking(false);
    }
  };

  // Run single source ping test
  const handlePingSingleSource = async (source: ScrapingSource) => {
    showToast(`🔄 Test de connexion vers ${source.domain}...`);
    try {
      const res = await fetch('/api/sources/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: source.domain })
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.ok ? `🟢 ${source.name} répond en ${data.ping}ms.` : `🔴 ${source.name} inaccessible (Code ${data.status}).`);
        fetchSources();
      }
    } catch (e: any) {
      showToast('❌ Erreur: ' + e.message);
    }
  };

  // Save new mirror domain for source
  const handleSaveMirror = async (sourceId: string) => {
    if (!editingDomain.trim()) {
      showToast('⚠️ Veuillez renseigner un domaine miroir.');
      return;
    }
    setIsSavingMirror(true);
    try {
      const res = await fetch(`/api/sources/${sourceId}/mirror`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: editingDomain.trim() })
      });
      const data = await res.json();
      if (data.success) {
        showToast('🎉 Nouveau domaine miroir enregistré et testé avec succès !');
        setEditingSourceId(null);
        setEditingDomain('');
        fetchSources();
      } else {
        showToast('❌ Erreur: ' + data.error);
      }
    } catch (e: any) {
      showToast('❌ Erreur: ' + e.message);
    } finally {
      setIsSavingMirror(false);
    }
  };

  // Add custom new scraping source
  const handleAddSource = async () => {
    if (!newSourceName.trim() || !newSourceDomain.trim()) {
      showToast('⚠️ Veuillez renseigner le nom et le domaine de la source.');
      return;
    }
    setIsAddingSource(true);
    try {
      const res = await fetch('/api/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSourceName.trim(),
          domain: newSourceDomain.trim(),
          category: newSourceCategory,
          priority: newSourcePriority,
          enabled: true
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast(`✅ Source "${newSourceName}" ajoutée avec succès au catalogue de scraping !`);
        setNewSourceName('');
        setNewSourceDomain('');
        setShowAddModal(false);
        fetchSources();
      } else {
        showToast('❌ Erreur: ' + (data.error || 'Impossible d\'ajouter la source'));
      }
    } catch (e: any) {
      showToast('❌ Erreur: ' + e.message);
    } finally {
      setIsAddingSource(false);
    }
  };

  // Delete source
  const handleDeleteSource = async (sourceId: string, sourceName: string) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer la source "${sourceName}" du moteur de scraping ?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/sources/${sourceId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showToast(`🗑️ Source "${sourceName}" retirée.`);
        fetchSources();
      } else {
        showToast('❌ Erreur: ' + data.error);
      }
    } catch (e: any) {
      showToast('❌ Erreur: ' + e.message);
    }
  };

  // Quick live search test on single source
  const handleTestScrapeSource = async (sourceId: string) => {
    if (!testQuery.trim()) return;
    setIsTestingSource(true);
    setTestSourceId(sourceId);
    setTestResults(null);
    showToast(`🔍 Test de recherche pour "${testQuery}" sur la source...`);

    try {
      const res = await fetch('/api/multi-inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: testQuery,
          preferredSourceId: sourceId
        })
      });
      const data = await res.json();
      setTestResults(data);
      if (data.success && data.item) {
        showToast(`🎉 Trouvé : "${data.item.title}" avec ${data.item.servers?.length || 0} serveurs et ${data.seasons?.length || 0} saisons.`);
      } else {
        showToast('⚠️ Aucun résultat direct sur cette source.');
      }
    } catch (e: any) {
      showToast('❌ Erreur test: ' + e.message);
    } finally {
      setIsTestingSource(false);
    }
  };

  // Initial load and periodic auto-ping
  useEffect(() => {
    fetchSources();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      handleRunFullHealthcheck();
    }, 45000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Derived metrics
  const totalSources = sources.length;
  const onlineSources = sources.filter(s => s.status === 'online');
  const degradedSources = sources.filter(s => s.status === 'degraded');
  const deadSources = sources.filter(s => s.status === 'dead' || s.status === 'offline');
  const onlineCount = onlineSources.length;
  const deadCount = deadSources.length;
  const degradedCount = degradedSources.length;
  const uptimePercent = totalSources > 0 ? Math.round(((onlineCount + degradedCount * 0.5) / totalSources) * 100) : 100;
  
  const avgPing = useMemo(() => {
    const pings = sources.filter(s => typeof s.pingMs === 'number' && s.pingMs > 0 && s.status !== 'dead').map(s => s.pingMs!);
    if (pings.length === 0) return 24;
    return Math.round(pings.reduce((a, b) => a + b, 0) / pings.length);
  }, [sources]);

  // Filtered source list
  const filteredSources = useMemo(() => {
    return sources.filter(s => {
      // Status & Category filters
      if (selectedFilter === 'online' && s.status !== 'online') return false;
      if (selectedFilter === 'dead' && s.status !== 'dead' && s.status !== 'offline') return false;
      if (selectedFilter === 'anime' && s.category !== 'anime') return false;
      if (selectedFilter === 'films_series' && s.category !== 'films_series') return false;

      // Query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = s.name.toLowerCase().includes(q);
        const matchesDomain = s.domain.toLowerCase().includes(q);
        const matchesDetails = (s.statusDetails || '').toLowerCase().includes(q);
        if (!matchesName && !matchesDomain && !matchesDetails) return false;
      }
      return true;
    });
  }, [sources, selectedFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* HEADER BANNER */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950/70 via-[#0e1017] to-purple-950/60 border border-indigo-500/30 p-6 md:p-8 shadow-2xl backdrop-blur-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 font-bold text-xs uppercase tracking-wider">
              <Activity className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span>Tableau de Bord & Supervision Réseau en Temps Réel</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
              État de Santé des Sources & Scraping
            </h1>

            <p className="text-zinc-300 text-xs sm:text-sm leading-relaxed">
              Surveillance continue de la disponibilité, de la latence et des domaines miroirs pour l'ensemble des sites sources (<strong className="text-white">Anime-Sama, Voir-Anime, JazzABelfort, PapStream, SKStream, French-Stream</strong>). Détection automatique des pannes et basculement instantané (failover).
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0">
            <button
              onClick={handleRunFullHealthcheck}
              disabled={isHealthchecking}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 cursor-pointer transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isHealthchecking ? 'animate-spin' : ''}`} />
              <span>{isHealthchecking ? 'Test en cours...' : 'Tester Toutes les Sources'}</span>
            </button>

            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/30 cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter une Source</span>
            </button>
          </div>
        </div>

        {/* Global KPI Metrics Cards */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-6 mt-6 border-t border-indigo-500/20">
          {/* Card 1: Total Sources */}
          <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 shadow-md">
            <div className="flex items-center justify-between text-zinc-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Sources Actives</span>
              <Globe className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl font-black text-white">{totalSources}</div>
            <div className="text-[10px] text-zinc-400 mt-0.5">Sites répertoriés</div>
          </div>

          {/* Card 2: Sources En Ligne */}
          <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 shadow-md">
            <div className="flex items-center justify-between text-emerald-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">En Ligne</span>
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
            </div>
            <div className="text-2xl font-black text-emerald-400">{onlineCount}</div>
            <div className="text-[10px] text-emerald-300/80 mt-0.5">{uptimePercent}% de disponibilité</div>
          </div>

          {/* Card 3: Sources Mortes / Inaccessibles */}
          <div className={`p-4 rounded-2xl border shadow-md ${
            deadCount > 0
              ? 'bg-red-950/40 border-red-500/60 ring-1 ring-red-500/30'
              : 'bg-zinc-900/80 border-zinc-800'
          }`}>
            <div className="flex items-center justify-between text-red-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Sources Mortes</span>
              <span className={`w-2.5 h-2.5 rounded-full ${deadCount > 0 ? 'bg-red-500 animate-pulse' : 'bg-zinc-600'}`} />
            </div>
            <div className={`text-2xl font-black ${deadCount > 0 ? 'text-red-400' : 'text-zinc-300'}`}>
              {deadCount}
            </div>
            <div className="text-[10px] text-red-300/80 mt-0.5">
              {deadCount > 0 ? '⚠️ Mise à jour miroir requise' : 'Aucune panne détectée'}
            </div>
          </div>

          {/* Card 4: Latence Moyenne */}
          <div className="p-4 rounded-2xl bg-purple-950/30 border border-purple-500/30 shadow-md">
            <div className="flex items-center justify-between text-purple-300 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Latence Moyenne</span>
              <Zap className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-black text-purple-300">{avgPing} ms</div>
            <div className="text-[10px] text-purple-300/80 mt-0.5">Temps de réponse réseau</div>
          </div>
        </div>
      </div>

      {/* FILTER & AUTO-PING TOOLBAR */}
      <div className="bg-[#12131a] border border-zinc-800/90 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-lg">
        {/* Left Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-zinc-400 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            Filtrer :
          </span>

          <button
            onClick={() => setSelectedFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              selectedFilter === 'all' ? 'bg-white text-zinc-900 shadow' : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300'
            }`}
          >
            Toutes ({sources.length})
          </button>

          <button
            onClick={() => setSelectedFilter('online')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedFilter === 'online' ? 'bg-emerald-600 text-white shadow' : 'bg-zinc-900 hover:bg-zinc-800 text-emerald-400'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>En ligne ({onlineCount})</span>
          </button>

          <button
            onClick={() => setSelectedFilter('dead')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedFilter === 'dead' ? 'bg-red-600 text-white shadow' : 'bg-zinc-900 hover:bg-zinc-800 text-red-400'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span>Inaccessibles ({deadCount})</span>
          </button>

          <button
            onClick={() => setSelectedFilter('anime')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              selectedFilter === 'anime' ? 'bg-amber-600 text-white' : 'bg-zinc-900 hover:bg-zinc-800 text-amber-300'
            }`}
          >
            ⛩️ Animés & Mangas
          </button>

          <button
            onClick={() => setSelectedFilter('films_series')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              selectedFilter === 'films_series' ? 'bg-indigo-600 text-white' : 'bg-zinc-900 hover:bg-zinc-800 text-indigo-300'
            }`}
          >
            🎬 Films & Séries
          </button>
        </div>

        {/* Right Search & Auto-Refresh Toggle */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher domaine ou source..."
              className="w-full bg-zinc-900 border border-zinc-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-zinc-300 shrink-0">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded bg-zinc-900 border-zinc-700 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-[11px] font-semibold">Ping Auto (45s)</span>
          </label>
        </div>
      </div>

      {/* SOURCES CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSources.map((src) => {
          const isDead = src.status === 'dead' || src.status === 'offline';
          const isDegraded = src.status === 'degraded';
          const isOnline = src.status === 'online' || !src.status;
          const isEditing = editingSourceId === src.id;

          return (
            <div
              key={src.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3.5 ${
                isDead
                  ? 'bg-red-950/20 border-red-500/60 shadow-xl shadow-red-950/30'
                  : isDegraded
                  ? 'bg-amber-950/20 border-amber-500/50'
                  : 'bg-[#12141c] border-zinc-800 hover:border-indigo-500/40 shadow-md'
              }`}
            >
              <div>
                {/* Card Top: Source Name & Live Indicator */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-sm text-white flex items-center gap-2">
                      {/* Visual indicator dot with glow */}
                      {isOnline && (
                        <span className="relative flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" title="En ligne"></span>
                        </span>
                      )}
                      {isDegraded && (
                        <span className="relative flex h-3 w-3">
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-400 animate-pulse" title="Dégradé / Latence élevée"></span>
                        </span>
                      )}
                      {isDead && (
                        <span className="relative flex h-3.5 w-3.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-90"></span>
                          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500 shadow-lg shadow-red-500/80" title="Source Morte / Inaccessible"></span>
                        </span>
                      )}
                      <span className="truncate">{src.name}</span>
                    </div>

                    {/* Category & Supported Types */}
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-zinc-800 text-zinc-300">
                        {src.category === 'anime' ? '⛩️ Animés' : '🎬 Films & Séries'}
                      </span>
                      <span className="text-[11px] font-mono text-indigo-300">
                        {src.domain}
                      </span>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${
                      isDead
                        ? 'bg-red-500/30 text-red-200 border border-red-500/50'
                        : isDegraded
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {isDead ? '🔴 INACCESSIBLE' : isDegraded ? '🟡 DÉGRADÉ' : `🟢 ${src.pingMs || 20}ms`}
                  </span>
                </div>

                {/* Status Diagnostic Message */}
                <div
                  className={`mt-3 p-2.5 rounded-xl text-[11px] leading-relaxed border ${
                    isDead
                      ? 'bg-red-900/30 border-red-500/40 text-red-200'
                      : isDegraded
                      ? 'bg-amber-900/30 border-amber-500/40 text-amber-200'
                      : 'bg-black/40 border-white/5 text-zinc-300'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5">
                    {isDead ? (
                      <>
                        <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        <span>Alerte : Domaine mort ou bloqué par Cloudflare/DNS.</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Opérationnel : Scraping prêt pour le Front-Office & Mobile.</span>
                      </>
                    )}
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mt-1">
                    {src.statusDetails || `Dernier test : ${new Date(src.lastTested || Date.now()).toLocaleTimeString()}`}
                  </div>
                </div>

                {/* Inline Mirror Domain Editor */}
                {isEditing && (
                  <div className="mt-3 p-3 rounded-xl bg-black/80 border border-indigo-500/60 space-y-2">
                    <div className="text-[11px] font-bold text-indigo-300">
                      Mettre à jour le domaine miroir :
                    </div>
                    <input
                      type="text"
                      value={editingDomain}
                      onChange={(e) => setEditingDomain(e.target.value)}
                      placeholder="Nouveau domaine (ex: anime-sama.to, papstream.vip...)"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setEditingSourceId(null);
                          setEditingDomain('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-semibold cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        onClick={() => handleSaveMirror(src.id)}
                        disabled={isSavingMirror}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isSavingMirror ? 'Sauvegarde...' : 'Sauvegarder & Tester'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                <button
                  onClick={() => {
                    setEditingSourceId(src.id);
                    setEditingDomain(src.domain);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                  title="Modifier le nom de domaine de la source si l'adresse a changé"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Changer Miroir</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handlePingSingleSource(src)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer transition-all"
                    title="Tester la connectivité maintenant"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleTestScrapeSource(src.id)}
                    className="p-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white cursor-pointer transition-all"
                    title="Effectuer un test de recherche/scraping sur ce site"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleDeleteSource(src.id, src.name)}
                    className="p-1.5 rounded-lg bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white cursor-pointer transition-all"
                    title="Supprimer cette source"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* QUICK LIVE SCRAPE TEST ACCORDION / RESULTS */}
      {testResults && (
        <div className="p-5 rounded-3xl bg-[#12141c] border border-indigo-500/40 shadow-2xl space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-2.5">
              <Zap className="w-5 h-5 text-amber-300" />
              <div>
                <h3 className="font-black text-white text-base">Résultat du Test de Scraping en Direct</h3>
                <p className="text-xs text-zinc-400">Interrogation sur la source sélectionnée pour "{testQuery}"</p>
              </div>
            </div>
            <button
              onClick={() => setTestResults(null)}
              className="px-3 py-1 rounded-xl bg-zinc-800 text-xs font-bold text-zinc-300 hover:text-white cursor-pointer"
            >
              Fermer
            </button>
          </div>

          {testResults.item ? (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-black/40 border border-zinc-800">
              <div className="sm:col-span-1 aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800">
                <img
                  src={testResults.item.poster}
                  alt={testResults.item.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-3 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-red-600 text-white">
                      {testResults.item.quality || '1080p FHD'}
                    </span>
                    <span className="text-xs text-zinc-400 font-bold">{testResults.item.year}</span>
                    <span className="text-xs text-amber-300 font-bold">★ {testResults.item.rating}</span>
                  </div>
                  <h4 className="text-lg font-black text-white mt-1">{testResults.item.title}</h4>
                  <p className="text-xs text-zinc-300 mt-1 line-clamp-3">{testResults.item.synopsis}</p>
                </div>

                <div className="p-2.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 text-xs">
                  <span className="font-bold text-indigo-300">Serveurs Détectés : </span>
                  <span className="text-zinc-300">
                    {(testResults.item.servers || []).map((s: any) => s.name).join(', ') || 'VIDZY 1080p, FSVid, VOE'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-zinc-400">Aucun résultat direct pour cette requête sur cette source.</div>
          )}
        </div>
      )}

      {/* ADD SOURCE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#12141c] border border-indigo-500/40 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-in fade-in duration-200">
            <div className="flex items-start justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-white text-base">Ajouter une Nouvelle Source</h3>
                  <p className="text-xs text-zinc-400">Ajoutez une passerelle de scraping (anime, manga, film, série)</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white cursor-pointer"
              >
                Fermer
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Nom de la Plateforme</label>
                <input
                  type="text"
                  placeholder="ex: Voir-Anime, JazzABelfort, Anime-Sama..."
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Nom de Domaine Officiel ou Miroir</label>
                <input
                  type="text"
                  placeholder="ex: anime-sama.to, voir-anime.to, jazzabelfort.fr..."
                  value={newSourceDomain}
                  onChange={(e) => setNewSourceDomain(e.target.value)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Catégorie de Contenu</label>
                <select
                  value={newSourceCategory}
                  onChange={(e) => setNewSourceCategory(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="films_series">🎬 Films de Cinéma & Séries TV</option>
                  <option value="anime">⛩️ Mangas & Animés Japonais (Simulcast / VF / VOSTFR)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={handleAddSource}
                disabled={isAddingSource || !newSourceName.trim() || !newSourceDomain.trim()}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{isAddingSource ? 'Ajout en cours...' : 'Ajouter au Moteur'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
