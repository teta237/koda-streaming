import React, { useState, useEffect, useRef } from 'react';
import Hls from 'hls.js';
import { MediaItem } from '../types/streaming';
import {
  Flame,
  Search,
  Download,
  Play,
  Pause,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Layers,
  Sparkles,
  Lock,
  Globe,
  Radio,
  Eye,
  Trash2,
  Tv,
  Smartphone,
  CheckSquare,
  Square,
  Check,
  X,
  Volume2,
  VolumeX,
  SkipForward,
  Share2,
  Heart,
  MessageCircle,
  Bookmark
} from 'lucide-react';

interface DramasShortsStudioProps {
  catalog: MediaItem[];
  onUpdateCatalog: (newCatalog: MediaItem[]) => void;
  showToast: (msg: string) => void;
  onTestPlayer?: (item: MediaItem) => void;
}

interface ScrapedDrama {
  id: string;
  title: string;
  originalTitle?: string;
  seriesUrl: string;
  watchBaseUrl?: string;
  poster: string;
  backdrop?: string;
  synopsis: string;
  language: string;
  views?: string;
  genres?: string[];
  episodesCount: number;
  status: string;
  source: string;
  sourceName?: string;
}

export const PLATFORMS_LIST = [
  { key: 'dramawave', name: 'DramaWave', url: 'https://dramawave.dramafren.org/' },
  { key: 'all', name: '⚡ Toutes les 14 Sources', url: 'Multi-scraping simultané' },
  { key: 'flextv', name: 'FlexTV', url: 'https://flextv.dramafren.org/' },
  { key: 'dramapops', name: 'DramaPops', url: 'https://dramapops.dramafren.org/' },
  { key: 'dailymotion', name: 'Dailymotion (Sans blocage)', url: 'https://www.dailymotion.com/' },
  { key: 'youtube', name: 'YouTube (Sans blocage)', url: 'https://www.youtube.com/' },
  { key: 'reelshort', name: 'ReelShort', url: 'https://reelshort.dramafren.org/' },
  { key: 'shortmax', name: 'ShortMax', url: 'https://shortmax.dramafren.org/' },
  { key: 'goodshort', name: 'GoodShort', url: 'https://goodshort.dramafren.org/' },
  { key: 'moboreels', name: 'MoboReels', url: 'https://moboreels.dramafren.org/' },
  { key: 'reelfren', name: 'ReelFren', url: 'https://reelfren.net/' },
  { key: 'dramabite', name: 'DramaBite', url: 'https://dramabite.dramafren.org/' },
  { key: 'kalostv', name: 'KalosTV', url: 'https://kalostv.dramafren.org/' },
  { key: 'shotshort', name: 'ShotShort', url: 'https://shotshort.dramafren.org/' },
  { key: 'microdrama', name: 'MicroDrama', url: 'https://microdrama.dramafren.org/' },
  { key: 'tvseries', name: 'TVSeries', url: 'https://tvseries.dramafren.org/' },
  { key: 'idrama', name: 'iDrama', url: 'https://idrama.dramafren.org/' },
  { key: 'flickreels', name: 'FlickReels', url: 'https://flickreels.dramafren.org/' }
];

export const DramasShortsStudio: React.FC<DramasShortsStudioProps> = ({
  catalog,
  onUpdateCatalog,
  showToast,
  onTestPlayer,
}) => {
  const [activeTab, setActiveTab] = useState<'scraper' | 'installed' | 'direct' | 'preview'>('scraper');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('all');
  const [selectedLimit, setSelectedLimit] = useState<number>(20);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hideAlreadyImported, setHideAlreadyImported] = useState<boolean>(true);
  const [notifyOnImport, setNotifyOnImport] = useState<boolean>(false);
  const [isUrlScraping, setIsUrlScraping] = useState<boolean>(false);
  const [urlScrapeInput, setUrlScrapeInput] = useState<string>('');
  const [scrapedUrlResult, setScrapedUrlResult] = useState<ScrapedDrama | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isBulkImporting, setIsBulkImporting] = useState<boolean>(false);
  const [scrapedDramas, setScrapedDramas] = useState<ScrapedDrama[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalFound, setTotalFound] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [selectedDramaIds, setSelectedDramaIds] = useState<Set<string>>(new Set());
  const [importingId, setImportingId] = useState<string | null>(null);
  const [previewDrama, setPreviewDrama] = useState<MediaItem | null>(null);

  // Dedicated Short Drama Player Tester (Back-Office Smartphone Preview)
  const [testingDrama, setTestingDrama] = useState<ScrapedDrama | null>(null);
  const [testingEpNum, setTestingEpNum] = useState<number>(1);
  const [testStreamUrl, setTestStreamUrl] = useState<string | null>(null);
  const [testStreamError, setTestStreamError] = useState<string | null>(null);
  const [isTestResolving, setIsTestResolving] = useState<boolean>(false);
  const [isTestPlaying, setIsTestPlaying] = useState<boolean>(true);
  const [isTestMuted, setIsTestMuted] = useState<boolean>(false);
  const [testCurrentTime, setTestCurrentTime] = useState<number>(0);
  const [testDuration, setTestDuration] = useState<number>(0);
  const testVideoRef = useRef<HTMLVideoElement | null>(null);
  const testHlsRef = useRef<Hls | null>(null);

  useEffect(() => {
    const video = testVideoRef.current;
    if (!video || !testStreamUrl) return;

    if (testHlsRef.current) {
      testHlsRef.current.destroy();
      testHlsRef.current = null;
    }

    const decodedLower = decodeURIComponent(testStreamUrl).toLowerCase();
    const isHls = decodedLower.includes('.m3u8');

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      testHlsRef.current = hls;
      hls.loadSource(testStreamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
        setIsTestPlaying(true);
      });
    } else {
      video.src = testStreamUrl;
      video.play().catch(() => {});
      setIsTestPlaying(true);
    }

    return () => {
      if (testHlsRef.current) {
        testHlsRef.current.destroy();
        testHlsRef.current = null;
      }
    };
  }, [testStreamUrl]);

  const buildEpisodeWatchUrl = (drama: ScrapedDrama, epNum: number) => {
    const epItem = (drama as any).episodesList?.[epNum - 1];
    if (epItem?.watchUrl) return epItem.watchUrl;
    let targetUrl = drama.watchBaseUrl || drama.seriesUrl;
    if (targetUrl.includes('youtube.com') || targetUrl.includes('youtu.be') || targetUrl.includes('dailymotion.com') || targetUrl.includes('dai.ly')) {
      return targetUrl;
    }
    if (targetUrl.includes('ep=')) {
      targetUrl = targetUrl.replace(/ep=\d+/, `ep=${epNum}`);
    } else if (targetUrl.includes('no=')) {
      targetUrl = targetUrl.replace(/no=\d+/, `no=${epNum}&ep=${epNum}`);
    } else if (targetUrl.includes('?')) {
      targetUrl += `&ep=${epNum}&no=${epNum}`;
    } else {
      targetUrl += `?ep=${epNum}&no=${epNum}`;
    }
    return targetUrl;
  };

  const handleOpenTester = async (drama: ScrapedDrama, epNum: number = 1) => {
    setTestingDrama(drama);
    setTestingEpNum(epNum);
    setIsTestResolving(true);
    setTestStreamUrl(null);
    setTestStreamError(null);
    setTestCurrentTime(0);
    setTestDuration(0);
    setIsTestPlaying(true);

    try {
      const targetUrl = buildEpisodeWatchUrl(drama, epNum);
      const res = await fetch(`/api/stream-url?url=${encodeURIComponent(targetUrl)}`);
      const data = await res.json();
      if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4')) {
        setTestStreamUrl(data.proxyUrl || data.streamUrl);
      } else {
        setTestStreamUrl(null);
        setTestStreamError('Flux vidéo indisponible sur la plateforme source pour cet épisode.');
      }
    } catch {
      setTestStreamUrl(null);
      setTestStreamError('Erreur de connexion au serveur source.');
    } finally {
      setIsTestResolving(false);
    }
  };

  const handleSwitchEpisode = async (epNum: number) => {
    if (!testingDrama) return;
    setTestingEpNum(epNum);
    setIsTestResolving(true);
    setTestStreamError(null);
    setTestCurrentTime(0);
    try {
      const targetUrl = buildEpisodeWatchUrl(testingDrama, epNum);
      const res = await fetch(`/api/stream-url?url=${encodeURIComponent(targetUrl)}`);
      const data = await res.json();
      if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4')) {
        setTestStreamUrl(data.proxyUrl || data.streamUrl);
      } else {
        setTestStreamUrl(null);
        setTestStreamError('Flux vidéo indisponible sur la plateforme source pour cet épisode.');
      }
    } catch {
      setTestStreamUrl(null);
      setTestStreamError('Erreur de connexion au serveur source.');
    } finally {
      setIsTestResolving(false);
    }
  };

  const toggleTestPlay = () => {
    if (!testVideoRef.current) return;
    if (testVideoRef.current.paused) {
      testVideoRef.current.play();
      setIsTestPlaying(true);
    } else {
      testVideoRef.current.pause();
      setIsTestPlaying(false);
    }
  };

  // Direct URL Scraping form
  const [directUrl, setDirectUrl] = useState<string>('');
  const [directTitle, setDirectTitle] = useState<string>('');
  const [directEpCount, setDirectEpCount] = useState<number>(80);
  const [directLang, setDirectLang] = useState<string>('VF (Français)');

  // Filter current short dramas in catalog
  const installedDramas = catalog.filter(
    (m) => m.category === 'drama-short' || Boolean((m as any).isShortDrama) || (m.type as string) === 'short-drama'
  );

  // Initial load: scrape with default parameters
  useEffect(() => {
    handleScrapeDramas(1);
  }, [selectedPlatform, selectedCategory, selectedLanguage, selectedLimit, hideAlreadyImported]);

  const handleScrapeDramas = async (targetPage: number = 1) => {
    const safeTargetPage = typeof targetPage === 'number' && targetPage > 0 ? targetPage : 1;
    setIsLoading(true);
    try {
      const res = await fetch('/api/dramas/scrape-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: selectedPlatform,
          category: selectedCategory,
          language: selectedLanguage,
          query: searchQuery,
          limit: Math.min(selectedLimit, 50),
          ignoreImported: hideAlreadyImported,
          page: safeTargetPage,
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.dramas)) {
        setScrapedDramas(data.dramas);
        setCurrentPage(data.page || safeTargetPage);
        setTotalFound(typeof data.totalFound === 'number' ? data.totalFound : data.dramas.length);
        setTotalPages(data.totalPages || 1);
        setSelectedDramaIds(new Set());
        if (data.detectedPlatform && data.detectedPlatform !== selectedPlatform && (searchQuery.includes('http') || searchQuery.includes('://'))) {
          setSelectedPlatform(data.detectedPlatform);
        }
        if (data.blockedByCloudflare && data.warning) {
          showToast(`⚠️ ${data.warning}`);
        } else {
          showToast(`${data.dramas.length} dramas courts récupérés (${data.detectedName || data.source || 'DramaWave'})`);
        }
      } else {
        showToast('Aucun résultat trouvé avec ces critères');
      }
    } catch (e: any) {
      showToast('Erreur lors du scraping : ' + e.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Universal URL & ID Scraper: detects platform automatically & fetches all episodes
  const handleScrapeByUrl = async (overrideInput?: string) => {
    const inputVal = (typeof overrideInput === 'string' ? overrideInput : urlScrapeInput).trim();
    if (!inputVal) {
      showToast('Veuillez entrer une URL ou un identifiant ID (ex: Jg9n4cb9kU ou 16520)');
      return;
    }
    if (typeof overrideInput === 'string') {
      setUrlScrapeInput(overrideInput);
    }
    setIsUrlScraping(true);
    setScrapedUrlResult(null);
    try {
      const res = await fetch('/api/dramas/scrape-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: inputVal })
      });
      const data = await res.json();
      if (data.success && data.drama) {
        setScrapedUrlResult(data.drama);
        showToast(`✅ Plateforme [${data.detectedName}] reconnue ! "${data.drama.title}" détecté avec ses ${data.drama.episodesCount} épisodes.`);
      } else {
        showToast('Erreur : ' + (data.error || 'Impossible de parser cette URL'));
      }
    } catch (e: any) {
      showToast('Erreur détection URL : ' + e.message);
    } finally {
      setIsUrlScraping(false);
    }
  };

  // Toggle selection for bulk import
  const toggleSelectDrama = (id: string) => {
    setSelectedDramaIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedDramaIds.size === scrapedDramas.length) {
      setSelectedDramaIds(new Set());
    } else {
      setSelectedDramaIds(new Set(scrapedDramas.map((d) => d.id)));
    }
  };

  // Bulk Import
  const handleBulkImport = async () => {
    const toImport = scrapedDramas.filter((d) => selectedDramaIds.has(d.id));
    if (toImport.length === 0) {
      showToast('Veuillez cocher au moins un drama à importer');
      return;
    }

    setIsBulkImporting(true);
    try {
      const allImported: any[] = [];
      let totalSkipped = 0;
      let workingCatalog = [...catalog];
      for (let i = 0; i < toImport.length; i += 2) {
        const chunk = toImport.slice(i, i + 2);
        showToast(`⏳ Importation des Shorts : ${Math.min(i + chunk.length, toImport.length)} / ${toImport.length}...`);
        const res = await fetch('/api/dramas/bulk-import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dramas: chunk, notifyOnImport }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Erreur serveur HTTP ${res.status}`);
        }
        totalSkipped += Number(data.skippedCount || 0);
        if (Array.isArray(data.dramas) && data.dramas.length > 0) {
          allImported.push(...data.dramas);
          workingCatalog = [
            ...data.dramas,
            ...workingCatalog.filter((m) => !data.dramas.some((d: any) => d.id === m.id)),
          ];
          onUpdateCatalog(workingCatalog);
        }
      }
      if (allImported.length > 0) {
        showToast(
          `🎉 ${allImported.length} nouveaux dramas importés !${totalSkipped > 0 ? ` (${totalSkipped} déjà présents)` : ''}`
        );
        setSelectedDramaIds(new Set());
        handleScrapeDramas();
      } else if (totalSkipped > 0) {
        showToast(`ℹ️ Les ${totalSkipped} dramas sélectionnés étaient déjà dans votre catalogue.`);
        setSelectedDramaIds(new Set());
      } else {
        showToast('Aucun drama importé.');
      }
    } catch (e: any) {
      showToast('Erreur importation en masse : ' + e.message);
    } finally {
      setIsBulkImporting(false);
    }
  };

  // Single Import
  const handleImportSingle = async (drama: ScrapedDrama) => {
    setImportingId(drama.id);
    try {
      const res = await fetch('/api/dramas/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...drama,
          category: 'drama-short',
          type: 'series',
          isShortDrama: true,
          episodesCount: drama.episodesCount || 75,
          rating: 9.6,
          year: 2026,
          notifyOnImport,
        }),
      });
      const result = await res.json();
      if (result.success && result.drama) {
        onUpdateCatalog([result.drama, ...catalog.filter((m) => m.id !== result.drama.id)]);
        showToast(`✅ "${drama.title}" importé avec ses ${drama.episodesCount || 75} épisodes !`);
      } else {
        showToast('Erreur : ' + (result.error || 'Impossible d’importer'));
      }
    } catch (e: any) {
      showToast('Erreur importation : ' + e.message);
    } finally {
      setImportingId(null);
    }
  };

  // Direct URL Import
  const handleDirectImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directTitle.trim()) {
      showToast('Veuillez entrer au moins un titre');
      return;
    }

    try {
      const res = await fetch('/api/dramas/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `custom-drama-${Date.now()}`,
          title: directTitle.trim(),
          seriesUrl: directUrl.trim() || 'https://reelshort.com',
          poster: 'https://images.unsplash.com/photo-1546776310-eef45dd6d63c?w=800',
          category: 'drama-short',
          type: 'series',
          isShortDrama: true,
          episodesCount: directEpCount || 80,
          language: directLang,
          genres: ['Shorts', 'Drama', 'Romance'],
          directVideoUrl: '/sample.mp4',
        }),
      });
      const result = await res.json();
      if (result.success && result.drama) {
        onUpdateCatalog([result.drama, ...catalog]);
        showToast(`✅ Short drama "${directTitle}" créé avec ${directEpCount} épisodes !`);
        setDirectTitle('');
        setDirectUrl('');
        setActiveTab('installed');
      }
    } catch (e: any) {
      showToast('Erreur création : ' + e.message);
    }
  };

  const handleDeleteDrama = async (id: string) => {
    const updated = catalog.filter((m) => m.id !== id);
    onUpdateCatalog(updated);
    try {
      await fetch(`/api/catalog/${id}`, { method: 'DELETE' });
      showToast('Drama court supprimé du catalogue');
    } catch {}
  };

  return (
    <div className="space-y-6 w-full max-w-full overflow-hidden">
      {/* 1. STUDIO HEADER */}
      <div className="p-5 rounded-2xl bg-[#101424] border border-rose-500/20 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-[#E52E2E] to-amber-500 text-white shadow-lg shadow-rose-500/30">
            <Flame className="w-5 h-5 fill-current" />
          </div>
          <h2 className="text-xl font-black text-white tracking-tight">
            Drama Short
          </h2>
        </div>

        <div className="px-3.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-bold text-xs">
          {installedDramas.length} Shorts Publiés
        </div>
      </div>

      {/* 2. TABS NAVIGATION */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2">
        <button
          onClick={() => setActiveTab('scraper')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'scraper'
              ? 'bg-[#E52E2E] text-white shadow-lg shadow-rose-500/30'
              : 'bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>Scraper Multi-Sources & Filtres ({scrapedDramas.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('installed')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'installed'
              ? 'bg-[#E52E2E] text-white shadow-lg shadow-rose-500/30'
              : 'bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Shorts Installés ({installedDramas.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('direct')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'direct'
              ? 'bg-[#E52E2E] text-white shadow-lg shadow-rose-500/30'
              : 'bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>Import par ID Vidéo ou Lien</span>
        </button>
      </div>

      {/* 3. TAB 1: SCRAPER MULTI-CRITÈRES */}
      {activeTab === 'scraper' && (
        <div className="space-y-4">
          {/* BARRE DES PARAMÈTRES DE SCRAPING */}
          <div className="p-4 rounded-2xl bg-[#0e131f] border border-white/10 space-y-3.5">
            {/* FILTRES : SOURCE (MENU DÉROULANT), CATÉGORIE, AUDIO, LIMITE, RECHERCHE */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              {/* Menu déroulant Plateforme Source */}
              <div className="lg:col-span-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Source
                </label>
                <select
                  value={selectedPlatform}
                  onChange={(e) => setSelectedPlatform(e.target.value)}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-bold focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {PLATFORMS_LIST.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtre Catégorie */}
              <div className="lg:col-span-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Catégorie
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-rose-500"
                >
                  <option value="all">Toutes les catégories</option>
                  <option value="billionaire">👑 Milliardaire & CEO (Billionaire)</option>
                  <option value="romance">❤️ Romance Secrète & Mariage Forcé</option>
                  <option value="revenge">⚔️ Vengeance & Trahison (Revenge)</option>
                  <option value="werewolf">🐺 Werewolf & Vampire (Loup-Garou)</option>
                  <option value="action">⚡ Action & Espionnage (Suspense)</option>
                  <option value="comedy">🎭 Comédie & Famille</option>
                </select>
              </div>

              {/* Filtre Langue & Audio Tiers */}
              <div className="lg:col-span-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Audio & Langue
                </label>
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-semibold focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  <option value="all">🌐 Tous les formats audio</option>
                  <option value="doubled_vf">🎙️ DOUBLÉ VF (Voix off française)</option>
                  <option value="subtitled_vostfr">📝 VF • VOSTFR (Sous-titres FR)</option>
                  <option value="original_vo">🌐 VO PURE (Version originale)</option>
                </select>
              </div>

              {/* Sélecteur Nombre de vidéos (10, 20, 30, 50) */}
              <div className="lg:col-span-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Nombre
                </label>
                <select
                  value={selectedLimit}
                  onChange={(e) => setSelectedLimit(parseInt(e.target.value, 10))}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-bold focus:outline-none focus:border-rose-500"
                >
                  <option value="10">10 vidéos</option>
                  <option value="20">20 vidéos</option>
                  <option value="30">30 vidéos</option>
                  <option value="50">50 vidéos</option>
                </select>
              </div>

              {/* Mots-clés */}
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Recherche
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleScrapeDramas(1)}
                    placeholder="Ex: Mariage, Kidney, Devil, Secret..."
                    className="flex-1 min-w-0 bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
                  />
                  <button
                    onClick={() => handleScrapeDramas(1)}
                    disabled={isLoading}
                    className="shrink-0 px-4 py-2 rounded-xl bg-gradient-to-r from-[#E52E2E] to-amber-500 text-white font-black text-xs flex items-center justify-center gap-1 active:scale-95 shadow-md"
                  >
                    {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>Scraper</span>
                  </button>
                </div>
              </div>
            </div>

            {/* BARRE D'ACTIONS MULTIPLES (TOUT SÉLECTIONNER & BULK IMPORT) */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleSelectAll}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300"
                >
                  {selectedDramaIds.size === scrapedDramas.length && scrapedDramas.length > 0 ? (
                    <CheckSquare className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                  <span>Tout sélectionner ({scrapedDramas.length})</span>
                </button>

                <span className="text-xs text-slate-400">
                  <strong className="text-white">{selectedDramaIds.size}</strong> sélectionné{selectedDramaIds.size > 1 ? 's' : ''}
                </span>

                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 border border-emerald-500/30 text-xs text-emerald-300 font-bold cursor-pointer select-none hover:bg-black/60 transition-all">
                  <input
                    type="checkbox"
                    checked={hideAlreadyImported}
                    onChange={(e) => setHideAlreadyImported(e.target.checked)}
                    className="accent-emerald-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>🛡️ Ignorer les vidéos déjà importées</span>
                </label>

                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 border border-rose-500/40 text-xs text-rose-200 font-bold cursor-pointer select-none hover:bg-black/60 transition-all">
                  <input
                    type="checkbox"
                    checked={notifyOnImport}
                    onChange={(e) => setNotifyOnImport(e.target.checked)}
                    className="accent-rose-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>🔔 Envoyer la notification push automatique</span>
                </label>
              </div>

              <button
                onClick={handleBulkImport}
                disabled={isBulkImporting || selectedDramaIds.size === 0}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-black font-black text-xs flex items-center gap-2 active:scale-95 shadow-lg shadow-emerald-500/20 disabled:opacity-40"
              >
                {isBulkImporting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>Importer la sélection ({selectedDramaIds.size}) dans l'application</span>
              </button>
            </div>
          </div>

          {/* RÉSULTATS DE SCRAPING */}
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <span>Résultats du Scraping</span>
                <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                  {scrapedDramas.length} mini-séries
                </span>
              </h3>
            </div>

            {isLoading ? (
              <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
                <RefreshCw className="w-8 h-8 text-rose-500 animate-spin" />
                <p className="text-xs text-slate-400">
                  Scraping en cours sur {selectedPlatform === 'all' ? 'les 14 plateformes' : selectedPlatform}...
                </p>
              </div>
            ) : scrapedDramas.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500 bg-white/5 rounded-2xl border border-white/5">
                Aucune mini-série trouvée avec ces critères. Essayez une autre plateforme ou réinitialisez les filtres.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                {scrapedDramas.map((drama) => {
                  const isSelected = selectedDramaIds.has(drama.id);
                  const isImporting = importingId === drama.id;
                  const isAlreadyInCatalog = Boolean((drama as any).isAlreadyImported) || installedDramas.some(
                    (inst) =>
                      inst.id === drama.id ||
                      inst.title.toLowerCase().trim() === drama.title.toLowerCase().trim() ||
                      Boolean((drama as any).flextvDramaId && (inst as any).sourceMetadata?.flextvDramaId === (drama as any).flextvDramaId)
                  );

                  return (
                    <div
                      key={drama.id}
                      className={`relative rounded-2xl overflow-hidden bg-[#0d121c] border transition-all flex flex-col justify-between ${
                        isAlreadyInCatalog
                          ? 'border-emerald-500/40 opacity-80 bg-[#0e161c]'
                          : isSelected
                          ? 'border-rose-500 shadow-xl shadow-rose-500/20 bg-[#161224]'
                          : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      {/* Vignette 9:16 avec Badges */}
                      <div className="relative aspect-[9/16] w-full overflow-hidden bg-black">
                        <img
                          src={drama.poster}
                          alt={drama.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          loading="lazy"
                        />

                        {/* Checkbox sélection (désactivée si déjà importé) */}
                        <button
                          onClick={() => !isAlreadyInCatalog && toggleSelectDrama(drama.id)}
                          disabled={isAlreadyInCatalog}
                          className="absolute top-2 left-2 z-20 p-1.5 rounded-lg bg-black/70 backdrop-blur-sm text-white hover:bg-black disabled:opacity-40"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-rose-400" />
                          ) : (
                            <Square className="w-4 h-4 text-white/70" />
                          )}
                        </button>

                        {/* Badge Statut Importé ou Source Platform */}
                        <div className="absolute top-2 right-2 z-10 flex flex-col items-end gap-1">
                          {isAlreadyInCatalog && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-black font-black text-[8.5px] shadow-md uppercase tracking-wider">
                              ✓ DÉJÀ IMPORTÉ
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full bg-[#E52E2E] text-white font-black text-[9px] shadow-md uppercase">
                            {drama.sourceName || drama.source}
                          </span>
                        </div>

                        {/* Badge Audio Tier (3 Niveaux: Doublé VF / VOSTFR / VO) & Vues */}
                        <div className="absolute bottom-2 inset-x-2 flex items-center justify-between z-10 pointer-events-none gap-1">
                          {((drama as any).audioTier === 'doubled_vf' || (drama.language || '').toLowerCase().includes('doublé')) ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/90 text-black font-black text-[8px] shadow-sm tracking-wide">
                              🎙️ DOUBLÉ VF
                            </span>
                          ) : ((drama as any).audioTier === 'subtitled_vostfr' || (drama.language || '').toLowerCase().includes('vostfr') || (drama.language || '').toLowerCase().includes('français')) ? (
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/90 text-black font-black text-[8px] shadow-sm tracking-wide">
                              📝 VF • VOSTFR
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-zinc-800/90 border border-zinc-700 text-zinc-300 font-bold text-[8px]">
                              🌐 VO PURE
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-black/80 text-amber-300 font-bold text-[8.5px] shrink-0">
                            {drama.views || '▶ 150K'}
                          </span>
                        </div>
                      </div>

                      {/* Infos & Boutons d'action */}
                      <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-xs font-bold text-white line-clamp-2 leading-tight">
                            {drama.title}
                          </h4>
                          <p className="text-[10px] text-slate-400 line-clamp-1 mt-1">
                            {drama.genres?.join(' • ') || 'Drame • Shorts'}
                          </p>
                          <span className="text-[10px] text-rose-400 font-semibold block mt-0.5">
                            {drama.episodesCount} Épisodes
                          </span>
                        </div>

                        <div className="pt-2 flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenTester(drama, 1)}
                            className="flex-1 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-rose-300 font-bold text-[10.5px] flex items-center justify-center gap-1 active:scale-95 transition-all border border-rose-500/30 hover:border-rose-500/60"
                            title="Tester dans le lecteur vertical short"
                          >
                            <Play className="w-3 h-3 fill-rose-400 text-rose-400" />
                            <span>Tester</span>
                          </button>
                          <button
                            onClick={() => handleImportSingle(drama)}
                            disabled={isImporting || isAlreadyInCatalog}
                            className={`flex-1 py-1.5 rounded-xl font-bold text-[10.5px] flex items-center justify-center gap-1 active:scale-95 transition-all shadow-md disabled:opacity-50 ${
                              isAlreadyInCatalog
                                ? 'bg-zinc-800 text-zinc-400 cursor-not-allowed border border-white/5'
                                : 'bg-gradient-to-r from-[#E52E2E] to-rose-600 hover:brightness-110 text-white'
                            }`}
                          >
                            {isImporting ? (
                              <RefreshCw className="w-3 h-3 animate-spin" />
                            ) : isAlreadyInCatalog ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            <span>{isAlreadyInCatalog ? 'Déjà Installé' : 'Importer'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Bar (max 50 vidéos par page) */}
            {totalPages > 1 && (
              <div className="mt-5 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-slate-400 font-medium">
                  Page <span className="text-white font-bold">{currentPage}</span> / <span className="text-white font-bold">{totalPages}</span>
                  <span className="mx-2 text-white/20">•</span>
                  <span className="text-rose-300 font-bold">{totalFound}</span> vidéos trouvées (max {Math.min(selectedLimit, 50)} par page)
                </div>
                <div className="flex items-center gap-1.5 flex-wrap justify-center">
                  <button
                    type="button"
                    disabled={isLoading || currentPage <= 1}
                    onClick={() => handleScrapeDramas(currentPage - 1)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed transition-all"
                  >
                    ← Précédent
                  </button>
                  {(() => {
                    const pages: (number | string)[] = [];
                    for (let p = 1; p <= totalPages; p++) {
                      if (p === 1 || p === totalPages || (p >= currentPage - 1 && p <= currentPage + 1)) {
                        pages.push(p);
                      } else if (pages[pages.length - 1] !== '...') {
                        pages.push('...');
                      }
                    }
                    return pages.map((p, idx) =>
                      p === '...' ? (
                        <span key={`dots-${idx}`} className="px-2 text-xs text-slate-500">...</span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          disabled={isLoading}
                          onClick={() => handleScrapeDramas(p as number)}
                          className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                            p === currentPage
                              ? 'bg-gradient-to-r from-[#E52E2E] to-amber-500 text-white shadow-md shadow-rose-500/30'
                              : 'bg-white/5 hover:bg-white/15 text-slate-300'
                          }`}
                        >
                          {p}
                        </button>
                      )
                    );
                  })()}
                  <button
                    type="button"
                    disabled={isLoading || currentPage >= totalPages}
                    onClick={() => handleScrapeDramas(currentPage + 1)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed transition-all"
                  >
                    Suivant →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. TAB 2: SHORTS INSTALLÉS DANS L'APPLICATION */}
      {activeTab === 'installed' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-black text-white">
              {installedDramas.length} Mini-Séries publiées dans l'application
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {installedDramas.map((drama) => {
              const epTotal = drama.seasons?.[0]?.episodes?.length || drama.episodesCount || 80;
              return (
                <div
                  key={drama.id}
                  className="rounded-2xl overflow-hidden bg-[#0d121c] border border-white/10 flex flex-col justify-between"
                >
                  <div className="relative aspect-[9/16] w-full bg-black">
                    <img src={drama.poster} alt={drama.title} className="w-full h-full object-cover" />
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-500 text-black font-black text-[9px]">
                      EN LIGNE
                    </div>
                    <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/80 text-rose-400 font-bold text-[9px]">
                      {epTotal} Éps
                    </div>
                  </div>

                  <div className="p-3 space-y-2">
                    <h4 className="text-xs font-bold text-white line-clamp-2 leading-tight">
                      {drama.title}
                    </h4>
                    <div className="flex items-center justify-between pt-1 gap-1.5">
                      <button
                        onClick={() => handleOpenTester(drama as any, 1)}
                        className="flex-1 py-1 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-rose-300 font-bold text-[10px] flex items-center justify-center gap-1 active:scale-95 transition-all border border-rose-500/30"
                        title="Tester ce drama dans le lecteur vertical"
                      >
                        <Play className="w-3 h-3 fill-rose-400 text-rose-400" />
                        <span>Tester</span>
                      </button>
                      <button
                        onClick={() => handleDeleteDrama(drama.id)}
                        className="p-1.5 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white transition-colors"
                        title="Supprimer du catalogue"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. TAB 3: IMPORT DIRECT PAR ID NUMÉRIQUE OU URL */}
      {activeTab === 'direct' && (
        <div className="max-w-2xl mx-auto space-y-6">
          {/* SECTION 1: SCANNER & DÉTECTEUR UNIVERSEL PAR ID OU URL */}
          <div className="p-6 rounded-3xl bg-[#0e131f] border border-amber-500/30 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">
                  Recherche & Extraction Directe par ID ou URL
                </h3>
                <p className="text-xs text-slate-400">
                  Entrez l'<strong>ID de la vidéo</strong> (ex: <code className="text-amber-400 font-mono">16520</code>, <code className="text-amber-400 font-mono">16309</code>) ou collez l'URL source. Le système détecte la plateforme, extrait tous les épisodes et qualifie le niveau audio (Doublé VF, VOSTFR ou VO).
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={urlScrapeInput}
                onChange={(e) => setUrlScrapeInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleScrapeByUrl()}
                placeholder="Ex: Jg9n4cb9kU ou https://dramawave.dramafren.org/index.php?page=detail&id=Jg9n4cb9kU&lang=fr-FR"
                className="flex-1 bg-black/60 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono"
              />
              <button
                type="button"
                onClick={() => handleScrapeByUrl()}
                disabled={isUrlScraping}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-black font-black text-xs flex items-center gap-1.5 active:scale-95 shadow-lg shadow-amber-500/20 disabled:opacity-40 cursor-pointer"
              >
                {isUrlScraping ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>Analyser ID / Lien</span>
              </button>
            </div>

            {/* Quick Suggestion Pills */}
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <span className="text-[10px] text-zinc-500 font-semibold">Exemples rapides :</span>
              {[
                { id: 'Jg9n4cb9kU', label: 'ID: Jg9n4cb9kU (Trois mille sorts - Doublé)' },
                { id: 'https://dramawave.dramafren.org/index.php?page=detail&id=Jg9n4cb9kU&lang=fr-FR', label: 'Lien DramaWave complet' },
                { id: '16520', label: '16520 (Son jouet)' },
                { id: '16309', label: '16309 (Tentation)' },
                { id: '15814', label: '15814 (Dark Web)' }
              ].map((sug) => (
                <button
                  key={sug.id}
                  type="button"
                  onClick={() => {
                    handleScrapeByUrl(sug.id);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 hover:text-white text-[10.5px] font-mono border border-zinc-700/60 cursor-pointer transition-all active:scale-95"
                >
                  {sug.label}
                </button>
              ))}
            </div>

            {/* APERÇU DU DRAMA DÉTECTÉ PAR ID OU URL */}
            {scrapedUrlResult && (() => {
              const isAlreadyInCatalog = Boolean((scrapedUrlResult as any).isAlreadyImported) || installedDramas.some(
                (inst) =>
                  inst.id === scrapedUrlResult.id ||
                  inst.title.toLowerCase().trim() === scrapedUrlResult.title.toLowerCase().trim() ||
                  Boolean((scrapedUrlResult as any).flextvDramaId && (inst as any).sourceMetadata?.flextvDramaId === (scrapedUrlResult as any).flextvDramaId) ||
                  Boolean((scrapedUrlResult as any).originalId && (inst as any).originalId === (scrapedUrlResult as any).originalId)
              );

              return (
                <div className="p-4 rounded-2xl bg-black/60 border border-emerald-500/40 flex items-start gap-3.5 animate-in fade-in">
                  <img
                    src={scrapedUrlResult.poster}
                    alt=""
                    className="w-16 aspect-[9/14] rounded-xl object-cover shrink-0 border border-white/10"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-black font-black text-[9px] uppercase">
                        ✓ Détecté : {scrapedUrlResult.sourceName}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        {scrapedUrlResult.episodesCount} épisodes détectés
                      </span>
                      {((scrapedUrlResult as any).audioTier === 'doubled_vf' || (scrapedUrlResult.language || '').toLowerCase().includes('doublé')) ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold text-[9px]">
                          🎙️ DOUBLÉ VF
                        </span>
                      ) : ((scrapedUrlResult as any).audioTier === 'subtitled_vostfr' || (scrapedUrlResult.language || '').toLowerCase().includes('vostfr') || (scrapedUrlResult.language || '').toLowerCase().includes('français')) ? (
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold text-[9px]">
                          📝 VF • VOSTFR
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 font-bold text-[9px]">
                          🌐 VO PURE
                        </span>
                      )}
                      {isAlreadyInCatalog && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black text-[9px]">
                          ✓ DÉJÀ IMPORTÉ
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-black text-white truncate">
                      {scrapedUrlResult.title}
                    </h4>
                    <p className="text-[11px] text-zinc-300 line-clamp-1">
                      {scrapedUrlResult.synopsis}
                    </p>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => handleOpenTester(scrapedUrlResult, 1)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-rose-300 font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Tester lecteur ({scrapedUrlResult.episodesCount} eps)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleImportSingle(scrapedUrlResult)}
                        disabled={importingId === scrapedUrlResult.id || isAlreadyInCatalog}
                        className={`px-4 py-1.5 rounded-lg font-black text-xs flex items-center gap-1 shadow-md cursor-pointer transition-all ${
                          isAlreadyInCatalog
                            ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-white/5'
                            : 'bg-emerald-500 text-black hover:bg-emerald-400'
                        }`}
                      >
                        <Download className="w-3 h-3" />
                        <span>{isAlreadyInCatalog ? 'Déjà dans le catalogue' : "Importer dans l'application"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 6. MODAL TESTEUR LECTEUR SHORT VERTICAL (SMARTPHONE PREVIEW) */}
      {testingDrama && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-[#090d16] border border-white/15 rounded-3xl shadow-2xl p-4 sm:p-6 flex flex-col lg:flex-row gap-6 max-h-[92vh] overflow-y-auto">
            {/* BOUTON FERMER */}
            <button
              onClick={() => {
                setTestingDrama(null);
                setTestStreamUrl(null);
              }}
              className="absolute top-4 right-4 z-30 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all"
              title="Fermer le testeur"
            >
              <X className="w-5 h-5" />
            </button>

            {/* COLONNE GAUCHE: CADRE SMARTPHONE 9:16 VERTICAL */}
            <div className="flex-shrink-0 flex flex-col items-center justify-center">
              <div className="relative w-[280px] sm:w-[320px] aspect-[9/16] rounded-[42px] border-[5px] border-slate-700/80 bg-black shadow-2xl shadow-rose-950/40 overflow-hidden flex flex-col justify-between">
                {/* Dynamic Island / Notch */}
                <div className="absolute top-2 inset-x-0 z-30 flex justify-center pointer-events-none">
                  <div className="h-4 w-28 bg-black/90 rounded-full border border-white/10"></div>
                </div>

                {/* Video Stream Element */}
                <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
                  {testStreamUrl ? (
                    (testStreamUrl.includes('youtube-nocookie.com/embed') || testStreamUrl.includes('youtube.com/embed')) ? (
                      <iframe
                        src={testStreamUrl}
                        className="w-full h-full border-0"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                        title={testingDrama?.title || 'YouTube Drama'}
                      />
                    ) : (
                      <video
                        ref={testVideoRef}
                        className="w-full h-full object-cover"
                        autoPlay
                        playsInline
                        muted={isTestMuted}
                        onTimeUpdate={() => {
                          if (testVideoRef.current) {
                            setTestCurrentTime(testVideoRef.current.currentTime);
                            setTestDuration(testVideoRef.current.duration || 0);
                          }
                        }}
                        onEnded={() => {
                          if (testingDrama && testingEpNum < (testingDrama.episodesCount || 50)) {
                            handleSwitchEpisode(testingEpNum + 1);
                          }
                        }}
                      />
                    )
                  ) : null}

                  {/* Buffering loader */}
                  {isTestResolving && (
                    <div className="absolute inset-0 z-20 bg-black/70 flex flex-col items-center justify-center space-y-2">
                      <RefreshCw className="w-8 h-8 text-rose-500 animate-spin" />
                      <span className="text-[11px] text-white font-medium">Connexion au serveur short...</span>
                    </div>
                  )}

                  {/* Stream Error Overlay (Never plays fake default video) */}
                  {testStreamError && !isTestResolving && (
                    <div className="absolute inset-0 z-20 bg-black/90 flex flex-col items-center justify-center p-4 text-center space-y-2">
                      <AlertCircle className="w-8 h-8 text-rose-500" />
                      <span className="text-xs text-rose-300 font-bold">{testStreamError}</span>
                    </div>
                  )}

                  {/* Play/Pause Central Overlay */}
                  <div
                    onClick={toggleTestPlay}
                    className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer group"
                  >
                    {!isTestPlaying && !isTestResolving && (
                      <div className="w-14 h-14 rounded-full bg-black/60 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white shadow-xl">
                        <Play className="w-6 h-6 fill-white ml-0.5" />
                      </div>
                    )}
                  </div>

                  {/* Right Action Icons (ReelShort / TikTok style) */}
                  <div className="absolute right-3 bottom-20 z-20 flex flex-col items-center space-y-3 pointer-events-auto">
                    <div className="flex flex-col items-center">
                      <button className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md text-rose-400 flex items-center justify-center hover:scale-110 transition-transform">
                        <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                      </button>
                      <span className="text-[9px] text-white font-bold mt-0.5">850K</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <button className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md text-amber-400 flex items-center justify-center hover:scale-110 transition-transform">
                        <Bookmark className="w-4 h-4 fill-amber-400 text-amber-400" />
                      </button>
                      <span className="text-[9px] text-white font-bold mt-0.5">42K</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <button className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md text-white flex items-center justify-center hover:scale-110 transition-transform">
                        <MessageCircle className="w-4 h-4" />
                      </button>
                      <span className="text-[9px] text-white font-bold mt-0.5">3.4K</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <button className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md text-emerald-400 flex items-center justify-center hover:scale-110 transition-transform">
                        <Share2 className="w-4 h-4" />
                      </button>
                      <span className="text-[9px] text-white font-bold mt-0.5">Partager</span>
                    </div>
                  </div>

                  {/* Top Bar inside Player */}
                  <div className="absolute top-8 inset-x-3 z-20 flex items-center justify-between pointer-events-auto">
                    <span className="px-2 py-0.5 rounded-full bg-rose-600/90 text-white font-black text-[9px] uppercase tracking-wider">
                      {testingDrama.sourceName || testingDrama.source}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-sm text-emerald-400 font-bold text-[9px] border border-emerald-500/30">
                      Épisode {testingEpNum} / {testingDrama.episodesCount}
                    </span>
                  </div>

                  {/* Bottom Controls Bar inside Player */}
                  <div className="absolute bottom-2 inset-x-3 z-20 space-y-1.5 pointer-events-auto">
                    {/* Title & Info */}
                    <div>
                      <h5 className="text-[12px] font-bold text-white line-clamp-1 drop-shadow-md">
                        {testingDrama.title}
                      </h5>
                      <p className="text-[9.5px] text-slate-300 line-clamp-1 opacity-90 drop-shadow">
                        {testingDrama.synopsis}
                      </p>
                    </div>

                    {/* Progress Slider */}
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={testDuration || 100}
                        value={testCurrentTime}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setTestCurrentTime(val);
                          if (testVideoRef.current) testVideoRef.current.currentTime = val;
                        }}
                        className="w-full h-1 bg-white/20 rounded-lg accent-rose-500 cursor-pointer"
                      />
                      <button
                        onClick={() => setIsTestMuted(!isTestMuted)}
                        className="p-1 rounded-full bg-black/60 text-white hover:text-rose-400"
                      >
                        {isTestMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* COLONNE DROITE: INFORMATIONS & SÉLECTION D'ÉPISODES */}
            <div className="flex-1 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start gap-4">
                  <img
                    src={testingDrama.poster}
                    alt={testingDrama.title}
                    className="w-20 h-28 object-cover rounded-xl border border-white/15 shadow-lg flex-shrink-0"
                  />
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-black uppercase">
                        {testingDrama.sourceName || testingDrama.source}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                        {testingDrama.language}
                      </span>
                      <span className="text-[11px] text-amber-300 font-bold">
                        {testingDrama.views || '▶ 1.2M vues'}
                      </span>
                    </div>
                    <h3 className="text-lg font-black text-white leading-snug">
                      {testingDrama.title}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {testingDrama.genres?.join(' • ') || 'Drame • Romance • Mini-série'}
                    </p>
                    <div className="text-[11px] text-emerald-400 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span>Serveur direct FHD actif ({testingDrama.episodesCount} épisodes disponibles)</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 p-3 rounded-2xl bg-white/5 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Synopsis</span>
                  <p className="text-xs text-slate-300 leading-relaxed max-h-20 overflow-y-auto">
                    {testingDrama.synopsis}
                  </p>
                </div>
              </div>

              {/* SÉLECTEUR D'ÉPISODES TESTABLES */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                    <span>Choisir un épisode à tester :</span>
                  </span>
                  <span className="text-[10.5px] text-slate-400">
                    En lecture : Épisode <strong className="text-white">{testingEpNum}</strong>
                  </span>
                </div>

                <div className="max-h-40 overflow-y-auto grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5 p-2 rounded-2xl bg-black/40 border border-white/10">
                  {Array.from({ length: Math.min(testingDrama.episodesCount || 50, 60) }, (_, i) => i + 1).map((ep) => {
                    const isActive = testingEpNum === ep;
                    return (
                      <button
                        key={ep}
                        onClick={() => handleSwitchEpisode(ep)}
                        className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all flex flex-col items-center justify-center ${
                          isActive
                            ? 'bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-md shadow-rose-500/30 scale-105'
                            : 'bg-white/5 hover:bg-white/15 text-slate-300'
                        }`}
                      >
                        <span>Ép. {ep}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* BOUTONS D'ACTION DU TESTEUR */}
              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() => {
                    if (testingEpNum < (testingDrama.episodesCount || 50)) {
                      handleSwitchEpisode(testingEpNum + 1);
                    }
                  }}
                  disabled={testingEpNum >= (testingDrama.episodesCount || 50)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center gap-2 active:scale-95 disabled:opacity-40"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>Épisode Suivant ({testingEpNum + 1})</span>
                </button>

                <button
                  onClick={() => {
                    handleImportSingle(testingDrama);
                    showToast(`Drama "${testingDrama.title}" importé avec succès !`);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-black font-black text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-95 hover:brightness-110"
                >
                  <Download className="w-4 h-4" />
                  <span>Importer ce Drama dans l'application</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
