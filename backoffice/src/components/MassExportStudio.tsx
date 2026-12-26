import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Sparkles,
  Download,
  Check,
  CheckCircle2,
  Film,
  Tv,
  Layers,
  User,
  Tag,
  SlidersHorizontal,
  RefreshCw,
  AlertCircle,
  Play,
  ArrowRight,
  ExternalLink,
  Shield,
  Eye,
  X,
  ListFilter,
  CheckSquare,
  Square,
  Radio,
  Tv2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Flame,
  Globe2,
  Upload
} from 'lucide-react';
import { MediaItem, Season, Episode } from '../types/streaming';
import { safeJsonStringify } from '../utils/safeJson';
import { AnimeSamaStudio } from './AnimeSamaStudio';
import { FrenchMangaStudio } from './FrenchMangaStudio';
import { NightAutopilotBar } from './NightAutopilotBar';

export interface SourceSearchResult {
  newsId: string;
  title: string;
  seriesBaseTitle?: string;
  seasonNumber?: number;
  year?: number;
  poster: string;
  url: string;
  type: 'movie' | 'series';
  quality?: string;
  platform?: string;
  platforms?: string[];
  alreadyImported?: boolean;
  existingCatalogTitle?: string;
}

const STREAMING_PLATFORM_PRESETS = [
  { id: 'netflix', label: 'NETFLIX', badgeClass: 'bg-red-600 text-white border-red-500' },
  { id: 'disney', label: 'Disney+', badgeClass: 'bg-blue-700 text-white border-blue-500' },
  { id: 'prime', label: 'Prime Video', badgeClass: 'bg-sky-500 text-black border-sky-400' },
  { id: 'apple', label: 'Apple TV+', badgeClass: 'bg-zinc-200 text-black border-white' },
  { id: 'kdrama', label: 'K-Drama', badgeClass: 'bg-rose-600 text-white border-rose-400' },
  { id: 'paramount', label: 'Paramount+', badgeClass: 'bg-indigo-600 text-white border-indigo-400' },
  { id: 'hbo', label: 'HBO Max', badgeClass: 'bg-purple-700 text-white border-purple-500' },
  { id: 'hulu', label: 'Hulu', badgeClass: 'bg-emerald-500 text-black border-emerald-400' },
  { id: 'starz', label: 'STARZ', badgeClass: 'bg-zinc-800 text-white border-zinc-500' },
];

// Anti-redundancy helper to compare titles
function normalizeTitleForCompare(t: string): string {
  if (!t) return '';
  return t
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s*-\s*saison\s*\d+.*$/i, '')
    .replace(/\s*saison\s*\d+.*$/i, '')
    .replace(/\s*season\s*\d+.*$/i, '')
    .replace(/\s*\(\d{4}\)/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

interface MassExportStudioProps {
  catalog: MediaItem[];
  onImportCompleted: (importedItems: MediaItem[]) => void;
  onTestPlayer: (item: MediaItem) => void;
  onSwitchToFrontOffice: () => void;
  showToast: (msg: string) => void;
  onOpenRadar?: () => void;
  initialMode?: 'import' | 'export';
}

// Preset popular suggestions
const KEYWORD_PRESETS = [
  'Marvel',
  'Batman',
  'Zombie',
  'Avatar',
  'Star Wars',
  'Fast & Furious',
  'Harry Potter',
  'Guerre',
  'Animation',
  'Post-apocalyptique',
];

const ACTOR_PRESETS = [
  { name: 'Tom Cruise', role: 'Action / Mission Impossible' },
  { name: 'Zendaya', role: 'Dune / Spider-Man' },
  { name: 'Scarlett Johansson', role: 'Marvel / Sci-Fi' },
  { name: 'Leonardo DiCaprio', role: 'Blockbusters / Thrillers' },
  { name: 'Brad Pitt', role: 'Action / Drame' },
  { name: 'Margot Robbie', role: 'Barbie / Suicide Squad' },
  { name: 'Keanu Reeves', role: 'John Wick / Matrix' },
  { name: 'Dwayne Johnson', role: 'Action / Aventure' },
  { name: 'Cillian Murphy', role: 'Oppenheimer / Peaky Blinders' },
];

const SERIES_GENRE_PRESETS = [
  { slug: 'series', name: 'Toutes les Séries TV', icon: '📺', count: 'Nouveautés & Populaires' },
  { slug: 'actions', name: 'Action & Aventure', icon: '💥', count: 'Séries Action & Combat' },
  { slug: 'science-fictions', name: 'Science-Fiction', icon: '🚀', count: 'Séries Sci-Fi & Espace' },
  { slug: 'epouvante-horreurs', name: 'Horreur & Épouvante', icon: '🧟', count: 'Séries Frissons & Zombies' },
  { slug: 'comedies', name: 'Comédie & Sitcoms', icon: '😂', count: 'Séries Humour & Sitcoms' },
  { slug: 'thrillers', name: 'Thriller & Suspense', icon: '🔍', count: 'Séries Enquêtes & Tension' },
  { slug: 'animations', name: 'Animation & Manga', icon: '🎨', count: 'Séries Anime & Mangas' },
  { slug: 'policiers', name: 'Policier & Crime', icon: '🕵️', count: 'Séries Détectives & Cartels' },
  { slug: 'drames', name: 'Drame & Société', icon: '🎭', count: 'Séries Émotion & Destins' },
  { slug: 'fantastiques', name: 'Fantastique & Mythes', icon: '🧙', count: 'Séries Magie & Héroïque' },
  { slug: 'aventures', name: 'Aventure & Grands Espaces', icon: '🗺️', count: 'Séries Quêtes & Survie' },
  { slug: 'romances', name: 'Romance & Sentiments', icon: '❤️', count: 'Séries Love & Sentiments' },
  { slug: 'familles', name: 'Famille & Jeunesse', icon: '👨‍👩‍👧', count: 'Séries Ados & Famille' },
  { slug: 'guerres', name: 'Guerre & Historique', icon: '⚔️', count: 'Séries Conflits & Histoire' },
  { slug: 'series-vf', name: 'Séries en Version Française (VF)', icon: '🇫🇷', count: '100% Audio Français' },
  { slug: 'series-vostfr', name: 'Séries en VOSTFR', icon: '🌐', count: 'Version Originale Sous-Titrée' },
];

const MOVIE_GENRE_PRESETS = [
  { slug: 'films', name: 'Derniers Films Sortis', icon: '🎬', count: 'Nouveautés Box-Office' },
  { slug: 'actions', name: 'Action & Aventure', icon: '💥', count: 'Films Blockbusters Action' },
  { slug: 'science-fictions', name: 'Science-Fiction', icon: '🚀', count: 'Films Sci-Fi & Cyberpunk' },
  { slug: 'epouvante-horreurs', name: 'Horreur & Épouvante', icon: '🧟', count: 'Films Horreur & Gore' },
  { slug: 'comedies', name: 'Comédie & Humour', icon: '😂', count: 'Films Rires & Parodies' },
  { slug: 'thrillers', name: 'Thriller & Suspense', icon: '🔍', count: 'Films Suspense & Mystère' },
  { slug: 'animations', name: 'Animation & Manga', icon: '🎨', count: 'Films Disney, Pixar & Anime' },
  { slug: 'policiers', name: 'Policier & Braquage', icon: '🕵️', count: 'Films Crimes & Enquêtes' },
  { slug: 'drames', name: 'Drame & Émotion', icon: '🎭', count: 'Films Dramatiques & Biopics' },
  { slug: 'fantastiques', name: 'Fantastique', icon: '🧙', count: 'Films Magie & Créatures' },
  { slug: 'aventures', name: 'Aventure & Expéditions', icon: '🗺️', count: 'Films Grands Espaces' },
  { slug: 'romances', name: 'Romance & Sentiments', icon: '❤️', count: 'Films Amour' },
  { slug: 'familles', name: 'Famille & Enfants', icon: '👨‍👩‍👧', count: 'Films Tous Publics' },
  { slug: 'guerres', name: 'Guerre & Historique', icon: '⚔️', count: 'Films Batailles & Histoire' },
];

const ALL_GENRE_PRESETS = [
  { slug: 'series', name: 'Séries TV Complètes', icon: '📺', count: 'Toutes les Séries TV' },
  { slug: 'films', name: 'Derniers Films Sortis', icon: '🎬', count: 'Nouveautés Box-Office' },
  { slug: 'actions', name: 'Action & Aventure', icon: '💥', count: 'Films & Séries Action' },
  { slug: 'science-fictions', name: 'Science-Fiction', icon: '🚀', count: 'Films & Séries Sci-Fi' },
  { slug: 'epouvante-horreurs', name: 'Horreur & Épouvante', icon: '🧟', count: 'Films & Séries Horreur' },
  { slug: 'comedies', name: 'Comédie & Humour', icon: '😂', count: 'Films & Séries Comédie' },
  { slug: 'thrillers', name: 'Thriller & Suspense', icon: '🔍', count: 'Films & Séries Thriller' },
  { slug: 'animations', name: 'Animation & Anime', icon: '🎨', count: 'Films & Séries Anime' },
  { slug: 'policiers', name: 'Policier & Crime', icon: '🕵️', count: 'Films & Séries Policiers' },
  { slug: 'drames', name: 'Drame & Émotion', icon: '🎭', count: 'Films & Séries Drame' },
  { slug: 'fantastiques', name: 'Fantastique', icon: '🧙', count: 'Films & Séries Fantastique' },
  { slug: 'aventures', name: 'Aventure', icon: '🗺️', count: 'Films & Séries Aventure' },
  { slug: 'romances', name: 'Romance', icon: '❤️', count: 'Films & Séries Romance' },
  { slug: 'familles', name: 'Famille & Jeunesse', icon: '👨‍👩‍👧', count: 'Films & Séries Famille' },
  { slug: 'guerres', name: 'Guerre & Historique', icon: '⚔️', count: 'Films & Séries Guerre' },
];

const CATEGORY_PRESETS = ALL_GENRE_PRESETS;

export const MassExportStudio: React.FC<MassExportStudioProps> = ({
  catalog,
  onImportCompleted,
  onTestPlayer,
  onSwitchToFrontOffice,
  showToast,
  onOpenRadar,
  initialMode = 'import',
}) => {
  // Main Studio Mode: 'import' (Extraction & Scraping) vs 'export' (Exporter le catalogue par genre / format)
  const [studioMode, setStudioMode] = useState<'import' | 'export'>(initialMode);
  const [isRestoringJson, setIsRestoringJson] = useState<boolean>(false);
  const [restoreProgress, setRestoreProgress] = useState<{ done: number; total: number } | null>(null);

  // Source Platform for Mass Import: 'french-stream' (Films & Séries) vs 'french-manga' (Animés & Mangas)
  const [sourcePlatform, setSourcePlatform] = useState<'french-stream' | 'french-manga'>('french-stream');

  // MediaType filter: 'all' | 'movie' | 'series'
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'all' | 'movie' | 'series'>('all');

  // Mode selection: keywords, actors, categories, platform
  const [searchMode, setSearchMode] = useState<'keywords' | 'actors' | 'categories' | 'platform'>('categories');
  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
  const [isSyncingPlatforms, setIsSyncingPlatforms] = useState<boolean>(false);
  const [keywordQuery, setKeywordQuery] = useState('Avatar');
  const [actorQuery, setActorQuery] = useState('Tom Cruise');
  const [selectedCategory, setSelectedCategory] = useState('actions');
  const [maxResults, setMaxResults] = useState<number>(35);

  // Pagination states
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageJumpInput, setPageJumpInput] = useState<string>('1');
  const [isDeepScan, setIsDeepScan] = useState<boolean>(false);

  // Dynamic category presets based on target media type
  const currentCategoryPresets = useMemo(() => {
    if (mediaTypeFilter === 'series') return SERIES_GENRE_PRESETS;
    if (mediaTypeFilter === 'movie') return MOVIE_GENRE_PRESETS;
    return ALL_GENRE_PRESETS;
  }, [mediaTypeFilter]);

  // Search execution states
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchResults, setSearchResults] = useState<SourceSearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Export Studio States
  const [exportType, setExportType] = useState<'all' | 'movie' | 'series'>('all');
  const [exportGenre, setExportGenre] = useState<string>('all');
  const [exportStatus, setExportStatus] = useState<'all' | 'published' | 'draft'>('all');
  const [copiedExportFormat, setCopiedExportFormat] = useState<string | null>(null);

  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterType, setFilterType] = useState<'all' | 'unimported' | 'duplicates' | 'movie' | 'series'>('all');

  // Publication destination choice
  const [publishImmediately, setPublishImmediately] = useState<boolean>(true);
  const [notifyOnImport, setNotifyOnImport] = useState<boolean>(false);
  const [activeTurboJobId, setActiveTurboJobId] = useState<string | null>(null);

  // Auto-reconnect to any running VPS Turbo background job on mount
  useEffect(() => {
    fetch('/api/turbo-scrape/active')
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d.job && d.job.status === 'running') {
          setActiveTurboJobId(d.job.id);
          setIsImporting(true);
          setImportProgress({
            current: d.job.processed || 0,
            total: d.job.targetCount || 1,
            currentTitle: d.job.currentTitle || 'Scraping Turbo VPS en cours...',
            logs: d.job.logs || [],
            completedItems: [],
          });
        }
      })
      .catch(() => {});
  }, []);

  // Poll VPS Turbo job while active
  useEffect(() => {
    if (!activeTurboJobId) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/turbo-scrape/status/${activeTurboJobId}`);
        const d = await res.json();
        if (!d?.success || !d.job) return;
        const j = d.job;
        setImportProgress((prev) => ({
          ...prev,
          current: Math.min(j.targetCount || 1, j.importedCount || j.processed || 0),
          total: j.targetCount || 1,
          currentTitle:
            j.status === 'running'
              ? `${j.currentTitle || '...'} (${j.importedCount}/${j.targetCount} importés, ${j.skippedNoServersCount || 0} sans serveur actif)`
              : `Terminé : ${j.importedCount} importé(s)`,
          logs: j.logs || prev.logs,
        }));
        if (j.status !== 'running') {
          setActiveTurboJobId(null);
          setIsImporting(false);
          showToast(
            `✅ Importation Turbo terminée : ${j.importedCount} titre(s) ajouté(s) (${j.skippedNoServersCount || 0} ignoré(s) sans serveur actif).`
          );
          // Refresh catalog snapshot
          fetch('/api/catalog')
            .then((r) => r.json())
            .then((catData) => {
              if (Array.isArray(catData?.catalog)) onImportCompleted([]);
            })
            .catch(() => {});
        }
      } catch {}
    }, 2000);
    return () => clearInterval(timer);
  }, [activeTurboJobId]);

  // Batch import execution states
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    current: number;
    total: number;
    currentTitle: string;
    logs: string[];
    completedItems: MediaItem[];
  }>({
    current: 0,
    total: 0,
    currentTitle: '',
    logs: [],
    completedItems: [],
  });
  const [importCompletedModal, setImportCompletedModal] = useState(false);

  // Series Season & Episode Inspector Modal state
  const [inspectingSeries, setInspectingSeries] = useState<SourceSearchResult | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectedData, setInspectedData] = useState<{
    series: MediaItem;
    seasons: Season[];
    totalSeasons: number;
    totalEpisodes: number;
    alreadyInCatalog?: boolean;
    existingCatalogTitle?: string;
    logs: string[];
  } | null>(null);
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(1);
  const [seasonInclusionMap, setSeasonInclusionMap] = useState<Record<number, boolean>>({});
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [isImportingInspected, setIsImportingInspected] = useState(false);

  // Trigger Deep Multi-Season Inspection for a series
  const handleInspectSeries = async (item: SourceSearchResult, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setInspectingSeries(item);
    setIsInspecting(true);
    setInspectError(null);
    setInspectedData(null);

    try {
      const response = await fetch('/api/series/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newsId: item.newsId,
          url: item.url,
          title: item.title,
        }),
      });

      const data = await response.json();
      if (data.success && data.series) {
        setInspectedData(data);
        const inclusion: Record<number, boolean> = {};
        (data.seasons || []).forEach((s: Season) => {
          inclusion[s.seasonNumber] = true;
        });
        setSeasonInclusionMap(inclusion);
        if (data.seasons && data.seasons.length > 0) {
          setSelectedSeasonNum(data.seasons[0].seasonNumber);
        }
      } else {
        setInspectError(data.error || 'Impossible d\'analyser les saisons et épisodes de cette série');
      }
    } catch (err: any) {
      setInspectError(`Erreur réseau: ${err.message}`);
    } finally {
      setIsInspecting(false);
    }
  };

  // Toggle season inclusion in import
  const handleToggleSeasonInclusion = (seasonNum: number) => {
    setSeasonInclusionMap(prev => ({
      ...prev,
      [seasonNum]: !prev[seasonNum],
    }));
  };

  // Select or Deselect all seasons
  const handleSelectAllSeasons = (select: boolean) => {
    if (!inspectedData?.seasons) return;
    const newMap: Record<number, boolean> = {};
    inspectedData.seasons.forEach((s) => {
      newMap[s.seasonNumber] = select;
    });
    setSeasonInclusionMap(newMap);
  };

  // Import the inspected series with all or selected seasons
  const handleImportInspectedSeries = async () => {
    if (!inspectedData?.series) return;

    const filteredSeasons = (inspectedData.seasons || []).filter(
      (s) => seasonInclusionMap[s.seasonNumber] !== false
    );

    if (filteredSeasons.length === 0) {
      showToast('Veuillez sélectionner au moins une saison à importer');
      return;
    }

    setIsImportingInspected(true);

    const totalEps = filteredSeasons.reduce((acc, s) => acc + (s.episodes?.length || 0), 0);
    const updatedSeries: MediaItem = {
      ...inspectedData.series,
      seasons: filteredSeasons,
      duration: `${filteredSeasons.length} Saison${filteredSeasons.length > 1 ? 's' : ''} • ${totalEps} Épisodes`,
      isPublished: publishImmediately,
      publishedAt: publishImmediately ? new Date().toISOString() : undefined,
    };

    try {
      const response = await fetch('/api/grab-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [updatedSeries],
          publishImmediately,
          notifyOnImport,
        }),
      });

      const resData = await response.json();
      if (resData.success && Array.isArray(resData.imported) && resData.imported.length > 0) {
        const savedItem = resData.imported[0];
        onImportCompleted([savedItem]);
        showToast(`🎉 Série "${savedItem.title}" importée avec succès : ${filteredSeasons.length} saisons et ${totalEps} épisodes !`);
        setInspectingSeries(null);

        // Mark as imported in search results
        setSearchResults(prev =>
          prev.map(r =>
            r.newsId === inspectingSeries?.newsId || (r.seriesBaseTitle && r.seriesBaseTitle === inspectingSeries?.seriesBaseTitle)
              ? { ...r, alreadyImported: true }
              : r
          )
        );
      } else {
        showToast(`Erreur lors de l'enregistrement: ${resData.error || 'Échec serveur'}`);
      }
    } catch (err: any) {
      showToast(`Erreur: ${err.message}`);
    } finally {
      setIsImportingInspected(false);
    }
  };

  // Execute Search on French-Stream Source with multi-page pagination & mediaType support
  const handleExecuteSearch = async (
    pageOverride?: number,
    customMediaType?: 'all' | 'movie' | 'series',
    customCategory?: string,
    customMode?: 'keywords' | 'actors' | 'categories' | 'platform',
    customPlatform?: string | null
  ) => {
    const targetPage = pageOverride !== undefined ? pageOverride : currentPage;
    const targetMediaType = customMediaType || mediaTypeFilter;
    const targetMode = customMode || searchMode;
    const targetCategory = customCategory || selectedCategory;
    const targetPlatform = customPlatform !== undefined ? customPlatform : selectedPlatform;

    setCurrentPage(targetPage);
    setIsSearching(true);
    setSearchError(null);
    setSearchResults([]);
    setSelectedIds(new Set());

    let payload: any = {
      maxResults,
      page: targetPage,
      mediaType: targetMediaType,
      deepScan: isDeepScan,
      excludeImported: true,
    };

    if (targetMode === 'platform' && targetPlatform) {
      payload.type = 'platform';
      payload.platform = targetPlatform;
    } else if (targetMode === 'keywords') {
      if (!keywordQuery.trim()) {
        showToast('Veuillez entrer au moins un mot-clé');
        setIsSearching(false);
        return;
      }
      payload.query = keywordQuery.trim();
      payload.type = 'keyword';
    } else if (targetMode === 'actors') {
      if (!actorQuery.trim()) {
        showToast('Veuillez entrer le nom d\'un acteur ou d\'une actrice');
        setIsSearching(false);
        return;
      }
      payload.query = actorQuery.trim();
      payload.type = 'actor';
    } else {
      payload.category = targetCategory;
      payload.type = 'category';
    }

    try {
      const response = await fetch('/api/search-source', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (data.success && Array.isArray(data.results)) {
        // Anti-redundancy check with normalized title matching against local catalog
        const enrichedResults: SourceSearchResult[] = data.results.map((r: SourceSearchResult) => {
          const normR = normalizeTitleForCompare(r.title || r.seriesBaseTitle || '');
          const clientDuplicate = catalog.some(c => {
            if (c.id === `fs-${r.newsId}`) return true;
            const normC = normalizeTitleForCompare(c.title || c.originalTitle || '');
            return normR && normC && normR.length >= 3 && normR === normC && (!c.type || !r.type || c.type === r.type);
          });

          return {
            ...r,
            alreadyImported: r.alreadyImported || clientDuplicate,
          };
        });

        setSearchResults(enrichedResults);
        setHasSearched(true);

        // Pre-select ONLY non-imported items by default (anti-redundancy guarantee)
        const toSelect = new Set<string>();
        enrichedResults.forEach(r => {
          if (!r.alreadyImported) {
            toSelect.add(r.newsId);
          }
        });
        setSelectedIds(toSelect);

        const dupCount = enrichedResults.filter(r => r.alreadyImported).length;
        if (dupCount > 0 && dupCount === enrichedResults.length) {
          showToast(`Page ${targetPage} : Tous les ${enrichedResults.length} titres sont déjà dans votre catalogue. Cliquez sur "Page suivante" pour voir les nouveautés !`);
        } else if (dupCount > 0) {
          showToast(`Page ${targetPage} : ${enrichedResults.length} vidéos trouvées (${dupCount} déjà dans le catalogue automatiquement cochés)`);
        } else {
          showToast(`Page ${targetPage} : ${enrichedResults.length} vidéos trouvées prêtes à importer !`);
        }
      } else {
        setSearchError(data.error || 'Aucune vidéo trouvée pour cette recherche');
      }
    } catch (err: any) {
      setSearchError(`Erreur réseau: ${err.message}`);
    } finally {
      setIsSearching(false);
    }
  };

  // Selection helpers
  const toggleSelectOne = (item: SourceSearchResult) => {
    if (item.alreadyImported) {
      showToast(`⚠️ "${item.title}" existe déjà dans votre catalogue. Importation bloquée pour éviter les doublons.`);
      return;
    }
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(item.newsId)) {
        next.delete(item.newsId);
      } else {
        next.add(item.newsId);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    const all = new Set<string>();
    filteredResults.forEach(r => {
      if (!r.alreadyImported) {
        all.add(r.newsId);
      }
    });
    setSelectedIds(all);
    if (all.size === 0 && filteredResults.length > 0) {
      showToast('Tous les titres de cette liste existent déjà dans votre catalogue (aucun doublon à importer).');
    }
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  // Filtered results
  const filteredResults = useMemo(() => {
    return searchResults.filter(item => {
      if (filterType === 'unimported') return !item.alreadyImported;
      if (filterType === 'duplicates') return !!item.alreadyImported;
      if (filterType === 'movie') return item.type === 'movie';
      if (filterType === 'series') return item.type === 'series';
      return true;
    });
  }, [searchResults, filterType]);

  const handleSyncAllPlatforms = async () => {
    if (isSyncingPlatforms) return;
    setIsSyncingPlatforms(true);
    showToast('🔄 Indexation des plateformes (Netflix, Disney+, Prime Video, Apple TV+, K-Drama...) sur French-Stream...');
    try {
      const res = await fetch('/api/catalog/sync-platforms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pages: 4 }),
      });
      const data = await res.json();
      if (data?.success) {
        const counts = data.countsByPlatform || {};
        const summary = STREAMING_PLATFORM_PRESETS
          .filter((p) => (counts[p.id] || 0) > 0)
          .map((p) => `${p.label}: ${counts[p.id]}`)
          .join(' • ');
        showToast(`✅ ${data.taggedCount} titres classés par plateforme (${summary || 'Index synchronisé'}) !`);
      } else {
        showToast(`❌ Échec classement plateformes : ${data?.error || 'Erreur serveur'}`);
      }
    } catch (e: any) {
      showToast(`❌ Erreur réseau : ${e?.message || 'Inconnue'}`);
    } finally {
      setIsSyncingPlatforms(false);
    }
  };

  // Execute Batch Import in resilient micro-chunks (never times out even on 50-500+ series/movies!)
  const handleStartBatchImport = async () => {
    const rawSelected = searchResults
      .filter(r => selectedIds.has(r.newsId) && !r.alreadyImported)
      .map(r => (selectedPlatform && !r.platform ? { ...r, platform: selectedPlatform, platforms: [selectedPlatform] } : r));

    if (rawSelected.length === 0) {
      showToast('Aucun nouveau média à importer (les éléments sélectionnés sont déjà dans votre catalogue).');
      return;
    }

    // Group duplicate seasons of the same series so "The Oval S1 + S2 + S3" is scraped ONCE with ALL seasons!
    const dedupedItems: typeof rawSelected = [];
    const seenSeriesKeys = new Set<string>();
    for (const item of rawSelected) {
      const isSer = item.type === 'series' || /saison\s*\d+/i.test(item.title || '');
      if (isSer) {
        const baseKey = (item.seriesBaseTitle || item.title || '')
          .toLowerCase()
          .replace(/\s*-?\s*saison\s*\d+.*$/i, '')
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
        if (baseKey && seenSeriesKeys.has(baseKey)) continue;
        if (baseKey) seenSeriesKeys.add(baseKey);
      }
      dedupedItems.push(item);
    }

    const hasSeries = dedupedItems.some(i => i.type === 'series' || /saison\s*\d+/i.test(i.title || ''));
    const CHUNK_SIZE = hasSeries ? 2 : 4;
    const total = dedupedItems.length;

    // For large batches (>= 10 items, up to 1000!), run directly on the VPS Background Turbo Engine
    if (total >= 10) {
      setIsImporting(true);
      setImportProgress({
        current: 0,
        total,
        currentTitle: dedupedItems[0]?.title || '',
        logs: [
          `[Turbo VPS] Lancement en arrière-plan de ${total} titre(s) inédit(s) (${hasSeries ? '8 workers séries toutes saisons' : '16 workers films'})...`,
          `[Qualité] Seuls les titres avec serveurs vidéo fonctionnels seront enregistrés dans SQLite.`,
        ],
        completedItems: [],
      });
      try {
        const res = await fetch('/api/turbo-scrape/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: dedupedItems,
            mediaType: mediaTypeFilter,
            publishImmediately,
            verifyPlayableServers: true,
          }),
        });
        const d = await res.json();
        if (d?.success && d.job) {
          setActiveTurboJobId(d.job.id);
          setSearchResults((prev) =>
            prev.map((r) => (selectedIds.has(r.newsId) ? { ...r, alreadyImported: true } : r))
          );
          setSelectedIds(new Set());
          showToast(`🚀 Importation Turbo lancée sur le VPS pour ${d.job.targetCount} titres !`);
          return;
        } else {
          setIsImporting(false);
          showToast(d?.error || 'Erreur lancement Turbo VPS');
          return;
        }
      } catch (e: any) {
        setIsImporting(false);
        showToast(`Erreur réseau Turbo VPS : ${e?.message || e}`);
        return;
      }
    }

    setIsImporting(true);
    setImportProgress({
      current: 0,
      total,
      currentTitle: dedupedItems[0]?.title || '',
      logs: [
        `[Mode Turbo Anti-Timeout] Lancement par paquets de ${CHUNK_SIZE} sur ${total} titre(s) (${rawSelected.length - total} saison(s) déjà regroupées automatiquement).`,
        `[Info] Chaque lot est sauvegardé immédiatement sur disque — aucune perte possible.`,
      ],
      completedItems: [],
    });

    const allImported: MediaItem[] = [];
    let totalFailed = 0;

    try {
      for (let start = 0; start < total; start += CHUNK_SIZE) {
        const chunk = dedupedItems.slice(start, start + CHUNK_SIZE);
        const isLastChunk = start + CHUNK_SIZE >= total;
        const chunkLabel = chunk.map(c => c.title).join(', ');

        setImportProgress(prev => ({
          ...prev,
          current: start,
          total,
          currentTitle: chunkLabel,
          logs: [...prev.logs.slice(-120), `[Lot ${Math.floor(start / CHUNK_SIZE) + 1}/${Math.ceil(total / CHUNK_SIZE)}] Extraction en cours : ${chunkLabel}...`],
        }));

        let data: any = null;
        let lastErr = '';
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 95000);
            const response = await fetch('/api/grab-batch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: ctrl.signal,
              body: JSON.stringify({
                items: chunk,
                publishImmediately,
                notifyOnImport: isLastChunk ? notifyOnImport : false,
                slim: true,
              }),
            });
            clearTimeout(timer);
            if (!response.ok) {
              throw new Error(`HTTP ${response.status}`);
            }
            data = await response.json();
            break;
          } catch (e: any) {
            lastErr = e?.name === 'AbortError' ? 'Timeout lot (95s)' : (e?.message || 'Erreur réseau');
            if (attempt < 2) {
              await new Promise(r => setTimeout(r, 1500));
            }
          }
        }

        if (data?.success && Array.isArray(data.imported)) {
          allImported.push(...data.imported);
          totalFailed += Number(data.failedCount || 0);

          // Live update catalog & alreadyImported badges after EVERY chunk!
          if (data.imported.length > 0) {
            onImportCompleted(data.imported);
            const chunkNewsIds = new Set(chunk.map(c => c.newsId));
            const chunkBaseTitles = new Set(
              chunk
                .filter(c => c.type === 'series' && c.seriesBaseTitle)
                .map(c => (c.seriesBaseTitle || '').toLowerCase())
            );
            setSearchResults(prev =>
              prev.map(r => ({
                ...r,
                alreadyImported:
                  r.alreadyImported ||
                  chunkNewsIds.has(r.newsId) ||
                  Boolean(r.seriesBaseTitle && chunkBaseTitles.has(r.seriesBaseTitle.toLowerCase())),
              }))
            );
          }

          setImportProgress(prev => ({
            ...prev,
            current: Math.min(total, start + chunk.length),
            total,
            logs: [...prev.logs.slice(-120), ...(data.logs || [])],
            completedItems: [...allImported],
          }));
        } else {
          totalFailed += chunk.length;
          setImportProgress(prev => ({
            ...prev,
            current: Math.min(total, start + chunk.length),
            total,
            logs: [...prev.logs.slice(-120), `⚠️ Lot ignoré après 2 tentatives (${chunkLabel}) : ${data?.error || lastErr}`],
          }));
        }
      }

      setImportProgress(prev => ({
        ...prev,
        current: total,
        total,
        currentTitle: 'Importation terminée !',
        logs: [
          ...prev.logs.slice(-120),
          `[Terminé ✅] ${allImported.length} média(s) complet(s) enregistré(s) et synchronisé(s) sur Mobile${totalFailed > 0 ? ` (${totalFailed} échec(s) isolé(s))` : ''}.`,
        ],
        completedItems: [...allImported],
      }));

      if (allImported.length > 0) {
        setImportCompletedModal(true);
        showToast(`🎉 Succès : ${allImported.length} média(s) importé(s) avec toutes leurs saisons et serveurs VF !`);
      } else {
        showToast(`⚠️ Aucun nouveau média importé (${totalFailed} erreur(s)). Vérifiez les logs.`);
      }
    } catch (err: any) {
      showToast(`Erreur: ${err.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  // Available unique genres from catalog + common presets
  const availableGenres = useMemo(() => {
    const gSet = new Set<string>();
    catalog.forEach(item => {
      (item.genres || []).forEach(g => {
        if (typeof g === 'string' && g.trim()) gSet.add(g.trim());
      });
    });
    ['Action', 'Science-Fiction', 'Horreur', 'Comédie', 'Drame', 'Thriller', 'Animation', 'Aventure', 'Policier', 'Fantastique', 'Romance', 'Famille', 'Guerre'].forEach(g => gSet.add(g));
    return Array.from(gSet).sort();
  }, [catalog]);

  // Catalog filtered for export
  const catalogToExport = useMemo(() => {
    return catalog.filter(m => {
      if (!m) return false;
      if (exportType === 'movie' && m.type !== 'movie') return false;
      if (exportType === 'series' && m.type !== 'series') return false;
      if (exportStatus === 'published' && m.isPublished === false) return false;
      if (exportStatus === 'draft' && m.isPublished !== false) return false;
      if (exportGenre !== 'all') {
        const gTarget = exportGenre.toLowerCase();
        const match = (m.genres || []).some(g => typeof g === 'string' && g.toLowerCase().includes(gTarget));
        if (!match) return false;
      }
      return true;
    });
  }, [catalog, exportType, exportGenre, exportStatus]);

  // Download export files
  const handleDownloadJSON = () => {
    try {
      const blob = new Blob([safeJsonStringify(catalogToExport, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cinestream-export-${exportType}-${exportGenre}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`✅ ${catalogToExport.length} médias exportés au format JSON !`);
    } catch (err: any) {
      showToast('Erreur export: ' + err.message);
    }
  };

  const handleDownloadM3U = () => {
    try {
      let m3u = '#EXTM3U\n';
      const host = window.location.origin;
      catalogToExport.forEach(item => {
        const genre = (item.genres || ['Streaming'])[0];
        const itemType = item.type === 'series' ? 'Séries TV' : 'Films';
        if (item.type === 'series' && Array.isArray(item.seasons)) {
          item.seasons.forEach(s => {
            (s.episodes || []).forEach(ep => {
              const streamUrl = ep.servers?.[0]?.directUrl || ep.servers?.[0]?.embedUrl || `${host}/player/${item.id}`;
              m3u += `#EXTINF:-1 tvg-id="${ep.id}" tvg-name="${item.title} S${s.seasonNumber}E${ep.episodeNumber}" tvg-logo="${ep.thumbnail || item.poster}" group-title="${itemType} - ${genre}",${item.title} - S${s.seasonNumber}E${ep.episodeNumber}\n${streamUrl}\n`;
            });
          });
        } else {
          const streamUrl = item.servers?.[0]?.directUrl || item.servers?.[0]?.embedUrl || `${host}/player/${item.id}`;
          m3u += `#EXTINF:-1 tvg-id="${item.id}" tvg-name="${item.title}" tvg-logo="${item.poster}" group-title="${itemType} - ${genre}",${item.title} (${item.year})\n${streamUrl}\n`;
        }
      });
      const blob = new Blob([m3u], { type: 'audio/x-mpegurl' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cinestream-playlist-${exportType}-${exportGenre}.m3u`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`✅ Playlist M3U téléchargée pour ${catalogToExport.length} vidéos (compatible ExoPlayer / IPTV) !`);
    } catch (err: any) {
      showToast('Erreur export: ' + err.message);
    }
  };

  const handleDownloadCSV = () => {
    try {
      let csv = 'ID,Titre,Type,Année,Qualité,Note,Durée,Genres,Langues,Statut,Nombre_Serveurs,Nombre_Saisons,Nombre_Episodes\n';
      catalogToExport.forEach(item => {
        const safeTitle = `"${(item.title || '').replace(/"/g, '""')}"`;
        const safeGenres = `"${(item.genres || []).join('; ')}"`;
        const safeLangs = `"${(item.languages || []).join('; ')}"`;
        const srvCount = (item.servers || []).length;
        const seaCount = (item.seasons || []).length;
        const epCount = (item.seasons || []).reduce((acc: number, s: any) => acc + (s.episodes || []).length, 0);
        const stat = item.isPublished !== false ? 'Publié' : 'Brouillon';
        csv += `${item.id},${safeTitle},${item.type},${item.year},${item.quality},${item.rating},"${item.duration}",${safeGenres},${safeLangs},${stat},${srvCount},${seaCount},${epCount}\n`;
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cinestream-inventaire-${exportType}-${exportGenre}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`✅ Tableur CSV généré (${catalogToExport.length} enregistrements) !`);
    } catch (err: any) {
      showToast('Erreur export: ' + err.message);
    }
  };

  const handleCopyExportText = (format: 'json' | 'm3u' | 'csv') => {
    try {
      let text = '';
      if (format === 'json') {
        text = safeJsonStringify(catalogToExport, 2);
      } else if (format === 'm3u') {
        const host = window.location.origin;
        text = '#EXTM3U\n';
        catalogToExport.forEach(item => {
          const genre = (item.genres || ['Streaming'])[0];
          const streamUrl = item.servers?.[0]?.directUrl || item.servers?.[0]?.embedUrl || `${host}/player/${item.id}`;
          text += `#EXTINF:-1 tvg-id="${item.id}" tvg-name="${item.title}",${item.title}\n${streamUrl}\n`;
        });
      } else {
        text = 'ID,Titre,Type,Année,Genres\n' + catalogToExport.map(item => `${item.id},"${item.title}",${item.type},${item.year},"${(item.genres || []).join(';')}"`).join('\n');
      }
      navigator.clipboard.writeText(text);
      setCopiedExportFormat(format);
      setTimeout(() => setCopiedExportFormat(null), 2500);
      showToast(`Copié dans le presse-papiers au format ${format.toUpperCase()} !`);
    } catch (e: any) {
      showToast('Erreur copie: ' + e.message);
    }
  };


  return (
    <div className="space-y-6">
      {/* Studio Mode Selector (Import vs Export) */}
      <div className="flex flex-wrap items-center gap-3 p-1.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-xl">
        <button
          onClick={() => setStudioMode('import')}
          className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
            studioMode === 'import'
              ? 'bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white shadow-lg shadow-red-950/50'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/80'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>1. Exploration & Importation de Masse (French-Stream & Serveurs)</span>
        </button>

        <button
          onClick={() => setStudioMode('export')}
          className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
            studioMode === 'export'
              ? 'bg-gradient-to-r from-sky-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-sky-950/50'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/80'
          }`}
        >
          <Download className="w-4 h-4 text-sky-300" />
          <span>2. Studio d'Exportation du Catalogue par Genre (JSON, Playlist M3U, CSV)</span>
        </button>
      </div>

      {studioMode === 'export' ? (
        /* ========================================================================= */
        /* SECTION 2: EXPORTATION & RESTAURATION DU CATALOGUE                        */
        /* ========================================================================= */
        <div className="space-y-6">
          {/* Restauration rapide depuis un fichier JSON */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-teal-950/30 border border-emerald-500/25 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                <Upload className="w-3.5 h-3.5" />
                <span>Restauration JSON</span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-white">
                Restaurer un catalogue complet depuis un fichier JSON
              </h3>
              <p className="text-xs text-zinc-400">
                Importez un fichier de sauvegarde (ex. <code className="text-emerald-300">local_catalog_backup.json</code>) par paquets sécurisés vers la base du serveur.
              </p>
              {restoreProgress && (
                <div className="pt-1 space-y-1">
                  <div className="text-xs font-bold text-emerald-300">
                    Restauration en cours : {restoreProgress.done} / {restoreProgress.total} médias...
                  </div>
                  <div className="w-full max-w-md h-2 rounded-full bg-black/60 overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-200"
                      style={{
                        width: `${Math.min(100, Math.round((restoreProgress.done / Math.max(1, restoreProgress.total)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
            <label
              className={`shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer transition-all shadow-lg ${
                isRestoringJson
                  ? 'bg-zinc-700 text-zinc-300 cursor-wait'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-black active:scale-95'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>{isRestoringJson ? 'Restauration...' : 'Choisir un fichier JSON'}</span>
              <input
                type="file"
                accept=".json,application/json"
                disabled={isRestoringJson}
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    setIsRestoringJson(true);
                    const text = await file.text();
                    const parsed = JSON.parse(text);
                    const items: MediaItem[] = Array.isArray(parsed)
                      ? parsed
                      : Array.isArray(parsed?.items)
                      ? parsed.items
                      : Array.isArray(parsed?.catalog)
                      ? parsed.catalog
                      : [];
                    if (items.length === 0) {
                      showToast('Fichier JSON vide ou format invalide.');
                      return;
                    }
                    setRestoreProgress({ done: 0, total: items.length });
                    const token = localStorage.getItem('koda_admin_token') || '';
                    let restoredCount = 0;
                    for (let i = 0; i < items.length; i += 5) {
                      const batch = items.slice(i, i + 5);
                      const resp = await fetch('/api/catalog/upsert', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          ...(token ? { Authorization: `Bearer ${token}` } : {}),
                        },
                        credentials: 'include',
                        body: JSON.stringify({ items: batch }),
                      });
                      if (!resp.ok) {
                        const errData = await resp.json().catch(() => ({}));
                        throw new Error(errData?.error || `Erreur HTTP ${resp.status}`);
                      }
                      restoredCount = Math.min(i + batch.length, items.length);
                      setRestoreProgress({ done: restoredCount, total: items.length });
                    }
                    onImportCompleted(items);
                    showToast(`✅ ${restoredCount} médias restaurés avec succès !`);
                  } catch (err: any) {
                    showToast(`Erreur restauration : ${err?.message || 'inconnue'}`);
                  } finally {
                    setIsRestoringJson(false);
                  }
                }}
              />
            </label>
          </div>

          <div className="p-6 rounded-2xl bg-gradient-to-r from-sky-950/40 via-zinc-900 to-indigo-950/30 border border-sky-500/20 shadow-2xl relative overflow-hidden">
            <div className="max-w-3xl space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-600/20 border border-sky-500/40 text-sky-300 text-xs font-bold uppercase tracking-wider">
                <Download className="w-3.5 h-3.5 text-sky-400" />
                <span>Exportation Sélective du Catalogue</span>
              </div>
              <h2 className="font-bebas text-3xl sm:text-4xl text-white tracking-wide">
                EXPORTEZ VOS FILMS ET SÉRIES PAR GENRE & FORMAT
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Filtrez votre catalogue par <strong className="text-white">type (Films / Séries)</strong> et par <strong className="text-white">genre</strong>, puis téléchargez instantanément vos playlists au format <strong className="text-sky-400">M3U Playlist (ExoPlayer & IPTV)</strong>, <strong className="text-emerald-400">JSON</strong> ou <strong className="text-amber-400">CSV</strong>.
              </p>
            </div>
          </div>

          {/* Export Filter Controls */}
          <div className="bg-[#12141e] border border-white/5 rounded-2xl p-5 shadow-xl space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Type filter */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  1. Type de média à exporter
                </label>
                <select
                  value={exportType}
                  onChange={(e) => setExportType(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="all">✨ Tout le catalogue (Films & Séries)</option>
                  <option value="movie">🎬 Films uniquement</option>
                  <option value="series">📺 Séries TV uniquement</option>
                </select>
              </div>

              {/* Genre filter */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  2. Genre spécifique
                </label>
                <select
                  value={exportGenre}
                  onChange={(e) => setExportGenre(e.target.value)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="all">🌟 Tous les genres confondus</option>
                  {availableGenres.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              {/* Publication Status filter */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  3. Statut de publication
                </label>
                <select
                  value={exportStatus}
                  onChange={(e) => setExportStatus(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="all">🌐 Tout (Publiés + Brouillons)</option>
                  <option value="published">🟢 Publiés uniquement (Visibles Front)</option>
                  <option value="draft">🟡 Brouillons uniquement</option>
                </select>
              </div>
            </div>

            {/* Results counter badge */}
            <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
              <span className="text-xs text-zinc-400">
                Résultat du filtre : <strong className="text-emerald-400 font-bold text-sm">{catalogToExport.length}</strong> médias correspondent à vos critères
              </span>
              <span className="text-[11px] text-zinc-500">
                Prêt pour extraction et téléchargement immédiat
              </span>
            </div>
          </div>

          {/* Export Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card A: JSON */}
            <div className="bg-[#12141e] border border-zinc-800/90 rounded-2xl p-5 space-y-4 hover:border-emerald-500/50 transition-all flex flex-col justify-between">
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm">
                  {'{ }'}
                </div>
                <h3 className="font-bold text-sm text-white">Format JSON Complet</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Export intégral de toutes les métadonnées, serveurs, saisons et épisodes. Idéal pour sauvegarde ou migration.
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  onClick={handleDownloadJSON}
                  disabled={catalogToExport.length === 0}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger .JSON ({catalogToExport.length})</span>
                </button>
                <button
                  onClick={() => handleCopyExportText('json')}
                  disabled={catalogToExport.length === 0}
                  className="w-full py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedExportFormat === 'json' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedExportFormat === 'json' ? 'Copié !' : 'Copier JSON'}</span>
                </button>
              </div>
            </div>

            {/* Card B: M3U Playlist */}
            <div className="bg-[#12141e] border border-zinc-800/90 rounded-2xl p-5 space-y-4 hover:border-sky-500/50 transition-all flex flex-col justify-between">
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold text-sm">
                  <Play className="w-4 h-4 fill-current" />
                </div>
                <h3 className="font-bold text-sm text-white">Playlist M3U / M3U8 (ExoPlayer & IPTV)</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Playlist vidéo standard compatible avec ExoPlayer sur mobile Android, VLC, Tivimate et lecteurs IPTV.
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  onClick={handleDownloadM3U}
                  disabled={catalogToExport.length === 0}
                  className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger .M3U ({catalogToExport.length})</span>
                </button>
                <button
                  onClick={() => handleCopyExportText('m3u')}
                  disabled={catalogToExport.length === 0}
                  className="w-full py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedExportFormat === 'm3u' ? <Check className="w-3 h-3 text-sky-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedExportFormat === 'm3u' ? 'Copié !' : 'Copier M3U'}</span>
                </button>
              </div>
            </div>

            {/* Card C: CSV */}
            <div className="bg-[#12141e] border border-zinc-800/90 rounded-2xl p-5 space-y-4 hover:border-amber-500/50 transition-all flex flex-col justify-between">
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-sm">
                  <ListFilter className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-sm text-white">Tableur CSV / Excel</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Fichier tabulaire pour tableur Excel ou Google Sheets avec titres, genres, année, note et nombre d'épisodes.
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  onClick={handleDownloadCSV}
                  disabled={catalogToExport.length === 0}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger .CSV ({catalogToExport.length})</span>
                </button>
                <button
                  onClick={() => handleCopyExportText('csv')}
                  disabled={catalogToExport.length === 0}
                  className="w-full py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedExportFormat === 'csv' ? <Check className="w-3 h-3 text-amber-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedExportFormat === 'csv' ? 'Copié !' : 'Copier CSV'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Preview Table of Matching Catalog Items */}
          <div className="bg-[#12141e] border border-zinc-800/80 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center justify-between">
              <span>Aperçu des médias sélectionnés pour l'export ({catalogToExport.length})</span>
              <span className="text-xs text-zinc-400 font-normal">Affichage des 12 premiers</span>
            </h3>

            {catalogToExport.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                Aucun média ne correspond à ces critères dans votre catalogue.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {catalogToExport.slice(0, 12).map(item => (
                  <div key={item.id} className="p-3 rounded-xl bg-black/40 border border-zinc-800 flex items-center gap-3">
                    <img src={item.poster} alt={item.title} className="w-10 h-14 object-cover rounded-lg shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs text-white truncate">{item.title}</div>
                      <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                        <span className="capitalize">{item.type === 'movie' ? 'Film' : 'Série'}</span>
                        <span>•</span>
                        <span>{item.year}</span>
                      </div>
                      <div className="text-[10px] text-amber-300 truncate mt-0.5">
                        {(item.genres || []).join(', ')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* SECTION 1: EXPLORATION & IMPORTATION DE MASSE (FRENCH-STREAM & FRENCH-MANGA)*/
        /* ========================================================================= */
        <div className="space-y-6">
          {/* Pilote Automatique Mode Nuit (1 bouton, tourne sur le VPS pendant le sommeil) */}
          <NightAutopilotBar showToast={showToast} />

          {/* Source Platform Switcher: French-Stream vs French-Manga */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-1.5 rounded-2xl bg-zinc-950/90 border border-zinc-800 shadow-xl">
            <button
              onClick={() => setSourcePlatform('french-stream')}
              className={`p-3.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-between transition-all cursor-pointer border ${
                sourcePlatform === 'french-stream'
                  ? 'bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white border-red-500 shadow-lg shadow-red-950/50'
                  : 'bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-400 hover:text-white border-zinc-800'
              }`}
            >
              <div className="flex items-center gap-2.5 text-left">
                <Film className="w-5 h-5 shrink-0" />
                <div>
                  <div className="font-black text-sm">🎬 Films & Séries HD</div>
                  <div className={`text-[11px] font-medium ${sourcePlatform === 'french-stream' ? 'text-red-100' : 'text-zinc-500'}`}>
                    Source officielle : French-Stream
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-black bg-black/40 uppercase tracking-wider">
                Box-Office
              </span>
            </button>

            <button
              onClick={() => setSourcePlatform('french-manga')}
              className={`p-3.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-between transition-all cursor-pointer border ${
                sourcePlatform === 'french-manga'
                  ? 'bg-gradient-to-r from-red-600 via-orange-600 to-amber-600 text-white border-red-500 shadow-lg shadow-red-950/50'
                  : 'bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-400 hover:text-white border-zinc-800'
              }`}
            >
              <div className="flex items-center gap-2.5 text-left">
                <Flame className="w-5 h-5 text-red-400 fill-red-400 shrink-0" />
                <div>
                  <div className="font-black text-sm">⛩️ Animés & Mangas HD</div>
                  <div className={`text-[11px] font-medium ${sourcePlatform === 'french-manga' ? 'text-orange-200' : 'text-zinc-500'}`}>
                    Source recommandée : Anime-Sama (+ French-Manga)
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-black bg-black/40 uppercase tracking-wider">
                ANIME-SAMA
              </span>
            </button>
          </div>

          {sourcePlatform === 'french-manga' ? (
            /* =============================================================== */
            /* FRENCH-MANGA DEDICATED SCRAPING & MASS IMPORT STUDIO           */
            /* =============================================================== */
            <FrenchMangaStudio
              currentCatalog={catalog}
              onImportItems={onImportCompleted}
              onTestPlayer={onTestPlayer}
              showToast={showToast}
            />
          ) : (
            /* =============================================================== */
            /* FRENCH-STREAM SCRAPING & MASS IMPORT STUDIO                    */
            /* =============================================================== */
            <>
              {/* Header Banner */}
              <div className="p-6 rounded-2xl bg-gradient-to-r from-red-950/40 via-zinc-900 to-amber-950/30 border border-red-500/20 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                  <Layers className="w-64 h-64 text-red-500" />
                </div>

                <div className="relative z-10 max-w-3xl space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/40 text-red-300 text-xs font-bold uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5 text-red-400" />
                    <span>Moteur d'Export / Import de Masse</span>
                  </div>

                  <h2 className="font-bebas text-2xl sm:text-3xl text-white tracking-wide">
                    IMPORTATION & EXPLORATION (FRENCH-STREAM)
                  </h2>

                  <p className="text-xs text-zinc-400">
                    Recherchez par titre, acteur ou catégorie, puis importez directement les vidéos avec leurs lecteurs multi-serveurs.
                  </p>
                </div>
              </div>

          {/* Control Tabs: Keywords vs Actors vs Categories */}
          <div className="bg-[#12141e] border border-white/5 rounded-2xl p-5 shadow-xl space-y-5">
            {/* Target Media Type Filter Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                  Cible d'exploration :
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setMediaTypeFilter('all');
                      if (hasSearched) handleExecuteSearch(1, 'all');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      mediaTypeFilter === 'all' ? 'bg-red-600 text-white shadow' : 'bg-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    ✨ Tous les médias
                  </button>
                  <button
                    onClick={() => {
                      setMediaTypeFilter('movie');
                      if (hasSearched) handleExecuteSearch(1, 'movie');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      mediaTypeFilter === 'movie' ? 'bg-red-600 text-white shadow' : 'bg-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    🎬 Films uniquement
                  </button>
                  <button
                    onClick={() => {
                      setMediaTypeFilter('series');
                      if (hasSearched) handleExecuteSearch(1, 'series');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      mediaTypeFilter === 'series' ? 'bg-sky-600 text-white shadow' : 'bg-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    📺 Séries TV uniquement
                  </button>
                </div>
              </div>

              {/* Deep Scan Toggle */}
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isDeepScan}
                  onChange={(e) => setIsDeepScan(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-800 text-red-600 focus:ring-0 w-4 h-4 cursor-pointer"
                />
                <span className="font-semibold text-amber-300">Scan Profond (+3 pages à la fois)</span>
              </label>
            </div>

            {/* Plateformes Streaming Bar (Netflix, Disney+, Prime Video, Apple TV+, K-Drama, Paramount+, HBO Max, Hulu, Starz) */}
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-zinc-900 via-[#151824] to-zinc-900 border border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tv className="w-4 h-4 text-sky-400" />
                  <span className="text-xs font-extrabold text-white uppercase tracking-wider">
                    Plateformes (Netflix, Apple TV+, Prime Video, Disney+, K-Drama, Paramount+, HBO Max, Hulu, Starz)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSyncAllPlatforms}
                  disabled={isSyncingPlatforms}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingPlatforms ? 'animate-spin' : ''}`} />
                  <span>{isSyncingPlatforms ? 'Classement en cours...' : '🔄 Classer tout le catalogue par plateforme'}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {STREAMING_PLATFORM_PRESETS.map((p) => {
                  const isActive = searchMode === 'platform' && selectedPlatform === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isSearching}
                      onClick={() => {
                        setSelectedPlatform(p.id);
                        setSearchMode('platform');
                        handleExecuteSearch(1, mediaTypeFilter, undefined, 'platform', p.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black border transition-all cursor-pointer active:scale-95 ${
                        isActive
                          ? `${p.badgeClass} ring-2 ring-white shadow-lg`
                          : 'bg-zinc-800/90 border-zinc-700 text-zinc-200 hover:bg-zinc-700'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setSelectedPlatform(null);
                    setSearchMode('keywords');
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                    searchMode === 'keywords'
                      ? 'bg-red-600 text-white shadow-lg shadow-red-600/30'
                      : 'bg-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  <Search className="w-4 h-4" />
                  <span>1. Par Mots-clés</span>
                </button>

                <button
                  onClick={() => {
                    setSelectedPlatform(null);
                    setSearchMode('actors');
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                    searchMode === 'actors'
                      ? 'bg-red-600 text-white shadow-lg shadow-red-600/30'
                      : 'bg-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  <User className="w-4 h-4" />
                  <span>2. Par Actrice ou Acteur</span>
                </button>

                <button
                  onClick={() => {
                    setSelectedPlatform(null);
                    setSearchMode('categories');
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                    searchMode === 'categories'
                      ? 'bg-red-600 text-white shadow-lg shadow-red-600/30'
                      : 'bg-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  <Tag className="w-4 h-4" />
                  <span>3. Par Catégories & Genres</span>
                </button>
              </div>

              {/* Max results selector */}
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <span>Résultats par page :</span>
                <select
                  value={maxResults}
                  onChange={(e) => setMaxResults(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-xs font-semibold focus:outline-none focus:border-red-500"
                >
                  <option value={15}>15 vidéos</option>
                  <option value={25}>25 vidéos</option>
                  <option value={35}>35 vidéos (Recommandé)</option>
                  <option value={50}>50 vidéos</option>
                  <option value={100}>100 vidéos (Turbo VPS)</option>
                  <option value={250}>250 vidéos (Turbo VPS)</option>
                  <option value={500}>500 vidéos (Turbo VPS)</option>
                  <option value={1000}>1 000 vidéos (Max Turbo VPS)</option>
                </select>
              </div>
            </div>

        {/* MODE 1: KEYWORDS */}
        {searchMode === 'keywords' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  value={keywordQuery}
                  onChange={(e) => setKeywordQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleExecuteSearch()}
                  placeholder="Ex: Marvel, Batman, Zombie, Avatar, Star Wars, Guerre..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-900/90 border border-zinc-700/80 text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-red-500 transition-colors"
                />
              </div>

              <button
                onClick={() => handleExecuteSearch()}
                disabled={isSearching}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
              >
                {isSearching ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Recherche en cours...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Rechercher le maximum</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick keyword preset pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-zinc-500 uppercase tracking-wider font-semibold">
                Mots-clés populaires :
              </span>
              {KEYWORD_PRESETS.map((kw) => (
                <button
                  key={kw}
                  onClick={() => {
                    setKeywordQuery(kw);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    keywordQuery.toLowerCase() === kw.toLowerCase()
                      ? 'bg-red-600 text-white shadow'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white'
                  }`}
                >
                  {kw}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MODE 2: ACTORS / ACTRESSES */}
        {searchMode === 'actors' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  value={actorQuery}
                  onChange={(e) => setActorQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleExecuteSearch()}
                  placeholder="Ex: Tom Cruise, Zendaya, Scarlett Johansson, Leonardo DiCaprio..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-900/90 border border-zinc-700/80 text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-red-500 transition-colors"
                />
              </div>

              <button
                onClick={() => handleExecuteSearch()}
                disabled={isSearching}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
              >
                {isSearching ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Recherche filmographie...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Trouver les films de l'acteur</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick actor chips */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 pt-1">
              {ACTOR_PRESETS.map((act) => (
                <button
                  key={act.name}
                  onClick={() => {
                    setActorQuery(act.name);
                  }}
                  className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                    actorQuery.toLowerCase() === act.name.toLowerCase()
                      ? 'bg-red-950/40 border-red-500 text-white shadow-lg'
                      : 'bg-zinc-800/60 border-zinc-700/60 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  }`}
                >
                  <div className="font-bold text-xs">{act.name}</div>
                  <div className="text-[10px] text-zinc-400 truncate">{act.role}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MODE 3: CATEGORIES & GENRES */}
        {searchMode === 'categories' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-300">
                {mediaTypeFilter === 'series'
                  ? '📺 Genres & Catégories pour Séries TV :'
                  : mediaTypeFilter === 'movie'
                  ? '🎬 Genres & Catégories pour Films :'
                  : '✨ Genres & Catégories (Films & Séries) :'}
              </span>
              <span className="text-[11px] text-zinc-400">
                {currentCategoryPresets.length} genres disponibles
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-3">
              {currentCategoryPresets.map((cat) => (
                <button
                  key={cat.slug}
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                  }}
                  className={`p-3 rounded-xl text-center border transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                    selectedCategory === cat.slug
                      ? 'bg-red-600/20 border-red-500 text-white shadow-lg ring-1 ring-red-500'
                      : 'bg-zinc-800/60 border-zinc-700/60 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  }`}
                >
                  <span className="text-2xl">{cat.icon}</span>
                  <div className="font-bold text-xs">{cat.name}</div>
                  <div className="text-[10px] text-zinc-400">{cat.count}</div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-zinc-400">
                Catégorie sélectionnée : <strong className="text-white">{currentCategoryPresets.find(c => c.slug === selectedCategory)?.name || selectedCategory}</strong>
              </span>

              <button
                onClick={() => handleExecuteSearch(1)}
                disabled={isSearching}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm shadow-xl flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
              >
                {isSearching ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Chargement des flux...</span>
                  </>
                ) : (
                  <>
                    <Layers className="w-4 h-4" />
                    <span>Extraire le catalogue de cette catégorie</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Error State */}
      {searchError && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Search Results Area */}
      {hasSearched && (
        <div className="space-y-4">
          {/* Subheader & Selection Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-zinc-900/90 border border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="px-3 py-1 rounded-lg bg-red-600/20 border border-red-500/30 text-red-400 font-bold text-sm">
                {searchResults.length} vidéos trouvées
              </div>

              <div className="text-xs text-zinc-300">
                <strong className="text-emerald-400 font-bold">{selectedIds.size}</strong> sélectionnée(s) pour l'importation
              </div>
            </div>

            {/* Quick Actions & Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleSelectAll}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                Tout sélectionner
              </button>

              <button
                onClick={handleDeselectAll}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                Tout désélectionner
              </button>

              <div className="h-4 w-[1px] bg-zinc-700 mx-1 hidden sm:block" />

              {/* Filter pills */}
              <div className="flex flex-wrap items-center gap-1">
                <button
                  onClick={() => setFilterType('all')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    filterType === 'all' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Tous ({searchResults.length})
                </button>
                <button
                  onClick={() => setFilterType('unimported')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    filterType === 'unimported' ? 'bg-emerald-700 text-white shadow' : 'text-emerald-400 hover:text-white'
                  }`}
                >
                  À importer ({searchResults.filter(r => !r.alreadyImported).length})
                </button>
                <button
                  onClick={() => setFilterType('duplicates')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    filterType === 'duplicates' ? 'bg-zinc-700 text-amber-300 shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Doublons détectés ({searchResults.filter(r => r.alreadyImported).length})
                </button>
                <button
                  onClick={() => setFilterType('movie')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    filterType === 'movie' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Films
                </button>
                <button
                  onClick={() => setFilterType('series')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    filterType === 'series' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Séries
                </button>
              </div>
            </div>
          </div>

          {/* Series TV Auto-Detection Banner */}
          {searchResults.some(r => r.type === 'series') && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-sky-950/60 via-indigo-950/40 to-zinc-900 border border-sky-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center shrink-0 text-sky-400">
                  <Tv2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <span>Séries TV Détectées & Multi-Saisons</span>
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-semibold border border-sky-500/30">
                      Toutes Saisons & Épisodes
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300">
                    Cliquez sur <strong className="text-sky-300">"Toutes les Saisons & Épisodes"</strong> sur une série pour prévisualiser l'ensemble de ses saisons, ses épisodes ordonnés et les importer dans le catalogue.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* All Duplicates Encouragement Banner */}
          {searchResults.length > 0 && searchResults.every(r => r.alreadyImported) && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/60 via-zinc-900 to-indigo-950/40 border border-emerald-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0 text-emerald-400 font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <span>Tous les {searchResults.length} titres de la Page {currentPage} sont déjà dans votre catalogue !</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold border border-emerald-500/30">
                      100% Importé
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300">
                    Notre moteur anti-redondance a vérifié cette page. Pour découvrir de nouvelles vidéos exclusives, passez à la page suivante.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleExecuteSearch(currentPage + 1)}
                disabled={isSearching}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-950/50 cursor-pointer transition-all active:scale-95 shrink-0"
              >
                <span>Explorer la Page {currentPage + 1}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Top Pagination Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-gradient-to-r from-zinc-900/90 via-zinc-900 to-zinc-900/90 border border-zinc-800 shadow-md">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleExecuteSearch(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1 || isSearching}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed text-xs font-bold text-white flex items-center gap-1 transition-all cursor-pointer shadow"
                title="Page précédente"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Précédente</span>
              </button>

              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((p) => {
                  const isCurrent = currentPage === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleExecuteSearch(p)}
                      disabled={isSearching}
                      className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-red-600 text-white shadow-md shadow-red-600/40 ring-1 ring-red-400'
                          : 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700 hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
                {currentPage > 5 && (
                  <span className="px-1 text-xs text-amber-400 font-bold">... P.{currentPage}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-zinc-300">
              <span className="px-2 py-0.5 rounded bg-red-950/80 border border-red-500/40 text-red-300 font-bold">
                Page {currentPage}
              </span>
              <span className="text-zinc-500">•</span>
              <span className="text-zinc-400">
                {searchResults.length} vidéos trouvées
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center gap-1 text-xs text-zinc-400">
                <span>Aller :</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={pageJumpInput}
                  onChange={(e) => setPageJumpInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const val = parseInt(pageJumpInput, 10);
                      if (val > 0) handleExecuteSearch(val);
                    }
                  }}
                  className="w-12 px-1.5 py-1 text-center bg-black/60 border border-zinc-700 rounded text-xs text-white focus:outline-none focus:border-red-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = parseInt(pageJumpInput, 10);
                    if (val > 0) handleExecuteSearch(val);
                  }}
                  className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold text-white cursor-pointer"
                >
                  OK
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleExecuteSearch(currentPage + 1)}
                disabled={isSearching}
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 disabled:opacity-40 text-xs font-bold text-white flex items-center gap-1 transition-all cursor-pointer shadow-md active:scale-95"
                title="Page suivante"
              >
                <span>Suivante</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
            {filteredResults.map((item) => {
              const isSelected = selectedIds.has(item.newsId);
              return (
                <div
                  key={item.newsId}
                  onClick={() => toggleSelectOne(item)}
                  className={`group relative rounded-xl overflow-hidden border transition-all duration-200 cursor-pointer shadow-lg flex flex-col ${
                    item.alreadyImported
                      ? 'bg-emerald-950/20 border-emerald-500/40 ring-1 ring-emerald-500/20 opacity-80 hover:opacity-100'
                      : isSelected
                      ? 'bg-red-950/20 border-red-500 ring-2 ring-red-500 scale-[1.02]'
                      : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700 opacity-90 hover:opacity-100'
                  }`}
                >
                  {/* Poster Thumbnail */}
                  <div className="relative aspect-[2/3] w-full overflow-hidden bg-black shrink-0">
                    <img
                      src={item.poster}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />

                    {/* Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />

                    {/* Checkbox / Redundancy badge */}
                    <div className="absolute top-2 left-2 z-10">
                      {item.alreadyImported ? (
                        <div
                          className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-900/60"
                          title="Déjà dans votre catalogue (Anti-redondance)"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      ) : (
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                            isSelected
                              ? 'bg-red-600 text-white shadow-lg shadow-red-600/50'
                              : 'bg-black/70 border border-white/30 text-transparent hover:border-white'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </div>

                    {/* Top right badges */}
                    <div className="absolute top-2 right-2 flex flex-col items-end gap-1 z-10">
                      {(() => {
                        const plats = item.platforms?.length ? item.platforms : (item.platform ? [item.platform] : []);
                        const pPreset = plats.length > 0 ? STREAMING_PLATFORM_PRESETS.find((p) => p.id === plats[0]) : null;
                        return pPreset ? (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shadow border ${pPreset.badgeClass}`}>
                            {pPreset.label}
                          </span>
                        ) : null;
                      })()}

                      {item.type === 'series' ? (
                        <span className="px-1.5 py-0.5 rounded bg-sky-600/90 text-white text-[9px] font-bold uppercase tracking-wider shadow">
                          Série TV
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-black/80 text-zinc-300 text-[9px] font-bold uppercase tracking-wider">
                          Film
                        </span>
                      )}

                      {item.alreadyImported && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold shadow flex items-center gap-1">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                          <span>Déjà dans le site</span>
                        </span>
                      )}
                    </div>

                    {/* Bottom Metadata inside thumbnail */}
                    <div className="absolute bottom-2 left-2 right-2 z-10 space-y-1">
                      <div className="font-bold text-xs text-white line-clamp-2 leading-tight">
                        {item.title}
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span>{item.year || '2025'}</span>
                        <span className="text-amber-300 font-semibold">{item.quality || '1080p FHD'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Series Action Bar if Series */}
                  {item.type === 'series' && (
                    <div className="p-2 bg-zinc-950 border-t border-zinc-800">
                      <button
                        type="button"
                        onClick={(e) => handleInspectSeries(item, e)}
                        className="w-full py-1.5 px-2 rounded-lg bg-gradient-to-r from-sky-600 via-indigo-600 to-purple-600 hover:from-sky-500 hover:to-indigo-500 text-white font-bold text-[10px] flex items-center justify-center gap-1.5 shadow-md shadow-sky-950 transition-all cursor-pointer border border-sky-400/40 active:scale-95"
                        title="Explorer toutes les saisons et tous les épisodes"
                      >
                        <Tv2 className="w-3.5 h-3.5" />
                        <span>Toutes Saisons & Épisodes</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Pagination Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-900/90 border border-zinc-800 shadow-md">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 300, behavior: 'smooth' });
                  handleExecuteSearch(Math.max(1, currentPage - 1));
                }}
                disabled={currentPage <= 1 || isSearching}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed text-xs font-bold text-white flex items-center gap-1.5 transition-all cursor-pointer shadow"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Page précédente</span>
              </button>

              <span className="text-xs text-zinc-400 font-semibold px-2">
                Page <strong className="text-white font-bold">{currentPage}</strong> sur 50
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 300, behavior: 'smooth' });
                  handleExecuteSearch(currentPage + 1);
                }}
                disabled={isSearching}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer transition-all active:scale-95"
              >
                <span>Page suivante ({currentPage + 1})</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="sticky bottom-6 z-40 p-4 rounded-2xl bg-[#12141e]/95 backdrop-blur-md border border-red-500/30 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Status Switcher */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-zinc-300">Statut de destination :</span>
              <div className="inline-flex rounded-xl bg-zinc-900 p-1 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPublishImmediately(true)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    publishImmediately
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Rendre directement visible pour les visiteurs du site"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Publier sur le Front-Office</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPublishImmediately(false)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    !publishImmediately
                      ? 'bg-amber-600 text-white shadow-md'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title="Enregistrer uniquement dans le Back-Office sans afficher aux visiteurs"
                >
                  <span>Enregistrer en Brouillon</span>
                </button>
              </div>
            </div>

            {/* Validation CTA + Opt-in Auto Push Checkbox */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 border border-rose-500/40 text-xs text-rose-200 font-bold cursor-pointer select-none hover:bg-zinc-800 transition-all">
                <input
                  type="checkbox"
                  checked={notifyOnImport}
                  onChange={(e) => setNotifyOnImport(e.target.checked)}
                  className="accent-rose-500 w-4 h-4 cursor-pointer"
                />
                <span>🔔 Envoyer la notification push automatique</span>
              </label>

              <button
                onClick={handleStartBatchImport}
                disabled={selectedIds.size === 0 || isImporting}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold text-sm shadow-xl flex items-center gap-2 cursor-pointer disabled:opacity-40 transition-all hover:scale-[1.02] active:scale-95"
              >
                <Download className="w-4 h-4" />
                <span>Valider l'importation de la sélection ({selectedIds.size} vidéos)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal / Live Progress Dialog */}
      {isImporting && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#12141e] border border-red-500/40 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                <RefreshCw className="w-5 h-5 animate-spin" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bebas text-2xl text-white tracking-wide">
                  IMPORTATION TURBO EN COURS...
                </h3>
                <p className="text-xs text-zinc-400">
                  Extraction multi-serveurs vérifiés en arrière-plan sur le VPS
                </p>
              </div>
              {activeTurboJobId && (
                <button
                  onClick={() => {
                    fetch(`/api/turbo-scrape/stop/${activeTurboJobId}`, { method: 'POST' }).catch(() => {});
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  Arrêter
                </button>
              )}
            </div>

            {/* Progress status */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-zinc-300">
                  {importProgress.currentTitle || 'Préparation des flux...'}
                </span>
                <span className="text-emerald-400">
                  {importProgress.current} / {importProgress.total}
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full h-3 rounded-full bg-zinc-800 overflow-hidden border border-zinc-700">
                <div
                  className="h-full bg-gradient-to-r from-red-600 via-rose-500 to-emerald-500 transition-all duration-300 rounded-full"
                  style={{
                    width: `${Math.max(5, (importProgress.current / Math.max(1, importProgress.total)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Live Logs console */}
            <div className="p-3 rounded-xl bg-black/80 border border-zinc-800 font-mono text-[11px] text-zinc-300 h-36 overflow-y-auto space-y-1">
              {importProgress.logs.map((log, idx) => (
                <div key={idx} className="leading-relaxed">
                  {log}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-2 border-t border-zinc-800">
              <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <Shield className="w-3.5 h-3.5" />
                <span>Compatible lecteur Koda & publicité</span>
              </div>
              <span>Sauvegarde automatique dans catalog_db.json</span>
            </div>
          </div>
        </div>
      )}

      {/* Series Season & Episode Inspector Modal */}
      {inspectingSeries && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-[#10121d] border border-sky-500/40 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-zinc-800 bg-gradient-to-r from-sky-950/60 via-zinc-900 to-zinc-950 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-16 rounded-lg overflow-hidden bg-black shrink-0 border border-white/20 shadow-md">
                  <img
                    src={inspectedData?.series?.poster || inspectingSeries.poster}
                    alt={inspectingSeries.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-bold uppercase tracking-wider border border-sky-500/30">
                      Série TV Complète
                    </span>
                    <span className="text-zinc-400 text-xs">
                      {inspectedData?.series?.year || inspectingSeries.year || 2025}
                    </span>
                    <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-amber-300 font-bold text-[10px]">
                      1080p FHD
                    </span>
                    <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-emerald-400 font-bold text-[10px]">
                      VF & VOSTFR
                    </span>
                  </div>

                  <h3 className="font-bebas text-2xl sm:text-3xl text-white tracking-wide leading-tight">
                    {inspectedData?.series?.title || inspectingSeries.seriesBaseTitle || inspectingSeries.title}
                  </h3>

                  <p className="text-xs text-zinc-300 flex items-center gap-2">
                    <span>
                      {inspectedData?.series?.genres?.join(', ') || 'Action, Drame, Série TV'}
                    </span>
                    {inspectedData && (
                      <span className="text-sky-400 font-semibold">
                        • {inspectedData.seasons.length} Saison(s) disponible(s) ({inspectedData.totalEpisodes} épisodes au total)
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectingSeries(null)}
                className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-5">
              {/* State A: Loading / Extraction Scanner */}
              {isInspecting && (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-full border-4 border-sky-500/20 border-t-sky-500 animate-spin" />
                    <Tv2 className="w-6 h-6 text-sky-400 absolute inset-0 m-auto" />
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-white">
                      Exploration approfondie de la série en cours...
                    </h4>
                    <p className="text-xs text-zinc-400 max-w-md mx-auto">
                      Détection de toutes les saisons disponibles (Saison 1, 2, 3...), extraction de tous les épisodes et configuration des flux multi-serveurs HD (Vidzy, FSVid, VOE, Uqload).
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-sky-400 font-mono bg-sky-950/40 px-3 py-1.5 rounded-lg border border-sky-500/20">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Synchronisation des saisons et des épisodes ordonnés...</span>
                  </div>
                </div>
              )}

              {/* State B: Error */}
              {!isInspecting && inspectError && (
                <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 space-y-3 text-center py-8">
                  <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
                  <p className="text-sm font-semibold text-red-200">{inspectError}</p>
                  <button
                    type="button"
                    onClick={() => handleInspectSeries(inspectingSeries)}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer shadow-lg inline-flex items-center gap-2"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Réessayer l'analyse</span>
                  </button>
                </div>
              )}

              {/* State C: Inspected Data Loaded */}
              {!isInspecting && inspectedData && (
                <div className="space-y-5">
                  {/* Anti-Redundancy Notice Banner if series already in catalog */}
                  {inspectedData.alreadyInCatalog && (
                    <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs flex items-start sm:items-center gap-3 shadow-lg">
                      <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                      <div>
                        <span className="font-bold text-amber-300">
                          ⚡ Anti-Redondance actif : Cette série existe déjà dans votre catalogue
                        </span>
                        <p className="text-[11px] text-zinc-300 mt-0.5">
                          Titre identifié : <strong>{inspectedData.existingCatalogTitle || inspectedData.series?.title}</strong>. L'importation mettra à jour les saisons et épisodes sans créer de doublon.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Top Stats & Quick selection */}
                  <div className="p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-white">Saisons à inclure :</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold text-[11px]">
                        {Object.values(seasonInclusionMap).filter(Boolean).length} / {inspectedData.seasons.length} sélectionnée(s)
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectAllSeasons(true)}
                        className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold cursor-pointer"
                      >
                        Tout cocher
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectAllSeasons(false)}
                        className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold cursor-pointer"
                      >
                        Tout décocher
                      </button>
                    </div>
                  </div>

                  {/* Season Tabs Selection */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                      1. Choisissez et inspectez les saisons disponibles :
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {inspectedData.seasons.map((season) => {
                        const isIncluded = seasonInclusionMap[season.seasonNumber] !== false;
                        const isCurrentActive = selectedSeasonNum === season.seasonNumber;

                        return (
                          <div
                            key={season.seasonNumber}
                            className={`inline-flex items-center rounded-xl border transition-all ${
                              isCurrentActive
                                ? 'bg-sky-950/60 border-sky-400 ring-2 ring-sky-500/30'
                                : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
                            }`}
                          >
                            {/* Checkbox toggle */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleSeasonInclusion(season.seasonNumber);
                              }}
                              className={`p-2.5 rounded-l-xl transition-colors cursor-pointer ${
                                isIncluded
                                  ? 'text-sky-400 bg-sky-500/10'
                                  : 'text-zinc-600 hover:text-zinc-400'
                              }`}
                              title={isIncluded ? 'Désélectionner cette saison' : 'Sélectionner cette saison'}
                            >
                              {isIncluded ? (
                                <CheckSquare className="w-4 h-4" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>

                            {/* Season Tab Button to view episodes */}
                            <button
                              type="button"
                              onClick={() => setSelectedSeasonNum(season.seasonNumber)}
                              className="px-3 py-2 text-left cursor-pointer flex items-center gap-2"
                            >
                              <span
                                className={`text-xs font-bold ${
                                  isCurrentActive ? 'text-white' : 'text-zinc-300'
                                }`}
                              >
                                {season.title || `Saison ${season.seasonNumber}`}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  isCurrentActive
                                    ? 'bg-sky-500 text-white'
                                    : 'bg-zinc-800 text-zinc-400'
                                }`}
                              >
                                {season.episodes?.length || 0} eps
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Episodes List of Active Season */}
                  {(() => {
                    const activeSeason =
                      inspectedData.seasons.find((s) => s.seasonNumber === selectedSeasonNum) ||
                      inspectedData.seasons[0];

                    if (!activeSeason) return null;

                    return (
                      <div className="space-y-3 pt-2 border-t border-zinc-800/80">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bebas text-xl text-white tracking-wide">
                              {activeSeason.title || `Saison ${activeSeason.seasonNumber}`}
                            </span>
                            <span className="text-xs text-zinc-400">
                              ({activeSeason.episodes?.length || 0} épisodes classés et configurés)
                            </span>
                          </div>

                          <div className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5" />
                            <span>Serveurs Vidzy HD, FSVid & VOE intégrés</span>
                          </div>
                        </div>

                        {/* Episodes Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto p-1">
                          {(activeSeason.episodes || []).map((ep) => {
                            const vfCount = ep.servers?.filter((s: any) => s.language === 'VF').length || 0;
                            const vostCount = ep.servers?.filter((s: any) => s.language === 'VOSTFR').length || 0;

                            return (
                              <div
                                key={ep.id}
                                className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 flex items-center justify-between gap-3 transition-colors"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 text-[10px] font-bold uppercase">
                                      ÉPISODE {ep.episodeNumber}
                                    </span>
                                    <span className="text-xs font-semibold text-white truncate">
                                      {ep.title}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400">
                                    <span>{ep.duration || '45min'}</span>
                                    <span>•</span>
                                    {vfCount > 0 && (
                                      <span className="text-emerald-400 font-semibold">
                                        VF ({vfCount})
                                      </span>
                                    )}
                                    {vostCount > 0 && (
                                      <span className="text-sky-400 font-semibold">
                                        VOSTFR ({vostCount})
                                      </span>
                                    )}
                                    <span>•</span>
                                    <span className="text-zinc-500">
                                      {ep.servers?.length || 0} miroirs
                                    </span>
                                  </div>
                                </div>

                                {/* Preview Button */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    onTestPlayer({
                                      ...inspectedData.series,
                                      title: `${inspectedData.series.title} - S${activeSeason.seasonNumber}E${ep.episodeNumber}`,
                                      servers: ep.servers,
                                    });
                                    showToast(`Test de l'épisode ${ep.episodeNumber} (Saison ${activeSeason.seasonNumber})`);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-red-600 text-zinc-300 hover:text-white text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1 shadow-sm"
                                  title="Tester cet épisode dans notre lecteur haute performance"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Tester</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Modal Footer Action Bar */}
            <div className="p-4 sm:p-5 border-t border-zinc-800 bg-[#0d0f17] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-zinc-400 text-center sm:text-left">
                Statut :{' '}
                <strong className={publishImmediately ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                  {publishImmediately ? '🟢 Publié immédiatement sur le site' : '🟡 Enregistré en Brouillon'}
                </strong>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setInspectingSeries(null)}
                  className="w-1/2 sm:w-auto px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold cursor-pointer"
                >
                  Fermer
                </button>

                <button
                  type="button"
                  disabled={isInspecting || !inspectedData || isImportingInspected}
                  onClick={handleImportInspectedSeries}
                  className="w-1/2 sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xl shadow-emerald-950 disabled:opacity-50 transition-all"
                >
                  {isImportingInspected ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Enregistrement en cours...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>
                        Importer cette série complète (
                        {inspectedData
                          ? Object.values(seasonInclusionMap).filter(Boolean).length
                          : 0}{' '}
                        saisons)
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Completion Modal */}
      {importCompletedModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#12141e] border border-emerald-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="font-bebas text-3xl text-white tracking-wide">
                IMPORTATION RÉUSSIE !
              </h3>
              <p className="text-xs text-zinc-300">
                <strong className="text-emerald-400 font-bold">{importProgress.completedItems.length} vidéos</strong> ont été importées et sauvegardées définitivement dans la base de données.
              </p>
              <p className="text-[11px] text-zinc-500">
                Statut : {publishImmediately ? '🟢 Publié sur le Front-Office' : '🟡 Enregistré en Brouillon'}
              </p>
            </div>

            {/* Quick Actions */}
            <div className="space-y-2 pt-2">
              {importProgress.completedItems[0] && (
                <button
                  onClick={() => {
                    setImportCompletedModal(false);
                    onTestPlayer(importProgress.completedItems[0]);
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Tester "{importProgress.completedItems[0].title}" dans notre lecteur</span>
                </button>
              )}

              <button
                onClick={() => {
                  setImportCompletedModal(false);
                  onSwitchToFrontOffice();
                }}
                className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer border border-zinc-700"
              >
                <Eye className="w-4 h-4 text-emerald-400" />
                <span>Voir le rendu sur le Front-Office</span>
              </button>

              <button
                onClick={() => setImportCompletedModal(false)}
                className="w-full py-2 rounded-xl text-zinc-400 hover:text-white text-xs font-semibold cursor-pointer"
              >
                Fermer et continuer les imports
              </button>
            </div>
          </div>
        </div>
      )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
