import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert,
  Search,
  RefreshCw,
  Download,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Play,
  Link2,
  X,
  Power,
  Layers,
  CheckSquare,
  Square,
  Sparkles,
} from 'lucide-react';

interface AdultCategory {
  slug: string;
  label: string;
  path: string;
  thumbnail: string;
  videoCount?: number;
}

interface AdultVideo {
  id: string;
  sourceId?: string;
  eid?: string;
  title: string;
  thumbnail: string;
  previewMp4?: string;
  duration: string;
  quality: string;
  categorySlug: string;
  categoryLabel: string;
  categories?: string[];
  sourceUrl: string;
  embedUrl: string;
  source?: 'xvideos' | 'pornhub';
  addedAt?: string;
  alreadyImported?: boolean;
}

interface AdultZoneStudioProps {
  showToast: (msg: string) => void;
}

export const AdultZoneStudio: React.FC<AdultZoneStudioProps> = ({ showToast }) => {
  const [subTab, setSubTab] = useState<'scraper' | 'catalog' | 'categories'>('scraper');
  const [activeSource, setActiveSource] = useState<'xvideos' | 'eporner' | 'pornhub'>('xvideos');
  const [enabled, setEnabled] = useState<boolean>(true);
  const [proOnly, setProOnly] = useState<boolean>(false);
  const [freeVideoLimit, setFreeVideoLimit] = useState<number>(3);
  const [proTitle, setProTitle] = useState<string>('Passez à Koda PRO');
  const [proMessage, setProMessage] = useState<string>(
    'Vous avez atteint la limite de vidéos gratuites. Débloquez l’accès illimité avec Koda PRO.'
  );
  const [isSavingProConfig, setIsSavingProConfig] = useState<boolean>(false);
  const [blurThumbnails, setBlurThumbnails] = useState<boolean>(true);
  const [categories, setCategories] = useState<AdultCategory[]>([]);
  const [pornhubCategories, setPornhubCategories] = useState<AdultCategory[]>([]);
  const [epornerCategories, setEpornerCategories] = useState<AdultCategory[]>([]);
  const [catalogVideos, setCatalogVideos] = useState<AdultVideo[]>([]);
  const [loadingOverview, setLoadingOverview] = useState<boolean>(true);

  // Scraper State
  const [selectedCat, setSelectedCat] = useState<AdultCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [directUrlInput, setDirectUrlInput] = useState<string>('');
  const [scrapePage, setScrapePage] = useState<number>(0);
  const [hasNextPage, setHasNextPage] = useState<boolean>(false);
  const [scrapedResults, setScrapedResults] = useState<AdultVideo[]>([]);
  const [selectedScrapeUrls, setSelectedScrapeUrls] = useState<Set<string>>(new Set());
  const [isScraping, setIsScraping] = useState<boolean>(false);
  const [isSyncingCats, setIsSyncingCats] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [isAutoScraping, setIsAutoScraping] = useState<boolean>(false);
  const [autoScrapePages, setAutoScrapePages] = useState<number>(3);
  const [hoverPreviewId, setHoverPreviewId] = useState<string | null>(null);
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatPath, setNewCatPath] = useState('');
  const [editingCatSlug, setEditingCatSlug] = useState<string | null>(null);
  const [editCatLabel, setEditCatLabel] = useState('');
  const [editCatPath, setEditCatPath] = useState('');
  const [editCatThumb, setEditCatThumb] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [isSavingCat, setIsSavingCat] = useState(false);

  // Catalog Management State
  const [catalogCatFilter, setCatalogCatFilter] = useState<string>('all');
  const [catalogSourceFilter, setCatalogSourceFilter] = useState<'all' | 'xvideos' | 'pornhub'>('all');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [selectedCatalogIds, setSelectedCatalogIds] = useState<Set<string>>(new Set());
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState<boolean>(false);
  const [bulkDeleteAck, setBulkDeleteAck] = useState<boolean>(false);
  const [isDeletingBulk, setIsDeletingBulk] = useState<boolean>(false);
  const [singleDeleteVideo, setSingleDeleteVideo] = useState<AdultVideo | null>(null);

  // Stream Tester Modal State
  const [testingVideo, setTestingVideo] = useState<{
    video: AdultVideo;
    loading: boolean;
    streamUrl?: string;
    proxyUrl?: string;
    mp4ProxyUrl?: string;
    type?: 'hls' | 'mp4';
    error?: string;
  } | null>(null);

  const activeCategories =
    activeSource === 'pornhub'
      ? pornhubCategories
      : activeSource === 'eporner'
        ? epornerCategories
        : categories;

  const sourceStats = useMemo(() => {
    let ph = 0;
    let ep = 0;
    let xv = 0;
    for (const v of catalogVideos) {
      if (v.source === 'pornhub' || /pornhub\.com/i.test(v.sourceUrl || '')) ph += 1;
      else if (v.source === 'eporner' || v.id?.startsWith('ep-') || /eporner\.com/i.test(v.sourceUrl || '')) ep += 1;
      else xv += 1;
    }
    return { xv, ep, ph };
  }, [catalogVideos]);

  const loadOverview = async (autoSelectFirst = false) => {
    setLoadingOverview(true);
    try {
      const res = await fetch('/api/adult/admin/overview', { credentials: 'include' });
      const data = await res.json();
      if (data.success) {
        setEnabled(data.config?.enabled !== false);
        setProOnly(Boolean(data.config?.proOnly));
        setFreeVideoLimit(typeof data.config?.freeVideoLimit === 'number' ? data.config.freeVideoLimit : 3);
        if (data.config?.proTitle) setProTitle(data.config.proTitle);
        if (data.config?.proMessage) setProMessage(data.config.proMessage);
        setCategories(data.categories || []);
        setPornhubCategories(data.pornhubCategories || []);
        setEpornerCategories(data.epornerCategories || []);
        setCatalogVideos(data.videos || []);
        if (autoSelectFirst && !selectedCat) {
          const list =
            activeSource === 'pornhub'
              ? data.pornhubCategories
              : activeSource === 'eporner'
                ? data.epornerCategories
                : data.categories;
          if (list?.length > 0) setSelectedCat(list[0]);
        }
      }
    } catch (err: any) {
      showToast(`⚠️ Erreur chargement AdultZone : ${err.message}`);
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    loadOverview(true);
  }, []);

  const handleSwitchSource = (src: 'xvideos' | 'eporner' | 'pornhub') => {
    if (src === activeSource) return;
    setActiveSource(src);
    setScrapedResults([]);
    setSelectedScrapeUrls(new Set());
    setScrapePage(0);
    setHasNextPage(false);
    setSearchQuery('');
    const list = src === 'pornhub' ? pornhubCategories : src === 'eporner' ? epornerCategories : categories;
    setSelectedCat(list[0] || null);
  };

  const handleToggleEnabled = async () => {
    const next = !enabled;
    try {
      const res = await fetch('/api/adult/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ enabled: next }),
      });
      const d = await res.json();
      if (d.success) {
        setEnabled(next);
        showToast(next ? '✅ Adult Zone activée sur l’application mobile.' : '🔒 Adult Zone désactivée sur mobile.');
      } else {
        showToast(`⚠️ ${d.error || 'Erreur configuration'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur réseau : ${e.message}`);
    }
  };

  const handleSaveProConfig = async () => {
    if (isSavingProConfig) return;
    setIsSavingProConfig(true);
    try {
      const res = await fetch('/api/adult/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          enabled,
          proOnly,
          freeVideoLimit,
          proTitle: proTitle.trim() || 'Passez à Koda PRO',
          proMessage:
            proMessage.trim() ||
            'Vous avez atteint la limite de vidéos gratuites. Débloquez l’accès illimité avec Koda PRO.',
        }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        setProOnly(Boolean(d.config?.proOnly));
        setFreeVideoLimit(typeof d.config?.freeVideoLimit === 'number' ? d.config.freeVideoLimit : freeVideoLimit);
        showToast(
          d.config?.proOnly
            ? `👑 Restriction PRO activée (${d.config.freeVideoLimit} vidéo(s) gratuite(s)).`
            : '✅ AdultZone configurée en accès 100% Gratuit.'
        );
      } else {
        showToast(`⚠️ ${d?.error || 'Impossible d’enregistrer la configuration PRO'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur réseau : ${e.message}`);
    } finally {
      setIsSavingProConfig(false);
    }
  };

  const handleSyncCategories = async () => {
    setIsSyncingCats(true);
    const src = activeSource;
    try {
      const res = await fetch('/api/adult/admin/scrape-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ source: src }),
      });
      const d = await res.json();
      if (d.success) {
        if (src === 'pornhub' && d.pornhubCategories) {
          setPornhubCategories(d.pornhubCategories);
          if (!selectedCat && d.pornhubCategories.length > 0) {
            setSelectedCat(d.pornhubCategories[0]);
          }
        } else if (d.categories) {
          setCategories(d.categories);
          if (!selectedCat && d.categories.length > 0) {
            setSelectedCat(d.categories[0]);
          }
        }
        showToast(
          `✅ ${d.count || 0} catégories ${src === 'pornhub' ? 'Pornhub' : 'XVideos'} synchronisées !`
        );
      } else {
        showToast(`⚠️ ${d.error || 'Erreur synchro catégories'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur : ${e.message}`);
    } finally {
      setIsSyncingCats(false);
    }
  };

  const applyCatLists = (d: any) => {
    if (Array.isArray(d.categories)) setCategories(d.categories);
    if (Array.isArray(d.pornhubCategories)) setPornhubCategories(d.pornhubCategories);
  };

  const handleCreateCategory = async () => {
    const label = newCatLabel.trim();
    if (!label) { showToast('⚠️ Nom de la catégorie requis.'); return; }
    setIsSavingCat(true);
    try {
      const res = await fetch('/api/adult/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ source: activeSource, label, path: newCatPath.trim() || undefined }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        applyCatLists(d);
        showToast(`✅ Catégorie « ${label} » créée sur ${activeSource === 'pornhub' ? 'Pornhub' : 'XVideos'}.`);
        setNewCatLabel('');
        setNewCatPath('');
      } else {
        showToast(`⚠️ ${d.error || 'Création impossible.'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur réseau : ${e.message}`);
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleUpdateCategory = async (slug: string) => {
    setIsSavingCat(true);
    try {
      const res = await fetch(`/api/adult/admin/categories/${encodeURIComponent(slug)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          source: activeSource,
          label: editCatLabel.trim(),
          path: editCatPath.trim(),
          thumbnail: editCatThumb.trim(),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        applyCatLists(d);
        setEditingCatSlug(null);
        showToast('✅ Catégorie mise à jour.');
      } else {
        showToast(`⚠️ ${d.error || 'Modification impossible.'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur réseau : ${e.message}`);
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: AdultCategory) => {
    if (!confirm(`Supprimer la catégorie « ${cat.label} » ? Les vidéos déjà importées restent dans le catalogue.`)) return;
    try {
      const res = await fetch(`/api/adult/admin/categories/${encodeURIComponent(cat.slug)}?source=${activeSource}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        applyCatLists(d);
        if (selectedCat?.slug === cat.slug) setSelectedCat(null);
        showToast(`🗑️ Catégorie « ${cat.label} » supprimée.`);
      } else {
        showToast(`⚠️ ${d.error || 'Suppression impossible.'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur réseau : ${e.message}`);
    }
  };

  const runScrape = async (cat: AdultCategory | null, q: string, pageNum: number) => {
    setIsScraping(true);
    setSelectedScrapeUrls(new Set());
    const src = activeSource;
    const defaultCat =
      src === 'pornhub'
        ? { slug: 'amateur', label: 'Amateur', path: '/video?c=3', thumbnail: '' }
        : src === 'eporner'
          ? { slug: 'amateur', label: 'Amateur', path: 'amateur', thumbnail: '' }
          : { slug: 'amateur', label: 'Amateur', path: '/c/Amateur-65', thumbnail: '' };
    const list = src === 'pornhub' ? pornhubCategories : src === 'eporner' ? epornerCategories : categories;
    try {
      const activeCat = cat || selectedCat || list[0] || defaultCat;
      const res = await fetch('/api/adult/admin/scrape-videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          source: src,
          categoryPath: activeCat.path,
          categorySlug: activeCat.slug,
          categoryLabel: activeCat.label,
          query: q.trim(),
          page: pageNum,
        }),
      });
      const d = await res.json();
      if (d.success) {
        setScrapedResults(d.results || []);
        setScrapePage(pageNum);
        setHasNextPage(Boolean(d.hasNextPage));
      } else {
        showToast(`⚠️ ${d.error || 'Scraping impossible'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur scraping : ${e.message}`);
    } finally {
      setIsScraping(false);
    }
  };

  const handleScanDirectUrl = async () => {
    const clean = directUrlInput.trim();
    if (!clean) return;
    setIsScraping(true);
    try {
      const activeCat =
        selectedCat ||
        activeCategories[0] ||
        (activeSource === 'pornhub'
          ? { slug: 'amateur', label: 'Amateur', path: '/video?c=3', thumbnail: '' }
          : { slug: 'amateur', label: 'Amateur', path: '/c/Amateur-65', thumbnail: '' });
      const res = await fetch('/api/adult/admin/scrape-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          url: clean,
          categorySlug: activeCat.slug,
          categoryLabel: activeCat.label,
        }),
      });
      const d = await res.json();
      if (d.success && d.video) {
        setScrapedResults((prev) => [d.video, ...prev.filter((p) => p.sourceUrl !== d.video.sourceUrl)]);
        setDirectUrlInput('');
        const srcName = d.video.source === 'pornhub' ? 'Pornhub' : 'XVideos';
        showToast(`✅ Vidéo ${srcName} détectée (${d.streamInfo?.type?.toUpperCase() || 'STREAM'})`);
      } else {
        showToast(`⚠️ ${d.error || 'Lien invalide'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur scan URL : ${e.message}`);
    } finally {
      setIsScraping(false);
    }
  };

  const handleImportVideos = async (list: AdultVideo[]) => {
    if (list.length === 0) return;
    setIsImporting(true);
    try {
      const activeCat = selectedCat || activeCategories[0] || { slug: 'amateur', label: 'Amateur', path: '/c/Amateur-65', thumbnail: '' };
      const res = await fetch('/api/adult/admin/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          videos: list,
          categorySlug: list[0]?.categorySlug || activeCat.slug,
          categoryLabel: list[0]?.categoryLabel || activeCat.label,
          categoryPath: activeCat.path,
        }),
      });
      const d = await res.json();
      if (d.success) {
        const importedUrls = new Set(list.map((v) => v.sourceUrl));
        setScrapedResults((prev) =>
          prev.map((v) => (importedUrls.has(v.sourceUrl) ? { ...v, alreadyImported: true } : v))
        );
        setSelectedScrapeUrls(new Set());
        if (d.categories) setCategories(d.categories);
        if (d.pornhubCategories) setPornhubCategories(d.pornhubCategories);
        showToast(`✅ ${d.importedCount} nouvelle(s) vidéo(s) importée(s) dans AdultZone (${d.totalAdultVideos} total) !`);
        loadOverview(false);
      } else {
        showToast(`⚠️ ${d.error || 'Import échoué'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur import : ${e.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const handleAutoScrape3Pages = async () => {
    const activeCat = selectedCat || activeCategories[0];
    if (!activeCat) return;
    const src = activeSource;
    setIsAutoScraping(true);
    let totalImported = 0;
    let consecutiveFailures = 0;
    try {
      for (let p = 0; p < autoScrapePages; p++) {
        if (p > 0) await new Promise((r) => setTimeout(r, 800));
        const res = await fetch('/api/adult/admin/scrape-videos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            source: src,
            categoryPath: activeCat.path,
            categorySlug: activeCat.slug,
            categoryLabel: activeCat.label,
            page: p,
          }),
        });
        if (res.status === 429 || res.status === 403 || res.status === 503) {
          showToast(`🛡️ Garde-fou IP activé (HTTP ${res.status}) : arrêt propre après +${totalImported} vidéos.`);
          break;
        }
        const d = await res.json();
        if (d.success && Array.isArray(d.results) && d.results.length > 0) {
          consecutiveFailures = 0;
          const freshOnly = d.results.filter((v: any) => !v.alreadyImported);
          if (freshOnly.length > 0) {
            const impRes = await fetch('/api/adult/admin/import', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({
                videos: freshOnly,
                categorySlug: activeCat.slug,
                categoryLabel: activeCat.label,
                categoryPath: activeCat.path,
              }),
            });
            const impData = await impRes.json();
            if (impData.success) {
              totalImported += Number(impData.importedCount || 0);
            }
          }
        } else {
          consecutiveFailures++;
          if (consecutiveFailures >= 2) {
            showToast(`🛡️ Garde-fou IP : arrêt automatique après 2 pages vides/bloquées (+${totalImported} vidéos importées).`);
            break;
          }
        }
      }
      showToast(`🚀 Auto-Scraping ${src === 'pornhub' ? 'Pornhub' : 'XVideos'} (${activeCat.label}) terminé : +${totalImported} nouvelles vidéos ajoutées !`);
      await loadOverview(false);
      await runScrape(activeCat, '', 0);
    } catch (e: any) {
      showToast(`⚠️ Auto-scraping interrompu : ${e.message}`);
    } finally {
      setIsAutoScraping(false);
    }
  };

  const handleDeleteVideo = async (id: string) => {
    try {
      const res = await fetch(`/api/adult/admin/videos/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const d = await res.json();
      if (res.ok && d.success) {
        setCatalogVideos((prev) => prev.filter((v) => v.id !== id));
        setSelectedCatalogIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        if (d.categories) setCategories(d.categories);
        setSingleDeleteVideo(null);
        showToast('🗑️ Vidéo supprimée de AdultZone.');
      } else {
        showToast(`⚠️ ${d?.error || 'Erreur suppression'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur suppression : ${e.message}`);
    }
  };

  const handleBulkDeleteConfirmed = async () => {
    if (selectedCatalogIds.size === 0 || isDeletingBulk) return;
    if (selectedCatalogIds.size >= 5 && !bulkDeleteAck) {
      showToast('⚠️ Veuillez cocher la confirmation avant de supprimer 5+ vidéos.');
      return;
    }
    setIsDeletingBulk(true);
    try {
      const res = await fetch('/api/adult/admin/videos/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ids: Array.from(selectedCatalogIds) }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        const delSet = new Set(selectedCatalogIds);
        setCatalogVideos((prev) => prev.filter((v) => !delSet.has(v.id)));
        setSelectedCatalogIds(new Set());
        setBulkDeleteModalOpen(false);
        setBulkDeleteAck(false);
        if (d.categories) setCategories(d.categories);
        showToast(`🗑️ ${d.deletedCount ?? delSet.size} vidéo(s) supprimée(s).`);
      } else {
        showToast(`⚠️ ${d?.error || 'Échec de la suppression groupée'}`);
      }
    } catch (e: any) {
      showToast(`⚠️ Erreur suppression : ${e.message}`);
    } finally {
      setIsDeletingBulk(false);
    }
  };

  const handleTestStream = async (video: AdultVideo) => {
    setTestingVideo({ video, loading: true });
    try {
      const res = await fetch(`/api/adult/stream-url?url=${encodeURIComponent(video.sourceUrl)}`);
      const d = await res.json();
      if (d.success && d.streamUrl) {
        setTestingVideo({
          video,
          loading: false,
          streamUrl: d.streamUrl,
          proxyUrl: d.proxyUrl,
          mp4ProxyUrl: d.mp4ProxyUrl,
          type: d.type,
        });
      } else {
        setTestingVideo({
          video,
          loading: false,
          error: d.error || 'Flux introuvable',
        });
      }
    } catch (e: any) {
      setTestingVideo({ video, loading: false, error: e.message });
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalogVideos.filter((v) => {
      if (catalogSourceFilter !== 'all') {
        const vSrc: 'xvideos' | 'pornhub' =
          v.source === 'pornhub' || /pornhub\.com/i.test(v.sourceUrl || '') ? 'pornhub' : 'xvideos';
        if (vSrc !== catalogSourceFilter) return false;
      }
      if (catalogCatFilter !== 'all') {
        const hasCat =
          v.categorySlug?.toLowerCase() === catalogCatFilter.toLowerCase() ||
          v.categories?.some((c) => c.toLowerCase() === catalogCatFilter.toLowerCase());
        if (!hasCat) return false;
      }
      if (q && !v.title.toLowerCase().includes(q) && !v.categoryLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [catalogVideos, catalogSourceFilter, catalogCatFilter, catalogSearch]);

  const toggleScrapeSelect = (url: string) => {
    setSelectedScrapeUrls((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-[#18111c] via-[#12141d] to-[#1d0e14] border border-rose-500/25 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-bebas text-3xl tracking-wide text-white leading-none">
                ADULT ZONE (18+) • XVIDEOS & PORNHUB
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600/25 text-rose-300 border border-rose-500/40">
                BASE ISOLÉE
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              {catalogVideos.length} vidéos publiées (XV: {sourceStats.xv} • PH: {sourceStats.ph}) •{' '}
              {categories.filter((c) => (c.videoCount || 0) > 0).length}/{categories.length} catégories actives • Lecture directe sur téléphone par PIN 18+
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setBlurThumbnails((b) => !b)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
              blurThumbnails
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-zinc-800 text-zinc-200 border-zinc-700'
            }`}
          >
            {blurThumbnails ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>{blurThumbnails ? 'Vignettes floutées (ON)' : 'Vignettes visibles (OFF)'}</span>
          </button>

          <button
            onClick={handleToggleEnabled}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
              enabled
                ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                : 'bg-rose-600/20 text-rose-300 border-rose-500/40'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{enabled ? 'Module Activé (Mobile)' : 'Module Désactivé'}</span>
          </button>
        </div>
      </div>

      {/* Monétisation & Accès PRO (AdultZone - 100% Gratuit par défaut) */}
      <div className="p-4 rounded-2xl bg-[#12141d] border border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Monétisation &amp; Accès PRO (AdultZone)</span>
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Laissez désactivé pour garder AdultZone 100% gratuit. Activez ultérieurement pour limiter les utilisateurs gratuits et inviter à passer PRO.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setProOnly((p) => !p)}
            className={`px-3.5 py-2 rounded-xl text-xs font-black border cursor-pointer transition-all ${
              proOnly
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
            }`}
          >
            {proOnly ? 'Restriction PRO : ACTIVÉE (Abonnés PRO)' : 'Restriction PRO : DÉSACTIVÉE (100% Gratuit)'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold text-zinc-400 mb-1">Limite gratuite avant PRO</label>
            <select
              value={freeVideoLimit}
              onChange={(e) => setFreeVideoLimit(Number(e.target.value))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value={0}>0 (PRO dès la 1ère vidéo)</option>
              <option value={3}>3 vidéos gratuites</option>
              <option value={4}>4 vidéos gratuites</option>
              <option value={5}>5 vidéos gratuites</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold text-zinc-400 mb-1">Titre invitation PRO</label>
            <input
              type="text"
              value={proTitle}
              onChange={(e) => setProTitle(e.target.value)}
              placeholder="Passez à Koda PRO"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-[10px] font-bold text-zinc-400 mb-1">Message invitation PRO</label>
            <input
              type="text"
              value={proMessage}
              onChange={(e) => setProMessage(e.target.value)}
              placeholder="Débloquez l’accès illimité..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="button"
              disabled={isSavingProConfig}
              onClick={handleSaveProConfig}
              className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-black text-xs cursor-pointer"
            >
              {isSavingProConfig ? 'Sauvegarde...' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSubTab('scraper')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer border transition-all ${
            subTab === 'scraper'
              ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-950/40'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Scraper Multi-Sources</span>
        </button>

        <button
          onClick={() => setSubTab('catalog')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer border transition-all ${
            subTab === 'catalog'
              ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-950/40'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Catalogue AdultZone ({catalogVideos.length})</span>
        </button>

        <button
          onClick={() => setSubTab('categories')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer border transition-all ${
            subTab === 'categories'
              ? 'bg-amber-500 text-black border-amber-400 shadow-lg shadow-amber-950/40'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Catégories ({activeCategories.length})</span>
        </button>
      </div>

      {/* SUBTAB 1: SCRAPER */}
      {subTab === 'scraper' && (
        <div className="space-y-5">
          {/* Source Switcher + Search + URL Scanner + Categories Sync */}
          <div className="bg-[#12141d] border border-zinc-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-800/80">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-black text-zinc-400 uppercase tracking-wider mr-1">
                  Source :
                </span>
                <button
                  type="button"
                  onClick={() => handleSwitchSource('xvideos')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                    activeSource === 'xvideos'
                      ? 'bg-rose-600 text-white border-rose-400 shadow-lg shadow-rose-950/40'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                  }`}
                >
                  XVideos.com ({sourceStats.xv})
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchSource('eporner')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                    activeSource === 'eporner'
                      ? 'bg-emerald-500 text-black border-emerald-300 shadow-lg shadow-emerald-950/40'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                  }`}
                >
                  Eporner.com HD/4K ({sourceStats.ep})
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchSource('pornhub')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                    activeSource === 'pornhub'
                      ? 'bg-amber-500 text-black border-amber-300 shadow-lg shadow-amber-950/40'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                  }`}
                >
                  Pornhub.com ({sourceStats.ph})
                </button>
              </div>
              <span className="text-[11px] text-zinc-400">
                Lecture directe côté téléphone (IP client, sans proxy VPS)
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Keyword search */}
              <div className="lg:col-span-5 flex gap-2">
                <div className="flex-1 flex items-center bg-zinc-950 border border-zinc-800 rounded-xl px-3">
                  <Search className="w-4 h-4 text-zinc-500 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') runScrape(selectedCat, searchQuery, 0);
                    }}
                    placeholder="Filtre optionnel par mot-clé (vide = toute la catégorie)"
                    className="w-full py-2.5 bg-transparent text-xs text-white focus:outline-none"
                  />
                </div>
                <button
                  onClick={() => runScrape(selectedCat, searchQuery, 0)}
                  disabled={isScraping}
                  className={`px-4 py-2.5 rounded-xl text-xs font-black cursor-pointer disabled:opacity-50 ${
                    activeSource === 'pornhub'
                      ? 'bg-amber-500 hover:bg-amber-400 text-black'
                      : 'bg-rose-600 hover:bg-rose-500 text-white'
                  }`}
                >
                  Chercher
                </button>
              </div>

              {/* Direct URL scan */}
              <div className="lg:col-span-5 flex gap-2">
                <div className="flex-1 flex items-center bg-zinc-950 border border-zinc-800 rounded-xl px-3">
                  <Link2 className="w-4 h-4 text-zinc-500 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={directUrlInput}
                    onChange={(e) => setDirectUrlInput(e.target.value)}
                    placeholder="Coller un lien XVideos ou Pornhub (view_video.php / embed)..."
                    className="w-full py-2.5 bg-transparent text-xs text-white focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleScanDirectUrl}
                  disabled={isScraping}
                  className="px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Scanner URL
                </button>
              </div>

              {/* Refresh categories */}
              <div className="lg:col-span-2">
                <button
                  onClick={handleSyncCategories}
                  disabled={isSyncingCats}
                  className="w-full h-full py-2.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-bold text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCats ? 'animate-spin' : ''}`} />
                  <span>Synchro Catégories</span>
                </button>
              </div>
            </div>

            {/* Category Pills */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                Explorer par Catégories {activeSource === 'pornhub' ? 'Pornhub' : 'XVideos'} ({activeCategories.length})
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
                {activeCategories.map((cat) => {
                  const isActive = selectedCat?.slug === cat.slug;
                  return (
                    <button
                      key={cat.slug}
                      onClick={() => {
                        setSelectedCat(cat);
                        setSearchQuery('');
                        runScrape(cat, '', 0);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                        isActive
                          ? activeSource === 'pornhub'
                            ? 'bg-amber-500 text-black border-amber-400 shadow'
                            : 'bg-rose-600 text-white border-rose-500 shadow'
                          : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <span>{cat.label}</span>
                      {(cat.videoCount || 0) > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[10px] font-mono text-white">
                          {cat.videoCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => runScrape(selectedCat, searchQuery, scrapePage)}
                  disabled={isScraping}
                  className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScraping ? 'animate-spin' : ''}`} />
                  <span>Scanner Page {scrapePage + 1}</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <select
                    value={autoScrapePages}
                    onChange={(e) => setAutoScrapePages(Number(e.target.value))}
                    disabled={isAutoScraping}
                    className="px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-semibold outline-none"
                  >
                    <option value={3}>3 pages (~90)</option>
                    <option value={10}>10 pages (~300)</option>
                    <option value={20}>20 pages (~600)</option>
                    <option value={35}>35 pages (~1 000 + Garde-fou IP)</option>
                  </select>
                  <button
                    onClick={handleAutoScrape3Pages}
                    disabled={isAutoScraping || !selectedCat}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isAutoScraping ? 'animate-spin' : ''}`} />
                    <span>Auto-Scraper ({selectedCat?.label || 'Amateur'})</span>
                  </button>
                </div>
              </div>

              {scrapedResults.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => {
                      if (selectedScrapeUrls.size === scrapedResults.length) {
                        setSelectedScrapeUrls(new Set());
                      } else {
                        setSelectedScrapeUrls(new Set(scrapedResults.map((v) => v.sourceUrl)));
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-bold cursor-pointer"
                  >
                    {selectedScrapeUrls.size === scrapedResults.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                  </button>

                  <button
                    onClick={() => {
                      const chosen = scrapedResults.filter((v) => selectedScrapeUrls.has(v.sourceUrl));
                      handleImportVideos(chosen.length > 0 ? chosen : scrapedResults.filter((v) => !v.alreadyImported));
                    }}
                    disabled={isImporting}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {selectedScrapeUrls.size > 0
                        ? `Importer (${selectedScrapeUrls.size})`
                        : `Tout importer (${scrapedResults.filter((v) => !v.alreadyImported).length})`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Scraped Grid */}
          {isScraping ? (
            <div className="py-16 text-center text-zinc-400 text-sm">
              <RefreshCw className={`w-7 h-7 animate-spin mx-auto mb-2 ${activeSource === 'pornhub' ? 'text-amber-400' : 'text-rose-400'}`} />
              Extraction {activeSource === 'pornhub' ? 'Pornhub' : 'XVideos'} en cours...
            </div>
          ) : scrapedResults.length === 0 ? (
            <div className="bg-[#12141d] border border-zinc-800 rounded-2xl p-10 text-center text-zinc-400 text-xs">
              Sélectionnez une catégorie ci-dessus ou lancez une recherche pour extraire des vidéos depuis{' '}
              {activeSource === 'pornhub' ? 'Pornhub' : 'XVideos'}.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                {scrapedResults.map((v) => {
                  const isSelected = selectedScrapeUrls.has(v.sourceUrl);
                  const isPh = v.source === 'pornhub' || /pornhub\.com/i.test(v.sourceUrl || '');
                  return (
                    <div
                      key={v.sourceUrl}
                      className={`rounded-2xl overflow-hidden bg-[#12141d] border transition-all flex flex-col ${
                        isSelected ? 'border-rose-500 ring-2 ring-rose-500/30' : 'border-zinc-800'
                      }`}
                    >
                      <div
                        onClick={() => toggleScrapeSelect(v.sourceUrl)}
                        className="relative aspect-[16/10] bg-zinc-950 overflow-hidden cursor-pointer"
                      >
                        {v.thumbnail ? (
                          <img
                            src={v.thumbnail}
                            alt={v.title}
                            loading="lazy"
                            className={`w-full h-full object-cover transition-all ${blurThumbnails ? 'blur-xl scale-110 opacity-70' : ''}`}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs font-bold">
                            [E]
                          </div>
                        )}
                        <div className="absolute top-2 left-2 flex items-center gap-1">
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-rose-400 bg-black/70 rounded" />
                          ) : (
                            <Square className="w-4 h-4 text-white/80 bg-black/60 rounded" />
                          )}
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black leading-none ${
                              isPh ? 'bg-amber-500 text-black' : 'bg-rose-600 text-white'
                            }`}
                          >
                            {isPh ? 'PH' : 'XV'}
                          </span>
                        </div>
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-white text-black text-[9px] font-black">
                          {v.duration}
                        </span>
                        {v.alreadyImported && (
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-emerald-600/90 text-white text-[9px] font-black flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Importé
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                        <div className="text-[11px] font-bold text-white line-clamp-2 leading-snug">
                          {v.title}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleImportVideos([v])}
                            className="flex-1 py-1.5 rounded-lg bg-zinc-800 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer transition-colors"
                          >
                            {v.alreadyImported ? 'Maj' : 'Importer'}
                          </button>
                          <button
                            onClick={() => handleTestStream(v)}
                            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-rose-600 text-white cursor-pointer transition-colors"
                            title="Tester le flux direct"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  disabled={scrapePage <= 0 || isScraping}
                  onClick={() => runScrape(selectedCat, searchQuery, Math.max(0, scrapePage - 1))}
                  className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200 flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" /> Page Précédente
                </button>
                <span className="px-3 py-1.5 rounded-xl bg-rose-600/20 border border-rose-500/40 text-rose-300 text-xs font-black">
                  Page {scrapePage + 1}
                </span>
                <button
                  disabled={!hasNextPage || isScraping}
                  onClick={() => runScrape(selectedCat, searchQuery, scrapePage + 1)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200 flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  Page Suivante <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUBTAB 2: CATALOGUE */}
      {/* SUBTAB CATEGORIES : création / modification / suppression */}
      {subTab === 'categories' && (
        <div className="space-y-5">
          <div className="bg-[#12141d] border border-zinc-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-300 font-bold">
                Catégories {activeSource === 'pornhub' ? 'Pornhub' : 'XVideos'} — le scraping se fait <span className="text-amber-300">par catégorie sélectionnée</span> sur la source.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleSwitchSource('xvideos')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer ${activeSource === 'xvideos' ? 'bg-rose-600 text-white border-rose-400' : 'bg-zinc-900 text-zinc-300 border-zinc-700'}`}
                >
                  XVideos
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchSource('pornhub')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer ${activeSource === 'pornhub' ? 'bg-amber-500 text-black border-amber-300' : 'bg-zinc-900 text-zinc-300 border-zinc-700'}`}
                >
                  Pornhub
                </button>
                <button
                  type="button"
                  onClick={handleSyncCategories}
                  disabled={isSyncingCats}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCats ? 'animate-spin' : ''}`} />
                  <span>Récupérer les catégories du site source</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
              <input
                value={newCatLabel}
                onChange={(e) => setNewCatLabel(e.target.value)}
                placeholder="Nom de la nouvelle catégorie (ex : Black, Solo, ..."
                className="md:col-span-3 bg-black/50 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <input
                value={newCatPath}
                onChange={(e) => setNewCatPath(e.target.value)}
                placeholder={activeSource === 'pornhub' ? 'Chemin source (optionnel) — ex : /video?c=17 — vide = recherche par nom' : 'Chemin source (optionnel) — ex : /c/Ebony-13 — vide = recherche par nom'}
                className="md:col-span-6 bg-black/50 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={handleCreateCategory}
                disabled={isSavingCat}
                className="md:col-span-3 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {isSavingCat ? 'Ajout…' : '+ Ajouter la catégorie'}
              </button>
            </div>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Sans chemin, la catégorie est rattachée au nom recherché sur le site source ({activeSource === 'pornhub' ? '/video/search?search=…' : '/?k=…'}).
              Avec un chemin, le scraping suit exactement l'URL de la catégorie du site (recommandé quand vous le connaissez).
            </p>
          </div>

          <div className="bg-[#12141d] border border-zinc-800 rounded-2xl p-4 overflow-x-auto space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-xs font-bold text-zinc-300">
                Ordre identique à l&apos;application mobile (catégories populaires en tête)
              </div>
              <div className="flex items-center bg-zinc-950 border border-zinc-700 rounded-xl px-3 w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-zinc-500 mr-2 shrink-0" />
                <input
                  type="text"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder="Rechercher une catégorie..."
                  className="w-full py-2 bg-transparent text-xs text-white focus:outline-none"
                />
                {categorySearch && (
                  <button
                    type="button"
                    onClick={() => setCategorySearch('')}
                    className="text-zinc-500 hover:text-white text-xs ml-1 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400 text-[10px] uppercase">
                  <th className="py-2 pr-3">Catégorie</th>
                  <th className="py-2 pr-3">Slug interne</th>
                  <th className="py-2 pr-3">Chemin source</th>
                  <th className="py-2 pr-3">Vidéos importées</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {activeCategories
                  .filter((cat) => {
                    const q = categorySearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      cat.label.toLowerCase().includes(q) ||
                      cat.slug.toLowerCase().includes(q) ||
                      (cat.path || '').toLowerCase().includes(q)
                    );
                  })
                  .map((cat) => (
                  <tr key={cat.slug} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3 font-bold text-white">
                      <div className="flex items-center gap-2.5">
                        {cat.thumbnail ? (
                          <img
                            src={cat.thumbnail}
                            alt={cat.label}
                            className={`w-14 h-9 rounded-lg object-cover border border-zinc-700 shrink-0 ${blurThumbnails ? 'blur-xs hover:blur-none transition-all' : ''}`}
                          />
                        ) : (
                          <div className="w-14 h-9 rounded-lg bg-zinc-900 border border-zinc-800 shrink-0" />
                        )}
                        <span>{cat.label}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-zinc-400">{cat.slug}</td>
                    <td className="py-2.5 pr-3 font-mono text-zinc-500 max-w-[260px] truncate" title={cat.path}>{cat.path}</td>
                    <td className="py-2.5 pr-3 text-zinc-300">{cat.videoCount || 0}</td>
                    <td className="py-2.5 text-right">
                      {editingCatSlug === cat.slug ? (
                        <div className="flex flex-col items-end gap-1.5">
                          <span className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                            <input value={editCatLabel} onChange={(e) => setEditCatLabel(e.target.value)} placeholder="Nom" className="bg-black border border-zinc-700 rounded-lg px-2 py-1 text-[11px] text-white w-28" />
                            <input value={editCatPath} onChange={(e) => setEditCatPath(e.target.value)} placeholder="Chemin source" className="bg-black border border-zinc-700 rounded-lg px-2 py-1 text-[11px] text-white font-mono w-36" />
                            <input value={editCatThumb} onChange={(e) => setEditCatThumb(e.target.value)} placeholder="URL image (.jpg/.png) ou lien d'une vidéo" className="bg-black border border-emerald-600/60 rounded-lg px-2 py-1 text-[11px] text-white font-mono w-64" />
                            <button onClick={() => handleUpdateCategory(cat.slug)} disabled={isSavingCat} className="px-2.5 py-1 rounded bg-emerald-500 text-black font-bold text-[10px] cursor-pointer">Enregistrer</button>
                            <button onClick={() => setEditingCatSlug(null)} className="px-2.5 py-1 rounded bg-zinc-800 text-zinc-200 font-bold text-[10px] cursor-pointer">Annuler</button>
                          </span>
                          {/* Sélecteur rapide depuis les miniatures des vidéos de cette catégorie */}
                          <div className="flex items-center gap-1.5 flex-wrap justify-end max-w-md">
                            {catalogVideos
                              .filter((v) => v.categorySlug === cat.slug && v.thumbnail)
                              .slice(0, 8)
                              .map((v) => (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => setEditCatThumb(v.thumbnail)}
                                  className={`w-12 h-8 rounded overflow-hidden border cursor-pointer ${
                                    editCatThumb === v.thumbnail ? 'border-emerald-400 ring-1 ring-emerald-400' : 'border-zinc-700 opacity-80 hover:opacity-100'
                                  }`}
                                  title={`Utiliser la miniature de "${v.title}"`}
                                >
                                  <img src={v.thumbnail} alt="" className="w-full h-full object-cover" />
                                </button>
                              ))}
                          </div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            onClick={() => { setSelectedCat(cat); setSubTab('scraper'); setSearchQuery(''); runScrape(cat, '', 0); }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-200 text-[11px] font-bold cursor-pointer"
                          >
                            Scraper
                          </button>
                          <button
                            onClick={() => { setEditingCatSlug(cat.slug); setEditCatLabel(cat.label); setEditCatPath(cat.path); setEditCatThumb(cat.thumbnail || ''); }}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200 text-[11px] font-bold cursor-pointer"
                          >
                            Modifier / Image
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(cat)}
                            className="p-1.5 rounded-lg bg-rose-600/15 border border-rose-500/40 text-rose-300 hover:bg-rose-600/30 cursor-pointer"
                            title="Supprimer la catégorie"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {activeCategories.length === 0 && (
                  <tr><td colSpan={5} className="py-8 text-center text-zinc-500">Aucune catégorie — ajoutez-en une ou récupérez celles du site source.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'catalog' && (
        <div className="space-y-4">
          <div className="bg-[#12141d] border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filtrer le catalogue AdultZone..."
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none min-w-[210px]"
              />
              <select
                value={catalogSourceFilter}
                onChange={(e) => setCatalogSourceFilter(e.target.value as 'all' | 'xvideos' | 'pornhub')}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              >
                <option value="all">Toutes sources ({catalogVideos.length})</option>
                <option value="xvideos">XVideos ({sourceStats.xv})</option>
                <option value="pornhub">Pornhub ({sourceStats.ph})</option>
              </select>
              <select
                value={catalogCatFilter}
                onChange={(e) => setCatalogCatFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              >
                <option value="all">Toutes les catégories ({catalogVideos.length})</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label} ({c.videoCount || 0})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const visibleIds = filteredCatalog.slice(0, 120).map((v) => v.id);
                  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedCatalogIds.has(id));
                  if (allSelected) {
                    setSelectedCatalogIds(new Set());
                  } else {
                    setSelectedCatalogIds(new Set(visibleIds));
                  }
                }}
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {filteredCatalog.slice(0, 120).length > 0 &&
                filteredCatalog.slice(0, 120).every((v) => selectedCatalogIds.has(v.id)) ? (
                  <>
                    <CheckSquare className="w-3.5 h-3.5 text-rose-400" />
                    <span>Tout désélectionner</span>
                  </>
                ) : (
                  <>
                    <Square className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Tout sélectionner ({Math.min(filteredCatalog.length, 120)})</span>
                  </>
                )}
              </button>

              {selectedCatalogIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBulkDeleteAck(false);
                    setBulkDeleteModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer la sélection ({selectedCatalogIds.size})</span>
                </button>
              )}
            </div>
          </div>

          {loadingOverview ? (
            <div className="py-12 text-center text-zinc-400 text-xs">Chargement...</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {filteredCatalog.slice(0, 120).map((v) => {
                const isSel = selectedCatalogIds.has(v.id);
                const isPh = v.source === 'pornhub' || /pornhub\.com/i.test(v.sourceUrl || '');
                return (
                  <div
                    key={v.id}
                    className={`rounded-2xl overflow-hidden bg-[#12141d] border flex flex-col ${
                      isSel ? 'border-rose-500' : 'border-zinc-800'
                    }`}
                  >
                    <div
                      onClick={() =>
                        setSelectedCatalogIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(v.id)) next.delete(v.id);
                          else next.add(v.id);
                          return next;
                        })
                      }
                      onMouseEnter={() => v.previewMp4 && setHoverPreviewId(v.id)}
                      onMouseLeave={() => setHoverPreviewId(null)}
                      className="relative aspect-[4/3] bg-zinc-950 overflow-hidden cursor-pointer"
                    >
                      {v.thumbnail ? (
                        <img
                          src={v.thumbnail}
                          alt={v.title}
                          loading="lazy"
                          className={`w-full h-full object-cover ${blurThumbnails ? 'blur-xl scale-110 opacity-70' : ''}`}
                        />
                      ) : null}
                      {hoverPreviewId === v.id && v.previewMp4 && (
                        <video
                          src={v.previewMp4}
                          autoPlay
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          className="absolute inset-0 w-full h-full object-cover bg-black"
                        />
                      )}
                      <span
                        className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-black leading-none ${
                          isPh ? 'bg-amber-500 text-black' : 'bg-rose-600 text-white'
                        }`}
                      >
                        {isPh ? 'PH' : 'XV'}
                      </span>
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-white text-black text-[9px] font-black">
                        {v.duration}
                      </span>
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-rose-300 text-[9px] font-bold">
                        {v.categoryLabel}
                      </span>
                      <span
                        className={`absolute bottom-1.5 right-1.5 p-1 rounded-lg ${
                          isSel ? 'bg-rose-600 text-white' : 'bg-black/75 text-zinc-200'
                        }`}
                        title={isSel ? 'Désélectionner' : 'Sélectionner'}
                      >
                        {isSel ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                      </span>
                    </div>
                    <div className="p-2 flex-1 flex flex-col justify-between gap-2">
                      <div className="flex items-start gap-1.5">
                        <input
                          type="checkbox"
                          checked={isSel}
                          onChange={() =>
                            setSelectedCatalogIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(v.id)) next.delete(v.id);
                              else next.add(v.id);
                              return next;
                            })
                          }
                          className="mt-0.5 accent-rose-500 cursor-pointer shrink-0"
                          aria-label={`Sélectionner ${v.title}`}
                        />
                        <p className="text-[11px] font-bold text-white line-clamp-2">{v.title}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleTestStream(v)}
                          className="flex-1 py-1 rounded-lg bg-zinc-800 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Tester
                        </button>
                        <button
                          onClick={() => setSingleDeleteVideo(v)}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-rose-600 text-zinc-300 hover:text-white cursor-pointer"
                          title="Supprimer cette vidéo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Stream Verification Modal */}
      {testingVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#12141d] border border-zinc-700 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white truncate pr-3">{testingVideo.video.title}</h3>
              <button
                onClick={() => setTestingVideo(null)}
                className="p-1.5 rounded-full bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {testingVideo.loading ? (
              <div className="py-8 text-center text-xs text-zinc-400">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-rose-400" />
                Résolution du flux direct HLS/MP4...
              </div>
            ) : testingVideo.error ? (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">
                ❌ {testingVideo.error}
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 space-y-1">
                  <div className="font-black">✅ Flux direct résolu ({testingVideo.type?.toUpperCase()})</div>
                  <div className="text-[10px] font-mono break-all text-zinc-300">{testingVideo.streamUrl}</div>
                </div>
                {(testingVideo.type === 'mp4' ? testingVideo.proxyUrl : testingVideo.mp4ProxyUrl) ? (
                  <video
                    controls
                    playsInline
                    src={testingVideo.type === 'mp4' ? testingVideo.proxyUrl : testingVideo.mp4ProxyUrl}
                    className="w-full rounded-xl bg-black aspect-video"
                  />
                ) : (
                  <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-300">
                    Flux HLS (.m3u8) direct vérifié avec en-têtes Referer. La lecture adaptative démarre instantanément sur l’application mobile Android.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Single Delete Confirmation Modal */}
      {singleDeleteVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12141d] border border-rose-500/40 rounded-3xl p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-base text-white">Supprimer cette vidéo AdultZone ?</h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Voulez-vous supprimer définitivement <strong className="text-white">« {singleDeleteVideo.title} »</strong> ?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSingleDeleteVideo(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => handleDeleteVideo(singleDeleteVideo.id)}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Supprimer Définitivement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {bulkDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12141d] border border-rose-500/40 rounded-3xl p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-base text-white">
              Supprimer la sélection ({selectedCatalogIds.size}) ?
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Vous allez supprimer définitivement <strong className="text-rose-400">{selectedCatalogIds.size} vidéo(s)</strong> d’AdultZone. Cette opération est irréversible.
            </p>
            <div className="max-h-28 overflow-y-auto rounded-xl bg-black/40 border border-zinc-800 p-2.5 space-y-1 text-[11px] text-zinc-300">
              {catalogVideos
                .filter((v) => selectedCatalogIds.has(v.id))
                .slice(0, 5)
                .map((v) => (
                  <div key={v.id} className="truncate">• {v.title}</div>
                ))}
              {selectedCatalogIds.size > 5 && (
                <div className="text-zinc-500 italic">… et {selectedCatalogIds.size - 5} autre(s) vidéo(s)</div>
              )}
            </div>
            {selectedCatalogIds.size >= 5 && (
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-rose-950/30 border border-rose-500/30 text-[11px] text-rose-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkDeleteAck}
                  onChange={(e) => setBulkDeleteAck(e.target.checked)}
                  className="mt-0.5 accent-rose-500"
                />
                <span>Je confirme la suppression définitive de ces {selectedCatalogIds.size} vidéos.</span>
              </label>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingBulk}
                onClick={() => {
                  setBulkDeleteModalOpen(false);
                  setBulkDeleteAck(false);
                }}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isDeletingBulk || (selectedCatalogIds.size >= 5 && !bulkDeleteAck)}
                onClick={handleBulkDeleteConfirmed}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                {isDeletingBulk ? 'Suppression...' : `Supprimer (${selectedCatalogIds.size})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
