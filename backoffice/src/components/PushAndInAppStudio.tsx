import React, { useState, useEffect } from 'react';
import {
  Bell,
  Megaphone,
  Smartphone,
  Send,
  Eye,
  CheckCircle2,
  Trash2,
  Plus,
  RefreshCw,
  Sparkles,
  ExternalLink,
  Film,
  Crown,
  Layers,
  Clock,
  Radio,
  Sliders,
  AlertTriangle,
  Info,
  Flame,
  X,
  Code,
  Copy,
  Check,
  ShieldAlert,
  ChevronRight
} from 'lucide-react';
import { MediaItem } from '../types/streaming';

export interface PushNotification {
  id: string;
  title: string;
  body: string;
  imageUrl?: string;
  actionType: 'media' | 'url' | 'tab' | 'none';
  targetMediaId?: string;
  targetUrl?: string;
  targetTab?: string;
  targetAudience: 'all' | 'android' | 'ios' | 'free' | 'vip';
  priority: 'normal' | 'high';
  status: 'sent' | 'scheduled' | 'draft';
  sentAt: string;
  recipientsCount?: number;
  clickCount?: number;
}

export interface InAppAnnouncement {
  id: string;
  title: string;
  message: string;
  format: 'modal' | 'banner_top' | 'banner_bottom' | 'bottom_sheet' | 'fullscreen';
  theme: 'cinema_red' | 'promo_gold' | 'info_blue' | 'warning_amber';
  imageUrl?: string;
  actionLabel?: string;
  actionType: 'media' | 'url' | 'tab' | 'dismiss';
  targetMediaId?: string;
  targetUrl?: string;
  targetTab?: string;
  dismissible: boolean;
  active: boolean;
  frequency: 'always' | 'once_session' | 'once_device';
  targetAudience: 'all' | 'android' | 'ios' | 'free' | 'vip';
  createdAt: string;
  expiresAt?: string;
}

interface PushAndInAppStudioProps {
  catalog: MediaItem[];
  showToast: (msg: string) => void;
}

export const PushAndInAppStudio: React.FC<PushAndInAppStudioProps> = ({
  catalog,
  showToast
}) => {
  const [activeTab, setActiveTab] = useState<'push' | 'in-app' | 'guide'>('push');

  // Push Notifications state
  const [pushList, setPushList] = useState<PushNotification[]>([]);
  const [isLoadingPush, setIsLoadingPush] = useState(false);
  const [isSendingPush, setIsSendingPush] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'android' | 'ios'>('android');

  // Push form
  const [pushTitle, setPushTitle] = useState(
    catalog[0]?.title
      ? `🔥 NOUVEAUTÉ : ${catalog[0].title} disponible en 4K VF !`
      : '🔥 NOUVEAUTÉ : Gladiator II disponible en 4K VF !'
  );
  const [pushBody, setPushBody] = useState(
    catalog[0]?.synopsis?.trim() ||
      'Retrouvez le blockbuster de l\'année en streaming fluide avec son Dolby Atmos sur votre smartphone.'
  );
  const [pushImageUrl, setPushImageUrl] = useState('');
  const [pushActionType, setPushActionType] = useState<'media' | 'url' | 'tab' | 'none'>('media');
  const [pushTargetMediaId, setPushTargetMediaId] = useState(catalog[0]?.id || '');
  const [pushMediaSearch, setPushMediaSearch] = useState('');
  const [isPushMediaDropdownOpen, setIsPushMediaDropdownOpen] = useState(false);
  const [pushTargetUrl, setPushTargetUrl] = useState('https://t.me/streamflix_officiel');
  const [pushTargetTab, setPushTargetTab] = useState('home');
  const [pushAudience, setPushAudience] = useState<'all' | 'android' | 'ios' | 'free' | 'vip'>('all');
  const [pushPriority, setPushPriority] = useState<'normal' | 'high'>('high');

  // In-App Announcements state
  const [inAppList, setInAppList] = useState<InAppAnnouncement[]>([]);
  const [isLoadingInApp, setIsLoadingInApp] = useState(false);
  const [isSavingInApp, setIsSavingInApp] = useState(false);
  const [simulatedInAppDismissed, setSimulatedInAppDismissed] = useState(false);

  // In-App form
  const [editingInAppId, setEditingInAppId] = useState<string | null>(null);
  const [inAppTitle, setInAppTitle] = useState('🎉 Bienvenue sur Koda Mobile !');
  const [inAppMessage, setInAppMessage] = useState('Accédez à des milliers de films et séries en VF et VOSTFR avec nos nouveaux lecteurs optimisés pour smartphone.');
  const [inAppFormat, setInAppFormat] = useState<'modal' | 'banner_top' | 'banner_bottom' | 'bottom_sheet' | 'fullscreen'>('modal');
  const [inAppTheme, setInAppTheme] = useState<'cinema_red' | 'promo_gold' | 'info_blue' | 'warning_amber'>('cinema_red');
  const [inAppImageUrl, setInAppImageUrl] = useState('');
  const [inAppActionLabel, setInAppActionLabel] = useState('Explorer le catalogue');
  const [inAppActionType, setInAppActionType] = useState<'media' | 'url' | 'tab' | 'dismiss'>('tab');
  const [inAppTargetMediaId, setInAppTargetMediaId] = useState(catalog[0]?.id || '');
  const [inAppTargetUrl, setInAppTargetUrl] = useState('https://t.me/streamflix_officiel');
  const [inAppTargetTab, setInAppTargetTab] = useState('home');
  const [inAppDismissible, setInAppDismissible] = useState(true);
  const [inAppFrequency, setInAppFrequency] = useState<'always' | 'once_session' | 'once_device'>('once_device');
  const [inAppAudience, setInAppAudience] = useState<'all' | 'android' | 'ios' | 'free' | 'vip'>('all');

  // Developer integration copy state
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);

  // Fetch Pushes & In-Apps
  const fetchPushList = async () => {
    try {
      setIsLoadingPush(true);
      const res = await fetch('/api/announcements/push');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.pushes)) {
          setPushList(data.pushes);
        }
      }
    } catch (err) {
      console.error('Erreur chargement push:', err);
    } finally {
      setIsLoadingPush(false);
    }
  };

  const fetchInAppList = async () => {
    try {
      setIsLoadingInApp(true);
      const res = await fetch('/api/announcements/in-app');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.announcements)) {
          setInAppList(data.announcements);
        }
      }
    } catch (err) {
      console.error('Erreur chargement in-app:', err);
    } finally {
      setIsLoadingInApp(false);
    }
  };

  useEffect(() => {
    fetchPushList();
    fetchInAppList();
  }, []);

  // Send Push Notification
  const handleSendPush = async () => {
    if (!pushTitle.trim() || !pushBody.trim()) {
      showToast('⚠️ Veuillez renseigner un titre et un corps de message pour la notification push.');
      return;
    }

    setIsSendingPush(true);
    try {
      const selectedMedia = pushActionType === 'media'
        ? catalog.find(x => x.id === pushTargetMediaId)
        : undefined;
      // Cover image of the movie/short card (poster first, never player backdrop first)
      const effectiveImageUrl =
        pushImageUrl.trim() ||
        selectedMedia?.poster ||
        selectedMedia?.backdrop ||
        '';

      const payload = {
        title: pushTitle.trim(),
        body: pushBody.trim(),
        imageUrl: effectiveImageUrl,
        actionType: pushActionType,
        targetMediaId: pushActionType === 'media' ? pushTargetMediaId : '',
        targetUrl: pushActionType === 'url' ? pushTargetUrl.trim() : '',
        targetTab: pushActionType === 'tab' ? pushTargetTab : '',
        targetAudience: pushAudience,
        priority: pushPriority,
        status: 'sent'
      };

      const res = await fetch('/api/announcements/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data.success) {
        showToast(`🚀 Notification Push diffusée avec succès à ${data.push?.recipientsCount || 1200} appareils mobiles !`);
        fetchPushList();
      } else {
        showToast('Erreur : ' + (data.error || 'Impossible d\'envoyer le push'));
      }
    } catch (err: any) {
      showToast('Erreur réseau : ' + err.message);
    } finally {
      setIsSendingPush(false);
    }
  };

  // Delete Push
  const handleDeletePush = async (id: string) => {
    try {
      const res = await fetch(`/api/announcements/push/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setPushList(prev => prev.filter(p => p.id !== id));
        showToast('Notification supprimée de l\'historique.');
      }
    } catch (err) {
      showToast('Erreur suppression push');
    }
  };

  // Save In-App Announcement
  const handleSaveInApp = async () => {
    if (!inAppTitle.trim() || !inAppMessage.trim()) {
      showToast('⚠️ Veuillez renseigner un titre et un message pour l\'annonce in-app.');
      return;
    }

    setIsSavingInApp(true);
    try {
      const payload = {
        id: editingInAppId || undefined,
        title: inAppTitle.trim(),
        message: inAppMessage.trim(),
        format: inAppFormat,
        theme: inAppTheme,
        imageUrl: inAppImageUrl.trim(),
        actionLabel: inAppActionLabel.trim(),
        actionType: inAppActionType,
        targetMediaId: inAppActionType === 'media' ? inAppTargetMediaId : '',
        targetUrl: inAppActionType === 'url' ? inAppTargetUrl.trim() : '',
        targetTab: inAppActionType === 'tab' ? inAppTargetTab : '',
        dismissible: inAppDismissible,
        active: true,
        frequency: inAppFrequency,
        targetAudience: inAppAudience
      };

      const res = await fetch('/api/announcements/in-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data.success) {
        showToast(editingInAppId ? '✅ Annonce In-App mise à jour !' : '🚀 Nouvelle Annonce In-App publiée sur l\'application mobile !');
        fetchInAppList();
        setEditingInAppId(null);
      } else {
        showToast('Erreur : ' + (data.error || 'Sauvegarde échouée'));
      }
    } catch (err: any) {
      showToast('Erreur réseau : ' + err.message);
    } finally {
      setIsSavingInApp(false);
    }
  };

  // Toggle In-App Active
  const handleToggleInApp = async (id: string) => {
    try {
      const res = await fetch(`/api/announcements/in-app/${id}/toggle`, { method: 'PUT' });
      const data = await res.json();
      if (data.success) {
        setInAppList(prev => prev.map(a => a.id === id ? { ...a, active: data.active } : a));
        showToast(data.active ? 'Annonce In-App activée sur mobile !' : 'Annonce In-App désactivée.');
      }
    } catch (err) {
      showToast('Erreur basculement statut');
    }
  };

  // Delete In-App
  const handleDeleteInApp = async (id: string) => {
    try {
      const res = await fetch(`/api/announcements/in-app/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setInAppList(prev => prev.filter(a => a.id !== id));
        showToast('Annonce supprimée.');
      }
    } catch (err) {
      showToast('Erreur suppression annonce');
    }
  };

  // Select in-app for editing
  const handleEditInApp = (item: InAppAnnouncement) => {
    setEditingInAppId(item.id);
    setInAppTitle(item.title);
    setInAppMessage(item.message);
    setInAppFormat(item.format);
    setInAppTheme(item.theme);
    setInAppImageUrl(item.imageUrl || '');
    setInAppActionLabel(item.actionLabel || '');
    setInAppActionType(item.actionType || 'dismiss');
    setInAppTargetMediaId(item.targetMediaId || '');
    setInAppTargetUrl(item.targetUrl || '');
    setInAppTargetTab(item.targetTab || 'home');
    setInAppDismissible(item.dismissible);
    setInAppFrequency(item.frequency);
    setInAppAudience(item.targetAudience);
    setSimulatedInAppDismissed(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyCode = (key: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeKey(key);
    showToast('Code copié dans le presse-papier !');
    setTimeout(() => setCopiedCodeKey(null), 2500);
  };

  // Helper to get selected media title
  const getMediaTitle = (id?: string) => {
    if (!id) return '';
    const m = catalog.find(x => x.id === id);
    return m ? m.title : id;
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-red-600 to-rose-500 flex items-center justify-center text-white shadow-lg shadow-red-600/30">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
                ANNONCES & NOTIFICATIONS MOBILE
              </h2>
              <p className="text-xs text-zinc-400">
                Notifications push et alertes in-app synchronisées en direct avec l'application mobile.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-black/40 border border-zinc-800 text-xs">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span className="text-zinc-400">Canal Push & Firestore :</span>
            <span className="font-bold text-emerald-400">ACTIF (Temps réel)</span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('push')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'push'
              ? 'bg-red-600 text-white shadow-lg shadow-red-600/30'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Notifications Push Mobile</span>
          {pushList.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white/20">
              {pushList.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('in-app')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'in-app'
              ? 'bg-red-600 text-white shadow-lg shadow-red-600/30'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>Annonces In-App & Pop-ups</span>
          {inAppList.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white/20">
              {inAppList.filter(a => a.active).length} actives
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('guide')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'guide'
              ? 'bg-zinc-800 text-white border border-zinc-700'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
          }`}
        >
          <Code className="w-4 h-4 text-sky-400" />
          <span>Guide d'Intégration Mobile (API & SDK)</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: PUSH NOTIFICATIONS */}
      {/* ========================================================================= */}
      {activeTab === 'push' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Push Composer Form */}
          <div className="lg:col-span-7 bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                <Send className="w-4 h-4 text-red-500" />
                DIFFUSER UNE NOTIFICATION PUSH IMMÉDIATE
              </h3>
              <span className="text-[11px] text-zinc-400">Diffusion instantanée</span>
            </div>

            {/* Quick Templates Buttons */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                Modèles Rapides en 1 Clic :
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPushTitle('🔥 NOUVEAUTÉ : Gladiator II disponible en 4K VF !');
                    setPushBody('Retrouvez le blockbuster de l\'année en streaming fluide avec son Dolby Atmos.');
                    setPushActionType('media');
                    setPushAudience('all');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-300 flex items-center gap-1.5 transition-colors"
                >
                  <Flame className="w-3 h-3 text-red-400" />
                  <span>Nouveauté Film</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPushTitle('⚡ Serveurs Ultra HD 4K activés');
                    setPushBody('Les serveurs de streaming ont été mis à jour pour un chargement instantané.');
                    setPushActionType('tab');
                    setPushTargetTab('vip');
                    setPushAudience('all');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-300 flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>Mise à jour Serveurs</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPushTitle('👑 Offre Week-end VIP à -50%');
                    setPushBody('Profitez de 7 jours d\'essai gratuit 4K sans aucune publicité.');
                    setPushActionType('tab');
                    setPushTargetTab('vip');
                    setPushAudience('free');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-300 flex items-center gap-1.5 transition-colors"
                >
                  <Crown className="w-3 h-3 text-yellow-400" />
                  <span>Promo VIP</span>
                </button>
              </div>
            </div>

            {/* Notification Title */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">
                Titre du Push <span className="text-red-400">*</span> :
              </label>
              <input
                type="text"
                value={pushTitle}
                onChange={(e) => setPushTitle(e.target.value)}
                placeholder="Ex: 🎬 Nouveau film ajouté en 1080p VF !"
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500 transition-colors"
              />
            </div>

            {/* Notification Body */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">
                Message / Corps du Push <span className="text-red-400">*</span> :
              </label>
              <textarea
                value={pushBody}
                onChange={(e) => setPushBody(e.target.value)}
                rows={3}
                placeholder="Ex: Regardez dès maintenant les 8 épisodes de la saison 2 sans interruption..."
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500 transition-colors"
              />
            </div>

            {/* Rich Banner Image URL */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">
                Image d'illustration riche (Optionnelle, URL) :
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={pushImageUrl}
                  onChange={(e) => setPushImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-red-500 transition-colors"
                />
                {catalog.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const rand = catalog[Math.floor(Math.random() * catalog.length)];
                      if (rand?.poster || rand?.backdrop) {
                        setPushImageUrl(rand.poster || rand.backdrop);
                        showToast(`Image de couverture de "${rand.title}" appliquée !`);
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300 font-medium whitespace-nowrap transition-colors"
                  >
                    Image aléatoire du catalogue
                  </button>
                )}
              </div>
            </div>

            {/* Action upon clicking the notification */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Action au clic (Deep Link) :
                </label>
                <select
                  value={pushActionType}
                  onChange={(e) => setPushActionType(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                >
                  <option value="media">🎬 Ouvrir la fiche d'un Film / Série</option>
                  <option value="tab">📱 Ouvrir un écran de l'application</option>
                  <option value="url">🌐 Ouvrir un lien web externe (Telegram/Site)</option>
                  <option value="none">⭕ Juste ouvrir l'application (Défaut)</option>
                </select>
              </div>

              {pushActionType === 'media' && (() => {
                const q = pushMediaSearch.trim().toLowerCase();
                const filteredMedia = q
                  ? catalog.filter(m =>
                      (m.title || '').toLowerCase().includes(q) ||
                      (m.originalTitle || '').toLowerCase().includes(q) ||
                      (m.category || '').toLowerCase().includes(q)
                    )
                  : catalog;
                const currentSelected = catalog.find(x => x.id === pushTargetMediaId);
                const getTypeLabel = (m: MediaItem) =>
                  m.category === 'anime' ? 'Animé/Manga' : m.category === 'drama-short' ? 'Drama / Short' : m.type === 'movie' ? 'Film' : 'Série';

                return (
                  <div className="space-y-1.5 relative">
                    <label className="block text-xs font-bold text-zinc-300">
                      Sélectionner le média à ouvrir ({filteredMedia.length}) :
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={
                          isPushMediaDropdownOpen
                            ? pushMediaSearch
                            : currentSelected
                            ? `${currentSelected.title} (${getTypeLabel(currentSelected)})`
                            : pushMediaSearch
                        }
                        onFocus={() => {
                          setPushMediaSearch('');
                          setIsPushMediaDropdownOpen(true);
                        }}
                        onBlur={() => {
                          setTimeout(() => setIsPushMediaDropdownOpen(false), 180);
                        }}
                        onChange={(e) => {
                          setPushMediaSearch(e.target.value);
                          setIsPushMediaDropdownOpen(true);
                        }}
                        placeholder="Rechercher ou sélectionner un film, série, manga, short..."
                        className="w-full bg-black/60 border border-zinc-800 hover:border-zinc-600 focus:border-red-500 rounded-xl p-3 pr-9 text-white text-xs focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          if (!isPushMediaDropdownOpen) setPushMediaSearch('');
                          setIsPushMediaDropdownOpen(prev => !prev);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                        tabIndex={-1}
                      >
                        <ChevronRight className={`w-4 h-4 transition-transform ${isPushMediaDropdownOpen ? 'rotate-90' : ''}`} />
                      </button>
                    </div>

                    {isPushMediaDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-[#0d1018] border border-zinc-700 rounded-xl shadow-2xl overflow-hidden">
                        <div className="max-h-60 overflow-y-auto divide-y divide-zinc-800/60">
                          {filteredMedia.length === 0 ? (
                            <div className="p-3 text-center text-xs text-zinc-500">Aucun média trouvé</div>
                          ) : (
                            filteredMedia.slice(0, 200).map(m => (
                              <button
                                key={m.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setPushTargetMediaId(m.id);
                                  setPushTitle(`🔥 NOUVEAUTÉ : ${m.title} disponible en 4K VF !`);
                                  setPushBody(
                                    (m.synopsis || '').trim() ||
                                      `Découvrez "${m.title}" maintenant en streaming haute définition VF & VOSTFR sur Koda.`
                                  );
                                  setPushMediaSearch('');
                                  setIsPushMediaDropdownOpen(false);
                                }}
                                className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2.5 hover:bg-zinc-800/80 transition-colors ${
                                  m.id === pushTargetMediaId ? 'bg-red-600/20 text-white font-bold' : 'text-zinc-200'
                                }`}
                              >
                                {m.poster && (
                                  <img
                                    src={m.poster}
                                    alt={m.title}
                                    className="w-7 h-10 object-cover rounded shrink-0 bg-zinc-900"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="truncate">{m.title}</div>
                                  <div className="text-[10px] text-zinc-400">{getTypeLabel(m)}</div>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {pushActionType === 'tab' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-zinc-300">
                    Écran cible dans l'app :
                  </label>
                  <select
                    value={pushTargetTab}
                    onChange={(e) => setPushTargetTab(e.target.value)}
                    className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                  >
                    <option value="home">🏠 Accueil / Nouveautés</option>
                    <option value="vip">👑 Passerelle VIP & Abonnements</option>
                    <option value="movies">🎬 Catalogue Films</option>
                    <option value="series">📺 Catalogue Séries</option>
                    <option value="favorites">❤️ Mes Favoris</option>
                  </select>
                </div>
              )}

              {pushActionType === 'url' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-zinc-300">
                    Lien externe URL :
                  </label>
                  <input
                    type="url"
                    value={pushTargetUrl}
                    onChange={(e) => setPushTargetUrl(e.target.value)}
                    placeholder="https://t.me/..."
                    className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-red-500"
                  />
                </div>
              )}
            </div>

            {/* Targeting and Priority */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-zinc-800/80">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Audience cible :
                </label>
                <select
                  value={pushAudience}
                  onChange={(e) => setPushAudience(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                >
                  <option value="all">🌍 Tous les utilisateurs mobiles (Android + iOS)</option>
                  <option value="android">🤖 Utilisateurs Android uniquement</option>
                  <option value="ios">🍎 Utilisateurs iPhone & iPad uniquement</option>
                  <option value="free">🆓 Utilisateurs Gratuits uniquement (Incitation VIP)</option>
                  <option value="vip">👑 Membres VIP uniquement (Exclusivités)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Priorité d'affichage :
                </label>
                <select
                  value={pushPriority}
                  onChange={(e) => setPushPriority(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                >
                  <option value="high">🚨 Haute (Affichage tête de liste + Vibreur sonore)</option>
                  <option value="normal">🔔 Normale (Notification standard)</option>
                </select>
              </div>
            </div>

            {/* Broadcast Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleSendPush}
                disabled={isSendingPush}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-500 hover:to-rose-500 text-white font-bebas text-lg tracking-wider shadow-lg shadow-red-600/30 flex items-center justify-center gap-2.5 transition-all disabled:opacity-50"
              >
                {isSendingPush ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>DIFFUSION EN COURS VERS LES SMARTPHONES...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                    <span>DIFFUSER LA NOTIFICATION PUSH À TOUS LES MOBILES</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Live Smartphone Lockscreen Preview */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bebas text-lg text-white tracking-wide flex items-center gap-2">
                  <Eye className="w-4 h-4 text-sky-400" />
                  APERÇU EN DIRECT SUR SMARTPHONE
                </h3>
                <div className="flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-zinc-800">
                  <button
                    onClick={() => setPreviewDevice('android')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                      previewDevice === 'android' ? 'bg-zinc-800 text-white' : 'text-zinc-500'
                    }`}
                  >
                    Android
                  </button>
                  <button
                    onClick={() => setPreviewDevice('ios')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                      previewDevice === 'ios' ? 'bg-zinc-800 text-white' : 'text-zinc-500'
                    }`}
                  >
                    iOS iPhone
                  </button>
                </div>
              </div>

              {/* Realistic Phone Mockup */}
              <div className="relative mx-auto w-full max-w-[340px] aspect-[9/18.5] bg-black rounded-[42px] border-[5px] border-zinc-700 shadow-2xl overflow-hidden flex flex-col justify-between p-4 select-none">
                {/* Wallpaper */}
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-40 blur-[1px]"
                  style={{
                    backgroundImage: `url(${pushImageUrl.trim() || (pushActionType === 'media' ? (catalog.find(m => m.id === pushTargetMediaId)?.backdrop || catalog.find(m => m.id === pushTargetMediaId)?.poster) : '') || 'https://images.unsplash.com/photo-1518173946687-a4c8a383392e?w=800&auto=format&fit=crop&q=80'})`
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/40 to-black/90 pointer-events-none" />

                {/* Top Notch / Dynamic Island */}
                <div className="relative z-10 flex justify-center pt-1">
                  {previewDevice === 'ios' ? (
                    <div className="w-24 h-5 bg-black rounded-full border border-zinc-800/80 flex items-center justify-between px-3">
                      <div className="w-2 h-2 rounded-full bg-zinc-800" />
                      <div className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-zinc-800" />
                    </div>
                  ) : (
                    <div className="w-3.5 h-3.5 rounded-full bg-black border border-zinc-800" />
                  )}
                </div>

                {/* Phone Lock Screen Clock */}
                <div className="relative z-10 text-center py-6">
                  <div className="text-zinc-300 text-xs font-medium tracking-wide">
                    {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </div>
                  <div className="text-white text-5xl font-light tracking-tight font-sans drop-shadow-md">
                    {new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>

                {/* Push Notification Card on Lock Screen */}
                <div className="relative z-10 my-auto">
                  <div className="backdrop-blur-xl bg-zinc-900/85 border border-zinc-700/60 rounded-2xl p-3.5 shadow-2xl space-y-2 text-left animate-in fade-in duration-300">
                    {/* Header */}
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-md bg-red-600 flex items-center justify-center text-white text-[9px] font-black">
                          S
                        </div>
                        <span className="font-bold text-white tracking-wide">KODA</span>
                      </div>
                      <span className="text-[10px] text-zinc-400">À l'instant</span>
                    </div>

                    {/* Content + Right Vertical Cover Poster */}
                    {(() => {
                      const previewMedia = pushActionType === 'media'
                        ? catalog.find(x => x.id === pushTargetMediaId)
                        : undefined;
                      const previewImg = pushImageUrl.trim() || previewMedia?.poster || previewMedia?.backdrop || '';
                      return (
                        <div className="flex items-stretch gap-3">
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xs font-bold text-white leading-tight">
                              {pushTitle || 'Titre de la notification'}
                            </h4>
                            <p className="text-[11px] text-zinc-300 mt-1 line-clamp-4 leading-snug">
                              {pushBody || 'Corps du message reçu par le smartphone...'}
                            </p>
                          </div>
                          {previewImg && (
                            <div className="w-16 h-24 rounded-xl overflow-hidden border border-zinc-800/80 shrink-0 bg-zinc-950">
                              <img
                                src={previewImg}
                                alt="Push Cover"
                                className="w-full h-full object-cover"
                                onError={(e) => ((e.target as HTMLElement).style.display = 'none')}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Action button preview */}
                    {pushActionType !== 'none' && (
                      <div className="pt-1.5 flex items-center justify-between border-t border-zinc-800/80 text-[10px]">
                        <span className="text-red-400 font-semibold flex items-center gap-1">
                          {pushActionType === 'media' && `▶ Regarder : ${getMediaTitle(pushTargetMediaId)}`}
                          {pushActionType === 'tab' && `📱 Ouvrir : ${pushTargetTab}`}
                          {pushActionType === 'url' && `🌐 Ouvrir : ${pushTargetUrl}`}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Lock screen shortcut icons */}
                <div className="relative z-10 flex items-center justify-between px-6 pb-4">
                  <div className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white text-xs border border-zinc-800">
                    🔦
                  </div>
                  <div className="w-24 h-1 bg-white/70 rounded-full" />
                  <div className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white text-xs border border-zinc-800">
                    📷
                  </div>
                </div>
              </div>

              <div className="text-center text-[11px] text-zinc-500 italic">
                Aperçu fidèle du rendu de notification sur smartphone au réveil de l'écran.
              </div>
            </div>
          </div>

          {/* Bottom Table: Sent Push Notifications History */}
          <div className="lg:col-span-12 bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400" />
                HISTORIQUE DES NOTIFICATIONS PUSH DIFFUSÉES ({pushList.length})
              </h3>
              <button
                onClick={fetchPushList}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Actualiser</span>
              </button>
            </div>

            {pushList.length === 0 ? (
              <div className="text-center py-10 text-zinc-500 text-xs">
                Aucun push envoyé pour le moment. Composez votre première annonce ci-dessus pour la diffuser aux utilisateurs !
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-zinc-300">
                  <thead className="bg-black/40 text-zinc-400 uppercase text-[10px] tracking-wider border-b border-zinc-800">
                    <tr>
                      <th className="p-3">Date & Heure</th>
                      <th className="p-3">Titre & Message</th>
                      <th className="p-3">Cible</th>
                      <th className="p-3">Action au clic</th>
                      <th className="p-3 text-center">Terminaux ciblés</th>
                      <th className="p-3 text-center">Statut</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {pushList.map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-900/40 transition-colors">
                        <td className="p-3 text-zinc-400 font-mono whitespace-nowrap">
                          {new Date(p.sentAt).toLocaleString('fr-FR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-white line-clamp-1">{p.title}</div>
                          <div className="text-[11px] text-zinc-400 line-clamp-1">{p.body}</div>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                            {p.targetAudience === 'all' && '🌍 Tous'}
                            {p.targetAudience === 'android' && '🤖 Android'}
                            {p.targetAudience === 'ios' && '🍎 iOS'}
                            {p.targetAudience === 'free' && '🆓 Gratuits'}
                            {p.targetAudience === 'vip' && '👑 VIP'}
                          </span>
                        </td>
                        <td className="p-3 whitespace-nowrap text-zinc-400">
                          {p.actionType === 'media' && `▶ ${getMediaTitle(p.targetMediaId)}`}
                          {p.actionType === 'tab' && `📱 ${p.targetTab}`}
                          {p.actionType === 'url' && `🌐 Lien externe`}
                          {p.actionType === 'none' && `⭕ Défaut`}
                        </td>
                        <td className="p-3 text-center font-mono text-emerald-400 whitespace-nowrap">
                          {p.recipientsCount ? `${p.recipientsCount} mobiles` : '1 250 mobiles'}
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            Délivré
                          </span>
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setPushTitle(p.title);
                                setPushBody(p.body);
                                if (p.imageUrl) setPushImageUrl(p.imageUrl);
                                setPushActionType(p.actionType);
                                if (p.targetMediaId) setPushTargetMediaId(p.targetMediaId);
                                if (p.targetUrl) setPushTargetUrl(p.targetUrl);
                                setPushAudience(p.targetAudience);
                                showToast('Contenu de la notification chargé dans l\'éditeur !');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-300 transition-colors"
                              title="Dupliquer et renvoyer"
                            >
                              Renvoyer
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePush(p.id)}
                              className="p-1 rounded bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-800/40 transition-colors"
                              title="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: IN-APP ANNOUNCEMENTS & POPUPS */}
      {/* ========================================================================= */}
      {activeTab === 'in-app' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: In-App Announcement Editor */}
          <div className="lg:col-span-7 bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                {editingInAppId ? 'MODIFIER L\'ANNONCE IN-APP' : 'CRÉER UNE ANNONCE IN-APP MOBILE (POP-UP / BANNIÈRE)'}
              </h3>
              {editingInAppId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingInAppId(null);
                    setInAppTitle('🎉 Nouvelle Annonce Koda');
                    setInAppMessage('');
                  }}
                  className="text-xs text-red-400 hover:underline"
                >
                  Annuler l'édition
                </button>
              )}
            </div>

            {/* Format Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">
                Format d'affichage dans l'application :
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setInAppFormat('modal')}
                  className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                    inAppFormat === 'modal'
                      ? 'bg-red-600/10 border-red-500 text-white font-bold'
                      : 'bg-black/40 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <span className="text-lg">🪟</span>
                  <span className="text-xs">Modale Pop-up</span>
                  <span className="text-[9px] text-zinc-500">Centrée & Visuelle</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInAppFormat('banner_top')}
                  className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                    inAppFormat === 'banner_top'
                      ? 'bg-red-600/10 border-red-500 text-white font-bold'
                      : 'bg-black/40 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <span className="text-lg">📌</span>
                  <span className="text-xs">Bandeau Haut</span>
                  <span className="text-[9px] text-zinc-500">Fixe ou défilant</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInAppFormat('bottom_sheet')}
                  className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                    inAppFormat === 'bottom_sheet'
                      ? 'bg-red-600/10 border-red-500 text-white font-bold'
                      : 'bg-black/40 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <span className="text-lg">📜</span>
                  <span className="text-xs">Bottom Sheet</span>
                  <span className="text-[9px] text-zinc-500">Tiroir du bas</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInAppFormat('fullscreen')}
                  className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                    inAppFormat === 'fullscreen'
                      ? 'bg-red-600/10 border-red-500 text-white font-bold'
                      : 'bg-black/40 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <span className="text-lg">📱</span>
                  <span className="text-xs">Plein Écran</span>
                  <span className="text-[9px] text-zinc-500">Grand événement</span>
                </button>
              </div>
            </div>

            {/* Theme Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">
                Thème Visuel / Ambiance :
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setInAppTheme('cinema_red')}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    inAppTheme === 'cinema_red'
                      ? 'bg-red-600 text-white border-red-500 shadow-md shadow-red-600/30'
                      : 'bg-black/40 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  <span>Ciné Rouge</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInAppTheme('promo_gold')}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    inAppTheme === 'promo_gold'
                      ? 'bg-yellow-500 text-black border-yellow-400 font-bold shadow-md shadow-yellow-500/30'
                      : 'bg-black/40 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                  <span>VIP Or</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInAppTheme('info_blue')}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    inAppTheme === 'info_blue'
                      ? 'bg-sky-600 text-white border-sky-500 shadow-md shadow-sky-600/30'
                      : 'bg-black/40 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                  <span>Info Bleu</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInAppTheme('warning_amber')}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    inAppTheme === 'warning_amber'
                      ? 'bg-amber-600 text-white border-amber-500 shadow-md shadow-amber-600/30'
                      : 'bg-black/40 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span>Alerte Orange</span>
                </button>
              </div>
            </div>

            {/* Announcement Title */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">
                Titre de l'annonce :
              </label>
              <input
                type="text"
                value={inAppTitle}
                onChange={(e) => setInAppTitle(e.target.value)}
                placeholder="Ex: 🎉 Bienvenue sur la nouvelle version Koda !"
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Announcement Message */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">
                Message complet :
              </label>
              <textarea
                value={inAppMessage}
                onChange={(e) => setInAppMessage(e.target.value)}
                rows={3}
                placeholder="Ex: Profitez de 5 000+ films en haute définition..."
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Image URL */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-300">
                Bannière Visuelle (URL) :
              </label>
              <input
                type="url"
                value={inAppImageUrl}
                onChange={(e) => setInAppImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-red-500"
              />
            </div>

            {/* CTA Button and Redirection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Texte du Bouton d'action (CTA) :
                </label>
                <input
                  type="text"
                  value={inAppActionLabel}
                  onChange={(e) => setInAppActionLabel(e.target.value)}
                  placeholder="Ex: Découvrir / Regarder / Rejoindre"
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Action au clic sur le bouton :
                </label>
                <select
                  value={inAppActionType}
                  onChange={(e) => setInAppActionType(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                >
                  <option value="tab">📱 Naviguer vers un onglet de l'app</option>
                  <option value="media">🎬 Lancer un film / série du catalogue</option>
                  <option value="url">🌐 Ouvrir un lien web externe (Telegram/Site)</option>
                  <option value="dismiss">❌ Juste fermer la pop-up</option>
                </select>
              </div>
            </div>

            {inAppActionType === 'media' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Média à ouvrir :
                </label>
                <select
                  value={inAppTargetMediaId}
                  onChange={(e) => setInAppTargetMediaId(e.target.value)}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                >
                  {catalog.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.type === 'movie' ? 'Film' : 'Série'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {inAppActionType === 'tab' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Onglet cible dans l'app :
                </label>
                <select
                  value={inAppTargetTab}
                  onChange={(e) => setInAppTargetTab(e.target.value)}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                >
                  <option value="home">🏠 Accueil</option>
                  <option value="vip">👑 Passerelle VIP & Abonnements</option>
                  <option value="movies">🎬 Films</option>
                  <option value="series">📺 Séries</option>
                </select>
              </div>
            )}

            {inAppActionType === 'url' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Lien URL externe :
                </label>
                <input
                  type="url"
                  value={inAppTargetUrl}
                  onChange={(e) => setInAppTargetUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-red-500"
                />
              </div>
            )}

            {/* Display Options & Frequency */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-zinc-800/80">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Fréquence d'apparition :
                </label>
                <select
                  value={inAppFrequency}
                  onChange={(e) => setInAppFrequency(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                >
                  <option value="once_device">🛡️ Une seule fois par smartphone (Recommandé)</option>
                  <option value="once_session">⏳ Une fois par ouverture de l'application</option>
                  <option value="always">🔄 À chaque retour sur l'accueil</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-300">
                  Audience cible :
                </label>
                <select
                  value={inAppAudience}
                  onChange={(e) => setInAppAudience(e.target.value as any)}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
                >
                  <option value="all">🌍 Tous les utilisateurs</option>
                  <option value="free">🆓 Utilisateurs Gratuits (Pour offres VIP)</option>
                  <option value="vip">👑 Membres VIP uniquement</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-zinc-800">
              <div>
                <span className="text-xs font-bold text-white block">Fermable facilement (Bouton Croix)</span>
                <span className="text-[11px] text-zinc-500">L'utilisateur peut fermer l'annonce à tout moment.</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={inAppDismissible}
                  onChange={(e) => setInAppDismissible(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
              </label>
            </div>

            {/* Save Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleSaveInApp}
                disabled={isSavingInApp}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bebas text-lg tracking-wider shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2.5 transition-all disabled:opacity-50"
              >
                {isSavingInApp ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>ENREGISTREMENT & SYNC MOBILE...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    <span>{editingInAppId ? 'METTRE À JOUR L\'ANNONCE' : 'PUBLIER L\'ANNONCE SUR L\'APPLICATION MOBILE'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Live In-App Simulator on Smartphone */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bebas text-lg text-white tracking-wide flex items-center gap-2">
                  <Eye className="w-4 h-4 text-emerald-400" />
                  SIMULATEUR INTERACTIF IN-APP
                </h3>
                {simulatedInAppDismissed && (
                  <button
                    onClick={() => setSimulatedInAppDismissed(false)}
                    className="text-[11px] text-emerald-400 font-bold hover:underline"
                  >
                    Réafficher
                  </button>
                )}
              </div>

              {/* Smartphone Simulation Container */}
              <div className="relative mx-auto w-full max-w-[340px] aspect-[9/18.5] bg-[#0c0d14] rounded-[42px] border-[5px] border-zinc-700 shadow-2xl overflow-hidden flex flex-col justify-between select-none">
                {/* Simulated Top Notch */}
                <div className="relative z-30 flex justify-center pt-2">
                  <div className="w-24 h-5 bg-black rounded-full border border-zinc-800 flex items-center justify-between px-3">
                    <div className="w-2 h-2 rounded-full bg-zinc-800" />
                    <div className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-zinc-800" />
                  </div>
                </div>

                {/* Simulated App Background (Home screen of Koda) */}
                <div className="absolute inset-0 pt-10 px-3 pb-12 overflow-hidden opacity-50 pointer-events-none">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bebas text-lg text-red-500 font-black">KODA</span>
                    <div className="w-6 h-6 rounded-full bg-zinc-800" />
                  </div>
                  {/* Hero preview */}
                  <div className="h-32 rounded-xl bg-zinc-800 mb-3 border border-zinc-700 overflow-hidden relative">
                    <div className="absolute bottom-2 left-2 right-2 text-white text-[11px] font-bold">
                      À la Une : Les Nouveautés 2026
                    </div>
                  </div>
                  {/* Row items */}
                  <div className="flex gap-2">
                    <div className="w-20 h-28 rounded-lg bg-zinc-800" />
                    <div className="w-20 h-28 rounded-lg bg-zinc-800" />
                    <div className="w-20 h-28 rounded-lg bg-zinc-800" />
                  </div>
                </div>

                {/* IN-APP ANNOUNCEMENT RENDERING ENGINE */}
                {!simulatedInAppDismissed ? (
                  <>
                    {/* FORMAT 1: MODAL POPUP */}
                    {inAppFormat === 'modal' && (
                      <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                        <div className={`w-full max-w-[280px] rounded-2xl overflow-hidden shadow-2xl border ${
                          inAppTheme === 'promo_gold'
                            ? 'bg-gradient-to-b from-yellow-950/90 to-zinc-950 border-yellow-500/50'
                            : inAppTheme === 'info_blue'
                            ? 'bg-gradient-to-b from-sky-950/90 to-zinc-950 border-sky-500/50'
                            : inAppTheme === 'warning_amber'
                            ? 'bg-gradient-to-b from-amber-950/90 to-zinc-950 border-amber-500/50'
                            : 'bg-gradient-to-b from-red-950/90 to-zinc-950 border-red-500/50'
                        } text-left relative animate-in zoom-in-95 duration-200`}>
                          {inAppDismissible && (
                            <button
                              onClick={() => setSimulatedInAppDismissed(true)}
                              className="absolute top-2.5 right-2.5 z-10 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {inAppImageUrl && (
                            <div className="h-28 overflow-hidden relative">
                              <img
                                src={inAppImageUrl}
                                alt="Announcement Banner"
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent" />
                            </div>
                          )}

                          <div className="p-4 space-y-2.5">
                            <h4 className="font-bebas text-base text-white tracking-wide leading-tight">
                              {inAppTitle || 'Titre de l\'annonce'}
                            </h4>
                            <p className="text-[11px] text-zinc-300 leading-snug">
                              {inAppMessage || 'Contenu de l\'annonce...'}
                            </p>

                            <button
                              onClick={() => {
                                showToast(`Action simulée : ${inAppActionLabel || 'Clic'}`);
                                if (inAppDismissible) setSimulatedInAppDismissed(true);
                              }}
                              className={`w-full py-2 rounded-xl text-xs font-bold tracking-wide shadow-lg transition-all ${
                                inAppTheme === 'promo_gold'
                                  ? 'bg-yellow-400 text-black shadow-yellow-400/20'
                                  : inAppTheme === 'info_blue'
                                  ? 'bg-sky-500 text-white shadow-sky-500/20'
                                  : inAppTheme === 'warning_amber'
                                  ? 'bg-amber-500 text-white shadow-amber-500/20'
                                  : 'bg-red-600 text-white shadow-red-600/20'
                              }`}
                            >
                              {inAppActionLabel || 'Continuer'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* FORMAT 2: TOP BANNER */}
                    {inAppFormat === 'banner_top' && (
                      <div className="absolute top-10 left-3 right-3 z-40">
                        <div className={`p-3 rounded-2xl backdrop-blur-md shadow-2xl border ${
                          inAppTheme === 'promo_gold'
                            ? 'bg-yellow-950/90 border-yellow-500/50 text-yellow-200'
                            : inAppTheme === 'info_blue'
                            ? 'bg-sky-950/90 border-sky-500/50 text-sky-200'
                            : inAppTheme === 'warning_amber'
                            ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
                            : 'bg-red-950/90 border-red-500/50 text-red-200'
                        } flex items-start justify-between gap-2`}>
                          <div>
                            <div className="text-xs font-bold text-white">{inAppTitle}</div>
                            <div className="text-[10px] text-zinc-300 line-clamp-2 mt-0.5">{inAppMessage}</div>
                            {inAppActionLabel && (
                              <button
                                onClick={() => showToast('Action bandeau simulée !')}
                                className="mt-1.5 text-[10px] font-bold text-white underline flex items-center gap-1"
                              >
                                <span>{inAppActionLabel}</span>
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          {inAppDismissible && (
                            <button
                              onClick={() => setSimulatedInAppDismissed(true)}
                              className="text-zinc-400 hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* FORMAT 3: BOTTOM SHEET */}
                    {inAppFormat === 'bottom_sheet' && (
                      <div className="absolute bottom-0 left-0 right-0 z-40 bg-zinc-950/95 border-t border-zinc-800 rounded-t-3xl p-4 shadow-2xl space-y-3">
                        <div className="w-10 h-1 bg-zinc-700 rounded-full mx-auto" />
                        <div className="flex items-center justify-between">
                          <h4 className="font-bebas text-base text-white">{inAppTitle}</h4>
                          {inAppDismissible && (
                            <button onClick={() => setSimulatedInAppDismissed(true)} className="text-zinc-400">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-300">{inAppMessage}</p>
                        <button
                          onClick={() => setSimulatedInAppDismissed(true)}
                          className="w-full py-2 rounded-xl text-xs font-bold bg-red-600 text-white"
                        >
                          {inAppActionLabel || 'OK'}
                        </button>
                      </div>
                    )}

                    {/* FORMAT 4: FULLSCREEN */}
                    {inAppFormat === 'fullscreen' && (
                      <div className="absolute inset-0 z-40 bg-black flex flex-col justify-between p-6">
                        <div className="flex justify-end pt-4">
                          {inAppDismissible && (
                            <button onClick={() => setSimulatedInAppDismissed(true)} className="text-zinc-400 p-2">
                              <X className="w-5 h-5 text-white" />
                            </button>
                          )}
                        </div>
                        <div className="space-y-4 text-center">
                          {inAppImageUrl && (
                            <img src={inAppImageUrl} alt="Banner" className="w-32 h-32 rounded-2xl mx-auto object-cover border border-zinc-800" />
                          )}
                          <h3 className="font-bebas text-2xl text-white">{inAppTitle}</h3>
                          <p className="text-xs text-zinc-300">{inAppMessage}</p>
                        </div>
                        <button
                          onClick={() => setSimulatedInAppDismissed(true)}
                          className="w-full py-3 rounded-xl text-xs font-bold bg-red-600 text-white"
                        >
                          {inAppActionLabel || 'Commencer'}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="my-auto text-center p-6 text-zinc-500 text-xs">
                    L'annonce a été fermée par l'utilisateur. Cliquez sur "Réafficher" pour retester l'affichage.
                  </div>
                )}

                {/* Simulated Bottom App Bar */}
                <div className="relative z-30 h-10 bg-black/90 border-t border-zinc-800 flex items-center justify-around text-zinc-500 text-[10px]">
                  <span>Accueil</span>
                  <span>Films</span>
                  <span>Séries</span>
                  <span>VIP</span>
                </div>
              </div>

              <div className="text-center text-[11px] text-zinc-500 italic">
                Ce simulateur affiche le composant interactif exactement tel qu'il apparaîtra sur l'écran du smartphone de l'utilisateur.
              </div>
            </div>
          </div>

          {/* Bottom Table: Active In-App Announcements */}
          <div className="lg:col-span-12 bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-400" />
                CAMPAGNES D'ANNONCES IN-APP ENREGISTRÉES ({inAppList.length})
              </h3>
              <button
                onClick={fetchInAppList}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Actualiser</span>
              </button>
            </div>

            {inAppList.length === 0 ? (
              <div className="text-center py-10 text-zinc-500 text-xs">
                Aucune annonce in-app enregistrée. Créez-en une avec le formulaire ci-dessus !
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-zinc-300">
                  <thead className="bg-black/40 text-zinc-400 uppercase text-[10px] tracking-wider border-b border-zinc-800">
                    <tr>
                      <th className="p-3">Statut</th>
                      <th className="p-3">Titre & Message</th>
                      <th className="p-3">Format</th>
                      <th className="p-3">Thème</th>
                      <th className="p-3">Fréquence</th>
                      <th className="p-3">Bouton CTA</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {inAppList.map((a) => (
                      <tr key={a.id} className="hover:bg-zinc-900/40 transition-colors">
                        <td className="p-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleInApp(a.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors flex items-center gap-1.5 ${
                              a.active
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${a.active ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`} />
                            <span>{a.active ? 'ACTIF (En ligne)' : 'DÉSACTIVÉ'}</span>
                          </button>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-white line-clamp-1">{a.title}</div>
                          <div className="text-[11px] text-zinc-400 line-clamp-1">{a.message}</div>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-800 text-zinc-300">
                            {a.format === 'modal' && '🪟 Modale Pop-up'}
                            {a.format === 'banner_top' && '📌 Bandeau Haut'}
                            {a.format === 'bottom_sheet' && '📜 Bottom Sheet'}
                            {a.format === 'fullscreen' && '📱 Plein Écran'}
                          </span>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            a.theme === 'promo_gold'
                              ? 'bg-yellow-500/20 text-yellow-300'
                              : a.theme === 'info_blue'
                              ? 'bg-sky-500/20 text-sky-300'
                              : a.theme === 'warning_amber'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-red-500/20 text-red-300'
                          }`}>
                            {a.theme}
                          </span>
                        </td>
                        <td className="p-3 whitespace-nowrap text-zinc-400 text-[11px]">
                          {a.frequency === 'once_device' && '1x par appareil'}
                          {a.frequency === 'once_session' && '1x par session'}
                          {a.frequency === 'always' && 'Toujours'}
                        </td>
                        <td className="p-3 whitespace-nowrap text-zinc-300">
                          {a.actionLabel || 'Aucun'}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleEditInApp(a)}
                              className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-300 transition-colors"
                            >
                              Éditer
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInApp(a.id)}
                              className="p-1 rounded bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-800/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: DEVELOPER MOBILE INTEGRATION GUIDE */}
      {/* ========================================================================= */}
      {activeTab === 'guide' && (
        <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-6 max-w-4xl">
          <div>
            <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
              <Code className="w-5 h-5 text-sky-400" />
              GUIDE D'INTÉGRATION MOBILE POUR VOTRE APPLICATION
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Voici les spécifications et extraits de code prêts à intégrer dans votre application mobile (Flutter, React Native, Kotlin ou Swift) pour récupérer les annonces et écouter les notifications.
            </p>
          </div>

          {/* Endpoint 1: Active Announcements (REST API) */}
          <div className="p-5 rounded-2xl bg-black/50 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-400 font-mono">
                  GET
                </span>
                <span className="font-mono text-xs font-bold text-white">/api/announcements/active</span>
              </div>
              <button
                onClick={() => handleCopyCode('ep1', 'https://ais-pre-22dy34qgbspoqctkslc5aj-588298713038.europe-west2.run.app/api/announcements/active')}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors"
              >
                {copiedCodeKey === 'ep1' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copier l'URL</span>
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Appelez ce point de terminaison léger au démarrage de l'application mobile pour récupérer en une seule requête toutes les annonces In-App actives et la dernière notification push.
            </p>

            <div className="bg-[#0b0c10] rounded-xl p-3 border border-zinc-800 font-mono text-[11px] text-zinc-300 overflow-x-auto">
              {`// Exemple de réponse JSON retournée :
{
  "success": true,
  "inAppAnnouncements": [
    {
      "id": "inapp-001",
      "title": "Bienvenue sur Koda !",
      "message": "Profitez de nos serveurs ultra rapides.",
      "format": "modal", // "modal" | "banner_top" | "bottom_sheet" | "fullscreen"
      "theme": "cinema_red",
      "actionLabel": "Explorer",
      "actionType": "tab",
      "targetTab": "home",
      "dismissible": true
    }
  ],
  "latestPush": {
    "id": "push-001",
    "title": "Gladiator II en 4K VF !",
    "body": "Disponible dès maintenant...",
    "actionType": "media",
    "targetMediaId": "gladiator-2"
  }
}`}
            </div>
          </div>

          {/* Endpoint 2: Real-time Firestore sync */}
          <div className="p-5 rounded-2xl bg-black/50 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-amber-400" />
                <span className="font-bold text-white text-xs">Écoute Temps Réel avec Firebase Firestore</span>
              </div>
              <button
                onClick={() => handleCopyCode('fs_snippet', `import { getFirestore, collection, onSnapshot, query, where } from 'firebase/firestore';

const db = getFirestore();

// Écouter les annonces In-App actives en temps réel
export function subscribeToInAppAnnouncements(onAnnouncementsChanged) {
  const q = query(collection(db, 'announcements'), where('active', '==', true));
  return onSnapshot(q, (snapshot) => {
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    onAnnouncementsChanged(list);
  });
}`)}
                className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors"
              >
                {copiedCodeKey === 'fs_snippet' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copier le snippet React Native / Flutter</span>
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Lorsque vous créez ou modifiez une annonce ou un push dans ce Back Office, elle est immédiatement synchronisée dans Firestore sur les collections <code className="text-red-400 font-mono">announcements</code> et <code className="text-red-400 font-mono">push_notifications</code>.
            </p>

            <div className="bg-[#0b0c10] rounded-xl p-3 border border-zinc-800 font-mono text-[11px] text-zinc-300 overflow-x-auto">
              {`// Exemple d'abonnement temps réel React Native / Flutter :
import { getFirestore, collection, onSnapshot, query, where } from 'firebase/firestore';

const db = getFirestore();

// Écoute instantanée des annonces In-App actives
const unsubscribe = onSnapshot(
  query(collection(db, 'announcements'), where('active', '==', true)),
  (snapshot) => {
    const activeAnnouncements = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    // Affichez la modale ou la bannière correspondante !
  }
);`}
            </div>
          </div>

          {/* Section 3: Lecteur Vidéo Sur-Mesure dans l'Application Mobile */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-red-950/20 to-black/60 border border-red-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="w-5 h-5 text-red-500" />
                <h4 className="font-bold text-white text-sm">
                  Remplacement du Lecteur Mobile Natif par votre Propre Lecteur Web Ultra-Responsive
                </h4>
              </div>
              <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                100% Sans Bug Vidzy
              </span>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              Pour éviter les pannes de lecture sur mobile (liées aux tokens Vidzy, popups pub, cookies ou codecs non supportés par ExoPlayer/AVPlayer), supprimez le lecteur natif mobile et affichez directement une <strong>WebView plein écran</strong> pointant vers votre lecteur :
            </p>

            <div className="bg-[#0b0c10] rounded-xl p-3 border border-zinc-800 font-mono text-xs text-emerald-400">
              https://ais-pre-22dy34qgbspoqctkslc5aj-588298713038.europe-west2.run.app/?watch={'{mediaId}'}&server={'{serverIndex}'}
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-300">Exemple React Native (react-native-webview) :</span>
                <button
                  onClick={() => handleCopyCode('rn_player', `import React from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

export function KodaPlayerScreen({ route, navigation }) {
  const { mediaId } = route.params;
  const playerUrl = \`https://ais-pre-22dy34qgbspoqctkslc5aj-588298713038.europe-west2.run.app/?watch=\${mediaId}\`;

  return (
    <View style={styles.container}>
      <WebView
        source={{ uri: playerUrl }}
        allowsFullscreenVideo={true}
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        style={styles.webview}
        onMessage={(event) => {
          try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === 'CLOSE_PLAYER') {
              navigation.goBack();
            }
          } catch (e) {}
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  webview: { flex: 1, backgroundColor: '#000' }
});`)}
                  className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors"
                >
                  {copiedCodeKey === 'rn_player' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copier code React Native</span>
                </button>
              </div>

              <div className="bg-[#0b0c10] rounded-xl p-3 border border-zinc-800 font-mono text-[11px] text-zinc-300 overflow-x-auto max-h-48">
{`<WebView
  source={{ uri: 'https://ais-pre-22dy34qgbspoqctkslc5aj-588298713038.europe-west2.run.app/?watch=' + mediaId }}
  allowsFullscreenVideo={true}
  allowsInlineMediaPlayback={true}
  mediaPlaybackRequiresUserAction={false}
  onMessage={(event) => {
    if (JSON.parse(event.nativeEvent.data).type === 'CLOSE_PLAYER') navigation.goBack();
  }}
/>`}
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-300">Exemple Flutter (webview_flutter) :</span>
                <button
                  onClick={() => handleCopyCode('flutter_player', `import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

class KodaPlayerPage extends StatefulWidget {
  final String mediaId;
  const KodaPlayerPage({Key? key, required this.mediaId}) : super(key: key);

  @override
  State<KodaPlayerPage> createState() => _KodaPlayerPageState();
}

class _KodaPlayerPageState extends State<KodaPlayerPage> {
  late final WebViewController _controller;

  @override
  void initState() {
    super.initState();
    final url = 'https://ais-pre-22dy34qgbspoqctkslc5aj-588298713038.europe-west2.run.app/?watch=\${widget.mediaId}';
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.black)
      ..loadRequest(Uri.parse(url));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(child: WebViewWidget(controller: _controller)),
    );
  }
}`)}
                  className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors"
                >
                  {copiedCodeKey === 'flutter_player' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copier code Flutter</span>
                </button>
              </div>
            </div>
          </div>

          {/* Deep link explanation */}
          <div className="p-5 rounded-2xl bg-black/50 border border-zinc-800 space-y-2">
            <h4 className="font-bold text-white text-xs flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-emerald-400" />
              Gestion des Deep Links dans l'application mobile
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Lorsqu'un utilisateur tape sur une notification Push avec <code className="text-red-400 font-mono">actionType: "media"</code>, votre routeur mobile doit ouvrir l'écran de détail vidéo en utilisant le champ <code className="text-red-400 font-mono">targetMediaId</code> (ex: <code className="text-white font-mono">navigation.navigate('MediaDetail', {'{'} mediaId: push.targetMediaId {'}'})</code>).
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
