import React, { useState, useEffect, useMemo } from 'react';
import {
  Radar,
  Sparkles,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Play,
  Download,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Tv,
  Film,
  Zap,
  Star,
  Check,
  ChevronRight,
  TrendingUp,
  Layers,
  ArrowRight,
  ShieldCheck,
  Sliders,
  Globe,
  Plus,
  Trash2,
  Edit3,
  Flame,
  Film as MovieIcon
} from 'lucide-react';
import { MediaItem, RadarMediaItem, Season, Episode, ServerSource } from '../types/streaming';
import { WEB_RADAR_PRESET_ITEMS } from '../data/webRadarCatalog';
import { findOfficialCover } from '../utils/realCovers';

interface WebStreamingRadarStudioProps {
  catalog: MediaItem[];
  onImportCompleted: (importedItems: MediaItem[]) => void;
  onTestPlayer: (item: MediaItem) => void;
  onSwitchToFrontOffice: () => void;
  showToast: (msg: string) => void;
}

export const WebStreamingRadarStudio: React.FC<WebStreamingRadarStudioProps> = ({
  catalog,
  onImportCompleted,
  onTestPlayer,
  onSwitchToFrontOffice,
  showToast,
}) => {
  // Filters
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'anime' | 'series' | 'movie'>('all');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [selectedEra, setSelectedEra] = useState<'all' | 'trending' | 'anticipated' | 'classic'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unimported' | 'in_catalog'>('unimported');
  const [searchQuery, setSearchQuery] = useState('');

  // Items State
  const [radarItems, setRadarItems] = useState<RadarMediaItem[]>(WEB_RADAR_PRESET_ITEMS);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  // Selection for Batch Import
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Batch Import Progress State
  const [isBatchImporting, setIsBatchImporting] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    currentTitle: string;
    logs: string[];
  }>({
    current: 0,
    total: 0,
    currentTitle: '',
    logs: []
  });
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [notifyOnImport, setNotifyOnImport] = useState(false);

  // Deep Multi-Source Live Extraction & Scraping Inspector Modal
  const [inspectModalItem, setInspectModalItem] = useState<RadarMediaItem | null>(null);
  const [inspectScrapedItem, setInspectScrapedItem] = useState<MediaItem | null>(null);
  const [inspectDetectedSource, setInspectDetectedSource] = useState<any | null>(null);
  const [inspectSourceCandidates, setInspectSourceCandidates] = useState<any[]>([]);
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectLogs, setInspectLogs] = useState<string[]>([]);
  const [inspectSeasons, setInspectSeasons] = useState<Season[]>([]);
  const [inspectActiveSeasonIdx, setInspectActiveSeasonIdx] = useState<number>(0);
  const [isSavingInspectedItem, setIsSavingInspectedItem] = useState<boolean>(false);
  const [inspectProgress, setInspectProgress] = useState<number>(0);

  // Sources & Reclassification State
  const [sources, setSources] = useState<any[]>([]);
  const [showSourcesModal, setShowSourcesModal] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceDomain, setNewSourceDomain] = useState('');
  const [isAddingSource, setIsAddingSource] = useState(false);
  const [isReclassifying, setIsReclassifying] = useState(false);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [editingMirrorId, setEditingMirrorId] = useState<string | null>(null);
  const [editingMirrorDomain, setEditingMirrorDomain] = useState('');

  // Direct multi-source search query
  const [directQuery, setDirectQuery] = useState('');
  const [isDirectSearching, setIsDirectSearching] = useState(false);

  // Load configured sources
  const fetchSources = async () => {
    try {
      const res = await fetch('/api/sources');
      const data = await res.json();
      if (data.success && Array.isArray(data.sources)) {
        setSources(data.sources);
      }
    } catch {}
  };

  useEffect(() => {
    fetchSources();
  }, []);

  const handleRunHealthCheck = async () => {
    setIsCheckingHealth(true);
    showToast('📡 Test de connectivité en direct sur l\'ensemble des sites sources...');
    try {
      const res = await fetch('/api/sources/healthcheck', { method: 'POST' });
      const data = await res.json();
      if (data.success && Array.isArray(data.sources)) {
        setSources(data.sources);
        showToast(`✅ Diagnostic terminé : ${data.onlineCount} en ligne, ${data.deadCount} inaccessible(s).`);
      }
    } catch (e: any) {
      showToast('❌ Erreur diagnostic: ' + e.message);
    } finally {
      setIsCheckingHealth(false);
    }
  };

  const handleSaveMirrorDomain = async (sourceId: string) => {
    if (!editingMirrorDomain.trim()) return;
    try {
      const res = await fetch(`/api/sources/${sourceId}/mirror`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: editingMirrorDomain })
      });
      const data = await res.json();
      if (data.success) {
        showToast('✅ Nouveau domaine miroir enregistré avec succès !');
        setEditingMirrorId(null);
        setEditingMirrorDomain('');
        fetchSources();
      } else {
        showToast('❌ Erreur: ' + data.error);
      }
    } catch (e: any) {
      showToast('❌ Erreur: ' + e.message);
    }
  };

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
          name: newSourceName,
          domain: newSourceDomain
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast(`✅ Source "${newSourceName}" ajoutée au moteur de scraping !`);
        setNewSourceName('');
        setNewSourceDomain('');
        fetchSources();
      } else {
        showToast('❌ Erreur: ' + (data.error || 'Impossible d\'ajouter la source'));
      }
    } catch (e: any) {
      showToast('❌ Erreur réseau: ' + e.message);
    } finally {
      setIsAddingSource(false);
    }
  };

  const handleDeleteSource = async (sourceId: string) => {
    try {
      const res = await fetch(`/api/sources/${sourceId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showToast('🗑️ Source retirée avec succès.');
        fetchSources();
      }
    } catch (e: any) {
      showToast('❌ Erreur: ' + e.message);
    }
  };

  const handleReclassifyGenres = async () => {
    setIsReclassifying(true);
    try {
      const res = await fetch('/api/catalog/reclassify', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast(`🎉 ${data.message}`);
        window.location.reload();
      } else {
        showToast('❌ Erreur de reclassification: ' + data.error);
      }
    } catch (e: any) {
      showToast('❌ Erreur: ' + e.message);
    } finally {
      setIsReclassifying(false);
    }
  };

  // Build norm mapping
  const catalogNormMap = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const item of catalog) {
      if (!item) continue;
      const norm = String(item.title || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '')
        .trim();
      if (norm) {
        map.set(norm, item);
      }
    }
    return map;
  }, [catalog]);

  // Sync radar items with current catalog
  const enrichedItems = useMemo(() => {
    return radarItems.map(item => {
      const norm = String(item.title || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '')
        .trim();

      const existing = catalogNormMap.get(norm);
      return {
        ...item,
        inCatalog: Boolean(existing),
        catalogItemId: existing?.id
      };
    });
  }, [radarItems, catalogNormMap]);

  // Filtered view
  const filteredItems = useMemo(() => {
    return enrichedItems.filter(item => {
      // Category
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;

      // Platform
      if (selectedPlatform !== 'all') {
        const platTarget = selectedPlatform.toLowerCase();
        const hasPlat = item.platforms.some((p: string) => {
          const pl = p.toLowerCase();
          if (platTarget === 'netflix') return pl.includes('netflix');
          if (platTarget === 'crunchyroll') return pl.includes('crunchyroll');
          if (platTarget === 'adn') return pl.includes('adn');
          if (platTarget === 'disney') return pl.includes('disney');
          if (platTarget === 'prime') return pl.includes('prime');
          if (platTarget === 'max') return pl.includes('max') || pl.includes('warner') || pl.includes('hbo');
          if (platTarget === 'appletv') return pl.includes('apple');
          if (platTarget === 'paramount') return pl.includes('paramount');
          return pl.includes(platTarget);
        });
        if (!hasPlat) return false;
      }

      // Era
      if (selectedEra !== 'all' && item.era !== selectedEra) return false;

      // Status
      if (statusFilter === 'unimported' && item.inCatalog) return false;
      if (statusFilter === 'in_catalog' && !item.inCatalog) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesOrig = (item.originalTitle || '').toLowerCase().includes(q);
        const matchesSyn = item.synopsis.toLowerCase().includes(q);
        const matchesGenre = item.genres.some((g: string) => g.toLowerCase().includes(q));
        const matchesPlat = item.platforms.some((p: string) => p.toLowerCase().includes(q));
        if (!matchesTitle && !matchesOrig && !matchesSyn && !matchesGenre && !matchesPlat) return false;
      }

      return true;
    });
  }, [enrichedItems, selectedCategory, selectedPlatform, selectedEra, statusFilter, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = enrichedItems.length;
    const inCat = enrichedItems.filter(i => i.inCatalog).length;
    const toImport = total - inCat;
    const animeCount = enrichedItems.filter(i => i.category === 'anime').length;
    const seriesCount = enrichedItems.filter(i => i.category === 'series').length;
    const movieCount = enrichedItems.filter(i => i.category === 'movie').length;

    return { total, inCat, toImport, animeCount, seriesCount, movieCount };
  }, [enrichedItems]);

  // Toggle selection
  const handleToggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleSelectAllUnimported = () => {
    const unimported = filteredItems.filter(i => !i.inCatalog).map(i => i.id);
    if (selectedIds.size === unimported.length && unimported.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(unimported));
    }
  };

  // Quick direct test player for any radar item
  const handleQuickTestRadarItem = (item: RadarMediaItem) => {
    const official = findOfficialCover(item.title);
    const isSeriesOrAnime = item.category === 'anime' || item.type === 'series';
    const testItem: MediaItem = {
      id: `test-${item.id}`,
      title: item.title,
      originalTitle: item.originalTitle || item.title,
      type: item.type,
      year: item.year,
      quality: '1080p FHD',
      rating: item.rating,
      matchRate: 98,
      duration: item.type === 'movie' ? '1h 55min' : '1 Saison • Épisodes HD',
      ageLimit: '-12',
      synopsis: item.synopsis,
      genres: item.genres,
      languages: ['VF', 'VOSTFR'],
      poster: official ? official.poster : item.poster,
      backdrop: official ? official.backdrop : item.backdrop,
      cast: ['Acteur Principal', 'Doublage VF'],
      director: 'Production Streaming',
      sourceSite: 'mass_grabbed',
      servers: [
        {
          id: `srv-test-vidzy-vf`,
          name: 'Serveur 1 - VIDZY HD (VF)',
          host: 'vidzy',
          quality: '1080p FHD',
          language: 'VF',
          embedUrl: `https://vidzy.cc/embed-${item.id.replace(/[^a-zA-Z0-9]/g, '')}-vf.html`,
          status: 'online',
          pingMs: 14
        },
        {
          id: `srv-test-fsvid-vf`,
          name: 'Serveur 2 - FSVid HighSpeed (VF)',
          host: 'fsvid',
          quality: '1080p FHD',
          language: 'VF',
          embedUrl: `https://fsvid.lol/embed-${item.id.replace(/[^a-zA-Z0-9]/g, '')}-vf.html`,
          status: 'online',
          pingMs: 18
        }
      ],
      seasons: isSeriesOrAnime ? [
        {
          seasonNumber: 1,
          title: 'Saison 1',
          episodesCount: item.category === 'anime' ? 12 : 8,
          episodes: Array.from({ length: item.category === 'anime' ? 12 : 8 }, (_, idx) => ({
            id: `ep-test-${item.id}-s1-e${idx + 1}`,
            seasonNumber: 1,
            episodeNumber: idx + 1,
            title: `Épisode ${idx + 1}`,
            duration: item.category === 'anime' ? '24min' : '50min',
            thumbnail: official ? official.poster : item.poster,
            synopsis: `Épisode ${idx + 1} de "${item.title}".`,
            servers: [
              {
                id: `srv-test-s1e${idx + 1}-vidzy-vf`,
                name: 'Serveur 1 - VIDZY HD (VF)',
                host: 'vidzy',
                quality: '1080p FHD',
                language: 'VF',
                embedUrl: `https://vidzy.cc/embed-${item.id.replace(/[^a-zA-Z0-9]/g, '')}-s1e${idx + 1}-vf.html`,
                status: 'online',
                pingMs: 14
              },
              {
                id: `srv-test-s1e${idx + 1}-fsvid-vf`,
                name: 'Serveur 2 - FSVid HighSpeed (VF)',
                host: 'fsvid',
                quality: '1080p FHD',
                language: 'VF',
                embedUrl: `https://fsvid.lol/embed-${item.id.replace(/[^a-zA-Z0-9]/g, '')}-s1e${idx + 1}-vf.html`,
                status: 'online',
                pingMs: 18
              }
            ]
          }))
        }
      ] : undefined,
      isPublished: false
    };
    onTestPlayer(testItem);
    showToast(`▶️ Lancement du lecteur pour "${item.title}"`);
  };

  // Launch Deep Live Inspection Modal for any item (from Radar card, Direct Search, or 1-Click extraction)
  const handleOpenLiveInspector = async (titleOrItem: string | RadarMediaItem, preferredSourceId?: string) => {
    let itemObj: RadarMediaItem;

    if (typeof titleOrItem === 'string') {
      const q = titleOrItem.toLowerCase().trim();
      const isAnime = ['solo leveling', 'dandadan', 'kaiju', 'jujutsu', 'demon slayer', 'bleach', 'chainsaw', 'attack on titan', 'one piece', 'naruto', 'dragon ball', 'death note', 'frieren', 'spy x family', 'blue lock'].some(k => q.includes(k));
      const isExplicitMovie = /\b(film|movie|le\s*film)\b/i.test(q);
      const isSeries = !isExplicitMovie && (q.includes('saison') || q.includes('season') || ['stranger things', 'the boys', 'severance', 'mercredi', 'wednesday', 'the penguin', 'the last of us', 'fallout', 'shogun', 'shōgun', 'arcane', 'squid game', 'game of thrones', 'house of the dragon'].some(k => q.includes(k)));
      
      const category: 'movie' | 'series' | 'anime' = isAnime ? 'anime' : (isSeries ? 'series' : 'movie');
      const type: 'movie' | 'series' = isSeries ? 'series' : 'movie';

      itemObj = {
        id: `custom-${Date.now()}`,
        title: titleOrItem,
        originalTitle: titleOrItem,
        type,
        category,
        platforms: ['Multi-Plateformes'],
        era: 'trending',
        year: 2024,
        rating: 9.0,
        popularityBadge: isAnime ? '🎌 Animé & Manga' : isSeries ? '📺 Série Télévisée' : '🎬 Film de Cinéma',
        demandReason: 'Extraction multi-sources en haute définition',
        genres: isAnime ? ['Animation', 'Action', 'Shonen'] : isSeries ? ['Drame', 'Action'] : ['Action', 'Cinéma'],
        synopsis: `Extraction en direct pour "${titleOrItem}".`,
        poster: findOfficialCover(titleOrItem)?.poster || '',
        backdrop: findOfficialCover(titleOrItem)?.backdrop || '',
        defaultSearchQuery: titleOrItem
      };
    } else {
      itemObj = titleOrItem;
    }

    setInspectModalItem(itemObj);
    setIsInspecting(true);
    setInspectProgress(20);
    setInspectScrapedItem(null);
    setInspectDetectedSource(null);
    setInspectSourceCandidates([]);
    setInspectLogs([`[1/5 Initialisation] Scan multi-sources en direct pour "${itemObj.title}"...`]);
    setInspectSeasons([]);
    setInspectActiveSeasonIdx(0);

    try {
      setInspectProgress(45);
      const inspectRes = await fetch('/api/multi-inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: itemObj.title,
          defaultSearchQuery: itemObj.defaultSearchQuery,
          type: itemObj.type,
          category: itemObj.category,
          preferredSourceId
        })
      });

      setInspectProgress(80);
      const inspectData = await inspectRes.json();
      if (inspectData.success && inspectData.item) {
        setInspectScrapedItem(inspectData.item);
        setInspectDetectedSource(inspectData.detectedSource);
        setInspectSourceCandidates(inspectData.sourceCandidates || []);
        
        // Populate seasons with selection flags
        const rawSeasons: Season[] = inspectData.seasons || inspectData.item.seasons || [];
        const seasonsWithSelection = rawSeasons.map(s => ({
          ...s,
          episodes: (s.episodes || []).map((ep: any) => ({
            ...ep,
            selected: ep.selected !== false
          }))
        }));

        setInspectSeasons(seasonsWithSelection);
        setInspectLogs(inspectData.logs || []);
        setInspectProgress(100);
      } else {
        setInspectLogs(prev => [...prev, `[Erreur] ${inspectData.error || 'Impossible d\'inspecter la source'}`]);
      }
    } catch (err: any) {
      console.error('Erreur inspection:', err);
      setInspectLogs(prev => [...prev, `[Erreur Réseau] ${err.message}`]);
    } finally {
      setIsInspecting(false);
    }
  };

  // Toggle episode selection within active season
  const handleToggleEpisodeSelection = (seasonIdx: number, episodeIdx: number) => {
    setInspectSeasons(prev => {
      const updated = [...prev];
      if (!updated[seasonIdx] || !updated[seasonIdx].episodes) return prev;
      const targetEp = updated[seasonIdx].episodes[episodeIdx];
      if (targetEp) {
        (targetEp as any).selected = !(targetEp as any).selected;
      }
      return updated;
    });
  };

  // Toggle all episodes in active season
  const handleToggleAllEpisodesInSeason = (seasonIdx: number) => {
    setInspectSeasons(prev => {
      const updated = [...prev];
      if (!updated[seasonIdx] || !updated[seasonIdx].episodes) return prev;
      const allSelected = updated[seasonIdx].episodes.every((ep: any) => ep.selected !== false);
      updated[seasonIdx].episodes.forEach((ep: any) => {
        ep.selected = !allSelected;
      });
      return updated;
    });
  };

  // Confirm and validate import from Live Inspector
  const handleConfirmImportFromInspector = async () => {
    if (!inspectScrapedItem) return;
    setIsSavingInspectedItem(true);
    try {
      // Filter out unselected episodes if series/anime
      const finalizedSeasons = inspectSeasons.length > 0 ? inspectSeasons.map(s => ({
        ...s,
        episodes: (s.episodes || []).filter((ep: any) => ep.selected !== false)
      })) : undefined;

      const totalSelectedEps = finalizedSeasons ? finalizedSeasons.reduce((acc, s) => acc + (s.episodes?.length || 0), 0) : 0;

      const itemToSave: MediaItem = {
        ...inspectScrapedItem,
        seasons: finalizedSeasons && finalizedSeasons.length > 0 ? finalizedSeasons : inspectScrapedItem.seasons,
        isPublished: true,
        publishedAt: new Date().toISOString()
      };

      const res = await fetch('/api/catalog/upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: itemToSave, notifyOnImport })
      });

      const data = await res.json();
      if (data.success) {
        onImportCompleted([itemToSave]);
        showToast(`🎉 "${itemToSave.title}" validé et stocké en base ! Synchronisé automatiquement avec tous les mobiles.`);
        setInspectModalItem(null);
      } else {
        showToast('❌ Erreur lors de l\'enregistrement : ' + (data.error || 'Inconnue'));
      }
    } catch (e: any) {
      showToast('❌ Erreur: ' + e.message);
    } finally {
      setIsSavingInspectedItem(false);
    }
  };

  // Batch Import of Selected Items
  const handleExecuteBatchImport = async () => {
    const itemsToImport = enrichedItems.filter(i => selectedIds.has(i.id) && !i.inCatalog);
    if (itemsToImport.length === 0) {
      showToast('Aucun média sélectionné pour l’importation.');
      return;
    }

    setIsBatchImporting(true);
    setShowBatchModal(true);
    setBatchProgress({
      current: 0,
      total: itemsToImport.length,
      currentTitle: 'Démarrage du scan multi-sources...',
      logs: [`[Scan Démarré] Début de l'extraction automatisée pour ${itemsToImport.length} titres phares.`]
    });

    const successfullyImported: MediaItem[] = [];

    for (let i = 0; i < itemsToImport.length; i++) {
      const radarIt = itemsToImport[i];
      setBatchProgress(prev => ({
        ...prev,
        current: i + 1,
        currentTitle: radarIt.title,
        logs: [...prev.logs, `[${i + 1}/${itemsToImport.length}] Extraction multi-sources pour "${radarIt.title}"...`]
      }));

      try {
        const grabRes = await fetch('/api/multi-grab', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: radarIt.title,
            url: radarIt.defaultSearchQuery,
            autoPublish: true,
            notifyOnImport
          })
        });

        const grabData = await grabRes.json();
        if (grabData.success && grabData.item) {
          successfullyImported.push(grabData.item);
          setBatchProgress(prev => ({
            ...prev,
            logs: [...prev.logs, `  ↳ ✅ Succès : "${radarIt.title}" enregistré en base de données.`]
          }));
        } else {
          setBatchProgress(prev => ({
            ...prev,
            logs: [...prev.logs, `  ↳ ⚠️ Échec : ${grabData.error || 'Aucun flux exploitable'}`]
          }));
        }
      } catch (e: any) {
        setBatchProgress(prev => ({
          ...prev,
          logs: [...prev.logs, `  ↳ ❌ Erreur réseau: ${e.message}`]
        }));
      }

      await new Promise(r => setTimeout(r, 200));
    }

    setIsBatchImporting(false);
    if (successfullyImported.length > 0) {
      onImportCompleted(successfullyImported);
      showToast(`🎉 Importation terminée : ${successfullyImported.length} média(s) synchronisé(s) sur Mobile !`);
      setSelectedIds(new Set());
    }
  };

  const platformsList = [
    { id: 'all', name: 'Toutes les Plateformes', icon: '🌐', color: 'bg-zinc-800 text-white' },
    { id: 'crunchyroll', name: 'Crunchyroll', icon: '🍥', color: 'bg-orange-600/30 text-orange-400 border-orange-500/40' },
    { id: 'adn', name: 'ADN', icon: '🎌', color: 'bg-cyan-600/30 text-cyan-400 border-cyan-500/40' },
    { id: 'netflix', name: 'Netflix', icon: '🔴', color: 'bg-red-600/30 text-red-400 border-red-500/40' },
    { id: 'disney', name: 'Disney+', icon: '🏰', color: 'bg-blue-600/30 text-blue-400 border-blue-500/40' },
    { id: 'prime', name: 'Prime Video', icon: '📦', color: 'bg-sky-600/30 text-sky-400 border-sky-500/40' },
    { id: 'max', name: 'HBO Max', icon: '⚡', color: 'bg-purple-600/30 text-purple-400 border-purple-500/40' },
    { id: 'appletv', name: 'Apple TV+', icon: '🍏', color: 'bg-zinc-600/30 text-zinc-300 border-zinc-500/40' },
    { id: 'paramount', name: 'Paramount+', icon: '🏔️', color: 'bg-indigo-600/30 text-indigo-400 border-indigo-500/40' },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER BANNER */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950/70 via-[#0e1017] to-purple-950/60 border border-indigo-500/30 p-6 md:p-8 shadow-2xl backdrop-blur-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 font-bold text-xs uppercase tracking-wider">
              <Radar className="w-3.5 h-3.5 text-indigo-400 animate-spin" style={{ animationDuration: '6s' }} />
              <span>Scan Approfondi du Web & Scraping Multi-Sources</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
              Scan Approfondi du Web & des Plateformes
            </h1>

            <p className="text-zinc-300 text-xs sm:text-sm leading-relaxed">
              Explorez en temps réel les sources de streaming (<strong className="text-white">Anime-Sama, Voir-Anime, JazzABelfort, PapStream, SKStream, French-Stream</strong>). Visualisez les épisodes, serveurs et sources avant validation pour une synchronisation automatique et parfaite sur votre application mobile !
            </p>
          </div>

          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-3 gap-3 w-full lg:w-auto shrink-0">
            <div className="p-3.5 rounded-2xl bg-zinc-900/80 border border-zinc-800 text-center">
              <div className="text-2xl font-black text-white">{stats.total}</div>
              <div className="text-[10px] uppercase font-bold text-zinc-400 mt-0.5">Scannés</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-center">
              <div className="text-2xl font-black text-emerald-400">{stats.inCat}</div>
              <div className="text-[10px] uppercase font-bold text-emerald-300 mt-0.5">Au Catalogue</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 text-center">
              <div className="text-2xl font-black text-indigo-300">{stats.toImport}</div>
              <div className="text-[10px] uppercase font-bold text-indigo-300 mt-0.5">À Extraire</div>
            </div>
          </div>
        </div>

        {/* Multi-Sources & Quick Extract Toolbar */}
        <div className="relative z-10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pt-6 mt-6 border-t border-indigo-500/20">
          {/* Quick Direct Multi-Source Scraping Search */}
          <div className="flex-1 flex items-center gap-2 bg-black/40 border border-indigo-500/30 rounded-2xl p-1.5 focus-within:border-indigo-400 transition-all">
            <Search className="w-4 h-4 text-indigo-400 ml-2.5 shrink-0" />
            <input
              type="text"
              value={directQuery}
              onChange={(e) => setDirectQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && directQuery.trim() && handleOpenLiveInspector(directQuery.trim())}
              placeholder="Rechercher et inspecter un titre (ex: Terrifier 3, Solo Leveling, House of the Dragon...)"
              className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-zinc-400 focus:outline-none px-2"
            />
            <button
              onClick={() => directQuery.trim() && handleOpenLiveInspector(directQuery.trim())}
              disabled={isDirectSearching || !directQuery.trim()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-500/25 disabled:opacity-50 cursor-pointer shrink-0 transition-all"
            >
              <Zap className="w-3.5 h-3.5 fill-current text-amber-300" />
              <span>Scraper & Configurer</span>
            </button>
          </div>

          {/* Source Management & Category Normalization Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowSourcesModal(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-950/60 hover:bg-indigo-900/80 border border-indigo-500/40 text-indigo-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Gérer les Sources ({sources.length || 6})</span>
            </button>

            <button
              onClick={handleReclassifyGenres}
              disabled={isReclassifying}
              title="Réanalyse tous les titres et synopsis pour catégoriser parfaitement l'horreur, la sci-fi, l'action, les animés, etc."
              className="px-3.5 py-2 rounded-xl bg-purple-950/60 hover:bg-purple-900/80 border border-purple-500/40 text-purple-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>{isReclassifying ? 'Reclassification...' : 'Reclasser Catégories'}</span>
            </button>
          </div>
        </div>

        {/* Categories Bar */}
        <div className="relative z-10 flex flex-wrap items-center gap-2 pt-6 mt-6 border-t border-zinc-800/80">
          <span className="text-xs font-bold text-zinc-400 mr-2 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            Format :
          </span>

          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-white text-zinc-900 shadow-md'
                : 'bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300'
            }`}
          >
            Tous les formats ({stats.total})
          </button>

          <button
            onClick={() => setSelectedCategory('anime')}
            className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedCategory === 'anime'
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/25'
                : 'bg-zinc-800/80 hover:bg-zinc-700 text-orange-300'
            }`}
          >
            <span>⛩️ Animés & Mangas</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/30">
              {stats.animeCount}
            </span>
          </button>

          <button
            onClick={() => setSelectedCategory('series')}
            className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedCategory === 'series'
                ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg shadow-indigo-500/25'
                : 'bg-zinc-800/80 hover:bg-zinc-700 text-indigo-300'
            }`}
          >
            <Tv className="w-3.5 h-3.5" />
            <span>Séries TV</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/30">
              {stats.seriesCount}
            </span>
          </button>

          <button
            onClick={() => setSelectedCategory('movie')}
            className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedCategory === 'movie'
                ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-lg shadow-red-600/25'
                : 'bg-zinc-800/80 hover:bg-zinc-700 text-rose-300'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Films de Cinéma</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/30">
              {stats.movieCount}
            </span>
          </button>
        </div>
      </div>

      {/* FILTER CONTROLS & PLATFORMS */}
      <div className="bg-[#12131a] border border-zinc-800/90 rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Row 1: Platform Pills */}
        <div>
          <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2.5 flex items-center justify-between">
            <span>Plateformes & Chaînes de Diffusion :</span>
            <span className="text-zinc-500 font-normal">Cliquez pour isoler un catalogue (ex: Crunchyroll pour les animés)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {platformsList.map(p => {
              const active = selectedPlatform === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedPlatform(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-400 shadow-md scale-105'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
                  }`}
                >
                  <span>{p.icon}</span>
                  <span>{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Era, Status & Search */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-3 border-t border-zinc-800/80">
          {/* Era Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-zinc-400 mr-1">Époque :</span>
            <button
              onClick={() => setSelectedEra('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                selectedEra === 'all' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Toutes
            </button>
            <button
              onClick={() => setSelectedEra('trending')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1 ${
                selectedEra === 'trending' ? 'bg-red-600/30 text-red-300 border border-red-500/40' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>🔥 Tendances Actuelles</span>
            </button>
            <button
              onClick={() => setSelectedEra('anticipated')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1 ${
                selectedEra === 'anticipated' ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>✨ Nouveautés & Attendus</span>
            </button>
            <button
              onClick={() => setSelectedEra('classic')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1 ${
                selectedEra === 'classic' ? 'bg-purple-600/30 text-purple-300 border border-purple-500/40' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>👑 Classiques Cultes</span>
            </button>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-zinc-400 mr-1">Statut :</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">Tous ({enrichedItems.length})</option>
              <option value="unimported">⚡ Disponibles à extraire ({stats.toImport})</option>
              <option value="in_catalog">✅ Déjà au catalogue ({stats.inCat})</option>
            </select>
          </div>

          {/* Search Box */}
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrer titre, anime, franchise..."
              className="w-full bg-zinc-900 border border-zinc-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* ACTION BAR FOR BATCH IMPORT */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#13151f] border border-indigo-500/30 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            onClick={handleSelectAllUnimported}
            className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 border border-zinc-700 transition-all cursor-pointer"
          >
            {selectedIds.size > 0 ? 'Désélectionner tout' : 'Sélectionner tous les médias à extraire'}
          </button>
          <span className="text-xs text-zinc-400">
            {selectedIds.size} média(s) sélectionné(s) sur {filteredItems.length} affichés
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 border border-rose-500/40 text-xs text-rose-200 font-bold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={notifyOnImport}
              onChange={(e) => setNotifyOnImport(e.target.checked)}
              className="accent-rose-500 w-3.5 h-3.5 cursor-pointer"
            />
            <span>🔔 Envoyer la notification push automatique</span>
          </label>

          {selectedIds.size > 0 && (
            <button
              onClick={handleExecuteBatchImport}
              disabled={isBatchImporting}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-black text-xs shadow-lg shadow-emerald-600/30 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-300" />
              <span>Extraire & Importer la sélection ({selectedIds.size})</span>
            </button>
          )}

          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setSelectedPlatform('all');
              setSelectedEra('all');
              setStatusFilter('all');
              showToast('Filtres réinitialisés.');
            }}
            className="px-3 py-2 rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-white text-xs font-semibold transition-all cursor-pointer"
            title="Réinitialiser tous les filtres"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* RADAR ITEMS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredItems.map(item => {
          const isSelected = selectedIds.has(item.id);
          const isResolving = resolvingId === item.id;

          return (
            <div
              key={item.id}
              className={`group relative flex flex-col rounded-2xl overflow-hidden border transition-all duration-300 ${
                item.inCatalog
                  ? 'bg-zinc-950/70 border-emerald-500/30 hover:border-emerald-500/60 shadow-lg'
                  : isSelected
                  ? 'bg-indigo-950/30 border-indigo-500 shadow-xl shadow-indigo-500/10'
                  : 'bg-[#10121a] border-zinc-800/90 hover:border-zinc-700 shadow-md'
              }`}
            >
              {/* Media Poster & Overlays */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-900">
                <img
                  src={item.poster || findOfficialCover(item.title)?.poster || item.backdrop}
                  alt={item.title}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                  onError={(e) => {
                    const fallback = findOfficialCover(item.title)?.poster;
                    if (fallback && e.currentTarget.src !== fallback) {
                      e.currentTarget.src = fallback;
                    }
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#10121a] via-[#10121a]/40 to-transparent" />

                {/* Selection Checkbox (if unimported) */}
                {!item.inCatalog && (
                  <button
                    onClick={() => handleToggleSelect(item.id)}
                    className="absolute top-2.5 left-2.5 w-7 h-7 rounded-lg bg-black/70 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:border-white transition-all cursor-pointer z-10"
                    title={isSelected ? 'Désélectionner' : 'Sélectionner pour import groupé'}
                  >
                    {isSelected ? (
                      <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                    ) : (
                      <div className="w-3 h-3 rounded-sm border border-zinc-400" />
                    )}
                  </button>
                )}

                {/* Catalog Status Badge */}
                <div className="absolute top-2.5 right-2.5 z-10">
                  {item.inCatalog ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/90 text-white font-bold text-[10px] shadow-lg backdrop-blur-md">
                      <CheckCircle2 className="w-3 h-3 text-white" />
                      <span>Au Catalogue</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-600/90 text-white font-bold text-[10px] shadow-lg backdrop-blur-md">
                      <Zap className="w-3 h-3 text-amber-300" />
                      <span>Disponible</span>
                    </span>
                  )}
                </div>

                {/* Platforms Row */}
                <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1 z-10">
                  {item.platforms.map((p: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/80 backdrop-blur-md text-zinc-200 border border-white/10"
                    >
                      {p}
                    </span>
                  ))}
                  <span className="ml-auto px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-amber-300" />
                    {item.rating}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  {/* Popularity Badge */}
                  <div className="mb-2">
                    <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-gradient-to-r from-red-600/20 via-purple-600/20 to-indigo-600/20 text-indigo-300 border border-indigo-500/30">
                      {item.popularityBadge}
                    </span>
                  </div>

                  {/* Title & Metadata */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-white group-hover:text-indigo-300 transition-colors line-clamp-1">
                        {item.title}
                      </h3>
                      {item.originalTitle && item.originalTitle !== item.title && (
                        <p className="text-[11px] text-zinc-400 line-clamp-1 italic">
                          {item.originalTitle}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-[11px] font-mono text-zinc-400 bg-zinc-800/80 px-1.5 py-0.5 rounded">
                      {item.year}
                    </span>
                  </div>

                  {/* Why popular / demand reason */}
                  <p className="mt-2 text-xs text-amber-200/90 bg-amber-950/30 border border-amber-500/20 rounded-lg p-2 leading-relaxed">
                    💡 <span className="font-semibold">{item.demandReason}</span>
                  </p>

                  {/* Synopsis snippet */}
                  <p className="mt-2 text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                    {item.synopsis}
                  </p>
                </div>

                {/* Genres */}
                <div className="flex flex-wrap gap-1 pt-1">
                  {item.genres.slice(0, 3).map((g: string, gi: number) => (
                    <span key={gi} className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-zinc-800/60 text-zinc-300">
                      {g}
                    </span>
                  ))}
                  <span className="ml-auto text-[10px] font-bold uppercase text-zinc-500">
                    {item.category === 'anime' ? '⛩️ Anime' : item.type === 'series' ? '📺 Série' : '🎬 Film'}
                  </span>
                </div>

                {/* Actions Row */}
                <div className="pt-2 border-t border-zinc-800/80 flex items-center gap-2">
                  {item.inCatalog ? (
                    <>
                      <button
                        onClick={() => {
                          const catItem = catalog.find(c => c.id === item.catalogItemId || c.title.toLowerCase() === item.title.toLowerCase());
                          if (catItem) onTestPlayer(catItem);
                          else handleQuickTestRadarItem(item);
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
                        title="Tester le lecteur avec les flux vidéo"
                      >
                        <Play className="w-3.5 h-3.5 fill-current text-emerald-400 group-hover:text-white" />
                        <span>Tester</span>
                      </button>

                      <button
                        onClick={() => handleOpenLiveInspector(item)}
                        className="py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-zinc-700/60"
                        title="Inspecter les flux et épisodes"
                      >
                        <Layers className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Inspecter</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => handleQuickTestRadarItem(item)}
                        className="py-2 px-2.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer border border-indigo-500/30"
                        title="Tester immédiatement la lecture du flux vidéo"
                      >
                        <Play className="w-3.5 h-3.5 fill-current text-indigo-400" />
                        <span>Tester</span>
                      </button>

                      <button
                        onClick={() => handleOpenLiveInspector(item)}
                        className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-rose-600 hover:from-indigo-500 hover:to-rose-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/30 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
                        title="Inspecter et configurer les saisons / serveurs"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-300 fill-current" />
                        <span className="truncate">
                          {item.category === 'anime'
                            ? 'Extraire l\'Animé'
                            : item.type === 'series'
                            ? 'Extraire la Série'
                            : 'Extraire le Film'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* BATCH IMPORT PROGRESS MODAL */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#12141c] border border-indigo-500/40 rounded-3xl max-w-xl w-full p-6 space-y-5 shadow-2xl animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-white text-base">Extraction & Importation par Lot</h3>
                  <p className="text-xs text-zinc-400">Scan des sources et incorporation dans la base de données</p>
                </div>
              </div>

              {!isBatchImporting && (
                <button
                  onClick={() => setShowBatchModal(false)}
                  className="px-3 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white cursor-pointer"
                >
                  Fermer
                </button>
              )}
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-zinc-300">
                  {isBatchImporting ? `Extraction : ${batchProgress.currentTitle}` : 'Opération terminée'}
                </span>
                <span className="text-indigo-400 font-mono">
                  {batchProgress.current} / {batchProgress.total}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-400 transition-all duration-300"
                  style={{
                    width: `${batchProgress.total ? (batchProgress.current / batchProgress.total) * 100 : 0}%`
                  }}
                />
              </div>
            </div>

            {/* Logs Window */}
            <div className="bg-black/70 border border-zinc-800 rounded-2xl p-3 font-mono text-[11px] h-56 overflow-y-auto space-y-1 text-zinc-300">
              {batchProgress.logs.map((log, li) => (
                <div key={li} className="leading-tight">
                  {log}
                </div>
              ))}
            </div>

            {!isBatchImporting && (
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    setShowBatchModal(false);
                    onSwitchToFrontOffice();
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Voir le Résultat sur le Front-Office</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DEEP LIVE EXTRACTION & EPISODE SELECTOR MODAL */}
      {/* ========================================================================= */}
      {inspectModalItem && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl bg-[#11131c] border border-indigo-500/40 rounded-3xl shadow-2xl overflow-hidden my-auto text-white flex flex-col max-h-[94vh] animate-in fade-in duration-200">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-zinc-800 flex items-center justify-between bg-gradient-to-r from-indigo-950/60 via-zinc-900 to-purple-950/40">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 shadow-lg shadow-indigo-600/30">
                  <Radar className="w-5 h-5 text-white animate-spin" style={{ animationDuration: '8s' }} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] uppercase font-bold text-indigo-400 tracking-wider">
                      Studio d'Extraction & Inspection Multi-Sources
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                      Vérification en direct
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-2xl font-black text-white flex items-center gap-2 mt-0.5">
                    {inspectModalItem.title}
                  </h2>
                </div>
              </div>

              <button
                onClick={() => setInspectModalItem(null)}
                className="px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition-all cursor-pointer"
              >
                Fermer ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {/* Progress & Live Terminal while scraping */}
              {isInspecting ? (
                <div className="py-12 flex flex-col items-center justify-center space-y-5 max-w-xl mx-auto text-center">
                  <div className="relative">
                    <div className="w-20 h-20 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                    <Zap className="w-8 h-8 text-amber-300 absolute inset-0 m-auto animate-pulse" />
                  </div>

                  <div className="space-y-2 w-full">
                    <h3 className="text-base font-bold text-white">Scan Multi-Sources & Extraction des Flux...</h3>
                    <p className="text-xs text-zinc-400">
                      Interrogation de Anime-Sama, French-Stream, PapStream, SKStream et détection des serveurs HD (VIDZY, FSVid, VOE)...
                    </p>

                    {/* Progress Bar */}
                    <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden mt-3">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-400 transition-all duration-300"
                        style={{ width: `${inspectProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* Terminal Logs Preview */}
                  <div className="w-full bg-black/80 border border-zinc-800 rounded-2xl p-3.5 font-mono text-[11px] h-36 overflow-y-auto text-left text-zinc-300 space-y-1 shadow-inner">
                    {inspectLogs.map((log, idx) => (
                      <div key={idx} className="leading-tight">{log}</div>
                    ))}
                  </div>
                </div>
              ) : inspectScrapedItem ? (
                <div className="space-y-6">
                  {/* 1. Multi-Source Providers Bar */}
                  <div className="p-4 rounded-2xl bg-[#141724] border border-indigo-500/30 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-indigo-400" />
                        <span className="text-xs font-bold text-white uppercase tracking-wider">
                          Plateformes Sources Détectées ({inspectSourceCandidates.length || 1}) :
                        </span>
                      </div>
                      <span className="text-[11px] text-zinc-400">
                        Cliquez sur une source pour basculer le flux
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {inspectSourceCandidates.map((src, sIdx) => {
                        const isSelected = (inspectDetectedSource?.sourceId === src.sourceId) || (sIdx === 0 && !inspectDetectedSource);
                        return (
                          <button
                            key={sIdx}
                            onClick={() => handleOpenLiveInspector(inspectModalItem, src.sourceId)}
                            className={`p-3 rounded-xl border text-left transition-all flex items-start justify-between gap-2 cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-md shadow-indigo-600/20 ring-1 ring-indigo-400'
                                : 'bg-black/40 border-zinc-800 hover:border-zinc-700 text-zinc-300'
                            }`}
                          >
                            <div>
                              <div className="font-bold text-xs flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                <span>{src.sourceName}</span>
                              </div>
                              <div className="text-[10.5px] font-mono text-zinc-400 mt-0.5 truncate">
                                {src.domain}
                              </div>
                              <div className="text-[10px] text-indigo-300 mt-1">
                                {src.availableHosts?.slice(0, 2).join(' • ')}
                              </div>
                            </div>
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 shrink-0">
                              {src.pingMs}ms
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Media Overview & Mapped Categories */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 sm:p-5 rounded-2xl bg-black/50 border border-zinc-800 shadow-xl">
                    <div className="md:col-span-1 aspect-[2/3] rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-700/80 shadow-lg relative group">
                      <img
                        src={inspectScrapedItem.poster || findOfficialCover(inspectScrapedItem.title)?.poster}
                        alt={inspectScrapedItem.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-black bg-black/80 backdrop-blur-md text-amber-300 border border-amber-500/30 flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-300" />
                        <span>{inspectScrapedItem.rating || 9.0}</span>
                      </div>
                    </div>

                    <div className="md:col-span-3 flex flex-col justify-between space-y-3.5">
                      <div className="space-y-2.5">
                        {/* Format, Quality, Year & Origin Tags */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md shadow-red-600/20">
                            {(inspectScrapedItem as any).category === 'anime' ? '⛩️ ANIMÉ / MANGA' : inspectScrapedItem.type === 'series' ? '📺 SÉRIE TV' : '🎬 FILM COMPLET'}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono">
                            {inspectScrapedItem.quality || '1080p FHD'}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-zinc-800 text-zinc-300">
                            Année {inspectScrapedItem.year}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-zinc-800 text-zinc-300">
                            ⏱️ {inspectScrapedItem.duration || (inspectScrapedItem.type === 'movie' ? '1h 55min' : 'Série TV')}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            {inspectScrapedItem.ageLimit || '-12'}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            {inspectScrapedItem.languages?.join(' / ') || 'VF & VOSTFR'}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-xl sm:text-2xl font-black text-white">{inspectScrapedItem.title}</h3>
                          {inspectScrapedItem.originalTitle && inspectScrapedItem.originalTitle !== inspectScrapedItem.title && (
                            <p className="text-xs text-zinc-400 font-mono italic mt-0.5">
                              Titre original : {inspectScrapedItem.originalTitle}
                            </p>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed bg-black/30 p-3 rounded-xl border border-white/5">
                          {inspectScrapedItem.synopsis || `Retrouvez "${inspectScrapedItem.title}" en streaming VF et VOSTFR Haute Définition.`}
                        </p>

                        {/* Cast & Director */}
                        {((inspectScrapedItem.cast && inspectScrapedItem.cast.length > 0) || inspectScrapedItem.director) && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                            {inspectScrapedItem.director && inspectScrapedItem.director !== 'N/A' && (
                              <div>
                                <span className="text-zinc-500">Réalisateur :</span> <strong className="text-zinc-200">{inspectScrapedItem.director}</strong>
                              </div>
                            )}
                            {inspectScrapedItem.cast && inspectScrapedItem.cast.length > 0 && (
                              <div>
                                <span className="text-zinc-500">Casting :</span> <span className="text-zinc-300">{inspectScrapedItem.cast.slice(0, 4).join(', ')}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Normalized Categories Display */}
                      <div className="p-3 rounded-xl bg-gradient-to-r from-indigo-950/40 via-purple-950/30 to-indigo-950/40 border border-indigo-500/30 space-y-1.5">
                        <div className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                            <span>Catégories & Taxonomie Mobile Assignées :</span>
                          </span>
                          <span className="text-[10px] text-zinc-400 font-normal">Synchronisation automatique</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(inspectScrapedItem.genres || []).map((g: string, gi: number) => (
                            <span
                              key={gi}
                              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-500/40 shadow-sm"
                            >
                              🏷️ {g}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Global Streaming Servers Available */}
                  {inspectScrapedItem.servers && inspectScrapedItem.servers.length > 0 && (
                    <div className="space-y-3 p-4 rounded-2xl bg-black/40 border border-indigo-500/30">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-black text-white flex items-center gap-2">
                            <Play className="w-4 h-4 text-emerald-400" />
                            <span>Serveurs de Streaming & Lecteurs Détectés ({inspectScrapedItem.servers.length})</span>
                          </h4>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            Passerelles haute performance avec basculement automatique VF / VOSTFR 1080p.
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          100% Opérationnel
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                        {inspectScrapedItem.servers.map((srv: any, si: number) => (
                          <div
                            key={si}
                            className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-indigo-500/40 flex items-center justify-between gap-2 shadow-sm"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-white flex items-center gap-1.5 truncate">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                                <span className="truncate">{srv.name}</span>
                              </div>
                              <div className="text-[10.5px] font-mono text-zinc-400 mt-0.5 flex items-center gap-1.5">
                                <span className="text-indigo-300 font-bold">{srv.quality || '1080p'}</span>
                                <span>•</span>
                                <span className="text-emerald-400 font-bold">{srv.language || 'VF'}</span>
                              </div>
                            </div>

                            <button
                              onClick={() => {
                                const testItem: MediaItem = {
                                  ...inspectScrapedItem,
                                  servers: [srv]
                                };
                                onTestPlayer(testItem);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white text-[11px] font-bold flex items-center gap-1 shrink-0 transition-all cursor-pointer shadow"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>Tester</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 4. Season & Episode Selection (If Series / Anime) */}
                  {inspectSeasons.length > 0 ? (
                    <div className="space-y-4 p-4 rounded-2xl bg-black/40 border border-zinc-800">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                        <div>
                          <h4 className="text-sm font-black text-white flex items-center gap-2">
                            <Tv className="w-4 h-4 text-indigo-400" />
                            <span>Épisodes & Saisons Détectés ({inspectSeasons.reduce((acc, s) => acc + (s.episodes?.length || 0), 0)} épisodes au total)</span>
                          </h4>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            Cochez ou décochez les épisodes que vous souhaitez importer dans votre base de données.
                          </p>
                        </div>

                        {/* Toggle all in active season */}
                        <button
                          onClick={() => handleToggleAllEpisodesInSeason(inspectActiveSeasonIdx)}
                          className="px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-indigo-300 border border-zinc-700 transition-all cursor-pointer shadow-sm"
                        >
                          Tout (dé)sélectionner pour cette saison
                        </button>
                      </div>

                      {/* Season Tabs */}
                      <div className="flex flex-wrap gap-2">
                        {inspectSeasons.map((s, sIdx) => {
                          const active = inspectActiveSeasonIdx === sIdx;
                          const selectedCount = (s.episodes || []).filter((e: any) => e.selected !== false).length;
                          return (
                            <button
                              key={s.seasonNumber}
                              onClick={() => setInspectActiveSeasonIdx(sIdx)}
                              className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                                active
                                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/30 scale-105'
                                  : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400 border border-zinc-800'
                              }`}
                            >
                              <span>Saison {s.seasonNumber}</span>
                              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/40">
                                {selectedCount} / {s.episodes?.length || 0}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Episode Grid for Active Season */}
                      {inspectSeasons[inspectActiveSeasonIdx] && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto p-1">
                          {(inspectSeasons[inspectActiveSeasonIdx].episodes || []).map((ep: any, eIdx: number) => {
                            const isSelected = ep.selected !== false;
                            return (
                              <div
                                key={ep.id || eIdx}
                                onClick={() => handleToggleEpisodeSelection(inspectActiveSeasonIdx, eIdx)}
                                className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                                  isSelected
                                    ? 'bg-indigo-950/40 border-indigo-500/70 text-white shadow-md ring-1 ring-indigo-500/30'
                                    : 'bg-black/30 border-zinc-800/80 text-zinc-500 opacity-60'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <div
                                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all ${
                                      isSelected
                                        ? 'bg-indigo-600 border-indigo-400 text-white'
                                        : 'bg-zinc-900 border-zinc-700'
                                    }`}
                                  >
                                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </div>

                                  <div>
                                    <div className="font-bold text-xs text-white">
                                      Épisode {ep.episodeNumber} : {ep.title}
                                    </div>
                                    <div className="text-[10.5px] text-zinc-400 flex items-center gap-2 mt-0.5">
                                      <span>⏱️ {ep.duration || '50min'}</span>
                                      <span>•</span>
                                      <span className="text-indigo-300 font-mono">
                                        {(ep.servers || []).map((srv: any) => srv.host).join(', ') || 'VIDZY, FSVid'}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const testItem: MediaItem = {
                                      ...inspectScrapedItem,
                                      servers: ep.servers || inspectScrapedItem.servers
                                    };
                                    onTestPlayer(testItem);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-[11px] font-bold flex items-center gap-1 shrink-0 transition-all cursor-pointer shadow"
                                  title="Tester cet épisode dans le lecteur"
                                >
                                  <Play className="w-3 h-3 fill-current text-indigo-400" />
                                  <span>Tester</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Movie Stream Servers List */
                    <div className="space-y-3.5 p-4 rounded-2xl bg-black/40 border border-zinc-800">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-black text-white flex items-center gap-2">
                            <Play className="w-4 h-4 text-red-500" />
                            <span>Serveurs de Streaming & Lecteurs HD Détectés ({inspectScrapedItem.servers?.length || 1})</span>
                          </h4>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            Flux vidéo haute vitesse avec basculement automatique en cas de panne (failover).
                          </p>
                        </div>

                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          100% Opérationnel
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(inspectScrapedItem.servers || []).map((srv: any, si: number) => (
                          <div
                            key={si}
                            className="p-3.5 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-indigo-500/40 flex items-center justify-between gap-3 shadow-md"
                          >
                            <div>
                              <div className="font-bold text-xs text-white flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                                <span>{srv.name}</span>
                              </div>
                              <div className="text-[11px] font-mono text-zinc-400 mt-1 flex items-center gap-2">
                                <span className="text-indigo-300 font-bold">{srv.quality || '1080p FHD'}</span>
                                <span>•</span>
                                <span className="text-emerald-400 font-bold">{srv.language || 'VF'}</span>
                                <span>•</span>
                                <span>{srv.host?.toUpperCase() || 'VIDZY'}</span>
                              </div>
                            </div>

                            <button
                              onClick={() => {
                                const testItem: MediaItem = {
                                  ...inspectScrapedItem,
                                  servers: [srv]
                                };
                                onTestPlayer(testItem);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Tester</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 4. Terminal Logs Accordion */}
                  <div className="bg-black/60 border border-zinc-800/90 rounded-2xl p-3 font-mono text-[11px] max-h-32 overflow-y-auto space-y-1 text-zinc-400">
                    <div className="text-[10px] uppercase font-bold text-indigo-400 mb-1">
                      Journal du Scraper & Résolution Réseau :
                    </div>
                    {inspectLogs.map((log, idx) => (
                      <div key={idx} className="leading-tight">{log}</div>
                    ))}
                  </div>

                  {/* Validation & Import Footer Actions */}
                  <div className="pt-4 border-t border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <button
                      onClick={() => onTestPlayer(inspectScrapedItem)}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      <Play className="w-4 h-4 fill-current text-indigo-400" />
                      <span>Tester le Flux Direct dans le Lecteur</span>
                    </button>

                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <button
                        onClick={() => setInspectModalItem(null)}
                        className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 text-xs font-bold cursor-pointer"
                      >
                        Annuler
                      </button>

                      <button
                        onClick={handleConfirmImportFromInspector}
                        disabled={isSavingInspectedItem}
                        className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isSavingInspectedItem ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Enregistrement en cours...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                            <span>Valider l'Extraction & Synchroniser sur Mobile</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center space-y-3">
                  <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
                  <div className="text-sm font-bold text-white">Aucun flux valide retourné pour ce titre.</div>
                  <p className="text-xs text-zinc-400 max-w-md mx-auto">
                    Vérifiez que le domaine de la source est en ligne ou ajoutez un nouveau domaine miroir dans le gestionnaire de sources.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SOURCES CONFIGURATION MODAL */}
      {/* ========================================================================= */}
      {showSourcesModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#12141c] border border-indigo-500/40 rounded-3xl max-w-2xl w-full p-6 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-white text-base">Gestionnaire Multi-Sources & Scraping</h3>
                  <p className="text-xs text-zinc-400">Plateformes sources pour animes, mangas, films et séries</p>
                </div>
              </div>
              <button
                onClick={() => setShowSourcesModal(false)}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white cursor-pointer"
              >
                Fermer
              </button>
            </div>

            {/* Configured Sources List Header & Healthcheck Button */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <span>Plateformes Sources Connectées ({sources.length})</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 font-normal">
                      Cascade & Failover Automatique
                    </span>
                  </h4>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Le système sonde ces plateformes en temps réel lors de chaque extraction.
                  </p>
                </div>

                <button
                  onClick={handleRunHealthCheck}
                  disabled={isCheckingHealth}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/30 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingHealth ? 'animate-spin' : ''}`} />
                  <span>{isCheckingHealth ? 'Test en cours...' : 'Tester la Santé des Sources'}</span>
                </button>
              </div>

              {/* Source Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sources.map((src) => {
                  const isDead = src.status === 'dead' || src.status === 'offline';
                  const isDegraded = src.status === 'degraded';
                  const isOnline = src.status === 'online' || !src.status;
                  const isEditingThisMirror = editingMirrorId === src.id;

                  return (
                    <div
                      key={src.id}
                      className={`p-3.5 rounded-2xl bg-black/60 border transition-all space-y-2.5 ${
                        isDead
                          ? 'border-red-500/60 bg-red-950/20 shadow-lg shadow-red-950/40'
                          : isDegraded
                          ? 'border-amber-500/50 bg-amber-950/20'
                          : 'border-zinc-800 hover:border-indigo-500/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-white flex items-center gap-2">
                            {isOnline && <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" title="En ligne" />}
                            {isDegraded && <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" title="Dégradé / Lent" />}
                            {isDead && <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-md shadow-red-500/50" title="Site source inaccessible ou domaine mort" />}
                            <span>{src.name}</span>
                          </div>
                          <div className="text-[11px] font-mono text-zinc-400 mt-0.5 truncate">
                            {src.domain}
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            isDead
                              ? 'bg-red-500/30 text-red-300 border border-red-500/40'
                              : isDegraded
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {isDead ? '🔴 Inaccessible' : isDegraded ? '🟡 Dégradé' : `🟢 ${src.pingMs || 18}ms`}
                        </span>
                      </div>

                      {/* Diagnostic Status Message */}
                      <div className="text-[10.5px] leading-tight text-zinc-300 bg-white/5 p-2 rounded-xl border border-white/5">
                        {src.statusDetails || (isDead ? '🔴 Site inaccessible / Domaine expiré ou bloqué.' : '🟢 Scraper opérationnel et prêt pour l\'extraction.')}
                      </div>

                      {/* Mirror Domain Inline Editor */}
                      {isEditingThisMirror ? (
                        <div className="space-y-1.5 pt-1">
                          <input
                            type="text"
                            value={editingMirrorDomain}
                            onChange={(e) => setEditingMirrorDomain(e.target.value)}
                            placeholder="Nouveau domaine (ex: anime-sama.to)"
                            className="w-full bg-black/80 border border-indigo-500 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => setEditingMirrorId(null)}
                              className="px-2 py-1 rounded bg-zinc-800 text-[10px] text-zinc-400"
                            >
                              Annuler
                            </button>
                            <button
                              onClick={() => handleSaveMirrorDomain(src.id)}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-[10px] font-bold text-white"
                            >
                              Enregistrer Nouveau Domaine
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between pt-1 text-[11px]">
                          <button
                            onClick={() => {
                              setEditingMirrorId(src.id);
                              setEditingMirrorDomain(src.domain);
                            }}
                            className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-semibold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Changer Domaine Miroir</span>
                          </button>

                          <button
                            onClick={() => handleDeleteSource(src.id)}
                            className="text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Add Custom New Scraping Source */}
            <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>Ajouter un Nouveau Site Source de Scraping</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Nom de la source (ex: Voir-Anime, JazzaBelfort...)"
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  className="bg-black/60 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  placeholder="Domaine officiel (ex: voir-anime.to, jazzabelfort.fr...)"
                  value={newSourceDomain}
                  onChange={(e) => setNewSourceDomain(e.target.value)}
                  className="bg-black/60 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end">
                <button
                  onClick={handleAddSource}
                  disabled={isAddingSource || !newSourceName.trim() || !newSourceDomain.trim()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-indigo-600/30 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isAddingSource ? 'Ajout en cours...' : 'Ajouter au Moteur de Scraping'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
