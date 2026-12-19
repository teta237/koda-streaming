import React, { useState, useMemo, useEffect } from 'react';
import {
  LayoutDashboard,
  Film,
  Tv,
  Globe,
  Sparkles,
  Plus,
  Trash2,
  Edit3,
  Server,
  Play,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Search,
  Star,
  Flame,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Download,
  Settings,
  X,
  Check,
  Radio,
  Layers,
  DollarSign,
  Megaphone,
  CheckSquare,
  Square,
  Sliders,
  Smartphone,
  Zap,
  Activity,
  Filter,
  SlidersHorizontal,
  Code,
  Users,
  TrendingUp
} from 'lucide-react';
import { MediaItem, ServerSource, AudioLanguage, VideoQuality, AdSettings, Episode, Season } from '../types/streaming';
import { safeJsonStringify } from '../utils/safeJson';
import { MassExportStudio } from './MassExportStudio';
import { FrenchMangaStudio } from './FrenchMangaStudio';
import { SourcesHealthDashboard } from './SourcesHealthDashboard';
import { LiveMobileUsersDashboard } from './LiveMobileUsersDashboard';
import { AdManagerStudio } from './AdManagerStudio';
import { MobileControlStudio } from './MobileControlStudio';
import { PushAndInAppStudio } from './PushAndInAppStudio';
import { UsersAndModerationStudio } from './UsersAndModerationStudio';
import { AnalyticsUsersStudio } from './AnalyticsUsersStudio';
import { AdultOverviewCard } from './AdultOverviewCard';
import { AdminAccountsStudio } from './AdminAccountsStudio';
import { MobilePlayerIntegrationStudio } from './MobilePlayerIntegrationStudio';
import { DramasShortsStudio } from './DramasShortsStudio';
import { AdultZoneStudio } from './AdultZoneStudio';

interface BackOfficeProps {
  catalog: MediaItem[];
  onUpdateCatalog: (newCatalog: MediaItem[]) => void;
  onSwitchToFrontOffice: () => void;
  onTestPlayer: (item: MediaItem) => void;
  showToast: (msg: string) => void;
}

export const BackOffice: React.FC<BackOfficeProps> = ({
  catalog,
  onUpdateCatalog,
  onSwitchToFrontOffice,
  onTestPlayer,
  showToast,
}) => {
  // 6 Core Main Hubs: 'overview' | 'catalog' | 'importer' | 'mobile-hub' | 'dramas-shorts' | 'adult-zone'
  const [activeTab, setActiveTab] = useState<'overview' | 'catalog' | 'importer' | 'mobile-hub' | 'dramas-shorts' | 'adult-zone'>('overview');

  // Sub-tabs for Importer Hub: 'french-manga' | 'french-stream' | 'export'
  const [importerSubTab, setImporterSubTab] = useState<'french-manga' | 'french-stream' | 'export'>('french-manga');

  // Sub-tabs for Mobile & Settings Hub: 'mobile-control' | 'push' | 'ads' | 'player' | 'system'
  const [settingsSubTab, setSettingsSubTab] = useState<'mobile-control' | 'push' | 'ads' | 'player' | 'users' | 'analytics' | 'accounts' | 'system'>('mobile-control');

  // Catalog Management Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'series' | 'anime'>('all');
  const [genreFilter, setGenreFilter] = useState<string>('all');

  // Modals & Selection state
  const [isAddManualOpen, setIsAddManualOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [editTab, setEditTab] = useState<'info' | 'media' | 'servers' | 'seasons'>('info');
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<MediaItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState<boolean>(false);
  const [bulkDeleteAck, setBulkDeleteAck] = useState<boolean>(false);
  const [isBulkDeletePending, setIsBulkDeletePending] = useState<boolean>(false);
  const [managingServersItem, setManagingServersItem] = useState<MediaItem | null>(null);

  // Form state for adding server directly inside Edit modal
  const [editNewServerName, setEditNewServerName] = useState('');
  const [editNewServerUrl, setEditNewServerUrl] = useState('');
  const [editNewServerLang, setEditNewServerLang] = useState<AudioLanguage>('VF');
  const [editNewServerHost, setEditNewServerHost] = useState('vidzy');
  const [selectedSeasonEditIdx, setSelectedSeasonEditIdx] = useState<number>(0);

  // New Server Form for Server Management Modal
  const [newServerName, setNewServerName] = useState('');
  const [newServerHost, setNewServerHost] = useState('vidzy');
  const [newServerLang, setNewServerLang] = useState<AudioLanguage>('VF');
  const [newServerUrl, setNewServerUrl] = useState('');

  // Manual Add Media Form State
  const [manualTitle, setManualTitle] = useState('');
  const [manualType, setManualType] = useState<'movie' | 'series'>('movie');
  const [manualCategory, setManualCategory] = useState<'movie' | 'series' | 'anime'>('movie');
  const [manualYear, setManualYear] = useState(2026);
  const [manualDuration, setManualDuration] = useState('1h 45min');
  const [manualSynopsis, setManualSynopsis] = useState('');
  const [manualGenres, setManualGenres] = useState('Action, Aventure');
  const [manualPoster, setManualPoster] = useState('https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&auto=format&fit=crop&q=80');
  const [manualBackdrop, setManualBackdrop] = useState('https://images.unsplash.com/photo-1518173946687-a4c8a383392e?w=1200&auto=format&fit=crop&q=80');
  const [manualServerName, setManualServerName] = useState('Lecteur VIDZY 1080p (VF)');
  const [manualServerUrl, setManualServerUrl] = useState('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4');
  const [manualAutoPublish, setManualAutoPublish] = useState(true);

  // Advertising & Monetization State
  const [adConfig, setAdConfig] = useState<AdSettings | null>(null);
  const [isSyncingBackend, setIsSyncingBackend] = useState(false);

  // Available unique genres for catalog filter
  const allAvailableGenres = useMemo(() => {
    const set = new Set<string>();
    catalog.forEach(item => {
      (item.genres || []).forEach(g => set.add(g));
    });
    return Array.from(set).sort();
  }, [catalog]);

  const handleForceSyncWithBackend = async () => {
    setIsSyncingBackend(true);
    try {
      const res = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: safeJsonStringify({ catalog })
      });
      const data = await res.json();

      if (data.success) {
        showToast(`✅ Synchronisation réussie ! ${catalog.length} vidéos enregistrées sur le serveur et synchronisées en direct sur Mobile & Front.`);
      } else {
        showToast('⚠️ Erreur de synchronisation : ' + (data.error || 'Inconnue'));
      }
    } catch (err: any) {
      showToast('⚠️ Erreur réseau : ' + err.message);
    } finally {
      setIsSyncingBackend(false);
    }
  };

  useEffect(() => {
    fetch(`/api/ad-config?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then(res => res.json())
      .then(d => {
        if (d.success && d.config) setAdConfig(d.config);
      })
      .catch(() => {});
  }, [settingsSubTab === 'ads']);

  // Filtered Catalog
  const filteredCatalog = useMemo(() => {
    return catalog.filter(item => {
      // Status
      if (statusFilter === 'published' && item.isPublished === false) return false;
      if (statusFilter === 'draft' && item.isPublished !== false) return false;

      // Type
      if (typeFilter === 'movie' && item.type !== 'movie') return false;
      if (typeFilter === 'series' && item.type !== 'series') return false;
      if (typeFilter === 'anime' && item.category !== 'anime' && !item.genres?.some(g => g.toLowerCase().includes('anime') || g.toLowerCase().includes('manga'))) return false;

      // Genre
      if (genreFilter !== 'all' && !item.genres?.includes(genreFilter)) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesOriginal = item.originalTitle?.toLowerCase().includes(q);
        const matchesGenre = item.genres.some(g => g.toLowerCase().includes(q));
        const matchesCast = item.cast.some(c => c.toLowerCase().includes(q));
        if (!matchesTitle && !matchesOriginal && !matchesGenre && !matchesCast) return false;
      }

      return true;
    });
  }, [catalog, statusFilter, typeFilter, genreFilter, searchQuery]);

  // KPI Metrics
  const totalItems = catalog.length;
  const publishedItems = useMemo(() => catalog.filter(m => m.isPublished !== false), [catalog]);
  const draftItems = useMemo(() => catalog.filter(m => m.isPublished === false), [catalog]);
  const moviesCount = useMemo(() => catalog.filter(m => m.type === 'movie').length, [catalog]);
  const seriesCount = useMemo(() => catalog.filter(m => m.type === 'series' && m.category !== 'anime' && m.category !== 'drama-short' && !(m as any).isShortDrama).length, [catalog]);
  const animesCount = useMemo(() => catalog.filter(m => m.category === 'anime' || m.genres?.some(g => g.toLowerCase().includes('anime') || g.toLowerCase().includes('manga'))).length, [catalog]);

  // Publication Toggle Handler
  const handleTogglePublish = (id: string) => {
    let targetUpdated: MediaItem | undefined;
    const updated = catalog.map(item => {
      if (item.id === id) {
        const nextState = item.isPublished === false ? true : false;
        showToast(
          nextState
            ? `"${item.title}" est maintenant PUBLIÉ sur le Front-Office & Mobile !`
            : `"${item.title}" est retiré du Front-Office & Mobile (mis en brouillon).`
        );
        targetUpdated = {
          ...item,
          isPublished: nextState,
          publishedAt: nextState ? new Date().toISOString() : item.publishedAt
        };
        return targetUpdated;
      }
      return item;
    });
    onUpdateCatalog(updated);
    if (targetUpdated) {
      fetch(`/api/catalog/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: safeJsonStringify(targetUpdated)
      }).catch(() => {});
    }
  };

  const handleToggleFeatured = (id: string) => {
    const updated = catalog.map(item => {
      if (item.id === id) {
        const nextFeatured = !item.featured;
        showToast(nextFeatured ? `"${item.title}" mis à la Une sur la bannière Front-Office !` : `"${item.title}" retiré de la Une.`);
        return { ...item, featured: nextFeatured };
      }
      return item;
    });
    onUpdateCatalog(updated);
  };

  const handleDeleteItem = (id: string) => {
    const item = catalog.find(m => m.id === id);
    if (item) {
      setDeleteConfirmItem(item);
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirmItem) return;
    const id = deleteConfirmItem.id;
    const title = deleteConfirmItem.title;
    const updated = catalog.filter(item => item.id !== id);
    onUpdateCatalog(updated);
    fetch(`/api/catalog/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    setDeleteConfirmItem(null);
    showToast(`🗑️ "${title}" a été définitivement supprimé.`);
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === filteredCatalog.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredCatalog.map(m => m.id)));
    }
  };

  const handleToggleSelectItem = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.size === 0 || isBulkDeletePending) return;
    if (selectedIds.size >= 5 && !bulkDeleteAck) {
      showToast('⚠️ Cochez la confirmation avant de supprimer 5+ vidéos.');
      return;
    }
    const ids = Array.from(selectedIds);
    setIsBulkDeletePending(true);
    try {
      const res = await fetch('/api/catalog/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || (d && d.success === false)) {
        showToast(`⚠️ Erreur serveur lors de la suppression (${d?.error || res.status}).`);
        return;
      }
      const updated = catalog.filter(m => !selectedIds.has(m.id));
      onUpdateCatalog(updated);
      setSelectedIds(new Set());
      setBulkDeleteAck(false);
      setIsBulkDeleting(false);
      showToast(`🗑️ ${ids.length} vidéo(s) supprimée(s) définitivement.`);
    } catch (err: any) {
      showToast(`⚠️ Erreur réseau suppression groupée : ${err?.message || 'échec'}`);
    } finally {
      setIsBulkDeletePending(false);
    }
  };

  const handleBulkPublish = (publish: boolean) => {
    if (selectedIds.size === 0) return;
    const updated = catalog.map(m => {
      if (selectedIds.has(m.id)) {
        return {
          ...m,
          isPublished: publish,
          publishedAt: publish ? new Date().toISOString() : m.publishedAt
        };
      }
      return m;
    });
    onUpdateCatalog(updated);
    showToast(`${selectedIds.size} vidéo(s) ${publish ? 'publiée(s)' : 'mise(s) en brouillon'}.`);
  };

  const handleSaveEditedItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const updated = catalog.map(item => item.id === editingItem.id ? editingItem : item);
    onUpdateCatalog(updated);
    
    fetch(`/api/catalog/${editingItem.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: safeJsonStringify(editingItem)
    }).catch(() => {});

    setEditingItem(null);
    showToast(`"${editingItem.title}" a été mis à jour avec succès !`);
  };

  const handleAddServerToEditingItem = () => {
    if (!editingItem || !editNewServerUrl.trim()) {
      showToast('L\'URL du serveur est requise');
      return;
    }

    const newServer: ServerSource = {
      id: `srv-${Date.now()}`,
      name: editNewServerName.trim() || `Serveur ${editNewServerHost.toUpperCase()} (${editNewServerLang})`,
      host: editNewServerHost,
      quality: '1080p FHD',
      language: editNewServerLang,
      embedUrl: editNewServerUrl.trim(),
      status: 'online',
      pingMs: 16
    };

    const updatedServers = [...(editingItem.servers || []), newServer];
    setEditingItem({ ...editingItem, servers: updatedServers });
    setEditNewServerName('');
    setEditNewServerUrl('');
    showToast(`Nouveau serveur ajouté à "${editingItem.title}" !`);
  };

  // Submit Manual Add Form
  const handleManualAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) {
      showToast('Le titre est requis');
      return;
    }

    const newMedia: MediaItem = {
      id: `manual-${Date.now()}`,
      title: manualTitle.trim(),
      originalTitle: manualTitle.trim(),
      type: manualType,
      category: manualCategory,
      year: Number(manualYear) || 2026,
      quality: '1080p FHD',
      rating: 8.8,
      matchRate: 98,
      duration: manualDuration,
      ageLimit: '-12',
      synopsis: manualSynopsis.trim() || `Synopsis de ${manualTitle}`,
      genres: manualGenres.split(',').map(g => g.trim()).filter(Boolean),
      languages: ['VF', 'VOSTFR'],
      poster: manualPoster.trim(),
      backdrop: manualBackdrop.trim(),
      servers: [
        {
          id: `srv-${Date.now()}-1`,
          name: manualServerName.trim() || 'Lecteur VIDZY 1080p (VF)',
          host: 'vidzy',
          quality: '1080p FHD',
          language: 'VF',
          embedUrl: manualServerUrl.trim() || 'https://vidzy.org/embed-demo.html',
          status: 'online',
          pingMs: 15
        }
      ],
      cast: ['Acteur Principal', 'Doublage VF'],
      director: 'Studio Production',
      sourceSite: 'manual_admin',
      grabbedAt: new Date().toISOString(),
      isPublished: manualAutoPublish,
      publishedAt: manualAutoPublish ? new Date().toISOString() : undefined,
      featured: false
    };

    onUpdateCatalog([newMedia, ...catalog]);
    fetch('/api/catalog/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: safeJsonStringify({ items: [newMedia] })
    }).catch(() => {});

    setIsAddManualOpen(false);
    setManualTitle('');
    setManualSynopsis('');
    showToast(`✅ "${newMedia.title}" ajouté et enregistré avec succès !`);
  };

  return (
    <div className="min-h-screen bg-[#090a0f] text-zinc-100 flex flex-col font-sans selection:bg-red-600 selection:text-white">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-40 bg-[#0d0e14]/95 backdrop-blur-md border-b border-zinc-800/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-600 via-rose-600 to-amber-600 flex items-center justify-center shadow-lg shadow-red-600/30">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bebas text-2xl sm:text-3xl tracking-wide text-white flex items-center gap-1.5 leading-none">
                CINÉ<span className="text-red-500">STREAM</span>
                <span className="text-zinc-500 font-sans text-xs font-semibold uppercase tracking-widest ml-1 hidden sm:inline">
                  Back-Office Unifié
                </span>
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                v4.5 PRO
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 -mt-0.5">
              Administration • {catalog.length} vidéos en ligne
            </p>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleForceSyncWithBackend}
            disabled={isSyncingBackend}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700/60 font-semibold text-xs transition-all shadow cursor-pointer active:scale-95 disabled:opacity-50"
            title="Forcer la vérification et l'enregistrement sur le serveur et Firestore"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-red-400 ${isSyncingBackend ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isSyncingBackend ? 'Synchronisation...' : 'Statut Synchro Cloud'}</span>
          </button>

          <button
            onClick={onSwitchToFrontOffice}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-600/30 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
            title="Basculer vers le site public pour les visiteurs"
          >
            <Globe className="w-4 h-4 text-white" />
            <span>Voir le Front-Office</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col md:flex-row">
        {/* Simplified 4-Core Sidebar Nav */}
        <aside className="w-full md:w-64 bg-[#0b0c12] border-r border-zinc-800/80 p-4 shrink-0 space-y-6">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold px-3 mb-2">
              ESPACES DE GESTION
            </div>
            <nav className="space-y-1.5">
              {/* HUB 1: TABLEAU DE BORD */}
              <button
                onClick={() => setActiveTab('overview')}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-lg shadow-red-600/30'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <LayoutDashboard className="w-4 h-4 text-amber-300" />
                  <span>1. Tableau de Bord</span>
                </div>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </button>

              {/* HUB 2: CATALOGUE & VIDÉOS */}
              <button
                onClick={() => setActiveTab('catalog')}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'catalog'
                    ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-lg shadow-red-600/30'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Film className="w-4 h-4 text-sky-400" />
                  <span>2. Catalogue Vidéos</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/10">
                  {catalog.length}
                </span>
              </button>

              {/* HUB 3: IMPORTATION & SCRAPING DE MASSE */}
              <button
                onClick={() => setActiveTab('importer')}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'importer'
                    ? 'bg-gradient-to-r from-orange-600 via-red-600 to-rose-600 text-white shadow-lg shadow-orange-600/30'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>3. Import & Scraping</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[9px] font-black bg-orange-500/20 text-orange-300 border border-orange-500/30">
                  SCRAPERS
                </span>
              </button>

              {/* HUB 4: MOBILE & PARAMÈTRES */}
              <button
                onClick={() => setActiveTab('mobile-hub')}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'mobile-hub'
                    ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-4 h-4 text-pink-400" />
                  <span>4. Mobile & Paramètres</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-pink-500/20 text-pink-300">
                  APP
                </span>
              </button>

              {/* HUB 5: DRAMAS & SHORTS (DRAMAWAVE / DRAMABOX) */}
              <button
                onClick={() => setActiveTab('dramas-shorts')}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'dramas-shorts'
                    ? 'bg-gradient-to-r from-rose-600 via-pink-600 to-amber-600 text-white shadow-lg shadow-rose-600/30'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <span>5. Dramas & Shorts</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[9px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  9:16 SHORTS
                </span>
              </button>

              {/* HUB 6: ADULT ZONE (18+ XVIDEOS) */}
              <button
                onClick={() => setActiveTab('adult-zone')}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'adult-zone'
                    ? 'bg-gradient-to-r from-rose-700 via-red-700 to-zinc-800 text-white shadow-lg shadow-rose-900/30'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-rose-400" />
                  <span>6. Adult Zone</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[9px] font-black bg-rose-600/25 text-rose-300 border border-rose-500/30">
                  18+
                </span>
              </button>
            </nav>
          </div>

          {/* Server Status Pill */}
          <div className="px-3.5 py-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Flux Cloud Actifs
            </span>
            <span className="font-mono text-[10px] text-zinc-500">v4.5</span>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full space-y-6">
          {/* ========================================================================= */}
          {/* HUB 1: TABLEAU DE BORD ÉPURÉ & SYNTHÉTIQUE                                 */}
          {/* ========================================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Header Épuré */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h1 className="font-bebas text-3xl sm:text-4xl tracking-wide text-white">
                  TABLEAU DE BORD
                </h1>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setActiveTab('catalog');
                      setIsAddManualOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white font-bold text-xs flex items-center gap-1.5 border border-zinc-700 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-red-400" />
                    <span>Ajouter Média</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('dramas-shorts')}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:brightness-110 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-rose-600/20 transition-all cursor-pointer"
                  >
                    <Flame className="w-4 h-4 fill-white" />
                    <span>Scraper Dramas Shorts</span>
                  </button>
                </div>
              </div>

              {/* KPI Cards Grid - Épuré et Direct */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-[#12141d] border border-zinc-800/80 p-4 rounded-2xl relative overflow-hidden">
                  <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    Vidéos Publiées
                  </div>
                  <div className="font-bebas text-3xl sm:text-4xl text-emerald-400 mt-1">
                    {publishedItems.length}
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-0.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    En ligne sur mobile & front
                  </p>
                  <div className="absolute top-3 right-3 p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                    <Eye className="w-4 h-4" />
                  </div>
                </div>

                <div className="bg-[#12141d] border border-zinc-800/80 p-4 rounded-2xl relative overflow-hidden">
                  <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    Films & Séries
                  </div>
                  <div className="font-bebas text-3xl sm:text-4xl text-sky-400 mt-1">
                    {moviesCount} <span className="text-lg text-zinc-400 font-sans font-normal">F</span> / {seriesCount} <span className="text-lg text-zinc-400 font-sans font-normal">S</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-0.5">
                    Source French-Stream
                  </p>
                  <div className="absolute top-3 right-3 p-2 rounded-xl bg-sky-500/10 text-sky-400">
                    <Film className="w-4 h-4" />
                  </div>
                </div>

                <div className="bg-[#12141d] border border-zinc-800/80 p-4 rounded-2xl relative overflow-hidden">
                  <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    Animés & Mangas
                  </div>
                  <div className="font-bebas text-3xl sm:text-4xl text-orange-400 mt-1">
                    {animesCount}
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-0.5">
                    Source Anime-Sama (anime-sama.tv)
                  </p>
                  <div className="absolute top-3 right-3 p-2 rounded-xl bg-orange-500/10 text-orange-400">
                    <Flame className="w-4 h-4 fill-orange-400" />
                  </div>
                </div>

                <div className="bg-[#12141d] border border-zinc-800/80 p-4 rounded-2xl relative overflow-hidden">
                  <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    Dramas Shorts (9:16)
                  </div>
                  <div className="font-bebas text-3xl sm:text-4xl text-rose-400 mt-1">
                    {catalog.filter(m => m.category === 'drama-short' || Boolean((m as any).isShortDrama) || (m.type as string) === 'short-drama').length}
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-0.5">
                    DramaWave, FlexTV & 14 sources
                  </p>
                  <div className="absolute top-3 right-3 p-2 rounded-xl bg-rose-500/10 text-rose-400">
                    <Smartphone className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Navigation rapide */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { label: 'Catalogue', desc: 'Films, séries, animés', tab: 'catalog' as const },
                  { label: 'Import & Scraping', desc: 'Anime-Sama, French-Stream', tab: 'importer' as const },
                  { label: 'Écosystème Mobile', desc: 'Pilotage, push, pubs, VIP', tab: 'mobile-hub' as const },
                  { label: 'Analytics & Utilisateurs', desc: 'Lectures, comptes, messages', tab: 'mobile-hub' as const, sub: 'analytics' as const },
                  { label: 'AdultZone', desc: 'Catégories & scraping adulte', tab: 'adult-zone' as const },
                  { label: 'Dramas Shorts', desc: 'Mini-séries verticales', tab: 'dramas-shorts' as const },
                ].map((c: any) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => { setActiveTab(c.tab); if (c.sub) setSettingsSubTab(c.sub); }}
                    className="text-left p-3.5 rounded-2xl bg-[#12141d] border border-zinc-800/80 hover:border-zinc-600 hover:bg-zinc-900 transition-colors cursor-pointer"
                  >
                    <span className="block text-xs font-black text-white">{c.label}</span>
                    <span className="block text-[10px] text-zinc-500 mt-0.5">{c.desc}</span>
                  </button>
                ))}
              </div>

              {/* AdultZone : contenus en ligne */}
              <AdultOverviewCard onOpenAdultZone={() => setActiveTab('adult-zone')} />

              {/* Utilisateurs en ligne en train de regarder (films, séries, mangas, adulte inclus) */}
              <LiveMobileUsersDashboard showToast={(title: string, message?: string) => showToast(String(message || title))} />

              {/* Analyses Statistiques Avancées */}
              {(() => {
                const total = Math.max(catalog.length, 1);
                const shortsCount = catalog.filter(m => m.category === 'drama-short' || Boolean((m as any).isShortDrama) || (m.type as string) === 'short-drama').length;
                const pct = (n: number) => Math.round((n / total) * 100);
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* 1. Répartition Statistique du Catalogue */}
                    <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-4 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Activity className="w-4 h-4 text-emerald-400" />
                          <h3 className="font-bold text-xs text-white uppercase tracking-wider">Répartition du Catalogue</h3>
                        </div>
                        <span className="text-[11px] font-bold text-zinc-400">{catalog.length} total</span>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-zinc-300 font-semibold">Films</span>
                            <span className="text-sky-400 font-bold">{moviesCount} ({pct(moviesCount)}%)</span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                            <div className="h-full bg-sky-500 rounded-full transition-all" style={{ width: `${pct(moviesCount)}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-zinc-300 font-semibold">Séries TV</span>
                            <span className="text-indigo-400 font-bold">{seriesCount} ({pct(seriesCount)}%)</span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                            <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${pct(seriesCount)}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-zinc-300 font-semibold">Animés & Mangas</span>
                            <span className="text-orange-400 font-bold">{animesCount} ({pct(animesCount)}%)</span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                            <div className="h-full bg-orange-500 rounded-full transition-all" style={{ width: `${pct(animesCount)}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-zinc-300 font-semibold">Drama Short (9:16)</span>
                            <span className="text-rose-400 font-bold">{shortsCount} ({pct(shortsCount)}%)</span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                            <div className="h-full bg-rose-500 rounded-full transition-all" style={{ width: `${pct(shortsCount)}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. Sources & État Mobile */}
                    <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-4 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Smartphone className="w-4 h-4 text-cyan-400" />
                          <h3 className="font-bold text-xs text-white uppercase tracking-wider">Sources & Synchronisation Mobile</h3>
                        </div>
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          ACTIF
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
                        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800">
                          <div className="text-base font-black text-rose-400">440</div>
                          <div className="text-[10px] text-zinc-400">DramaWave</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800">
                          <div className="text-base font-black text-sky-400">100</div>
                          <div className="text-[10px] text-zinc-400">DramaPops</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800">
                          <div className="text-base font-black text-emerald-400">{publishedItems.length}</div>
                          <div className="text-[10px] text-zinc-400">Publiés Mobile</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => setActiveTab('dramas-shorts')}
                          className="text-xs text-rose-400 hover:text-rose-300 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <span>Drama Short</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setActiveTab('mobile-hub')}
                          className="text-xs text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <span>Mobile & Push</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Quick Table of Recent Videos with Quick Toggles */}
              <div className="bg-[#12141d] border border-zinc-800/80 rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-red-500" />
                    <span>Derniers Médias Ajoutés au Catalogue ({catalog.slice(0, 8).length})</span>
                  </h3>
                  <button
                    onClick={() => setActiveTab('catalog')}
                    className="text-xs text-red-400 hover:text-red-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <span>Voir tout le catalogue</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {catalog.slice(0, 8).map(item => {
                    const isPub = item.isPublished !== false;
                    return (
                      <div key={item.id} className="p-3 rounded-2xl bg-zinc-900/90 border border-zinc-800 flex items-center gap-3">
                        <img src={item.poster} alt={item.title} className="w-12 h-16 object-cover rounded-xl shrink-0" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="font-bold text-xs text-white truncate" title={item.title}>
                            {item.title}
                          </div>
                          <div className="text-[10px] text-zinc-400 flex items-center gap-1.5">
                            <span className="capitalize">{item.type === 'movie' ? 'Film' : 'Série'}</span>
                            <span>•</span>
                            <span>{item.year}</span>
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                              isPub ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                            }`}>
                              {isPub ? 'Publié' : 'Brouillon'}
                            </span>
                            <button
                              onClick={() => handleTogglePublish(item.id)}
                              className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-[10px] cursor-pointer"
                              title={isPub ? 'Dépublier' : 'Publier'}
                            >
                              {isPub ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* HUB 2: GESTION DU CATALOGUE & VIDÉOS                                      */}
          {/* ========================================================================= */}
          {activeTab === 'catalog' && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-bebas text-3xl sm:text-4xl tracking-wide text-white">
                    GESTION DU CATALOGUE GLOBAL ({filteredCatalog.length} / {catalog.length})
                  </h1>
                  <p className="text-xs text-zinc-400">
                    Gérez la publication, modifiez les flux, ajoutez manuellement des vidéos ou supprimez en masse.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsAddManualOpen(true)}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-red-600/20 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nouvelle Vidéo Manuelle</span>
                  </button>
                </div>
              </div>

              {/* Filters Bar */}
              <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-4 flex flex-col lg:flex-row items-center justify-between gap-4">
                {/* Search */}
                <div className="relative w-full lg:w-72">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Filtrer par titre, genre, acteur..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-2.5 text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filter Selectors */}
                <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                  {/* Status */}
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-red-500 cursor-pointer"
                  >
                    <option value="all">🌐 Tous statuts</option>
                    <option value="published">🟢 Publiés ({publishedItems.length})</option>
                    <option value="draft">🟡 Brouillons ({draftItems.length})</option>
                  </select>

                  {/* Type */}
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as any)}
                    className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-red-500 cursor-pointer"
                  >
                    <option value="all">🎬 Tout type</option>
                    <option value="movie">Films ({moviesCount})</option>
                    <option value="series">Séries ({seriesCount})</option>
                    <option value="anime">Animés ({animesCount})</option>
                  </select>

                  {/* Genre */}
                  <select
                    value={genreFilter}
                    onChange={(e) => setGenreFilter(e.target.value)}
                    className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-red-500 cursor-pointer max-w-[140px]"
                  >
                    <option value="all">🏷️ Tous genres</option>
                    {allAvailableGenres.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>

                  {/* Bulk Actions */}
                  {selectedIds.size > 0 && (
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        onClick={() => handleBulkPublish(true)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                        title="Publier la sélection"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Publier ({selectedIds.size})</span>
                      </button>
                      <button
                        onClick={() => handleBulkPublish(false)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                        title="Dépublier la sélection"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Brouillon</span>
                      </button>
                      <button
                        onClick={() => {
                          setBulkDeleteAck(false);
                          setIsBulkDeleting(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                        title="Supprimer la sélection"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Supprimer la sélection ({selectedIds.size})</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Table of Media Items */}
              <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl overflow-hidden shadow-xl">
                <div className="p-3.5 bg-zinc-900/90 border-b border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleToggleSelectAll}
                      className="text-zinc-300 hover:text-white flex items-center gap-1.5 font-semibold cursor-pointer"
                    >
                      {selectedIds.size === filteredCatalog.length && filteredCatalog.length > 0 ? (
                        <CheckSquare className="w-4 h-4 text-red-500" />
                      ) : (
                        <Square className="w-4 h-4 text-zinc-400" />
                      )}
                      <span>Tout sélectionner ({filteredCatalog.length})</span>
                    </button>
                  </div>
                  <span>{filteredCatalog.length} médias affichés</span>
                </div>

                <div className="divide-y divide-zinc-800/60 max-h-[650px] overflow-y-auto">
                  {filteredCatalog.length === 0 ? (
                    <div className="py-12 text-center text-zinc-500 text-xs">
                      Aucune vidéo ne correspond à vos filtres.
                    </div>
                  ) : (
                    filteredCatalog.map(item => {
                      const isSelected = selectedIds.has(item.id);
                      const isPub = item.isPublished !== false;

                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                            isSelected ? 'bg-red-500/5' : 'hover:bg-zinc-900/60'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <button
                              onClick={() => handleToggleSelectItem(item.id)}
                              className="text-zinc-400 hover:text-white cursor-pointer"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-red-500" />
                              ) : (
                                <Square className="w-4 h-4 text-zinc-500" />
                              )}
                            </button>

                            <img
                              src={item.poster}
                              alt={item.title}
                              className="w-12 h-16 object-cover rounded-xl shrink-0 border border-zinc-800"
                            />

                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-white truncate" title={item.title}>
                                  {item.title}
                                </span>
                                {item.featured && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-400 text-black">
                                    À LA UNE
                                  </span>
                                )}
                              </div>

                              <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-2">
                                <span className="font-semibold uppercase text-zinc-300">
                                  {item.category === 'anime' ? '⛩️ Animé' : (item.type === 'movie' ? '🎬 Film' : '📺 Série')}
                                </span>
                                <span>•</span>
                                <span>{item.year}</span>
                                <span>•</span>
                                <span className="text-amber-300 font-mono">
                                  {item.type === 'series' ? `${item.seasons?.length || 1} Saisons` : item.duration}
                                </span>
                                <span>•</span>
                                <span className="text-zinc-400 truncate max-w-[200px]">
                                  {(item.genres || []).join(', ')}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            {/* Status Badge */}
                            <button
                              onClick={() => handleTogglePublish(item.id)}
                              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                isPub
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              }`}
                              title={isPub ? 'Cliquer pour mettre en brouillon' : 'Cliquer pour publier'}
                            >
                              {isPub ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              <span>{isPub ? 'Publié' : 'Brouillon'}</span>
                            </button>

                            {/* Play Test */}
                            <button
                              onClick={() => onTestPlayer(item)}
                              className="p-2 rounded-xl bg-zinc-800 hover:bg-orange-600 text-zinc-300 hover:text-white transition-all cursor-pointer"
                              title="Tester le lecteur"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>

                            {/* Edit */}
                            <button
                              onClick={() => {
                                setEditingItem(item);
                                setEditTab('info');
                              }}
                              className="p-2 rounded-xl bg-zinc-800 hover:bg-sky-600 text-zinc-300 hover:text-white transition-all cursor-pointer"
                              title="Éditer le titre, affiches, épisodes et serveurs"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete */}
                            <button
                              onClick={() => handleDeleteItem(item.id)}
                              className="p-2 rounded-xl bg-zinc-800 hover:bg-rose-600 text-zinc-400 hover:text-white transition-all cursor-pointer"
                              title="Supprimer définitivement"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* HUB 3: CENTRE D'IMPORTATION & SCRAPING DE MASSE                           */}
          {/* ========================================================================= */}
          {activeTab === 'importer' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-bebas text-3xl sm:text-4xl tracking-wide text-white">
                  IMPORT & SCRAPING
                </h1>
              </div>

              {/* Sub-tabs Selector: French-Manga vs French-Stream vs Export */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-1.5 rounded-2xl bg-zinc-950/90 border border-zinc-800 shadow-xl">
                <button
                  onClick={() => setImporterSubTab('french-manga')}
                  className={`p-3.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-between transition-all cursor-pointer border ${
                    importerSubTab === 'french-manga'
                      ? 'bg-gradient-to-r from-orange-600 via-red-600 to-amber-600 text-white border-orange-500 shadow-lg shadow-orange-950/50'
                      : 'bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-400 hover:text-white border-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <Flame className="w-5 h-5 text-orange-400 fill-orange-400 shrink-0" />
                    <div>
                      <div className="font-black text-sm">⛩️ Animés & Mangas</div>
                      <div className="text-[10px] text-zinc-400">Source Anime-Sama (anime-sama.tv)</div>
                    </div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-black/40">
                    NOUVELLE SOURCE
                  </span>
                </button>

                <button
                  onClick={() => setImporterSubTab('french-stream')}
                  className={`p-3.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-between transition-all cursor-pointer border ${
                    importerSubTab === 'french-stream'
                      ? 'bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white border-red-500 shadow-lg shadow-red-950/50'
                      : 'bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-400 hover:text-white border-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <Film className="w-5 h-5 text-sky-400 shrink-0" />
                    <div>
                      <div className="font-black text-sm">🎬 Films & Séries</div>
                      <div className="text-[10px] text-zinc-400">Source French-Stream</div>
                    </div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-black/40">
                    BOX-OFFICE
                  </span>
                </button>

                <button
                  onClick={() => setImporterSubTab('export')}
                  className={`p-3.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-between transition-all cursor-pointer border ${
                    importerSubTab === 'export'
                      ? 'bg-gradient-to-r from-sky-600 via-indigo-600 to-purple-600 text-white border-sky-500 shadow-lg shadow-sky-950/50'
                      : 'bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-400 hover:text-white border-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <Download className="w-5 h-5 text-sky-300 shrink-0" />
                    <div>
                      <div className="font-black text-sm">💾 Sauvegarde & Export</div>
                      <div className="text-[10px] text-zinc-400">Archive JSON & Playlists</div>
                    </div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-black/40">
                    BACKUP
                  </span>
                </button>
              </div>

              {/* Render Selected Importer Component */}
              {importerSubTab === 'french-manga' && (
                <FrenchMangaStudio
                  currentCatalog={catalog}
                  onImportItems={(importedItems) => {
                    const existingTitles = new Set(catalog.map(c => String(c?.title || '').toLowerCase().replace(/[^a-z0-9]/g, '')));
                    const existingIds = new Set(catalog.map(c => String(c?.id || '')));
                    const uniqueNewItems = importedItems.filter(item => {
                      if (!item) return false;
                      if (item.id && existingIds.has(item.id)) return false;
                      const norm = String(item.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                      if (norm && existingTitles.has(norm)) return false;
                      return true;
                    });
                    if (uniqueNewItems.length < importedItems.length) {
                      showToast(`ℹ️ Anti-redondance : ${importedItems.length - uniqueNewItems.length} doublon(s) détecté(s) et évité(s).`);
                    }
                    if (uniqueNewItems.length > 0) {
                      onUpdateCatalog([...uniqueNewItems, ...catalog]);
                      fetch('/api/catalog/upsert', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: safeJsonStringify({ items: uniqueNewItems })
                      }).catch(() => {});
                      showToast(`✅ [Synchro Auto] ${uniqueNewItems.length} animé(s) enregistré(s) sur Disque et synchronisé(s) en direct !`);
                    }
                  }}
                  onTestPlayer={onTestPlayer}
                  showToast={showToast}
                />
              )}

              {importerSubTab === 'french-stream' && (
                <MassExportStudio
                  catalog={catalog}
                  onImportCompleted={(importedItems) => {
                    const existingTitles = new Set(catalog.map(c => String(c?.title || '').toLowerCase().replace(/[^a-z0-9]/g, '')));
                    const existingIds = new Set(catalog.map(c => String(c?.id || '')));
                    const uniqueNewItems = importedItems.filter(item => {
                      if (!item) return false;
                      if (item.id && existingIds.has(item.id)) return false;
                      const norm = String(item.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                      if (norm && existingTitles.has(norm)) return false;
                      return true;
                    });
                    if (uniqueNewItems.length < importedItems.length) {
                      showToast(`ℹ️ Anti-redondance : ${importedItems.length - uniqueNewItems.length} doublon(s) évité(s).`);
                    }
                    if (uniqueNewItems.length > 0) {
                      onUpdateCatalog([...uniqueNewItems, ...catalog]);
                      fetch('/api/catalog/upsert', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: safeJsonStringify({ items: uniqueNewItems })
                      }).catch(() => {});
                      showToast(`✅ [Synchro Auto] ${uniqueNewItems.length} vidéo(s) enregistrée(s) et synchronisée(s) !`);
                    }
                  }}
                  onTestPlayer={onTestPlayer}
                  onSwitchToFrontOffice={onSwitchToFrontOffice}
                  showToast={showToast}
                />
              )}

              {importerSubTab === 'export' && (
                <MassExportStudio
                  catalog={catalog}
                  onImportCompleted={(imported) => {
                    const map = new Map(catalog.map((m) => [m.id, m]));
                    imported.forEach((m: any) => map.set(m.id, m));
                    onUpdateCatalog(Array.from(map.values()));
                  }}
                  onTestPlayer={onTestPlayer}
                  onSwitchToFrontOffice={onSwitchToFrontOffice}
                  showToast={showToast}
                  initialMode="export"
                />
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* HUB 4: ÉCOSYSTÈME MOBILE & PARAMÈTRES                                     */}
          {/* ========================================================================= */}
          {activeTab === 'mobile-hub' && (
            <div className="space-y-6">
              {/* Header */}
              <div>
                <h1 className="font-bebas text-3xl sm:text-4xl tracking-wide text-white">
                  ÉCOSYSTÈME MOBILE, NOTIFICATIONS & MONÉTISATION
                </h1>
                <p className="text-xs text-zinc-400">
                  Pilotez les applications mobiles Android/iOS, configurez le lecteur universel, envoyez des pushs et gérez les publicités.
                </p>
              </div>

              {/* Sub-tabs Selector */}
              <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-zinc-950/90 border border-zinc-800 shadow-xl">
                <button
                  onClick={() => setSettingsSubTab('mobile-control')}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    settingsSubTab === 'mobile-control'
                      ? 'bg-gradient-to-r from-sky-600 to-cyan-600 text-white shadow-lg'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>1. Pilotage Mobile & Stats</span>
                </button>

                <button
                  onClick={() => setSettingsSubTab('push')}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    settingsSubTab === 'push'
                      ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-lg'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <Megaphone className="w-4 h-4" />
                  <span>2. Annonces Push & In-App</span>
                </button>

                <button
                  onClick={() => setSettingsSubTab('ads')}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    settingsSubTab === 'ads'
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-lg font-black'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <DollarSign className="w-4 h-4" />
                  <span>3. Publicités & Régie Ads</span>
                </button>

                <button
                  onClick={() => setSettingsSubTab('player')}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    settingsSubTab === 'player'
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>4. Lecteur Mobile Universel</span>
                </button>

                <button
                  onClick={() => setSettingsSubTab('users')}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    settingsSubTab === 'users'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>5. Comptes, VIP & Modération</span>
                </button>

                <button
                  onClick={() => setSettingsSubTab('analytics')}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    settingsSubTab === 'analytics'
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <TrendingUp className="w-4 h-4" />
                  <span>6. Analytics & Utilisateurs</span>
                </button>

                <button
                  onClick={() => setSettingsSubTab('accounts')}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                    settingsSubTab === 'accounts'
                      ? 'bg-gradient-to-r from-amber-600 to-yellow-600 text-black shadow-lg'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>7. Administrateurs & Rôles</span>
                </button>
              </div>

              {/* Render Selected Sub-Module */}
              {settingsSubTab === 'mobile-control' && (
                <MobileControlStudio
                  showToast={showToast}
                  onNavigateToPushStudio={() => setSettingsSubTab('push')}
                  onNavigateToPlayerStudio={() => setSettingsSubTab('player')}
                />
              )}

              {settingsSubTab === 'push' && (
                <PushAndInAppStudio
                  catalog={catalog}
                  showToast={showToast}
                />
              )}

              {settingsSubTab === 'ads' && (
                <AdManagerStudio
                  adConfig={adConfig}
                  onSaveConfig={async (newCfg) => {
                    try {
                      const res = await fetch('/api/ad-config', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({ config: newCfg })
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok || !data?.success) {
                        const msg = data?.error || `Erreur HTTP ${res.status}`;
                        showToast(`⚠️ Erreur d'enregistrement des publicités : ${msg}`);
                        const err: any = new Error(msg);
                        err._toasted = true;
                        throw err;
                      }
                      setAdConfig(data.config || newCfg);
                      showToast('✅ Configuration publicitaire enregistrée et déployée en direct !');
                    } catch (e: any) {
                      if (!e?._toasted) {
                        showToast('⚠️ Erreur réseau lors de la sauvegarde des publicités : ' + (e?.message || 'Inconnue'));
                        if (e && typeof e === 'object') e._toasted = true;
                      }
                      throw e;
                    }
                  }}
                  showToast={showToast}
                />
              )}

              {settingsSubTab === 'player' && (
                <MobilePlayerIntegrationStudio
                  catalog={catalog}
                  showToast={showToast}
                />
              )}

              {settingsSubTab === 'users' && (
                <UsersAndModerationStudio showToast={showToast} />
              )}

              {settingsSubTab === 'analytics' && (
                <AnalyticsUsersStudio showToast={showToast} />
              )}

              {settingsSubTab === 'accounts' && (
                <AdminAccountsStudio showToast={showToast} />
              )}
            </div>
          )}

          {/* HUB 5: DRAMAS SHORTS & MINI-SÉRIES (DRAMAWAVE / DRAMABOX) */}
          {activeTab === 'dramas-shorts' && (
            <DramasShortsStudio
              catalog={catalog}
              onUpdateCatalog={onUpdateCatalog}
              showToast={showToast}
              onTestPlayer={onTestPlayer}
            />
          )}

          {/* HUB 6: ADULT ZONE (18+ ISOLÉ) */}
          {activeTab === 'adult-zone' && (
            <AdultZoneStudio showToast={showToast} />
          )}
        </main>
      </div>

      {/* MODAL: AJOUTER UNE VIDÉO MANUELLEMENT */}
      {isAddManualOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-[#12141d] border border-zinc-700/80 rounded-3xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-red-600/20 text-red-500">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Ajouter une Vidéo Manuellement</h3>
                  <p className="text-xs text-zinc-400">Renseignez les métadonnées et le lien d'intégration (iframe / embed / mp4)</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddManualOpen(false)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleManualAddSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">Titre de la vidéo *</label>
                  <input
                    type="text"
                    required
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Ex: Solo Leveling, Dune 2, Spider-Man..."
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">Catégorie & Type *</label>
                  <select
                    value={manualCategory}
                    onChange={(e) => {
                      const cat = e.target.value as any;
                      setManualCategory(cat);
                      setManualType(cat === 'movie' ? 'movie' : 'series');
                    }}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500 cursor-pointer"
                  >
                    <option value="movie">🎬 Film</option>
                    <option value="series">📺 Série TV</option>
                    <option value="anime">⛩️ Animé / Manga</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">Année</label>
                  <input
                    type="number"
                    value={manualYear}
                    onChange={(e) => setManualYear(parseInt(e.target.value, 10))}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">Durée / Saisons</label>
                  <input
                    type="text"
                    value={manualDuration}
                    onChange={(e) => setManualDuration(e.target.value)}
                    placeholder="1h 45min ou 1 Saison"
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">Genres (séparés par virgule)</label>
                  <input
                    type="text"
                    value={manualGenres}
                    onChange={(e) => setManualGenres(e.target.value)}
                    placeholder="Action, Shōnen, Sci-Fi..."
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-300 font-semibold mb-1">Synopsis</label>
                <textarea
                  rows={2}
                  value={manualSynopsis}
                  onChange={(e) => setManualSynopsis(e.target.value)}
                  placeholder="Résumé du film ou de la série..."
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">URL Affiche (Poster)</label>
                  <input
                    type="text"
                    value={manualPoster}
                    onChange={(e) => setManualPoster(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500 font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">URL Bannière (Backdrop)</label>
                  <input
                    type="text"
                    value={manualBackdrop}
                    onChange={(e) => setManualBackdrop(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500 font-mono text-[11px]"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-black/40 border border-zinc-800 space-y-3">
                <div className="font-bold text-amber-300 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5" />
                  <span>Serveur Vidéo Initial</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-1">Nom du Lecteur</label>
                    <input
                      type="text"
                      value={manualServerName}
                      onChange={(e) => setManualServerName(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-1">Lien d'intégration (URL Embed)</label>
                    <input
                      type="text"
                      value={manualServerUrl}
                      onChange={(e) => setManualServerUrl(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={manualAutoPublish}
                    onChange={(e) => setManualAutoPublish(e.target.checked)}
                    className="rounded bg-zinc-800 border-zinc-700 text-red-500"
                  />
                  <span className="text-zinc-300 font-semibold">Publier immédiatement sur le site & mobile</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddManualOpen(false)}
                    className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold shadow-lg"
                  >
                    Enregistrer la Vidéo
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ÉDITER UNE VIDÉO EXISTANTE */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-3xl bg-[#12141d] border border-zinc-700/80 rounded-3xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-sky-600/20 text-sky-400">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Éditer : {editingItem.title}</h3>
                  <p className="text-xs text-zinc-400">Modifiez les informations, affiches, épisodes et passerelles vidéo</p>
                </div>
              </div>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Edit Sub-tabs */}
            <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
              <button
                type="button"
                onClick={() => setEditTab('info')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  editTab === 'info' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Informations & Genres
              </button>
              <button
                type="button"
                onClick={() => setEditTab('media')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  editTab === 'media' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Affiches & Images
              </button>
              <button
                type="button"
                onClick={() => setEditTab('servers')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  editTab === 'servers' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Passerelles Serveurs ({editingItem.servers?.length || 0})
              </button>
            </div>

            <form onSubmit={handleSaveEditedItem} className="space-y-4 text-xs">
              {editTab === 'info' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-zinc-300 font-semibold mb-1">Titre</label>
                      <input
                        type="text"
                        value={editingItem.title}
                        onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-300 font-semibold mb-1">Catégorie & Type</label>
                      <select
                        value={editingItem.category || editingItem.type}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditingItem({
                            ...editingItem,
                            category: val as any,
                            type: val === 'movie' ? 'movie' : 'series'
                          });
                        }}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white cursor-pointer"
                      >
                        <option value="movie">🎬 Film</option>
                        <option value="series">📺 Série</option>
                        <option value="anime">⛩️ Animé / Manga</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">Genres (séparés par virgule)</label>
                    <input
                      type="text"
                      value={(editingItem.genres || []).join(', ')}
                      onChange={(e) => setEditingItem({ ...editingItem, genres: e.target.value.split(',').map(g => g.trim()).filter(Boolean) })}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">Synopsis</label>
                    <textarea
                      rows={3}
                      value={editingItem.synopsis}
                      onChange={(e) => setEditingItem({ ...editingItem, synopsis: e.target.value })}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                </div>
              )}

              {editTab === 'media' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">URL Affiche (Poster)</label>
                    <input
                      type="text"
                      value={editingItem.poster}
                      onChange={(e) => setEditingItem({ ...editingItem, poster: e.target.value })}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">URL Bannière Hero (Backdrop)</label>
                    <input
                      type="text"
                      value={editingItem.backdrop}
                      onChange={(e) => setEditingItem({ ...editingItem, backdrop: e.target.value })}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-[11px]"
                    />
                  </div>
                </div>
              )}

              {editTab === 'servers' && (
                <div className="space-y-4">
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {(editingItem.servers || []).map((srv, idx) => (
                      <div key={srv.id || idx} className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-bold text-white text-xs">{srv.name} ({srv.language})</div>
                          <div className="text-[10px] text-zinc-400 font-mono truncate">{srv.embedUrl}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (editingItem.servers || []).filter((_, i) => i !== idx);
                            setEditingItem({ ...editingItem, servers: updated });
                          }}
                          className="p-1 text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add server row */}
                  <div className="p-3 rounded-xl bg-black/50 border border-zinc-800 space-y-2">
                    <div className="font-bold text-zinc-300 text-[11px]">Ajouter un serveur à cette vidéo :</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Nom (ex: VIDZY 1080p)"
                        value={editNewServerName}
                        onChange={(e) => setEditNewServerName(e.target.value)}
                        className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-white"
                      />
                      <input
                        type="text"
                        placeholder="URL Embed"
                        value={editNewServerUrl}
                        onChange={(e) => setEditNewServerUrl(e.target.value)}
                        className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-white font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleAddServerToEditingItem}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                      >
                        + Ajouter Serveur
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold shadow-lg"
                >
                  Sauvegarder les modifications
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12141d] border border-rose-500/40 rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertCircle className="w-6 h-6" />
              <h3 className="font-bold text-base text-white">Supprimer cette vidéo ?</h3>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Êtes-vous sûr de vouloir supprimer définitivement <strong className="text-white">"{deleteConfirmItem.title}"</strong> ? Cette action est irréversible sur la base de données et l'application mobile.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirmItem(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold"
              >
                Annuler
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/30"
              >
                Supprimer Définitivement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BULK DELETE CONFIRM MODAL */}
      {isBulkDeleting && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12141d] border border-rose-500/40 rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertCircle className="w-6 h-6" />
              <h3 className="font-bold text-base text-white">Supprimer la sélection ({selectedIds.size}) ?</h3>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Vous êtes sur le point de supprimer définitivement <strong className="text-rose-400">{selectedIds.size} vidéo(s)</strong> du catalogue. Cette action est irréversible.
            </p>
            <div className="max-h-28 overflow-y-auto rounded-xl bg-black/40 border border-zinc-800 p-2.5 space-y-1 text-[11px] text-zinc-300">
              {catalog.filter(m => selectedIds.has(m.id)).slice(0, 5).map(m => (
                <div key={m.id} className="truncate">• {m.title}</div>
              ))}
              {selectedIds.size > 5 && (
                <div className="text-zinc-500 italic">… et {selectedIds.size - 5} autre(s) vidéo(s)</div>
              )}
            </div>
            {selectedIds.size >= 5 && (
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-rose-950/30 border border-rose-500/30 text-[11px] text-rose-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkDeleteAck}
                  onChange={(e) => setBulkDeleteAck(e.target.checked)}
                  className="mt-0.5 accent-rose-500"
                />
                <span>Je confirme vouloir supprimer définitivement ces {selectedIds.size} vidéos.</span>
              </label>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setIsBulkDeleting(false);
                  setBulkDeleteAck(false);
                }}
                disabled={isBulkDeletePending}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={handleConfirmBulkDelete}
                disabled={isBulkDeletePending || (selectedIds.size >= 5 && !bulkDeleteAck)}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-bold shadow-lg cursor-pointer"
              >
                {isBulkDeletePending ? 'Suppression...' : `Supprimer (${selectedIds.size})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
