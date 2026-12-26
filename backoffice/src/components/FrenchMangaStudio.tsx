import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Search,
  Sparkles,
  Play,
  Layers,
  Check,
  CheckCircle2,
  Tv,
  Film,
  Zap,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Star,
  DownloadCloud,
  Eye,
  SlidersHorizontal,
  Flame,
  Globe2,
  Database,
  Radio,
  Link as LinkIcon,
  Plus,
  Compass,
  ArrowRight,
  X,
  Volume2,
  Languages,
  CheckSquare,
  Square,
  Tag,
  Hash,
  Filter
} from 'lucide-react';
import { MediaItem, Season, Episode, ServerSource } from '../types/streaming';
import { findOfficialCover } from '../utils/realCovers';

interface FrenchMangaStudioProps {
  currentCatalog: MediaItem[];
  onImportItems: (items: MediaItem[]) => void;
  onTestPlayer?: (item: MediaItem) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface FrenchMangaItem {
  id: string;
  newsId: string;
  title: string;
  rawTitle: string;
  year: number;
  poster: string;
  url: string;
  version?: string;
  eps?: string;
  sourceSite: string;
  alreadyImported?: boolean;
  existingCatalogTitle?: string;
  existingCatalogId?: string;
}

const ANIME_KEYWORD_PRESETS = [
  'Solo Leveling',
  'Demon Slayer',
  'One Piece',
  'Jujutsu Kaisen',
  'Naruto',
  'Chainsaw Man',
  'Black Clover',
  'Bleach',
  'DanDaDan',
  'My Hero Academia',
  'Hunter x Hunter',
  'Attack on Titan',
  'Spy x Family',
  'Frieren',
  'Dragon Ball',
  'Wind Breaker',
  'Kaiju No. 8',
  'Blue Lock',
  'Mashle',
  'Tokyo Revengers'
];

const CATEGORY_TABS: Array<{ id: string; label: string; path: string; fmOnly?: boolean }> = [
  { id: 'popular', label: '🔥 Tendances & Populaires', path: '' },
  { id: 'shonen', label: '⛩️ Shōnen', path: '/xfsearch/tagz/shounen/' },
  { id: 'seinen', label: '⚔️ Seinen', path: '/xfsearch/tagz/seinen/' },
  { id: 'isekai', label: '🌀 Isekai', path: '/xfsearch/tagz/isekai/' },
  { id: 'fantasy', label: '🐉 Fantaisie (Fantasy)', path: '/xfsearch/tagz/fantasy/' },
  { id: 'fantastique', label: '🪄 Fantastique', path: '/xfsearch/tagz/fantasy/' },
  { id: 'action', label: '💥 Action & Aventure', path: '/xfsearch/manga_genre/Action+%26+Adventure/' },
  { id: 'magic', label: '✨ Magie & Super-pouvoirs', path: '/xfsearch/tagz/magic/' },
  { id: 'romance', label: '💖 Romance & Sentiment', path: '/xfsearch/tagz/romance/' },
  { id: 'comedie', label: '😂 Comédie & Humour', path: '/xfsearch/manga_genre/Com%C3%A9die/' },
  { id: 'drame', label: '🎭 Drame & Mystère', path: '/xfsearch/manga_genre/Drame/' },
  { id: 'vf', label: '🎙️ Version VF', path: '/mangas-vf/' },
  { id: 'vostfr', label: '🇯🇵 Version VOSTFR', path: '/mangas-vostfr/' },
  { id: 'films', label: '🎬 Films d\'Animation', path: '/xfsearch/serie-statut/Film/' },
  { id: 'encours', label: '⏳ En cours de diffusion', path: '/xfsearch/serie-statut/En+cours/', fmOnly: true },
  { id: 'termine', label: '🏁 Séries Terminées', path: '/xfsearch/serie-statut/Termin%C3%A9/', fmOnly: true }
];

const DEFAULT_POPULAR_ANIMES: FrenchMangaItem[] = [
  { newsId: '1498157', id: 'fm-1498157', title: 'Solo Leveling', rawTitle: 'Solo Leveling', year: 2025, version: 'VF+VOSTFR', eps: '2 Saisons • Intégrale', poster: 'https://image.tmdb.org/t/p/w500/451lpwzbSKClDUHmKxOcBboBf7E.jpg', url: 'https://w16.french-manga.net/1498157-solo-leveling-saison-1-2024.html', sourceSite: 'w16.french-manga.net' },
  { newsId: '1498266', id: 'fm-1498266', title: 'Demon Slayer : Kimetsu no Yaiba', rawTitle: 'Demon Slayer : Kimetsu no Yaiba', year: 2024, version: 'VF+VOSTFR', eps: '5 Saisons • Intégrale', poster: 'https://image.tmdb.org/t/p/w500/pBw3fbxBwtM6GPwgGqdkpbkzhNS.jpg', url: 'https://w16.french-manga.net/1498266-demon-slayer-kimetsu-no-yaiba-saison-5-2024.html', sourceSite: 'w16.french-manga.net' },
  { newsId: '1498700', id: 'fm-1498700', title: 'One Piece', rawTitle: 'One Piece', year: 2026, version: 'VF+VOSTFR', eps: '23 Saisons • Intégrale', poster: 'https://image.tmdb.org/t/p/w500/vvX9vEC5W2mL9WQFps9ckv0hTF7.jpg', url: 'https://w16.french-manga.net/1498700-one-piece-saison-23-1999.html', sourceSite: 'w16.french-manga.net' },
  { newsId: '1499021', id: 'fm-1499021', title: 'Black Clover', rawTitle: 'Black Clover', year: 2024, version: 'VF+VOSTFR', eps: 'Intégrale VF+VOSTFR', poster: 'https://image.tmdb.org/t/p/w500/jE090N9cISxRIL0URRFEoHe55RL.jpg', url: 'https://w16.french-manga.net/index.php?newsid=1499021', sourceSite: 'w16.french-manga.net' },
  { newsId: '1498756', id: 'fm-1498756', title: 'Naruto Shippuden', rawTitle: 'Naruto Shippuden', year: 2025, version: 'VF+VOSTFR', eps: 'Intégrale VF+VOSTFR', poster: 'https://image.tmdb.org/t/p/w500/rp9wF1s6KMSP5gYcAeQUkqksX3k.jpg', url: 'https://w16.french-manga.net/1498756-naruto-shippuden-cuarta-guerra-mundial-shinobi-saison-1-2025.html', sourceSite: 'w16.french-manga.net' },
  { newsId: '1497914', id: 'fm-1497914', title: 'Jujutsu Kaisen', rawTitle: 'Jujutsu Kaisen', year: 2023, version: 'VF+VOSTFR', eps: '2 Saisons • Intégrale', poster: 'https://image.tmdb.org/t/p/w500/hFWP5zL2r58sYpZzD8hD6wP4F2E.jpg', url: 'https://w16.french-manga.net/1497914-jujutsu-kaisen-saison-2-2023.html', sourceSite: 'w16.french-manga.net' },
  { newsId: '1498300', id: 'fm-1498300', title: 'Chainsaw Man', rawTitle: 'Chainsaw Man', year: 2023, version: 'VF+VOSTFR', eps: 'Saison 1 • VF+VOSTFR', poster: 'https://image.tmdb.org/t/p/w500/npdB6eFz4425itRBNA9m1mt0vVb.jpg', url: 'https://w16.french-manga.net/1498300-chainsaw-man-saison-1.html', sourceSite: 'w16.french-manga.net' },
  { newsId: '1498583', id: 'fm-1498583', title: 'Demon Slayer : Kimetsu no Yaiba La Forteresse Infinie', rawTitle: 'Demon Slayer : Kimetsu no Yaiba La Forteresse Infinie', year: 2025, version: 'VF+VOSTFR', eps: 'Film HD', poster: 'https://image.tmdb.org/t/p/w1280/sUsVimPdA1l162FvdBIlmKBlWHx.jpg', url: 'https://w16.french-manga.net/1498583-demon-slayer-kimetsu-no-yaiba-la-forteresse-infinie-saison-1-2025.html', sourceSite: 'w16.french-manga.net' }
];

const resolveAnimePosterSrc = (url?: string): string => {
  const u = String(url || '').trim();
  if (!u || !u.startsWith('http')) return u;
  if (/cdn\.jsdelivr\.net|raw\.githubusercontent\.com|image\.tmdb\.org|s4\.anilist\.co/i.test(u)) {
    return u;
  }
  return `/api/proxy-image?url=${encodeURIComponent(u)}`;
};

export const FrenchMangaStudio: React.FC<FrenchMangaStudioProps> = ({
  currentCatalog,
  onImportItems,
  onTestPlayer,
  showToast
}) => {
  // Selected Anime Scraping Source ('anime-sama' | 'french-manga')
  const [animeSource, setAnimeSource] = useState<'anime-sama' | 'french-manga'>('anime-sama');

  // Modes: 'category' | 'keywords' | 'direct'
  const [browseMode, setBrowseMode] = useState<'category' | 'keywords' | 'direct'>('category');

  // Navigation & Category States
  const [activeTab, setActiveTab] = useState<string>('popular');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [hasNextPage, setHasNextPage] = useState<boolean>(false);
  const [pagesToLoad, setPagesToLoad] = useState<number>(4);
  const [items, setItems] = useState<FrenchMangaItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const searchTimerRef = useRef<any>(null);

  // Search State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // Direct Scrape Input (URL or newsId, e.g. https://anime-sama.tv/catalogue/solo-leveling/ or https://w16.french-manga.net/index.php?newsid=1499021)
  const [directUrl, setDirectUrl] = useState<string>('https://anime-sama.tv/catalogue/solo-leveling/');
  const [isDirectScraping, setIsDirectScraping] = useState<boolean>(false);

  // Mass Selection State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [publishImmediately, setPublishImmediately] = useState<boolean>(true);
  const [notifyOnImport, setNotifyOnImport] = useState<boolean>(false);
  const [isMigratingAnimeSama, setIsMigratingAnimeSama] = useState<boolean>(false);
  const [migrateStatusText, setMigrateStatusText] = useState<string>('');
  const [migrationStatus, setMigrationStatus] = useState<{
    totalAnimes: number;
    migratedCount: number;
    pendingCount: number;
    migrated: Array<{ id: string; title: string; poster: string; seasonsCount: number; mainHost: string; hosts: string[] }>;
    pending: Array<{ id: string; title: string; poster: string; seasonsCount: number; mainHost: string; hosts: string[] }>;
  } | null>(null);
  const [showMigrationModal, setShowMigrationModal] = useState<boolean>(false);
  const [migrationModalTab, setMigrationModalTab] = useState<'pending' | 'migrated'>('pending');
  const [slugOverrides, setSlugOverrides] = useState<Record<string, string>>({});
  const [migratingSingleId, setMigratingSingleId] = useState<string | null>(null);

  const loadMigrationStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/animes/migration-status');
      const data = await res.json();
      if (data.success) setMigrationStatus(data);
    } catch {}
  }, []);

  React.useEffect(() => {
    loadMigrationStatus();
  }, [loadMigrationStatus]);

  // Load initial Anime-Sama list on mount so covers & items match the active source immediately
  React.useEffect(() => {
    fetchCategoryItems('popular', 1, undefined, 'anime-sama');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMigrateSingleAnime = async (targetId: string) => {
    setMigratingSingleId(targetId);
    try {
      const slugOverride = (slugOverrides[targetId] || '').trim();
      const res = await fetch('/api/animes/migrate-to-anime-sama', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, slugOverride: slugOverride || undefined, force: true }),
      });
      const data = await res.json();
      const st = data?.details?.[0]?.status;
      if (data.success && data.migratedCount > 0) {
        showToast(`✅ "${data.details[0].title}" migré vers Anime-Sama (${data.details[0].addedServers} serveurs) !`, 'success');
        await loadMigrationStatus();
      } else {
        showToast(`⚠️ Impossible de trouver automatiquement "${data?.details?.[0]?.title || targetId}" (${st || 'non trouvé'}). Essayez de saisir son slug Anime-Sama exact (ex: shingeki-no-kyojin).`, 'error');
      }
    } catch (e: any) {
      showToast('❌ Erreur : ' + e.message, 'error');
    } finally {
      setMigratingSingleId(null);
    }
  };

  const handleMigrateAllToAnimeSama = async () => {
    if (isMigratingAnimeSama) return;
    setIsMigratingAnimeSama(true);
    setMigrateStatusText('Analyse du catalogue des animés en attente...');
    let totalMigrated = 0;
    let totalSkipped = 0;
    let totalNotFound = 0;
    let totalErrors = 0;
    try {
      const statusRes = await fetch('/api/animes/migration-status');
      const statusData = await statusRes.json();
      if (!statusRes.ok || !statusData.success) {
        throw new Error(statusData.error || `HTTP ${statusRes.status}`);
      }
      const pendingList: Array<{ id: string; title: string }> = Array.isArray(statusData.pending) ? statusData.pending : [];
      if (pendingList.length === 0) {
        showToast('✅ Tous les animés du catalogue sont déjà migrés vers Anime-Sama !', 'success');
        setMigrateStatusText('');
        return;
      }

      const CHUNK_SIZE = 3;
      const total = pendingList.length;
      let doneCount = 0;
      let chunkIndex = 0;

      for (let i = 0; i < total; i += CHUNK_SIZE) {
        const chunk = pendingList.slice(i, i + CHUNK_SIZE);
        const ids = chunk.map((p) => p.id);
        let chunkData: any = null;

        for (let attempt = 0; attempt < 2; attempt++) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 45000);
          try {
            const res = await fetch('/api/animes/migrate-to-anime-sama', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ targetIds: ids }),
              signal: controller.signal,
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || `HTTP ${res.status}`);
            }
            chunkData = data;
            break;
          } catch {
            if (attempt === 0) {
              await new Promise((r) => setTimeout(r, 1500));
            }
          } finally {
            clearTimeout(timer);
          }
        }

        if (chunkData) {
          totalMigrated += Number(chunkData.migratedCount || 0);
          totalSkipped += Number(chunkData.skippedCount || 0);
          totalNotFound += Number(chunkData.notFoundCount || 0);
        } else {
          totalErrors += chunk.length;
        }

        doneCount += chunk.length;
        chunkIndex++;
        const pct = Math.min(100, Math.round((doneCount / total) * 100));
        setMigrateStatusText(
          `Bascule Anime-Sama : ${doneCount}/${total} (${pct}%) • +${totalMigrated} migrés • ${totalNotFound} absents`
        );

        if (chunkIndex % 10 === 0) {
          await loadMigrationStatus();
        }
      }

      const errSuffix = totalErrors > 0 ? `, ${totalErrors} erreur(s) réseau` : '';
      showToast(
        `✅ Migration Anime-Sama terminée : +${totalMigrated} animés basculés, ${totalSkipped} déjà à jour, ${totalNotFound} absents sur Anime-Sama${errSuffix} (aucune donnée perdue).`,
        totalErrors > 0 && totalMigrated === 0 ? 'error' : 'success'
      );
      setMigrateStatusText('');
      await loadMigrationStatus();
    } catch (e: any) {
      showToast('❌ Erreur migration Anime-Sama : ' + e.message, 'error');
      setMigrateStatusText('');
    } finally {
      setIsMigratingAnimeSama(false);
    }
  };

  // Batch Import Progress State
  const [isBatchImporting, setIsBatchImporting] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    title: string;
    logs: string[];
    importedCount: number;
    skippedCount: number;
    isDone?: boolean;
  } | null>(null);

  // Deep Inspector Modal State
  const [inspectModalOpen, setInspectModalOpen] = useState<boolean>(false);
  const [inspectingItem, setInspectingItem] = useState<MediaItem | null>(null);
  const [activeSeasonIdx, setActiveSeasonIdx] = useState<number>(0);
  const [activeEpIdx, setActiveEpIdx] = useState<number>(0);
  const [activeLang, setActiveLang] = useState<'VOSTFR' | 'VF'>('VF');
  const [inspectLogs, setInspectLogs] = useState<string[]>([]);
  const [isInspectLoading, setIsInspectLoading] = useState<boolean>(false);

  const [catalogFilter, setCatalogFilter] = useState<'all' | 'unimported' | 'duplicates'>('all');

  const normalizeAnimeBase = useCallback((t: string) => {
    return (t || '')
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\s*[-–:]?\s*(?:saison|season|partie|part)\s*\d+.*$/i, '')
      .replace(/\s*[-–:]\s*integrale.*$/i, '')
      .replace(/\s*\(?(?:vf|vostfr|integrale|intégrale)\)?\s*$/gi, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();
  }, []);

  // Set for duplicate checking
  const catalogTitleSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of currentCatalog) {
      const n1 = (c.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
      const n2 = normalizeAnimeBase(c.title || '');
      if (n1) s.add(n1);
      if (n2) s.add(n2);
    }
    return s;
  }, [currentCatalog, normalizeAnimeBase]);

  const isItemInCatalog = useCallback((title: string) => {
    const clean = (title || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
    const base = normalizeAnimeBase(title);
    return catalogTitleSet.has(clean) || (base.length >= 3 && catalogTitleSet.has(base));
  }, [catalogTitleSet, normalizeAnimeBase]);

  const unimportedItems = useMemo(() => {
    return items.filter((it) => !it.alreadyImported && !isItemInCatalog(it.title));
  }, [items, isItemInCatalog]);

  const duplicateItems = useMemo(() => {
    return items.filter((it) => it.alreadyImported || isItemInCatalog(it.title));
  }, [items, isItemInCatalog]);

  const visibleItems = useMemo(() => {
    if (catalogFilter === 'unimported') return unimportedItems;
    if (catalogFilter === 'duplicates') return duplicateItems;
    return items;
  }, [items, unimportedItems, duplicateItems, catalogFilter]);

  const mapAnimeSamaResults = useCallback((rawList: any[]): FrenchMangaItem[] => {
    return (rawList || []).map((a: any) => ({
      id: a.id || `as-${a.slug}`,
      newsId: a.slug || a.id,
      title: a.title,
      rawTitle: a.originalTitle || a.title,
      year: a.year || 2025,
      poster: a.poster,
      url: a.animeSamaUrl || `https://anime-sama.tv/catalogue/${a.slug}/`,
      version: Array.isArray(a.languages) ? a.languages.join(' • ') : 'VOSTFR • VF',
      eps: `${a.totalEpisodes || 24} éps`,
      sourceSite: 'anime-sama',
      alreadyImported: Boolean(a.alreadyImported),
      existingCatalogTitle: a.existingCatalogTitle,
      existingCatalogId: a.existingCatalogId,
    }));
  }, []);

  const ANIME_SAMA_GENRE_MAP: Record<string, string> = {
    popular: 'all',
    shonen: 'shonen',
    seinen: 'seinen',
    isekai: 'isekai',
    fantasy: 'fantasy',
    fantastique: 'fantastique',
    action: 'action',
    magic: 'magic',
    romance: 'romance',
    comedie: 'comedie',
    drame: 'drame',
    films: 'films',
  };
  const ANIME_SAMA_LANG_MAP: Record<string, string> = {
    vf: 'VF',
    vostfr: 'VOSTFR',
  };

  // Fetch category items from selected anime source (Anime-Sama or French-Manga)
  const fetchCategoryItems = useCallback(async (tabId: string, page: number, pagesOverride?: number, sourceOverride?: 'anime-sama' | 'french-manga') => {
    const activeSrc = sourceOverride || animeSource;
    const tabObj = CATEGORY_TABS.find(t => t.id === tabId);

    if (activeSrc === 'anime-sama') {
      setIsLoading(true);
      try {
        const res = await fetch('/api/anime-sama/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: '',
            genre: ANIME_SAMA_GENRE_MAP[tabId] || 'all',
            language: ANIME_SAMA_LANG_MAP[tabId] || 'all',
            page: Math.max(1, page || 1),
          })
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.results)) {
          setItems(mapAnimeSamaResults(data.results));
          setTotalPages(Math.max(1, Number(data.totalPages || 1)));
          setHasNextPage(Boolean(data.hasNextPage));
        } else {
          setItems([]);
          setTotalPages(1);
          setHasNextPage(false);
        }
      } catch {
        setItems([]);
        setTotalPages(1);
        setHasNextPage(false);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!tabObj || !tabObj.path) {
      setItems(DEFAULT_POPULAR_ANIMES);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/french-manga/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryPath: tabObj.path,
          page,
          pagesCount: pagesOverride ?? pagesToLoad,
          excludeImported: true
        })
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.results) && data.results.length > 0) {
        setItems(data.results);
      } else {
        if (page === 1) setItems(DEFAULT_POPULAR_ANIMES);
      }
    } catch {
      if (page === 1) setItems(DEFAULT_POPULAR_ANIMES);
    } finally {
      setIsLoading(false);
    }
  }, [pagesToLoad, animeSource, mapAnimeSamaResults]);

  const handleSwitchAnimeSource = (nextSource: 'anime-sama' | 'french-manga') => {
    setAnimeSource(nextSource);
    setSelectedIds(new Set());
    setCurrentPage(1);
    setTotalPages(1);
    setHasNextPage(false);
    const nextTab = nextSource === 'anime-sama' && (activeTab === 'encours' || activeTab === 'termine') ? 'popular' : activeTab;
    if (nextTab !== activeTab) setActiveTab(nextTab);
    setDirectUrl(
      nextSource === 'anime-sama'
        ? 'https://anime-sama.tv/catalogue/solo-leveling/'
        : 'https://w16.french-manga.net/index.php?newsid=1499021'
    );
    if (searchQuery.trim()) {
      handleSearch(searchQuery, 1, nextSource, nextTab);
    } else {
      fetchCategoryItems(nextTab, 1, undefined, nextSource);
    }
  };

  // Handle Tab Switch
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    setCurrentPage(1);
    setSearchQuery('');
    setSelectedIds(new Set());
    fetchCategoryItems(tabId, 1);
  };

  // Handle Page Change
  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    if (animeSource === 'anime-sama' && totalPages > 0 && newPage > totalPages) return;
    setCurrentPage(newPage);
    setSelectedIds(new Set());
    if (searchQuery.trim()) {
      handleSearch(searchQuery, newPage);
    } else {
      fetchCategoryItems(activeTab, newPage);
    }
    window.scrollTo({ top: 200, behavior: 'smooth' });
  };

  // Perform search on selected anime source
  const handleSearch = async (
    q: string,
    page: number = 1,
    sourceOverride?: 'anime-sama' | 'french-manga',
    tabOverride?: string
  ) => {
    const activeSrc = sourceOverride || animeSource;
    const currentTab = tabOverride || activeTab;
    const term = q.trim();
    if (!term) {
      fetchCategoryItems(currentTab, Math.max(1, page || 1), undefined, activeSrc);
      return;
    }

    setIsSearching(true);
    try {
      if (activeSrc === 'anime-sama') {
        const res = await fetch('/api/anime-sama/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: term,
            genre: ANIME_SAMA_GENRE_MAP[currentTab] || 'all',
            language: ANIME_SAMA_LANG_MAP[currentTab] || 'all',
            page: Math.max(1, page || 1),
          })
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.results)) {
          setItems(mapAnimeSamaResults(data.results));
          setTotalPages(Math.max(1, Number(data.totalPages || 1)));
          setHasNextPage(Boolean(data.hasNextPage));
        } else {
          setItems([]);
          setTotalPages(1);
          setHasNextPage(false);
        }
      } else {
        const res = await fetch('/api/french-manga/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: term, page, excludeImported: true })
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.results)) {
          setItems(data.results);
        }
      }
    } catch {
      showToast(`Erreur lors de la recherche sur ${activeSrc === 'anime-sama' ? 'Anime-Sama' : 'French-Manga'}`, 'error');
    } finally {
      setIsSearching(false);
    }
  };

  // Direct URL Scraping
  const handleDirectScrape = async () => {
    const raw = directUrl.trim();
    if (!raw) {
      showToast('Veuillez saisir une URL ou un identifiant d\'animé', 'error');
      return;
    }

    const useAnimeSama = raw.includes('anime-sama.') || (!raw.includes('french-manga') && !/^\d+$/.test(raw) && animeSource === 'anime-sama');
    setIsDirectScraping(true);
    try {
      const res = await fetch(useAnimeSama ? '/api/anime-sama/inspect' : '/api/french-manga/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(useAnimeSama ? { url: raw, slug: raw } : { url: raw })
      });
      const data = await res.json();
      if (data.success && data.mediaItem) {
        setInspectingItem(data.mediaItem);
        setActiveSeasonIdx(0);
        setActiveEpIdx(0);
        setInspectLogs(data.logs || []);
        setInspectModalOpen(true);
        const totalSeasons = data.mediaItem.seasons?.length || 1;
        const totalEps = data.mediaItem.seasons?.reduce((acc: number, s: any) => acc + (s.episodes?.length || 0), 0) || 1;
        showToast(`⛩️ "${data.mediaItem.title}" scrapé avec succès (${totalSeasons} saison(s), ${totalEps} épisodes multi-lecteurs) !`, 'success');
      } else {
        showToast(data.error || 'Impossible d\'extraire cet animé', 'error');
      }
    } catch (err: any) {
      showToast(`Erreur : ${err.message}`, 'error');
    } finally {
      setIsDirectScraping(false);
    }
  };

  // Inspect Single Item from List
  const handleInspectItem = async (item: FrenchMangaItem) => {
    const isAs = item.sourceSite === 'anime-sama' || item.url.includes('anime-sama.') || animeSource === 'anime-sama';
    setIsInspectLoading(true);
    setInspectModalOpen(true);
    setInspectingItem(null);
    setInspectLogs([`[Inspect] Chargement de "${item.title}" depuis ${isAs ? 'Anime-Sama' : 'French-Manga'}...`]);

    try {
      const res = await fetch(isAs ? '/api/anime-sama/inspect' : '/api/french-manga/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isAs ? { url: item.url, slug: item.newsId, title: item.title } : { url: item.url, newsId: item.newsId, title: item.title })
      });
      const data = await res.json();
      if (data.success && data.mediaItem) {
        setInspectingItem(data.mediaItem);
        setActiveSeasonIdx(0);
        setActiveEpIdx(0);
        setInspectLogs(data.logs || []);
      } else {
        showToast(data.error || 'Erreur lors de l\'inspection', 'error');
        setInspectModalOpen(false);
      }
    } catch (err: any) {
      showToast(`Erreur : ${err.message}`, 'error');
      setInspectModalOpen(false);
    } finally {
      setIsInspectLoading(false);
    }
  };

  // Single 1-Click Grab
  const handleSingleGrab = async (item: FrenchMangaItem) => {
    const isAs = item.sourceSite === 'anime-sama' || item.url.includes('anime-sama.') || animeSource === 'anime-sama';
    showToast(`⏳ Extraction de "${item.title}" depuis ${isAs ? 'Anime-Sama' : 'French-Manga'}...`, 'info');
    try {
      const res = await fetch(isAs ? '/api/anime-sama/grab' : '/api/french-manga/grab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: item.url,
          ...(isAs ? { slug: item.newsId } : { newsId: item.newsId }),
          title: item.title,
          publishImmediately,
          notifyOnImport
        })
      });
      const data = await res.json();
      if (data.success && data.item) {
        if (data.alreadyExisted) {
          showToast(`ℹ️ "${data.item.title}" est déjà présent dans le catalogue.`, 'info');
        } else {
          onImportItems([data.item]);
          const totalSeasons = data.item.seasons?.length || 1;
          const totalEps = data.item.seasons?.reduce((acc: number, s: any) => acc + (s.episodes?.length || 0), 0) || 1;
          showToast(`✅ "${data.item.title}" (${totalSeasons} saison(s), ${totalEps} épisodes VF+VOSTFR) importé avec succès !`, 'success');
        }
      } else {
        showToast(data.error || 'Échec de l\'importation', 'error');
      }
    } catch (err: any) {
      showToast(`Erreur : ${err.message}`, 'error');
    }
  };

  // Selection Toggle
  const handleToggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === unimportedItems.length && unimportedItems.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(unimportedItems.map(i => i.id)));
    }
  };

  // Batch Mass Import
  const handleBatchImport = async () => {
    const targetItems = visibleItems.filter(i => selectedIds.has(i.id));
    if (targetItems.length === 0) {
      showToast('Veuillez sélectionner au moins un animé à importer', 'error');
      return;
    }

    const srcLabel = animeSource === 'anime-sama' ? 'Anime-Sama' : 'French-Manga';
    setIsBatchImporting(true);
    setBatchProgress({
      current: 0,
      total: targetItems.length,
      title: `Initialisation du moteur d'import de masse ${srcLabel}...`,
      logs: [`[${srcLabel}] Démarrage de l'extraction par lot pour ${targetItems.length} animé(s)...`],
      importedCount: 0,
      skippedCount: 0,
      isDone: false
    });

    const importedItemsAccumulator: MediaItem[] = [];
    let importedCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < targetItems.length; i++) {
      const it = targetItems[i];
      setBatchProgress(prev => prev ? {
        ...prev,
        current: i + 1,
        title: `[${i + 1}/${targetItems.length}] Scraping de "${it.title}"...`,
        logs: [...prev.logs, `-> Extraction de l'API des épisodes et des lecteurs pour "${it.title}"...`]
      } : null);

      try {
        const isAs = it.sourceSite === 'anime-sama' || it.url.includes('anime-sama.') || animeSource === 'anime-sama';
        const res = await fetch(isAs ? '/api/anime-sama/grab' : '/api/french-manga/grab', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: it.url,
            ...(isAs ? { slug: it.newsId } : { newsId: it.newsId }),
            title: it.title,
            publishImmediately,
            notifyOnImport
          })
        });
        const data = await res.json();
        if (data.success && data.item) {
          if (data.alreadyExisted) {
            skippedCount++;
            setBatchProgress(prev => prev ? {
              ...prev,
              skippedCount,
              logs: [...prev.logs, `ℹ️ Déjà présent : "${it.title}" ignoré pour éviter les doublons.`]
            } : null);
          } else {
            importedCount++;
            importedItemsAccumulator.push(data.item);
            setBatchProgress(prev => prev ? {
              ...prev,
              importedCount,
              logs: [...prev.logs, `✅ Succès : "${it.title}" importé avec ${data.item.seasons?.[0]?.episodes?.length || 1} épisodes multi-lecteurs.`]
            } : null);
          }
        }
      } catch (err: any) {
        setBatchProgress(prev => prev ? {
          ...prev,
          logs: [...prev.logs, `⚠️ Erreur sur "${it.title}" : ${err.message}`]
        } : null);
      }
    }

    if (importedItemsAccumulator.length > 0) {
      onImportItems(importedItemsAccumulator);
    }

    setSelectedIds(new Set());
    setBatchProgress(prev => prev ? {
      ...prev,
      isDone: true,
      title: `Import de masse terminé ! (${importedCount} ajoutés, ${skippedCount} doublons évités).`
    } : null);

    showToast(`🎉 Importation de masse terminée : ${importedCount} animé(s) importé(s) !`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Source Site Architecture */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#120a1c] via-[#1a0f28] to-[#0f172a] border border-orange-500/20 p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-orange-500/10 to-red-500/10 rounded-full blur-3xl -z-10" />
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30">
              <Flame className="w-5 h-5 fill-white" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bebas tracking-wide text-white">
              Studio d'importation
            </h1>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <a
              href={animeSource === 'anime-sama' ? 'https://anime-sama.tv/catalogue/' : 'https://w16.french-manga.net/'}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 text-xs font-bold border border-zinc-700/80 transition-all cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-orange-400" />
              <span>Ouvrir {animeSource === 'anime-sama' ? 'Anime-Sama' : 'French-Manga'}</span>
            </a>

            <button
              onClick={() => handleTabChange('popular')}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white text-xs font-bold shadow-lg shadow-orange-600/30 transition-all cursor-pointer active:scale-95"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Actualiser le Catalogue</span>
            </button>
          </div>
        </div>

        {/* Sélecteur de Source Animé : Anime-Sama vs French-Manga */}
        <div className="mt-5 p-3 rounded-2xl bg-black/40 border border-zinc-800/90 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-zinc-300 flex items-center gap-2">
            <span className="text-indigo-400">⚡ Source de scraping Animés :</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSwitchAnimeSource('anime-sama')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                animeSource === 'anime-sama'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/40'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
              }`}
            >
              <span>🔥 Anime-Sama (anime-sama.tv)</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">Recommandé</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchAnimeSource('french-manga')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                animeSource === 'french-manga'
                  ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30 border border-orange-400/40'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
              }`}
            >
              <span>🎌 French-Manga (w16.french-manga.net)</span>
            </button>
          </div>
        </div>

        {/* Mode Selector: Par Catégories / Par Mots-Clés / Par Lien Direct */}
        <div className="mt-6 pt-6 border-t border-zinc-800/80 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setBrowseMode('category')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              browseMode === 'category'
                ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30'
                : 'bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>1. Par Catégories & Genres Sources</span>
          </button>

          <button
            onClick={() => setBrowseMode('keywords')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              browseMode === 'keywords'
                ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30'
                : 'bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800'
            }`}
          >
            <Hash className="w-3.5 h-3.5 text-amber-300" />
            <span>2. Par Mots-Clés & Titres Populaires</span>
          </button>

          <button
            onClick={() => setBrowseMode('direct')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              browseMode === 'direct'
                ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30'
                : 'bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800'
            }`}
          >
            <LinkIcon className="w-3.5 h-3.5 text-orange-400" />
            <span>3. Par Lien Direct / NewsID</span>
          </button>
        </div>

        {/* Dynamic Mode Panel */}
        {browseMode === 'direct' && (
          <div className="mt-4 p-4 rounded-2xl bg-black/40 border border-orange-500/30 space-y-3">
            <div className="text-xs font-bold text-orange-400 flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 fill-orange-400" />
              <span>
                {animeSource === 'anime-sama'
                  ? 'Saisissez un lien officiel Anime-Sama ou un slug (ex: https://anime-sama.tv/catalogue/solo-leveling/)'
                  : 'Saisissez un lien complet ou un ID (ex: https://w16.french-manga.net/index.php?newsid=1499021)'}
              </span>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <LinkIcon className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleDirectScrape()}
                  placeholder={
                    animeSource === 'anime-sama'
                      ? 'Ex: https://anime-sama.tv/catalogue/solo-leveling/ ou vinland-saga...'
                      : 'Ex: https://w16.french-manga.net/index.php?newsid=1499021 ou 1498408...'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-black/60 border border-zinc-700 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition-all font-mono"
                />
              </div>
              <button
                onClick={handleDirectScrape}
                disabled={isDirectScraping || !directUrl.trim()}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-600/20 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {isDirectScraping ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Extraction en direct...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Scraper l'Animé en Direct</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {browseMode === 'keywords' && (
          <div className="mt-4 p-4 rounded-2xl bg-black/40 border border-zinc-800 space-y-3">
            <div className="text-xs font-bold text-zinc-300 flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-amber-300" />
              <span>Suggestions de Mots-Clés & Franchises Animés (cliquez pour scraper en direct) :</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {ANIME_KEYWORD_PRESETS.map((kw) => (
                <button
                  key={kw}
                  onClick={() => {
                    setSearchQuery(kw);
                    setCurrentPage(1);
                    handleSearch(kw, 1);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-900/90 hover:bg-orange-600 text-zinc-300 hover:text-white border border-zinc-700/80 transition-all cursor-pointer active:scale-95"
                >
                  #{kw}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Category Tabs (Structured from source site: Genres, Themes, Versions, Status) */}
      {browseMode === 'category' && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2 px-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-orange-400" />
            <span>Explorer par Catégories {animeSource === 'anime-sama' ? 'Anime-Sama' : 'French-Manga'}</span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {CATEGORY_TABS.filter((t) => animeSource !== 'anime-sama' || !t.fmOnly).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                    isActive
                      ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30 scale-[1.02]'
                      : 'bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800/80'
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search Bar & Mass Actions Toolbar */}
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-4 flex flex-col lg:flex-row items-center justify-between gap-4">
        {/* Live Search Input */}
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              const val = e.target.value;
              setSearchQuery(val);
              setCurrentPage(1);
              if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
              searchTimerRef.current = setTimeout(() => {
                handleSearch(val, 1);
              }, 350);
            }}
            placeholder={
              animeSource === 'anime-sama'
                ? 'Rechercher un animé sur Anime-Sama...'
                : 'Filtrer ou rechercher un animé sur French-Manga...'
            }
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700/80 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => {
                if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
                setSearchQuery('');
                setCurrentPage(1);
                fetchCategoryItems(activeTab, 1);
              }}
              className="absolute right-3 top-3 text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Batch Selection Controls */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
          {animeSource === 'french-manga' && (
            <select
              value={pagesToLoad}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10) || 4;
                setPagesToLoad(val);
                if (!searchQuery.trim() && activeTab !== 'popular') {
                  fetchCategoryItems(activeTab, currentPage, val);
                }
              }}
              className="px-3 py-2 rounded-xl bg-zinc-900 text-zinc-200 text-xs font-semibold border border-zinc-700 outline-none cursor-pointer"
              title="Nombre d'animés à charger par lot"
            >
              <option value={1}>Lot : ~15 animés (1 page)</option>
              <option value={4}>Lot : ~60 animés (4 pages)</option>
              <option value={6}>Lot : ~90 animés (6 pages)</option>
              <option value={10}>Lot : ~150 animés (10 pages)</option>
              <option value={20}>Lot : ~300 animés (20 pages)</option>
              <option value={35}>Lot : ~500 animés (Turbo + Garde-fou IP)</option>
              <option value={65}>Lot : ~1 000 animés (Max + Garde-fou IP)</option>
            </select>
          )}

          <button
            onClick={handleToggleSelectAll}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold border border-zinc-700 transition-all cursor-pointer"
          >
            {selectedIds.size === unimportedItems.length && unimportedItems.length > 0 ? (
              <CheckSquare className="w-4 h-4 text-orange-400" />
            ) : (
              <Square className="w-4 h-4 text-zinc-400" />
            )}
            <span>
              {selectedIds.size === unimportedItems.length && unimportedItems.length > 0
                ? 'Tout Désélectionner'
                : `Sélectionner nouveaux (${unimportedItems.length})`}
            </span>
          </button>

          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800">
            <input
              type="checkbox"
              checked={publishImmediately}
              onChange={(e) => setPublishImmediately(e.target.checked)}
              className="rounded bg-zinc-800 border-zinc-700 text-emerald-500 focus:ring-0 w-4 h-4 cursor-pointer"
            />
            <span className="font-semibold">Publier immédiatement</span>
          </label>

          <label className="flex items-center gap-2 text-xs text-rose-200 cursor-pointer select-none bg-zinc-900 px-3 py-2 rounded-xl border border-rose-500/40">
            <input
              type="checkbox"
              checked={notifyOnImport}
              onChange={(e) => setNotifyOnImport(e.target.checked)}
              className="rounded accent-rose-500 w-4 h-4 cursor-pointer"
            />
            <span className="font-bold">🔔 Envoyer la notification push automatique</span>
          </label>

          <button
            onClick={() => {
              loadMigrationStatus();
              setShowMigrationModal(true);
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-bold text-xs border border-zinc-700 transition-all cursor-pointer"
            title="Voir les animés déjà migrés vs ceux qui ne le sont pas encore"
          >
            <span>
              📊 Suivi : {migrationStatus ? `${migrationStatus.migratedCount}/${migrationStatus.totalAnimes}` : '...'}
            </span>
            {migrationStatus && migrationStatus.pendingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black">
                {migrationStatus.pendingCount} restants
              </span>
            )}
          </button>

          <button
            onClick={handleMigrateAllToAnimeSama}
            disabled={isMigratingAnimeSama}
            title="Ajoute automatiquement les serveurs Anime-Sama (ansembed, VOE, Uqload) en Serveur 1 sur tous les animés déjà importés sans perdre aucune donnée"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isMigratingAnimeSama ? 'animate-spin' : ''}`} />
            <span>{isMigratingAnimeSama ? migrateStatusText : '🔄 Migrer vers Anime-Sama'}</span>
          </button>

          <button
            onClick={handleBatchImport}
            disabled={selectedIds.size === 0 || isBatchImporting}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
          >
            <DownloadCloud className="w-4 h-4" />
            <span>Importer la sélection ({selectedIds.size})</span>
          </button>
        </div>
      </div>

      {/* Loading state indicator */}
      {(isLoading || isSearching) && (
        <div className="py-12 flex flex-col items-center justify-center gap-3 text-zinc-400">
          <RefreshCw className="w-8 h-8 text-orange-500 animate-spin" />
          <p className="text-xs font-semibold">
            {animeSource === 'anime-sama'
              ? 'Synchronisation des animés depuis Anime-Sama (https://anime-sama.tv)...'
              : 'Synchronisation des animés depuis French-Manga (https://w16.french-manga.net)...'}
          </p>
        </div>
      )}

      {/* Filter Pills: Tous | À importer | Déjà au catalogue */}
      {!isLoading && !isSearching && items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCatalogFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              catalogFilter === 'all'
                ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
            }`}
          >
            Tous ({items.length})
          </button>
          <button
            onClick={() => setCatalogFilter('unimported')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              catalogFilter === 'unimported'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
            }`}
          >
            À importer ({unimportedItems.length})
          </button>
          <button
            onClick={() => setCatalogFilter('duplicates')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              catalogFilter === 'duplicates'
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
            }`}
          >
            Déjà au catalogue ({duplicateItems.length})
          </button>
        </div>
      )}

      {/* Anime Cards Grid */}
      {!isLoading && !isSearching && (
        <>
          {visibleItems.length === 0 ? (
            <div className="py-16 text-center space-y-3 bg-[#12141d] rounded-3xl border border-zinc-800">
              <AlertCircle className="w-12 h-12 text-zinc-500 mx-auto" />
              <div className="text-white font-bold text-sm">Aucun nouvel animé à importer pour cette sélection</div>
              <p className="text-xs text-zinc-400">Les animés déjà présents dans votre base sont masqués. Changez de page, d'onglet ou de recherche.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {visibleItems.map((item) => {
                const isSelected = selectedIds.has(item.id);
                const inCatalog = isItemInCatalog(item.title);

                return (
                  <div
                    key={item.id}
                    className={`group relative rounded-2xl overflow-hidden bg-[#12141d] border transition-all duration-200 flex flex-col ${
                      isSelected
                        ? 'border-orange-500 ring-2 ring-orange-500/40 shadow-xl shadow-orange-500/20'
                        : 'border-zinc-800/80 hover:border-zinc-700'
                    }`}
                  >
                    {/* Poster Frame */}
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-950">
                      <img
                        src={resolveAnimePosterSrc(item.poster)}
                        alt={item.title}
                        loading="lazy"
                        onError={(e) => {
                          const img = e.currentTarget;
                          const step = img.dataset.fallbackStep || '0';
                          if (step === '0' && item.newsId) {
                            img.dataset.fallbackStep = '1';
                            img.src = `https://cdn.jsdelivr.net/gh/Anime-Sama/IMG@img/contenu/thumb/${item.newsId}0.webp`;
                          } else if (step === '1' && item.newsId) {
                            img.dataset.fallbackStep = '2';
                            img.src = `https://raw.githubusercontent.com/Anime-Sama/IMG/img/contenu/${item.newsId}.jpg`;
                          } else if (step === '2' && item.newsId) {
                            img.dataset.fallbackStep = '3';
                            img.src = `https://raw.githubusercontent.com/Anime-Sama/IMG/img/contenu/${item.newsId}0.jpg`;
                          } else {
                            img.style.opacity = '0.2';
                          }
                        }}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />

                      {/* Top Badges */}
                      <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-black/80 backdrop-blur-md text-orange-400 border border-orange-500/30">
                          {item.version || 'VF + VOSTFR'}
                        </span>

                        {inCatalog ? (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-emerald-600/90 text-white border border-emerald-400/40">
                            Déjà au catalogue
                          </span>
                        ) : item.eps ? (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-black/80 backdrop-blur-md text-white border border-white/20">
                            {item.eps}
                          </span>
                        ) : null}
                      </div>

                      {/* Selection Checkbox */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSelect(item.id);
                        }}
                        className="absolute bottom-2 left-2 p-1.5 rounded-xl bg-black/80 backdrop-blur-md text-white hover:bg-orange-600 transition-all border border-white/20 cursor-pointer"
                        title={isSelected ? 'Désélectionner' : 'Sélectionner pour import de masse'}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-orange-400" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-400" />
                        )}
                      </button>

                      {/* Already in Catalog Badge */}
                      {inCatalog && (
                        <div className="absolute top-2 right-2">
                          <span className="px-2 py-0.5 rounded-lg text-[9.5px] font-black bg-emerald-500 text-black flex items-center gap-1 shadow-lg">
                            <Check className="w-3 h-3 stroke-[3]" />
                            CATALOGUE
                          </span>
                        </div>
                      )}

                      {/* Hover Overlay with Action Buttons */}
                      <div className="absolute inset-0 bg-black/75 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center gap-2 p-3">
                        <button
                          onClick={() => handleInspectItem(item)}
                          className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-orange-600/30 transition-all cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspecter</span>
                        </button>

                        <button
                          onClick={() => handleSingleGrab(item)}
                          className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold text-xs flex items-center justify-center gap-1.5 border border-zinc-700 transition-all cursor-pointer"
                        >
                          <DownloadCloud className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Importer 1-Clic</span>
                        </button>
                      </div>
                    </div>

                    {/* Metadata Details */}
                    <div className="p-3 flex-1 flex flex-col justify-between space-y-1">
                      <div className="font-bold text-xs text-white line-clamp-2 leading-snug" title={item.title}>
                        {item.title}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1">
                        <span>{item.year || 2025}</span>
                        <span className="text-orange-400 font-semibold font-mono text-[10px]">
                          {item.newsId ? `#${item.newsId}` : 'HD'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Controls */}
          {items.length > 0 && (() => {
            const maxPages = animeSource === 'anime-sama' ? Math.max(1, totalPages) : Math.max(5, currentPage);
            const pageButtons: Array<number | 'ellipsis'> = [];
            if (animeSource === 'anime-sama') {
              const seenP = new Set<number>();
              const candidates = [1, currentPage - 1, currentPage, currentPage + 1, maxPages]
                .filter((n) => n >= 1 && n <= maxPages)
                .sort((a, b) => a - b);
              let prevP = 0;
              for (const n of candidates) {
                if (seenP.has(n)) continue;
                if (prevP > 0 && n - prevP > 1) pageButtons.push('ellipsis');
                pageButtons.push(n);
                seenP.add(n);
                prevP = n;
              }
            } else {
              pageButtons.push(1, 2, 3, 4, 5);
            }
            const nextDisabled = animeSource === 'anime-sama' && (!hasNextPage && currentPage >= maxPages);

            return (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-bold border border-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  Page Précédente
                </button>

                <div className="flex items-center gap-1">
                  {pageButtons.map((entry, idx) =>
                    entry === 'ellipsis' ? (
                      <span key={`el-${idx}`} className="px-1.5 text-xs text-zinc-500 font-bold">
                        ...
                      </span>
                    ) : (
                      <button
                        key={entry}
                        onClick={() => handlePageChange(entry)}
                        className={`w-9 h-9 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          currentPage === entry
                            ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30'
                            : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white border border-zinc-800'
                        }`}
                      >
                        {entry}
                      </button>
                    )
                  )}
                </div>

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={nextDisabled}
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-bold border border-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  Page Suivante
                </button>

                {animeSource === 'anime-sama' && (
                  <span className="ml-2 px-3 py-1.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-[11px] font-bold text-zinc-400">
                    Page {currentPage} / {maxPages}
                  </span>
                )}
              </div>
            );
          })()}
        </>
      )}

      {/* DEEP INSPECTOR & PLAYER TESTER MODAL */}
      {inspectModalOpen && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setInspectModalOpen(false); }}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#10121a] border border-orange-500/30 rounded-3xl overflow-hidden shadow-2xl">
            {/* Header / Hero Backdrop */}
            <div className="relative h-56 shrink-0 w-full overflow-hidden bg-zinc-950">
              {inspectingItem?.backdrop && (
                <img
                  src={resolveAnimePosterSrc(inspectingItem.backdrop)}
                  alt={inspectingItem.title}
                  className="w-full h-full object-cover opacity-35 filter blur-[1px]"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#10121a] via-[#10121a]/60 to-transparent" />

              <button
                onClick={() => setInspectModalOpen(false)}
                className="absolute top-4 right-4 z-20 flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-black shadow-lg transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Fermer</span>
              </button>

              {/* Title & Meta Info */}
              <div className="absolute bottom-4 left-6 right-6 flex items-end gap-5">
                {inspectingItem?.poster && (
                  <img
                    src={resolveAnimePosterSrc(inspectingItem.poster)}
                    alt={inspectingItem.title}
                    className="w-24 sm:w-28 aspect-[2/3] object-cover rounded-2xl border-2 border-orange-500/50 shadow-2xl shrink-0"
                  />
                )}
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-black bg-orange-600 text-white">
                      {animeSource === 'anime-sama' ? 'ANIME-SAMA' : 'FRENCH-MANGA'}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg text-xs font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                      {inspectingItem?.year || 2025}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg text-xs font-bold bg-zinc-800 text-emerald-400 border border-emerald-500/30">
                      ⭐ 9.3/10
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black text-white truncate">
                    {inspectingItem?.title || 'Inspection en cours...'}
                  </h2>

                  <div className="flex flex-wrap gap-1.5">
                    {(inspectingItem?.genres || ['Animation', 'Shōnen', 'Action']).map((g, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white/10 text-zinc-300">
                        {g}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {isInspectLoading && !inspectingItem ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-zinc-400">
                  <RefreshCw className="w-8 h-8 text-orange-500 animate-spin" />
                  <p className="text-xs font-semibold">Extraction complète des saisons, épisodes et passerelles vidéo embeds...</p>
                </div>
              ) : (
                <>
                  {/* Synopsis */}
                  <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800/80 space-y-1.5">
                    <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Synopsis Officiel</div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {inspectingItem?.synopsis}
                    </p>
                  </div>

                  {/* Season & Episode Selector */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <Tv className="w-4 h-4 text-orange-400" />
                        <span>Saisons & Épisodes ({inspectingItem?.seasons?.[activeSeasonIdx]?.episodes?.length || 0} épisodes)</span>
                      </div>

                      {/* Language Switcher */}
                      <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                        <button
                          onClick={() => setActiveLang('VF')}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            activeLang === 'VF'
                              ? 'bg-orange-600 text-white shadow'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          🎙️ VF
                        </button>
                        <button
                          onClick={() => setActiveLang('VOSTFR')}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            activeLang === 'VOSTFR'
                              ? 'bg-orange-600 text-white shadow'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          🇯🇵 VOSTFR
                        </button>
                      </div>
                    </div>

                    {/* Episodes Grid Buttons */}
                    <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1 scrollbar-thin">
                      {(inspectingItem?.seasons?.[activeSeasonIdx]?.episodes || []).map((ep, idx) => {
                        const isEpActive = activeEpIdx === idx;
                        return (
                          <button
                            key={ep.id || idx}
                            onClick={() => setActiveEpIdx(idx)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isEpActive
                                ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30 scale-105'
                                : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800'
                            }`}
                          >
                            Ép. {ep.episodeNumber || (idx + 1)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Episode & Real Video Embed Servers */}
                  {inspectingItem?.seasons?.[activeSeasonIdx]?.episodes?.[activeEpIdx] && (
                    <div className="p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-black text-white">
                            {inspectingItem.seasons[activeSeasonIdx].episodes[activeEpIdx].title}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {inspectingItem.seasons[activeSeasonIdx].episodes[activeEpIdx].synopsis}
                          </div>
                        </div>

                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                          {inspectingItem.seasons[activeSeasonIdx].episodes[activeEpIdx].servers?.length || 0} Serveurs Disponibles
                        </span>
                      </div>

                      {/* Server Buttons List */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                        {(inspectingItem.seasons[activeSeasonIdx].episodes[activeEpIdx].servers || [])
                          .filter(s => !activeLang || s.language === activeLang || s.language === 'MULTI')
                          .map((srv, srvIdx) => (
                            <div
                              key={srv.id || srvIdx}
                              className="p-3 rounded-xl bg-black/60 border border-zinc-800 flex items-center justify-between gap-3"
                            >
                              <div className="space-y-0.5">
                                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                  <span>{srv.name}</span>
                                </div>
                                <div className="text-[10px] font-mono text-zinc-400 truncate max-w-[200px]">
                                  {srv.embedUrl}
                                </div>
                              </div>

                              <button
                                onClick={() => {
                                  if (onTestPlayer && inspectingItem) {
                                    const testItem: MediaItem = {
                                      ...inspectingItem,
                                      servers: [srv],
                                      seasons: inspectingItem.seasons
                                    };
                                    onTestPlayer(testItem);
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center gap-1 shadow cursor-pointer shrink-0"
                              >
                                <Play className="w-3 h-3 fill-white" />
                                <span>Tester</span>
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons Footer */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-zinc-800">
                    <button
                      onClick={() => setInspectModalOpen(false)}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs cursor-pointer"
                    >
                      Fermer l'inspecteur
                    </button>

                    <button
                      onClick={() => {
                        if (inspectingItem) {
                          onImportItems([inspectingItem]);
                          showToast(`✅ "${inspectingItem.title}" importé dans le catalogue !`, 'success');
                          setInspectModalOpen(false);
                        }
                      }}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Ajouter au Catalogue & Synchroniser Mobile</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BATCH IMPORT PROGRESS MODAL */}
      {isBatchImporting && batchProgress && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#12141d] border border-orange-500/40 rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-orange-600/20 text-orange-400">
                  <Flame className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    Importation de Masse {animeSource === 'anime-sama' ? 'Anime-Sama' : 'French-Manga'}
                  </h3>
                  <p className="text-xs text-zinc-400">Extraction des flux, saisons et métadonnées en cours...</p>
                </div>
              </div>

              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-zinc-800 text-orange-400">
                {batchProgress.current} / {batchProgress.total}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="w-full h-3 bg-zinc-800 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-orange-600 via-red-600 to-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                />
              </div>
              <div className="text-xs text-zinc-300 font-semibold truncate">
                {batchProgress.title}
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-center">
                <div className="text-lg font-black text-emerald-400">{batchProgress.importedCount}</div>
                <div className="text-[11px] text-zinc-400">Animés Importés</div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-center">
                <div className="text-lg font-black text-amber-400">{batchProgress.skippedCount}</div>
                <div className="text-[11px] text-zinc-400">Doublons Évités</div>
              </div>
            </div>

            {/* Live Terminal Logs */}
            <div className="p-3 rounded-2xl bg-black border border-zinc-800 font-mono text-[11px] text-zinc-300 h-36 overflow-y-auto space-y-1 scrollbar-thin">
              {batchProgress.logs.map((log, idx) => (
                <div key={idx} className="leading-relaxed">
                  {log}
                </div>
              ))}
            </div>

            {/* Finish Button */}
            {batchProgress.isDone && (
              <button
                onClick={() => setIsBatchImporting(false)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
              >
                Terminer & Retourner au Studio
              </button>
            )}
          </div>
        </div>
      )}

      {/* ANIME-SAMA MIGRATION STATUS MODAL */}
      {showMigrationModal && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setShowMigrationModal(false); }}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#10121a] border border-indigo-500/30 rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0 bg-zinc-950/60">
              <div>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <span>📊 Suivi Migration Anime-Sama</span>
                  {migrationStatus && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {migrationStatus.migratedCount} / {migrationStatus.totalAnimes} migrés
                    </span>
                  )}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Distinguez en temps réel les animés déjà basculés sur Anime-Sama de ceux qui restent à migrer.
                </p>
              </div>
              <button
                onClick={() => setShowMigrationModal(false)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-black cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Fermer</span>
              </button>
            </div>

            <div className="px-5 pt-3 flex items-center gap-2 border-b border-zinc-800/80 shrink-0">
              <button
                onClick={() => setMigrationModalTab('pending')}
                className={`px-4 py-2 text-xs font-black rounded-t-xl border-b-2 transition-all cursor-pointer ${
                  migrationModalTab === 'pending'
                    ? 'border-amber-400 text-amber-300 bg-amber-500/10'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                ⚠️ Non migrés ({migrationStatus?.pendingCount ?? 0})
              </button>
              <button
                onClick={() => setMigrationModalTab('migrated')}
                className={`px-4 py-2 text-xs font-black rounded-t-xl border-b-2 transition-all cursor-pointer ${
                  migrationModalTab === 'migrated'
                    ? 'border-emerald-400 text-emerald-300 bg-emerald-500/10'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                ✅ Déjà migrés ({migrationStatus?.migratedCount ?? 0})
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-2.5">
              {!migrationStatus ? (
                <div className="py-12 text-center text-xs text-zinc-400">Chargement de l'état de migration...</div>
              ) : migrationModalTab === 'pending' ? (
                migrationStatus.pending.length === 0 ? (
                  <div className="py-12 text-center text-sm font-bold text-emerald-400">
                    🎉 100 % des animés de votre catalogue ont déjà été migrés vers Anime-Sama !
                  </div>
                ) : (
                  migrationStatus.pending.map((a) => (
                    <div key={a.id} className="p-3 rounded-2xl bg-zinc-900/80 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">{a.title}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          Serveurs actuels : <span className="text-amber-300 font-mono">{a.hosts.join(', ') || 'aucun'}</span> • {a.seasonsCount} saison(s)
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={slugOverrides[a.id] || ''}
                          onChange={(e) => setSlugOverrides((prev) => ({ ...prev, [a.id]: e.target.value }))}
                          placeholder="slug optionnel (ex: one-piece)"
                          className="w-44 bg-black/60 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-[11px] text-white font-mono"
                        />
                        <button
                          onClick={() => handleMigrateSingleAnime(a.id)}
                          disabled={migratingSingleId === a.id}
                          className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {migratingSingleId === a.id ? 'Migration...' : 'Migrer'}
                        </button>
                      </div>
                    </div>
                  ))
                )
              ) : (
                migrationStatus.migrated.map((a) => (
                  <div key={a.id} className="p-3 rounded-2xl bg-zinc-900/60 border border-emerald-500/20 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">{a.title}</div>
                      <div className="text-[11px] text-emerald-400 mt-0.5 font-mono">
                        Serveur principal : {a.mainHost} • Tous : {a.hosts.join(', ')}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black shrink-0">
                      ✅ Migré
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
