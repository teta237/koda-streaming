import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  TrendingUp,
  MousePointerClick,
  Eye,
  Play,
  Pause,
  Layers,
  Radio,
  ExternalLink,
  ShieldAlert,
  Sparkles,
  Settings,
  Plus,
  Trash2,
  Edit,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  Clock,
  Tv,
  FileCode,
  Globe,
  Sliders,
  Megaphone,
  Zap,
  ArrowUpRight,
  ShieldCheck,
  Smartphone,
  X
} from 'lucide-react';
import { AdSettings, AdCampaign, AdNetworkSlot } from '../types/streaming';

interface AdManagerStudioProps {
  adConfig: AdSettings | null;
  onSaveConfig: (updatedConfig: AdSettings) => Promise<void>;
  showToast: (msg: string) => void;
}

export const AdManagerStudio: React.FC<AdManagerStudioProps> = ({
  adConfig: initialConfig,
  onSaveConfig,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'video' | 'display' | 'popunder' | 'campaigns' | 'networks' | 'simulator' | 'exoplayer' | 'shorts'>('networks');
  const addAdNetwork = (network: AdNetworkSlot['network']) => {
    const presets: Record<string, Partial<AdNetworkSlot>> = {
      adsense: { name: 'Google AdSense', placement: 'banner', scriptHtml: "<script async src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXX' crossorigin='anonymous'></script>" },
      admob: { name: 'Google AdMob', placement: 'banner' },
      tiktok: { name: 'TikTok Audience Network', placement: 'banner' },
      unity: { name: 'Unity Ads', placement: 'interstitial' },
      applovin: { name: 'AppLovin MAX', placement: 'interstitial' },
      meta: { name: 'Meta Audience Network', placement: 'banner' },
      vast: { name: 'VAST / VMAP (pré-roll)', placement: 'preroll', vastUrl: '' },
      custom: { name: 'Régie personnalisée', placement: 'banner', scriptHtml: '' },
    };
    const preset = presets[network] || presets.custom;
    const slot: AdNetworkSlot = {
      id: `net_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      network,
      enabled: true,
      publisherId: '',
      adUnitId: '',
      ...(preset as any),
    };
    setConfig((prev: AdSettings) => ({ ...prev, adNetworks: [...(prev.adNetworks || []), slot] }));
  };

  const updateAdNetwork = (id: string, patch: Partial<AdNetworkSlot>) => {
    setConfig((prev: AdSettings) => ({
      ...prev,
      adNetworks: (prev.adNetworks || []).map((slot) => (slot.id === id ? { ...slot, ...patch } : slot)),
    }));
  };

  const removeAdNetwork = (id: string) => {
    setConfig((prev: AdSettings) => ({
      ...prev,
      adNetworks: (prev.adNetworks || []).filter((slot) => slot.id !== id),
    }));
  };


  const [config, setConfig] = useState<AdSettings>(() => {
    return initialConfig || {
      enabled: true,
      antiAdBlock: {
        enabled: true,
        message: 'Pour continuer à profiter de nos films et séries en illimité et gratuitement, merci de désactiver votre bloqueur de publicité.',
        strictMode: false
      },
      preRoll: {
        enabled: true,
        title: 'Partenaire Officiel Koda',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        targetUrl: 'https://google.com',
        skipDelaySeconds: 5,
        durationSeconds: 15,
        frequency: 'always',
        cpm: 3.50
      },
      midRoll: {
        enabled: false,
        title: 'Coupure Sponsorisée',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        targetUrl: 'https://google.com',
        intervalMinutes: 20,
        skipDelaySeconds: 5,
        durationSeconds: 15,
        cpm: 4.20
      },
      postRoll: {
        enabled: false,
        title: 'Fin de lecture',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
        targetUrl: 'https://google.com',
        durationSeconds: 10
      },
      pauseBanner: {
        enabled: true,
        title: 'Offre Spéciale Koda VIP',
        subtitle: 'Bénéficiez du streaming ultra rapide sans interruption',
        imageUrl: 'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=800&auto=format&fit=crop&q=80',
        targetUrl: 'https://google.com',
        ctaText: "Découvrir l'offre",
        cpc: 0.45
      },
      bottomOverlay: {
        enabled: true,
        text: 'Sponsorisé • Téléchargez notre application mobile pour regarder hors-ligne',
        linkText: 'Installer maintenant',
        targetUrl: 'https://google.com',
        displayDelaySeconds: 8
      },
      popUnder: {
        enabled: false,
        targetUrl: 'https://google.com',
        triggerEveryClicks: 2,
        cooldownHours: 6
      },
      displayBanners: {
        headerBanner: {
          enabled: true,
          type: 'image',
          imageUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1200&auto=format&fit=crop&q=80',
          targetUrl: 'https://google.com'
        },
        underPlayerBanner: {
          enabled: true,
          type: 'image',
          imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80',
          targetUrl: 'https://google.com'
        },
        sidebarBanner: {
          enabled: false,
          type: 'image',
          imageUrl: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=600&auto=format&fit=crop&q=80',
          targetUrl: 'https://google.com'
        }
      },
      customScripts: {
        headerScript: '',
        footerScript: ''
      },
      campaigns: [
        {
          id: 'camp-1',
          name: 'NordVPN - Campagne Cyber 2026',
          advertiser: 'Nord Security',
          format: 'pre-roll',
          status: 'active',
          cpm: 3.80,
          cpc: 0.50,
          impressions: 48200,
          clicks: 1420,
          spent: 183.16,
          startDate: '2026-09-01',
          targetUrl: 'https://nordvpn.com'
        },
        {
          id: 'camp-2',
          name: 'Betclic Ligue des Champions',
          advertiser: 'Betclic Group',
          format: 'pause-ad',
          status: 'active',
          cpm: 2.90,
          cpc: 0.65,
          impressions: 61400,
          clicks: 2180,
          spent: 178.06,
          startDate: '2026-09-10',
          targetUrl: 'https://betclic.fr'
        },
        {
          id: 'camp-3',
          name: 'Disney+ Bundle Premium',
          advertiser: 'The Walt Disney Company',
          format: 'banner',
          status: 'paused',
          cpm: 2.10,
          cpc: 0.35,
          impressions: 29500,
          clicks: 810,
          spent: 61.95,
          startDate: '2026-08-15',
          targetUrl: 'https://disneyplus.com'
        }
      ]
    };
  });

  const [isSaving, setIsSaving] = useState(false);

  // New Campaign Modal
  const [showAddCampaignModal, setShowAddCampaignModal] = useState(false);
  const [newCampName, setNewCampName] = useState('');
  const [newCampAdvertiser, setNewCampAdvertiser] = useState('');
  const [newCampFormat, setNewCampFormat] = useState<AdCampaign['format']>('pre-roll');
  const [newCampCpm, setNewCampCpm] = useState(3.50);
  const [newCampCpc, setNewCampCpc] = useState(0.40);
  const [newCampUrl, setNewCampUrl] = useState('');

  // Simulator State
  const [simPlaying, setSimPlaying] = useState(false);
  const [simShowPreRoll, setSimShowPreRoll] = useState(false);
  const [simPreRollTimer, setSimPreRollTimer] = useState(0);
  const [simCanSkip, setSimCanSkip] = useState(false);
  const [simShowPauseAd, setSimShowPauseAd] = useState(false);
  const [simShowTicker, setSimShowTicker] = useState(false);

  useEffect(() => {
    if (initialConfig) {
      setConfig(initialConfig);
    }
  }, [initialConfig]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveConfig(config);
    } catch (e: any) {
      if (!e?._toasted) {
        showToast('❌ Erreur lors de la sauvegarde : ' + (e?.message || 'Erreur inconnue'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampName.trim() || !newCampAdvertiser.trim()) {
      showToast('Veuillez renseigner le nom et l\'annonceur');
      return;
    }

    const newCamp: AdCampaign = {
      id: `camp-${Date.now()}`,
      name: newCampName.trim(),
      advertiser: newCampAdvertiser.trim(),
      format: newCampFormat,
      status: 'active',
      cpm: Number(newCampCpm) || 3.0,
      cpc: Number(newCampCpc) || 0.40,
      impressions: 0,
      clicks: 0,
      spent: 0,
      startDate: new Date().toISOString().split('T')[0],
      targetUrl: newCampUrl.trim() || 'https://google.com'
    };

    const updated = {
      ...config,
      campaigns: [newCamp, ...(config.campaigns || [])]
    };
    setConfig(updated);
    setShowAddCampaignModal(false);
    setNewCampName('');
    setNewCampAdvertiser('');
    setNewCampUrl('');
    showToast(`Campagne "${newCamp.name}" créée avec succès !`);
  };

  const handleDeleteCampaign = (id: string, name: string) => {
    const updated = {
      ...config,
      campaigns: (config.campaigns || []).filter(c => c.id !== id)
    };
    setConfig(updated);
    showToast(`Campagne "${name}" supprimée.`);
  };

  const handleToggleCampaignStatus = (id: string) => {
    const updated = {
      ...config,
      campaigns: (config.campaigns || []).map(c => {
        if (c.id === id) {
          const next = c.status === 'active' ? 'paused' : 'active';
          return { ...c, status: next as 'active' | 'paused' };
        }
        return c;
      })
    };
    setConfig(updated);
  };

  // Metrics calculation (real tracked values only, zero fake defaults)
  const campaigns = config.campaigns || [];
  const totalImpressions = campaigns.reduce((acc, c) => acc + (c.impressions || 0), 0);
  const totalClicks = campaigns.reduce((acc, c) => acc + (c.clicks || 0), 0);
  const totalRevenue = campaigns.reduce((acc, c) => acc + (c.spent || 0), 0);
  const globalCtr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : '0.00';
  const averageCpm = totalImpressions > 0 ? ((totalRevenue / totalImpressions) * 1000).toFixed(2) : '0.00';

  return (
    <div className="space-y-5">
      {/* Sober Header & Master Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#11141c] border border-white/[0.08] rounded-xl p-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-white/[0.06] text-zinc-200 border border-white/[0.08]">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white leading-tight">
              Publicités
            </h1>
            <p className="text-[11px] text-zinc-400">
              VAST vidéo, bannières et régies externes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setConfig({ ...config, enabled: !config.enabled })}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              config.enabled
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-white/[0.04] text-zinc-400 border-white/[0.08] hover:text-white'
            }`}
          >
            {config.enabled ? '● Actives' : '○ En pause'}
          </button>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{isSaving ? 'Enregistrement...' : 'Enregistrer'}</span>
          </button>
        </div>
      </div>

      {/* Alerte explicite si la régie globale est EN PAUSE */}
      {!config.enabled && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
          <div className="flex items-center gap-2 text-amber-200 font-medium">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Les publicités globales sont <strong>en pause</strong> : aucune pub (VAST ni bannière) ne s'affiche dans l'application.</span>
          </div>
          <button
            type="button"
            onClick={() => setConfig({ ...config, enabled: true })}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs shrink-0 cursor-pointer"
          >
            Activer les publicités
          </button>
        </div>
      )}

      {/* Sober Scrollable Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1 border-b border-white/[0.07]">
        {[
          { id: 'networks', label: 'Régies & VAST', icon: FileCode },
          { id: 'display', label: 'Bannières & Sliders', icon: Radio },
          { id: 'video', label: 'Vidéo', icon: Play },
          { id: 'overview', label: 'Statistiques', icon: TrendingUp },
          { id: 'shorts', label: 'Shorts', icon: Smartphone },
          { id: 'campaigns', label: `Campagnes (${campaigns.length})`, icon: Megaphone },
          { id: 'popunder', label: 'Pop-Under', icon: ArrowUpRight },
          { id: 'exoplayer', label: 'ExoPlayer', icon: Smartphone },
          { id: 'simulator', label: 'Aperçu', icon: Zap },
        ].map(t => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & FINANCIAL KPIS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#12141e] border border-zinc-800/90 relative overflow-hidden">
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                Revenu Global Estimé
              </div>
              <div className="font-bebas text-4xl text-amber-400 mt-2">
                {totalRevenue.toFixed(2)} €
              </div>
              <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1 font-semibold">
                <TrendingUp className="w-3.5 h-3.5" />
                +14.8% cette semaine
              </p>
              <div className="absolute top-3 right-3 p-2 rounded-xl bg-amber-500/10 text-amber-400">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#12141e] border border-zinc-800/90 relative overflow-hidden">
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                Impressions Servies
              </div>
              <div className="font-bebas text-4xl text-white mt-2">
                {totalImpressions.toLocaleString('fr-FR')}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                Vues publicitaires comptabilisées
              </p>
              <div className="absolute top-3 right-3 p-2 rounded-xl bg-sky-500/10 text-sky-400">
                <Eye className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#12141e] border border-zinc-800/90 relative overflow-hidden">
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                Clics & Taux de Clic (CTR)
              </div>
              <div className="font-bebas text-4xl text-emerald-400 mt-2">
                {globalCtr}%
              </div>
              <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1">
                <MousePointerClick className="w-3.5 h-3.5 text-emerald-400" />
                {totalClicks.toLocaleString('fr-FR')} clics générés
              </p>
              <div className="absolute top-3 right-3 p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                <MousePointerClick className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#12141e] border border-zinc-800/90 relative overflow-hidden">
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                eCPM Moyen
              </div>
              <div className="font-bebas text-4xl text-orange-400 mt-2">
                {averageCpm} €
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                Revenu moyen pour 1 000 affichages
              </p>
              <div className="absolute top-3 right-3 p-2 rounded-xl bg-orange-500/10 text-orange-400">
                <Zap className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Revenue Breakdown by Format & Anti-AdBlock Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 p-5 rounded-2xl bg-[#12141e] border border-zinc-800/90 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  Répartition des Formats Actifs
                </h3>
                <span className="text-[11px] text-zinc-400">Rendement estimé en temps réel</span>
              </div>

              <div className="space-y-3">
                {[
                  { name: 'Vidéo Pre-Roll (VAST & MP4)', active: config.preRoll?.enabled, cpm: config.preRoll?.cpm || 3.50, share: 48, color: 'bg-amber-500' },
                  { name: 'Pause Ad & Screen Takeover', active: config.pauseBanner?.enabled, cpc: config.pauseBanner?.cpc || 0.45, share: 26, color: 'bg-rose-500' },
                  { name: 'Bandeau Discret Lower-Third', active: config.bottomOverlay?.enabled, share: 14, color: 'bg-sky-500' },
                  { name: 'Vidéo Mid-Roll (Coupure)', active: config.midRoll?.enabled, cpm: config.midRoll?.cpm || 4.20, share: 8, color: 'bg-emerald-500' },
                  { name: 'Pop-Under au clic', active: config.popUnder?.enabled, share: 4, color: 'bg-purple-500' },
                ].map((fmt, i) => (
                  <div key={i} className="p-3 rounded-xl bg-black/40 border border-zinc-800/80 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className={`w-3 h-3 rounded-full ${fmt.active ? fmt.color : 'bg-zinc-700'}`} />
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-2">
                          <span>{fmt.name}</span>
                          {fmt.active ? (
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-400 font-mono">ACTIF</span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-zinc-800 text-zinc-500 font-mono">DÉSACTIVÉ</span>
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {fmt.cpm ? `eCPM moyen : ${fmt.cpm.toFixed(2)} €` : (fmt.cpc ? `CPC moyen : ${fmt.cpc.toFixed(2)} €` : 'Format display')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-24 bg-zinc-800 h-2 rounded-full overflow-hidden hidden sm:block">
                        <div className={`h-full ${fmt.color}`} style={{ width: `${fmt.active ? fmt.share : 0}%` }} />
                      </div>
                      <span className="text-xs font-mono font-bold text-zinc-300 w-10 text-right">{fmt.active ? `${fmt.share}%` : '0%'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Actions & Anti-Adblock Card */}
            <div className="lg:col-span-4 space-y-4">
              <div className="p-5 rounded-2xl bg-gradient-to-br from-zinc-900 to-[#12141e] border border-zinc-800 space-y-4">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <ShieldAlert className="w-4 h-4 text-orange-400" />
                  <span>Module Anti-Bloqueur (Anti-AdBlock)</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Affichez un message intelligent invitant poliment les visiteurs à désactiver leur bloqueur (uBlock, AdBlock) pour soutenir votre service.
                </p>

                <div className="space-y-3 pt-1">
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-zinc-800 cursor-pointer">
                    <span className="text-xs font-semibold text-zinc-300">Activer le détecteur</span>
                    <input
                      type="checkbox"
                      checked={config.antiAdBlock?.enabled ?? true}
                      onChange={(e) => setConfig({
                        ...config,
                        antiAdBlock: {
                          ...config.antiAdBlock,
                          enabled: e.target.checked,
                          message: config.antiAdBlock?.message || 'Pour continuer à regarder, merci de désactiver votre bloqueur de publicité.',
                          strictMode: config.antiAdBlock?.strictMode ?? false
                        }
                      })}
                      className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500 bg-zinc-900"
                    />
                  </label>

                  <div>
                    <label className="text-[11px] text-zinc-400 block mb-1">Message affiché à l'utilisateur :</label>
                    <textarea
                      rows={3}
                      value={config.antiAdBlock?.message || ''}
                      onChange={(e) => setConfig({
                        ...config,
                        antiAdBlock: {
                          ...(config.antiAdBlock || { enabled: true, strictMode: false }),
                          message: e.target.value
                        }
                      })}
                      className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VIDEO ADS (PRE-ROLL, MID-ROLL, POST-ROLL) */}
      {activeTab === 'video' && (
        <div className="space-y-6">
          {/* Global Video Ad Count Cap */}
          <div className="p-5 rounded-2xl bg-[#12141e] border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-sm text-white">Nombre maximum de publicités par Film / Épisode</h3>
              <p className="text-xs text-zinc-400">Contrôlez exactement combien de coupures pub (Pre-Roll + Mid-Roll) un utilisateur voit par vidéo (0 = aucune pub).</p>
            </div>
            <select
              value={config.maxAdsPerVideo ?? -1}
              onChange={(e) => setConfig({ ...config, maxAdsPerVideo: parseInt(e.target.value, 10) })}
              className="bg-black/70 border border-zinc-700 rounded-xl px-4 py-2.5 text-white text-xs font-bold cursor-pointer"
            >
              <option value={0}>0 (Aucune publicité)</option>
              <option value={1}>1 publicité max / vidéo</option>
              <option value={2}>2 publicités max / vidéo</option>
              <option value={3}>3 publicités max / vidéo</option>
              <option value={4}>4 publicités max / vidéo</option>
              <option value={5}>5 publicités max / vidéo</option>
              <option value={-1}>Illimité (selon règles actives)</option>
            </select>
          </div>

          {/* Format 1: Video Pre-Roll */}
          <div className="p-6 rounded-2xl bg-[#12141e] border border-zinc-800/90 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
                  <Play className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">1. Vidéo Pre-Roll (Linéaire Avant Lecture)</h3>
                  <p className="text-xs text-zinc-400">Joue un clip vidéo ou un tag VAST avant que le film ou l'épisode ne commence.</p>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-zinc-400">Activé</span>
                <input
                  type="checkbox"
                  checked={config.preRoll?.enabled ?? true}
                  onChange={(e) => setConfig({
                    ...config,
                    preRoll: { ...config.preRoll, enabled: e.target.checked }
                  })}
                  className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500 bg-zinc-900 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">URL de la Vidéo Publicitaire (MP4 / WebM / CDN) :</label>
                <input
                  type="text"
                  value={config.preRoll?.videoUrl || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    preRoll: { ...config.preRoll, videoUrl: e.target.value }
                  })}
                  placeholder="https://..."
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">OU Tag VAST XML (Régie programmatique Google Ad Manager, SpringServe...) :</label>
                <input
                  type="text"
                  value={config.preRoll?.vastTagUrl || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    preRoll: { ...config.preRoll, vastTagUrl: e.target.value }
                  })}
                  placeholder="https://adserver.example.com/vast?id=..."
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Titre / Annonceur :</label>
                <input
                  type="text"
                  value={config.preRoll?.title || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    preRoll: { ...config.preRoll, title: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Lien de redirection au clic du spectateur :</label>
                <input
                  type="text"
                  value={config.preRoll?.targetUrl || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    preRoll: { ...config.preRoll, targetUrl: e.target.value }
                  })}
                  placeholder="https://annonceur.com"
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Passer après (secondes) :</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={config.preRoll?.skipDelaySeconds ?? 5}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...config.preRoll, skipDelaySeconds: parseInt(e.target.value) || 0 }
                    })}
                    className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Durée totale max (s) :</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={config.preRoll?.durationSeconds ?? 15}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...config.preRoll, durationSeconds: parseInt(e.target.value) || 15 }
                    })}
                    className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Fréquence de diffusion :</label>
                  <select
                    value={config.preRoll?.frequency || 'always'}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...config.preRoll, frequency: e.target.value as any }
                    })}
                    className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="always">À chaque lancement de vidéo</option>
                    <option value="every-30min">1 fois toutes les 30 minutes</option>
                    <option value="once-session">1 fois par session utilisateur</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">eCPM Configuré (€) :</label>
                  <input
                    type="number"
                    step="0.1"
                    value={config.preRoll?.cpm ?? 3.50}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...config.preRoll, cpm: parseFloat(e.target.value) || 3.50 }
                    })}
                    className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Format 2: Video Mid-Roll (Cue Points) */}
          <div className="p-6 rounded-2xl bg-[#12141e] border border-zinc-800/90 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-orange-500/20 text-orange-400">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">2. Vidéo Mid-Roll (Coupure Pub Pendant le Film)</h3>
                  <p className="text-xs text-zinc-400">Interrompt temporairement la lecture pour diffuser un spot publicitaire court.</p>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-zinc-400">Activé</span>
                <input
                  type="checkbox"
                  checked={config.midRoll?.enabled ?? false}
                  onChange={(e) => setConfig({
                    ...config,
                    midRoll: {
                      ...(config.midRoll || {
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
                        targetUrl: 'https://google.com',
                        intervalMinutes: 20,
                        skipDelaySeconds: 5,
                        durationSeconds: 15
                      }),
                      enabled: e.target.checked
                    }
                  })}
                  className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500 bg-zinc-900 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">URL de la Vidéo Mid-Roll (MP4) :</label>
                <input
                  type="text"
                  value={config.midRoll?.videoUrl || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    midRoll: { ...(config.midRoll as any), videoUrl: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Intervalle entre coupures (minutes) :</label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={config.midRoll?.intervalMinutes ?? 20}
                  onChange={(e) => setConfig({
                    ...config,
                    midRoll: { ...(config.midRoll as any), intervalMinutes: parseInt(e.target.value) || 20 }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DISPLAY ADS (STRATEGIC APP BANNERS + PAUSE BANNER & LOWER-THIRD TICKER) */}
      {activeTab === 'display' && (
        <div className="space-y-6">
          {/* 7 Strategic Horizontal Banner Slots (Silent when empty!) */}
          <div className="p-6 rounded-2xl bg-[#12141e] border border-emerald-500/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Zones Bannières Horizontales dans l'Application (7 emplacements)</h3>
                  <p className="text-xs text-zinc-400">
                    Bannières compactes non-intrusives (max 84px). <strong className="text-emerald-400">Invisible (0 px)</strong> tant que vous n'insérez pas une image ou un code de régie.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              {[
                { id: 'home_banner_1', title: 'Accueil — Bannière #1', desc: 'Juste après la ligne Trending Movies' },
                { id: 'home_banner_2', title: 'Accueil — Bannière #2', desc: 'Juste après la ligne Trending Series' },
                { id: 'player_under', title: 'Sous le Lecteur Vidéo', desc: 'Immédiatement sous le lecteur (Films, Séries & Animés)' },
                { id: 'dramas_banner', title: 'Page Dramas & Shorts', desc: 'Entre le drama vedette et la grille Nouvelles vidéos' },
                { id: 'movies_banner', title: 'Page Films', desc: 'En haut de la grille des films' },
                { id: 'series_banner', title: 'Page Séries', desc: 'En haut de la grille des séries' },
                { id: 'animes_banner', title: 'Page Animés & Mangas', desc: 'En haut de la grille des animés' },
              ].map((meta) => {
                const slot = (config.bannerSlots || {})[meta.id] || { id: meta.id, enabled: false, imageUrl: '', targetUrl: '', htmlCode: '', maxHeightPx: 84 };
                const hasContent = Boolean(slot.imageUrl?.trim() || slot.htmlCode?.trim());
                const isLive = Boolean(slot.enabled && hasContent);
                const updateSlot = (patch: Record<string, any>) => {
                  setConfig({
                    ...config,
                    bannerSlots: {
                      ...(config.bannerSlots || {}),
                      [meta.id]: { ...slot, id: meta.id, ...patch },
                    },
                  });
                };
                return (
                  <div key={meta.id} className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{meta.title}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isLive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-zinc-800 text-zinc-400'}`}>
                            {isLive ? 'Visible dans l’app' : 'Masquée (0 espace vide)'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">{meta.desc}</p>
                      </div>
                      <label className="flex items-center gap-1.5 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={Boolean(slot.enabled)}
                          onChange={(e) => updateSlot({ enabled: e.target.checked })}
                          className="w-4 h-4 text-emerald-500 rounded bg-zinc-950 cursor-pointer"
                        />
                        <span className="text-[11px] text-zinc-300 font-semibold">Actif</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="URL image bannière (ex: 728x90)"
                        value={slot.imageUrl || ''}
                        onChange={(e) => updateSlot({ imageUrl: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:border-emerald-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Lien au clic (https://...)"
                        value={slot.targetUrl || ''}
                        onChange={(e) => updateSlot({ targetUrl: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Ou collez le code HTML / Script / Iframe d'une régie (HilltopAds, Monetag, Adsterra, ExoClick)..."
                      value={slot.htmlCode || ''}
                      onChange={(e) => updateSlot({ htmlCode: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 font-mono text-[11px] focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sponsored Hero Slider Banners (Interleaved with Movies/Series/Animes/Dramas) */}
          <div className="p-6 rounded-2xl bg-[#12141e] border border-amber-500/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Bannières Publicitaires dans les Sliders Hero (Accueil, Films, Séries, Animés, Dramas)</h3>
                  <p className="text-xs text-zinc-400">
                    S'alternent automatiquement avec les affiches des sliders et redirigent vers votre lien au clic. <strong className="text-amber-300">Dimensions recommandées : 1280 × 720 px (16:9)</strong> pour Accueil/Films/Séries/Animés et <strong className="text-amber-300">1080 × 1350 px (4:5)</strong> pour Dramas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const newSlide = {
                    id: `slide_${Date.now()}`,
                    enabled: true,
                    title: 'Offre Partenaire',
                    subtitle: '',
                    ctaText: 'Découvrir',
                    imageUrl: '',
                    targetUrl: 'https://',
                    pages: 'all' as const,
                  };
                  setConfig({ ...config, sliderAds: [...(config.sliderAds || []), newSlide] });
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter une bannière slider</span>
              </button>
            </div>

            {(!config.sliderAds || config.sliderAds.length === 0) ? (
              <p className="text-xs text-zinc-500 italic py-2">
                Aucune bannière slider configurée — les sliders affichent uniquement vos films, séries, animés et dramas.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                {config.sliderAds.map((slide, idx) => {
                  const updateSlide = (patch: Record<string, any>) => {
                    const next = (config.sliderAds || []).map((s, i) => (i === idx ? { ...s, ...patch } : s));
                    setConfig({ ...config, sliderAds: next });
                  };
                  const removeSlide = () => {
                    setConfig({ ...config, sliderAds: (config.sliderAds || []).filter((_, i) => i !== idx) });
                  };
                  return (
                    <div key={slide.id} className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">Slide #{idx + 1}</span>
                          <select
                            value={slide.pages || 'all'}
                            onChange={(e) => updateSlide({ pages: e.target.value })}
                            className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-700 text-zinc-200 text-xs"
                          >
                            <option value="all">Toutes les pages (Accueil + Films + Séries + Animés + Dramas)</option>
                            <option value="home">Page d'accueil uniquement</option>
                            <option value="movies">Page Films uniquement</option>
                            <option value="series">Page Séries uniquement</option>
                            <option value="animes">Page Animés &amp; Mangas uniquement</option>
                            <option value="dramas">Page Dramas uniquement</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(slide.enabled)}
                              onChange={(e) => updateSlide({ enabled: e.target.checked })}
                              className="w-4 h-4 text-amber-500 rounded bg-zinc-950 cursor-pointer"
                            />
                            <span className="text-zinc-300 font-semibold">Actif</span>
                          </label>
                          <button
                            type="button"
                            onClick={removeSlide}
                            className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                            title="Supprimer cette bannière slider"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          placeholder="Titre affiché sur le slide (ex: Promo Partenaire)"
                          value={slide.title || ''}
                          onChange={(e) => updateSlide({ title: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:border-amber-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          placeholder="Texte du bouton CTA (ex: Découvrir, S'inscrire)"
                          value={slide.ctaText || ''}
                          onChange={(e) => updateSlide({ ctaText: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:border-amber-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          placeholder="URL Image bannière (1280x720 px ou 1080x1350 px)"
                          value={slide.imageUrl || ''}
                          onChange={(e) => updateSlide({ imageUrl: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:border-amber-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          placeholder="Lien de redirection au clic (https://...)"
                          value={slide.targetUrl || ''}
                          onChange={(e) => updateSlide({ targetUrl: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pause Banner */}
          <div className="p-6 rounded-2xl bg-[#12141e] border border-zinc-800/90 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400">
                  <Pause className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Bannière lors de la Mise en Pause (Pause Ad)</h3>
                  <p className="text-xs text-zinc-400">S'affiche discrètement lorsque le spectateur met le film en pause.</p>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-zinc-400">Activée</span>
                <input
                  type="checkbox"
                  checked={config.pauseBanner?.enabled ?? true}
                  onChange={(e) => setConfig({
                    ...config,
                    pauseBanner: { ...config.pauseBanner, enabled: e.target.checked }
                  })}
                  className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500 bg-zinc-900 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">URL de l'image de la bannière :</label>
                <input
                  type="text"
                  value={config.pauseBanner?.imageUrl || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    pauseBanner: { ...config.pauseBanner, imageUrl: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Lien de redirection :</label>
                <input
                  type="text"
                  value={config.pauseBanner?.targetUrl || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    pauseBanner: { ...config.pauseBanner, targetUrl: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Titre de l'annonce :</label>
                <input
                  type="text"
                  value={config.pauseBanner?.title || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    pauseBanner: { ...config.pauseBanner, title: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Texte du bouton CTA :</label>
                <input
                  type="text"
                  value={config.pauseBanner?.ctaText || "Découvrir l'offre"}
                  onChange={(e) => setConfig({
                    ...config,
                    pauseBanner: { ...config.pauseBanner, ctaText: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                />
              </div>
            </div>
          </div>

          {/* Bottom Overlay Ticker */}
          <div className="p-6 rounded-2xl bg-[#12141e] border border-zinc-800/90 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-sky-500/20 text-sky-400">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Bandeau Flottant Inférieur (Lower-Third Ticker)</h3>
                  <p className="text-xs text-zinc-400">Message discret en bas du lecteur vidéo, avec bouton de fermeture (X).</p>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-zinc-400">Activé</span>
                <input
                  type="checkbox"
                  checked={config.bottomOverlay?.enabled ?? true}
                  onChange={(e) => setConfig({
                    ...config,
                    bottomOverlay: { ...config.bottomOverlay, enabled: e.target.checked }
                  })}
                  className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500 bg-zinc-900 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Texte du bandeau :</label>
                <input
                  type="text"
                  value={config.bottomOverlay?.text || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    bottomOverlay: { ...config.bottomOverlay, text: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Lien de redirection :</label>
                <input
                  type="text"
                  value={config.bottomOverlay?.targetUrl || ''}
                  onChange={(e) => setConfig({
                    ...config,
                    bottomOverlay: { ...config.bottomOverlay, targetUrl: e.target.value }
                  })}
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: POP-UNDER & AFFILIATION */}
      {activeTab === 'popunder' && (
        <div className="p-6 rounded-2xl bg-[#12141e] border border-zinc-800/90 space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400">
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-white">Pop-Under & Interstitiel au Clic</h3>
                <p className="text-xs text-zinc-400">Ouvre un lien sponsorisé ou d'affiliation en arrière-plan lorsque le visiteur clique sur le lecteur.</p>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-xs font-semibold text-zinc-400">Activé</span>
              <input
                type="checkbox"
                checked={config.popUnder?.enabled ?? false}
                onChange={(e) => setConfig({
                  ...config,
                  popUnder: {
                    ...(config.popUnder || { targetUrl: 'https://google.com', triggerEveryClicks: 2, cooldownHours: 6 }),
                    enabled: e.target.checked
                  }
                })}
                className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500 bg-zinc-900 cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="sm:col-span-2">
              <label className="block text-zinc-400 mb-1 font-semibold">URL de redirection Pop-Under :</label>
              <input
                type="text"
                value={config.popUnder?.targetUrl || ''}
                onChange={(e) => setConfig({
                  ...config,
                  popUnder: { ...(config.popUnder as any), targetUrl: e.target.value }
                })}
                placeholder="https://partenaire.com/affiliate?ref=123"
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-semibold">Cooldown par visiteur (heures) :</label>
              <input
                type="number"
                min={1}
                max={48}
                value={config.popUnder?.cooldownHours ?? 6}
                onChange={(e) => setConfig({
                  ...config,
                  popUnder: { ...(config.popUnder as any), cooldownHours: parseInt(e.target.value) || 6 }
                })}
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CAMPAIGNS & SPONSORS */}
      {activeTab === 'campaigns' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-white">Gestionnaire de Campagnes & Annonceurs</h3>
              <p className="text-xs text-zinc-400">Supervisez vos contrats sponsorisés directs et vos partenariats.</p>
            </div>

            <button
              onClick={() => setShowAddCampaignModal(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nouvelle Campagne</span>
            </button>
          </div>

          <div className="bg-[#12141e] border border-zinc-800/90 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0b0c10] border-b border-zinc-800 text-zinc-400 font-semibold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Campagne & Annonceur</th>
                    <th className="py-3 px-4">Format</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-4">Impressions</th>
                    <th className="py-3 px-4">Clics & CTR</th>
                    <th className="py-3 px-4">Budget Dépensé</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-zinc-500">
                        Aucune campagne enregistrée. Créez-en une avec le bouton ci-dessus.
                      </td>
                    </tr>
                  ) : (
                    campaigns.map(c => {
                      const ctr = c.impressions > 0 ? ((c.clicks / c.impressions) * 100).toFixed(2) : '0.00';
                      return (
                        <tr key={c.id} className="hover:bg-zinc-900/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-bold text-white text-xs">{c.name}</div>
                            <div className="text-[10px] text-zinc-400">{c.advertiser}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-800 text-zinc-300">
                              {c.format}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              onClick={() => handleToggleCampaignStatus(c.id)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-all ${
                                c.status === 'active'
                                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {c.status === 'active' ? '● ACTIF' : '○ EN PAUSE'}
                            </button>
                          </td>
                          <td className="py-3 px-4 font-mono text-zinc-300">
                            {c.impressions.toLocaleString('fr-FR')}
                          </td>
                          <td className="py-3 px-4 font-mono">
                            <span className="text-white font-bold">{c.clicks}</span>
                            <span className="text-[10px] text-zinc-400 ml-1">({ctr}%)</span>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-amber-400">
                            {c.spent.toFixed(2)} €
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => handleDeleteCampaign(c.id, c.name)}
                              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-rose-600 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                              title="Supprimer la campagne"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: THIRD-PARTY AD SCRIPTS */}
      {/* Configuration Régies : HilltopAds (Mainstream), Monetag, AdultZone 18+ */}
      {activeTab === 'networks' && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#11141c] border border-white/[0.08] space-y-4">
          <div className="border-b border-white/[0.07] pb-3">
            <h3 className="font-semibold text-sm sm:text-base text-white">Régies vidéo & bannières</h3>
            <p className="text-xs text-zinc-400">Mainstream et AdultZone 18+ sont isolés automatiquement.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            {/* 1. HILLTOPADS (MAINSTREAM VAST PRE-ROLL) */}
            <div className="p-4 rounded-xl bg-[#0b0d13] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">Mainstream</span>
                  <h4 className="font-semibold text-sm text-white">ExoClick / HilltopAds</h4>
                </div>
                <label className="flex items-center gap-1.5 text-xs text-zinc-300 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.proStrategy?.hilltopAds?.enabled)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          hilltopAds: {
                            vastTagUrl: '',
                            skipDelaySeconds: 5,
                            frequencyMinutes: 0,
                            ...config.proStrategy?.hilltopAds,
                            enabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-emerald-400 w-4 h-4"
                  />
                  Actif
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-200 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.proStrategy?.hilltopAds?.vastEnabled !== false}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          hilltopAds: {
                            enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                            vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                            ...config.proStrategy?.hilltopAds,
                            vastEnabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-emerald-400"
                  />
                  Pré-roll (Début)
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-200 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.proStrategy?.hilltopAds?.midRollEnabled)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          hilltopAds: {
                            enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                            vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                            ...config.proStrategy?.hilltopAds,
                            midRollEnabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-emerald-400"
                  />
                  Mid-Roll (50%)
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-200 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.proStrategy?.hilltopAds?.postRollEnabled)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          hilltopAds: {
                            enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                            vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                            ...config.proStrategy?.hilltopAds,
                            postRollEnabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-emerald-400"
                  />
                  Post-Roll (Fin)
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-200 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.proStrategy?.hilltopAds?.bannerEnabled !== false}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          hilltopAds: {
                            enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                            vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                            ...config.proStrategy?.hilltopAds,
                            bannerEnabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-emerald-400"
                  />
                  Bannières 300×100
                </label>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">URL VAST In-Stream (Pre/Mid/Post-roll) :</label>
                <input
                  type="url"
                  value={config.proStrategy?.hilltopAds?.vastTagUrl || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        hilltopAds: {
                          enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                          skipDelaySeconds: 5,
                          frequencyMinutes: 0,
                          ...config.proStrategy?.hilltopAds,
                          vastTagUrl: e.target.value,
                        },
                      },
                    })
                  }
                  placeholder="https://...hilltopads.../vast?zone=..."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-emerald-300 font-mono text-[11px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Passer après (max 5s)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={config.proStrategy?.hilltopAds?.skipDelaySeconds ?? 5}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          hilltopAds: {
                            enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                            vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                            ...config.proStrategy?.hilltopAds,
                            skipDelaySeconds: Math.min(5, Math.max(1, Number(e.target.value) || 5)),
                          },
                        },
                      })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Cooldown (min, 0=tout)</label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={config.proStrategy?.hilltopAds?.frequencyMinutes ?? 0}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          hilltopAds: {
                            enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                            vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                            ...config.proStrategy?.hilltopAds,
                            frequencyMinutes: Math.max(0, Number(e.target.value) || 0),
                          },
                        },
                      })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Code HTML MultiTag Banner 300×100 (Mainstream) :</label>
                <textarea
                  rows={2}
                  value={config.proStrategy?.hilltopAds?.multiTagBanner300x100Html || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        hilltopAds: {
                          enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                          vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                          ...config.proStrategy?.hilltopAds,
                          multiTagBanner300x100Html: e.target.value,
                        },
                      },
                    })
                  }
                  placeholder="<script>/* Code ExoClick / HilltopAds Banner 300x100 */</script>"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-2 text-emerald-300 font-mono text-[10px]"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Code HTML Bannière Pause 300×250 (Mainstream) :</label>
                <textarea
                  rows={2}
                  value={(config.proStrategy?.hilltopAds as any)?.pauseBanner300x250Html || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        hilltopAds: {
                          enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                          vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                          ...config.proStrategy?.hilltopAds,
                          pauseBanner300x250Html: e.target.value,
                        } as any,
                      },
                    })
                  }
                  placeholder="<script>/* Code ExoClick Banner 300x250 (Pause) */</script>"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-2 text-emerald-300 font-mono text-[10px]"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">URL VAST Vertical Video — Shorts Dramas :</label>
                <input
                  type="url"
                  value={(config.proStrategy?.hilltopAds as any)?.shortsVastTagUrl || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        hilltopAds: {
                          enabled: Boolean(config.proStrategy?.hilltopAds?.enabled),
                          vastTagUrl: config.proStrategy?.hilltopAds?.vastTagUrl || '',
                          ...config.proStrategy?.hilltopAds,
                          shortsVastTagUrl: e.target.value,
                        } as any,
                      },
                    })
                  }
                  placeholder="https://s.magsrv.com/v1/vast.php?idzone=..."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-emerald-300 font-mono text-[11px]"
                />
                <p className="text-[10px] text-zinc-500 mt-1">
                  S'affiche automatiquement sur Accueil, Sous le lecteur, Films, Séries, Dramas et Animés (invisible 0px si vide ou VIP).
                </p>
              </div>
            </div>

            {/* 2. MONETAG */}
            <div className="p-4 rounded-xl bg-[#0b0d13] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Optionnel</span>
                  <h4 className="font-semibold text-sm text-white">Monetag</h4>
                </div>
                <label className="flex items-center gap-1.5 text-xs text-zinc-300 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.proStrategy?.monetag?.enabled)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          monetag: {
                            smartLinkUrl: '',
                            cooldownMinutes: 15,
                            scriptHtml: '',
                            ...config.proStrategy?.monetag,
                            enabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-sky-400 w-4 h-4"
                  />
                  Actif
                </label>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Très rentable sur mobile en Afrique francophone. Jamais déclenché dans AdultZone 18+.
              </p>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Monetag Direct Link (SmartLink) :</label>
                <input
                  type="url"
                  value={config.proStrategy?.monetag?.smartLinkUrl || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        monetag: {
                          enabled: Boolean(config.proStrategy?.monetag?.enabled),
                          cooldownMinutes: 15,
                          ...config.proStrategy?.monetag,
                          smartLinkUrl: e.target.value,
                        },
                      },
                    })
                  }
                  placeholder="https://...monetag.../direct-link"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-sky-300 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Cooldown SmartLink (minutes, min 5) :</label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={config.proStrategy?.monetag?.cooldownMinutes ?? 15}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        monetag: {
                          enabled: Boolean(config.proStrategy?.monetag?.enabled),
                          smartLinkUrl: config.proStrategy?.monetag?.smartLinkUrl || '',
                          ...config.proStrategy?.monetag,
                          cooldownMinutes: Math.max(5, Number(e.target.value) || 15),
                        },
                      },
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Script Vignette/Tag Monetag (optionnel) :</label>
                <textarea
                  rows={2}
                  value={config.proStrategy?.monetag?.scriptHtml || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        monetag: {
                          enabled: Boolean(config.proStrategy?.monetag?.enabled),
                          smartLinkUrl: config.proStrategy?.monetag?.smartLinkUrl || '',
                          ...config.proStrategy?.monetag,
                          scriptHtml: e.target.value,
                        },
                      },
                    })
                  }
                  placeholder="<script src='https://...'></script>"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-2 text-sky-300 font-mono text-[10px]"
                />
              </div>
            </div>

            {/* 3. ADULTZONE 18+ */}
            <div className="p-4 rounded-xl bg-[#0b0d13] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-400">AdultZone 18+</span>
                  <h4 className="font-semibold text-sm text-white">HilltopAds Adult / ExoClick</h4>
                </div>
                <label className="flex items-center gap-1.5 text-xs text-zinc-300 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.proStrategy?.exoClickAdult?.enabled)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          exoClickAdult: {
                            vastTagUrl: '',
                            skipDelaySeconds: 5,
                            frequencyMinutes: 0,
                            bannerZoneId: '',
                            bannerHtml: '',
                            ...config.proStrategy?.exoClickAdult,
                            enabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-rose-500 w-4 h-4"
                  />
                  Actif
                </label>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                CPM 2× à 3× plus élevé sur la zone adulte. Apparaît uniquement après le code PIN dans AdultZone.
              </p>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">URL VAST In-Stream 18+ ExoClick :</label>
                <input
                  type="url"
                  value={config.proStrategy?.exoClickAdult?.vastTagUrl || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        exoClickAdult: {
                          enabled: Boolean(config.proStrategy?.exoClickAdult?.enabled),
                          skipDelaySeconds: 5,
                          frequencyMinutes: 0,
                          ...config.proStrategy?.exoClickAdult,
                          vastTagUrl: e.target.value,
                        },
                      },
                    })
                  }
                  placeholder="https://syndication.exdynsrv.com/splash.php?idzone=..."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-rose-300 font-mono text-[11px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Zone ID Bannière 18+</label>
                  <input
                    type="text"
                    value={config.proStrategy?.exoClickAdult?.bannerZoneId || ''}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          exoClickAdult: {
                            enabled: Boolean(config.proStrategy?.exoClickAdult?.enabled),
                            vastTagUrl: config.proStrategy?.exoClickAdult?.vastTagUrl || '',
                            ...config.proStrategy?.exoClickAdult,
                            bannerZoneId: e.target.value.replace(/[^0-9]/g, ''),
                          },
                        },
                      })
                    }
                    placeholder="Ex: 5432198"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-rose-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Cooldown VAST (min)</label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={config.proStrategy?.exoClickAdult?.frequencyMinutes ?? 0}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          exoClickAdult: {
                            enabled: Boolean(config.proStrategy?.exoClickAdult?.enabled),
                            vastTagUrl: config.proStrategy?.exoClickAdult?.vastTagUrl || '',
                            ...config.proStrategy?.exoClickAdult,
                            frequencyMinutes: Math.max(0, Number(e.target.value) || 0),
                          },
                        },
                      })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.proStrategy?.exoClickAdult?.preRollEnabled !== false}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          exoClickAdult: {
                            enabled: Boolean(config.proStrategy?.exoClickAdult?.enabled),
                            vastTagUrl: config.proStrategy?.exoClickAdult?.vastTagUrl || '',
                            ...config.proStrategy?.exoClickAdult,
                            preRollEnabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-rose-500"
                  />
                  Pré-Roll (Début)
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.proStrategy?.exoClickAdult?.midRollEnabled)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          exoClickAdult: {
                            enabled: Boolean(config.proStrategy?.exoClickAdult?.enabled),
                            vastTagUrl: config.proStrategy?.exoClickAdult?.vastTagUrl || '',
                            ...config.proStrategy?.exoClickAdult,
                            midRollEnabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-rose-500"
                  />
                  Mid-Roll (50%)
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.proStrategy?.exoClickAdult?.postRollEnabled)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        proStrategy: {
                          ...config.proStrategy,
                          exoClickAdult: {
                            enabled: Boolean(config.proStrategy?.exoClickAdult?.enabled),
                            vastTagUrl: config.proStrategy?.exoClickAdult?.vastTagUrl || '',
                            ...config.proStrategy?.exoClickAdult,
                            postRollEnabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-rose-500"
                  />
                  Post-Roll (Fin)
                </label>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Code HTML MultiTag Banner 300×100 (18+) :</label>
                <textarea
                  rows={2}
                  value={config.proStrategy?.exoClickAdult?.bannerHtml || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      proStrategy: {
                        ...config.proStrategy,
                        exoClickAdult: {
                          enabled: Boolean(config.proStrategy?.exoClickAdult?.enabled),
                          vastTagUrl: config.proStrategy?.exoClickAdult?.vastTagUrl || '',
                          ...config.proStrategy?.exoClickAdult,
                          bannerHtml: e.target.value,
                        },
                      },
                    })
                  }
                  placeholder="<script>/* Code HilltopAds MultiTag Banner 300x100 Adulte */</script>"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-2 text-rose-300 font-mono text-[10px]"
                />
                <p className="text-[10px] text-zinc-500 mt-1">
                  Zones 18+ : Haut AdultZone, Sous le lecteur, Entre les similaires, Avant commentaires (0px si vide ou VIP).
                </p>
              </div>
            </div>
          </div>

          {/* 4. BANDEAU SPONSORISÉ PLEIN ÉCRAN & PAUSE (TICKER CONFIGURABLE) */}
          <div className="mt-4 p-4 rounded-xl bg-[#0b0d13] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">Lecteur Plein Écran & Pause</span>
                <h4 className="font-semibold text-sm text-white">Bandeau Sponsorisé Discret (Ticker)</h4>
                <p className="text-[11px] text-zinc-400">S'affiche en bas à gauche en plein écran et sur Pause (Films, Séries, Animés et AdultZone).</p>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-300 font-medium cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(config.bottomOverlay?.enabled)}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      bottomOverlay: {
                        text: config.bottomOverlay?.text || 'Passez à Koda VIP sans aucune publicité',
                        linkText: config.bottomOverlay?.linkText || 'Découvrir',
                        targetUrl: config.bottomOverlay?.targetUrl || 'https://koda-download.pages.dev/',
                        ...config.bottomOverlay,
                        enabled: e.target.checked,
                      },
                    })
                  }
                  className="accent-amber-400 w-4 h-4"
                />
                Actif
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Message affiché</label>
                <input
                  type="text"
                  value={config.bottomOverlay?.text || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      bottomOverlay: {
                        enabled: Boolean(config.bottomOverlay?.enabled),
                        linkText: config.bottomOverlay?.linkText || 'Découvrir',
                        targetUrl: config.bottomOverlay?.targetUrl || '',
                        ...config.bottomOverlay,
                        text: e.target.value,
                      },
                    })
                  }
                  placeholder="Ex: Téléchargez Koda VIP sans publicité"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Texte du bouton CTA</label>
                <input
                  type="text"
                  value={config.bottomOverlay?.linkText || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      bottomOverlay: {
                        enabled: Boolean(config.bottomOverlay?.enabled),
                        text: config.bottomOverlay?.text || '',
                        targetUrl: config.bottomOverlay?.targetUrl || '',
                        ...config.bottomOverlay,
                        linkText: e.target.value,
                      },
                    })
                  }
                  placeholder="Ex: Installer maintenant"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-amber-300 font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Lien de redirection (URL)</label>
                <input
                  type="url"
                  value={config.bottomOverlay?.targetUrl || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      bottomOverlay: {
                        enabled: Boolean(config.bottomOverlay?.enabled),
                        text: config.bottomOverlay?.text || '',
                        linkText: config.bottomOverlay?.linkText || 'Découvrir',
                        ...config.bottomOverlay,
                        targetUrl: e.target.value,
                      },
                    })
                  }
                  placeholder="https://..."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-sky-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Image / Bannière (URL optionnelle)</label>
                <input
                  type="url"
                  value={(config.bottomOverlay as any)?.imageUrl || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      bottomOverlay: {
                        enabled: Boolean(config.bottomOverlay?.enabled),
                        text: config.bottomOverlay?.text || '',
                        linkText: config.bottomOverlay?.linkText || 'Découvrir',
                        targetUrl: config.bottomOverlay?.targetUrl || '',
                        ...config.bottomOverlay,
                        imageUrl: e.target.value,
                      } as any,
                    })
                  }
                  placeholder="https://.../banniere.jpg"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200 font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Script HTML/JS régie (optionnel — remplace texte/image)</label>
                <input
                  type="text"
                  value={(config.bottomOverlay as any)?.scriptHtml || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      bottomOverlay: {
                        enabled: Boolean(config.bottomOverlay?.enabled),
                        text: config.bottomOverlay?.text || '',
                        linkText: config.bottomOverlay?.linkText || 'Découvrir',
                        targetUrl: config.bottomOverlay?.targetUrl || '',
                        ...config.bottomOverlay,
                        scriptHtml: e.target.value,
                      } as any,
                    })
                  }
                  placeholder="Collez un <script>...</script> ou cochez HilltopAds ci-dessous"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-emerald-300 font-mono"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-zinc-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={(config.bottomOverlay as any)?.enableInAdult !== false}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      bottomOverlay: {
                        enabled: Boolean(config.bottomOverlay?.enabled),
                        text: config.bottomOverlay?.text || '',
                        linkText: config.bottomOverlay?.linkText || 'Découvrir',
                        targetUrl: config.bottomOverlay?.targetUrl || '',
                        ...config.bottomOverlay,
                        enableInAdult: e.target.checked,
                      } as any,
                    })
                  }
                  className="w-4 h-4 accent-rose-500 rounded cursor-pointer"
                />
                <span>Actif aussi sur AdultZone 18+ (3× par vidéo)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean((config.bottomOverlay as any)?.useNetworkScript)}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      bottomOverlay: {
                        enabled: Boolean(config.bottomOverlay?.enabled),
                        text: config.bottomOverlay?.text || '',
                        linkText: config.bottomOverlay?.linkText || 'Découvrir',
                        targetUrl: config.bottomOverlay?.targetUrl || '',
                        ...config.bottomOverlay,
                        useNetworkScript: e.target.checked,
                      } as any,
                    })
                  }
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
                <span>Utiliser le script bannière HilltopAds déjà configuré</span>
              </label>
            </div>
          </div>

          {/* Overlay Haut du Lecteur (Sans Coupure — Désactivé par défaut) */}
          <div className="p-5 rounded-2xl bg-[#11131b] border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">Overlay Haut du Lecteur (Sans Coupure)</h3>
                <p className="text-xs text-zinc-400">
                  Affiche un bandeau sponsorisé discret en haut du lecteur pendant la lecture sans jamais mettre en pause (utilisateurs gratuits uniquement, désactivé par défaut).
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean((config as any).topOverlay?.enabled)}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        text: (config as any).topOverlay?.text || '',
                        linkText: (config as any).topOverlay?.linkText || 'Découvrir',
                        targetUrl: (config as any).topOverlay?.targetUrl || '',
                        imageUrl: (config as any).topOverlay?.imageUrl || '',
                        intervalMinutes: (config as any).topOverlay?.intervalMinutes ?? 8,
                        durationSeconds: (config as any).topOverlay?.durationSeconds ?? 12,
                        ...(config as any).topOverlay,
                        enabled: e.target.checked,
                      },
                    } as any)
                  }
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
                <span>Activer</span>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Message affiché</label>
                <input
                  type="text"
                  value={(config as any).topOverlay?.text || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        linkText: (config as any).topOverlay?.linkText || 'Découvrir',
                        targetUrl: (config as any).topOverlay?.targetUrl || '',
                        ...(config as any).topOverlay,
                        text: e.target.value,
                      },
                    } as any)
                  }
                  placeholder="Ex: Offre partenaire • -50% aujourd'hui"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Bouton CTA</label>
                <input
                  type="text"
                  value={(config as any).topOverlay?.linkText || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        text: (config as any).topOverlay?.text || '',
                        targetUrl: (config as any).topOverlay?.targetUrl || '',
                        ...(config as any).topOverlay,
                        linkText: e.target.value,
                      },
                    } as any)
                  }
                  placeholder="Ex: Voir l'offre"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-amber-300 font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Lien de redirection (URL)</label>
                <input
                  type="url"
                  value={(config as any).topOverlay?.targetUrl || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        text: (config as any).topOverlay?.text || '',
                        linkText: (config as any).topOverlay?.linkText || 'Découvrir',
                        ...(config as any).topOverlay,
                        targetUrl: e.target.value,
                      },
                    } as any)
                  }
                  placeholder="https://..."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-sky-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Miniature / Logo (optionnel)</label>
                <input
                  type="url"
                  value={(config as any).topOverlay?.imageUrl || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        ...(config as any).topOverlay,
                        imageUrl: e.target.value,
                      },
                    } as any)
                  }
                  placeholder="https://.../logo.png"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Répétition (minutes)</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={(config as any).topOverlay?.intervalMinutes ?? 8}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        ...(config as any).topOverlay,
                        intervalMinutes: Math.max(1, Number(e.target.value) || 8),
                      },
                    } as any)
                  }
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Durée d&apos;affichage (secondes, ex: 20)</label>
                <input
                  type="number"
                  min={8}
                  max={35}
                  value={(config as any).topOverlay?.durationSeconds ?? 20}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        ...(config as any).topOverlay,
                        durationSeconds: Math.max(8, Number(e.target.value) || 20),
                      },
                    } as any)
                  }
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Script HTML/JS régie (optionnel — remplace texte/image)</label>
                <input
                  type="text"
                  value={(config as any).topOverlay?.scriptHtml || ''}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        ...(config as any).topOverlay,
                        scriptHtml: e.target.value,
                      },
                    } as any)
                  }
                  placeholder="Collez un <script>...</script> ou cochez HilltopAds ci-dessous"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-emerald-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1 font-semibold">Délai bouton × (secondes)</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={(config as any).topOverlay?.closeDelaySeconds ?? 5}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        ...(config as any).topOverlay,
                        closeDelaySeconds: Math.max(0, Math.min(10, Number(e.target.value) || 5)),
                      },
                    } as any)
                  }
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-zinc-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={(config as any).topOverlay?.enableInAdult !== false}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        ...(config as any).topOverlay,
                        enableInAdult: e.target.checked,
                      },
                    } as any)
                  }
                  className="w-4 h-4 accent-rose-500 rounded cursor-pointer"
                />
                <span>Actif aussi sur AdultZone 18+ (3× par vidéo : 20%, 50%, 80%)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean((config as any).topOverlay?.useNetworkScript)}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      topOverlay: {
                        enabled: Boolean((config as any).topOverlay?.enabled),
                        ...(config as any).topOverlay,
                        useNetworkScript: e.target.checked,
                      },
                    } as any)
                  }
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
                <span>Utiliser le script bannière HilltopAds déjà configuré</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'networks' && (
        <div className="p-6 rounded-2xl bg-[#12141e] border border-zinc-800/90 space-y-4">
          <div className="flex items-center gap-3 border-b border-zinc-800 pb-3">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
              <FileCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Intégration de Scripts de Régie Externe</h3>
              <p className="text-xs text-zinc-400">Collez directement les tags JavaScript de vos régies publicitaires (Google AdSense, Adsterra, PropellerAds, Monetag, ExoClick).</p>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-zinc-400 mb-1 font-semibold">Balise d'en-tête (Header Script) :</label>
              <textarea
                rows={4}
                value={config.customScripts?.headerScript || ''}
                onChange={(e) => setConfig({
                  ...config,
                  customScripts: { ...config.customScripts, headerScript: e.target.value }
                })}
                placeholder="<!-- Script Google AdSense / Header Tag -->&#10;<script async src='https://...'></script>"
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-emerald-400 font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-semibold">Balise de bas de page (Footer / Body Tag) :</label>
              <textarea
                rows={4}
                value={config.customScripts?.footerScript || ''}
                onChange={(e) => setConfig({
                  ...config,
                  customScripts: { ...config.customScripts, footerScript: e.target.value }
                })}
                placeholder="<!-- Script Popunder / Banner Body Tag -->"
                className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-emerald-400 font-mono text-[11px]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Réseaux publicitaires structurés (multi-plateformes) */}
      {activeTab === 'networks' && (
        <div className="p-6 rounded-2xl bg-[#12141e] border border-zinc-800/90 space-y-4">
          <div className="flex items-center gap-3 border-b border-zinc-800 pb-3">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Réseaux publicitaires (multi-plateformes)</h3>
              <p className="text-xs text-zinc-400">
                Ajoutez vos comptes Google AdSense/AdMob, TikTok, Unity, AppLovin, Meta ou VAST. Les scripts web sont injectés dans l'application ;
                AdMob/Unity/TikTok natifs utilisent ces identifiants dès l'ajout du SDK Android correspondant.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {([
              ['adsense', 'Google AdSense'],
              ['admob', 'Google AdMob'],
              ['tiktok', 'TikTok Audience Network'],
              ['unity', 'Unity Ads'],
              ['applovin', 'AppLovin MAX'],
              ['meta', 'Meta Audience Network'],
              ['vast', 'VAST / VMAP'],
              ['custom', 'Personnalisé (script)'],
            ] as Array<[AdNetworkSlot['network'], string]>).map(([net, label]) => (
              <button
                key={net}
                type="button"
                onClick={() => addAdNetwork(net)}
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> <span>{label}</span>
              </button>
            ))}
          </div>

          {(config.adNetworks || []).length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center border border-dashed border-zinc-800 rounded-xl">
              Aucun réseau configuré pour le moment — ajoutez-en un ci-dessus, remplissez vos identifiants, puis Enregistrer.
            </p>
          ) : (
            <div className="space-y-3">
              {(config.adNetworks || []).map((slot) => (
                <div key={slot.id} className="p-4 rounded-2xl bg-black/40 border border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 justify-between">
                    <input
                      value={slot.name}
                      onChange={(e) => updateAdNetwork(slot.id, { name: e.target.value })}
                      className="bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white w-52 focus:outline-none focus:border-amber-400"
                    />
                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                        <input type="checkbox" checked={slot.enabled} onChange={(e) => updateAdNetwork(slot.id, { enabled: e.target.checked })} className="accent-amber-400" />
                        Actif
                      </label>
                      <button type="button" onClick={() => removeAdNetwork(slot.id)} className="p-1.5 rounded-lg bg-rose-600/15 border border-rose-500/40 text-rose-300 hover:bg-rose-600/30 cursor-pointer" title="Retirer ce réseau">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                    <label className="block">
                      <span className="text-zinc-400 block mb-1">Réseau</span>
                      <select value={slot.network} onChange={(e) => updateAdNetwork(slot.id, { network: e.target.value as AdNetworkSlot['network'] })} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-white">
                        <option value="adsense">Google AdSense</option>
                        <option value="admob">Google AdMob</option>
                        <option value="tiktok">TikTok Audience Network</option>
                        <option value="unity">Unity Ads</option>
                        <option value="applovin">AppLovin MAX</option>
                        <option value="meta">Meta Audience Network</option>
                        <option value="vast">VAST / VMAP</option>
                        <option value="custom">Personnalisé</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-zinc-400 block mb-1">Placement</span>
                      <select value={slot.placement} onChange={(e) => updateAdNetwork(slot.id, { placement: e.target.value as AdNetworkSlot['placement'] })} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-white">
                        <option value="banner">Bannière</option>
                        <option value="interstitial">Interstitiel</option>
                        <option value="preroll">Pré-roll vidéo</option>
                        <option value="native">Natif</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-zinc-400 block mb-1">ID Éditeur / Publisher</span>
                      <input value={slot.publisherId || ''} onChange={(e) => updateAdNetwork(slot.id, { publisherId: e.target.value })} placeholder={slot.network === 'adsense' ? 'ca-pub-…' : 'ID compte réseau'} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-white font-mono" />
                    </label>
                    <label className="block">
                      <span className="text-zinc-400 block mb-1">ID Unité pub / Ad Unit</span>
                      <input value={slot.adUnitId || ''} onChange={(e) => updateAdNetwork(slot.id, { adUnitId: e.target.value })} placeholder="ca-app-pub-…/…" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-white font-mono" />
                    </label>
                  </div>
                  {(slot.network === 'vast' || slot.placement === 'preroll') && (
                    <label className="block text-xs">
                      <span className="text-zinc-400 block mb-1">URL VAST / VMAP (pré-roll)</span>
                      <input value={slot.vastUrl || ''} onChange={(e) => updateAdNetwork(slot.id, { vastUrl: e.target.value })} placeholder="https://…/vast.xml" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-white font-mono" />
                    </label>
                  )}
                  {slot.network !== 'vast' && (
                    <label className="block text-xs">
                      <span className="text-zinc-400 block mb-1">Script / balise de la régie (injecté dans l'application si actif)</span>
                      <textarea rows={3} value={slot.scriptHtml || ''} onChange={(e) => updateAdNetwork(slot.id, { scriptHtml: e.target.value })} placeholder="Collez le script fourni par la régie (AdSense, Monetag, ExoClick…)" className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-emerald-400 font-mono text-[11px]" />
                    </label>
                  )}
                  <label className="block text-xs">
                    <span className="text-zinc-400 block mb-1">Plafond (impressions / heure, 0 = illimité)</span>
                    <input type="number" min={0} value={slot.frequencyCapPerHour ?? 0} onChange={(e) => updateAdNetwork(slot.id, { frequencyCapPerHour: Math.max(0, parseInt(e.target.value) || 0) })} className="w-28 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-white" />
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: LIVE AD SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                Simulateur Publicitaire en Direct
              </h3>
              <p className="text-xs text-zinc-400">Testez le rendu de vos publicités comme les verra un spectateur en Front-Office.</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setSimShowPreRoll(true);
                  setSimPreRollTimer(config.preRoll?.durationSeconds || 15);
                  setSimCanSkip(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Tester Pre-Roll</span>
              </button>

              <button
                onClick={() => setSimShowPauseAd(!simShowPauseAd)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Tester Pause Ad</span>
              </button>

              <button
                onClick={() => setSimShowTicker(!simShowTicker)}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>Tester Ticker</span>
              </button>
            </div>
          </div>

          {/* Virtual Player Box */}
          <div className="relative aspect-video w-full max-w-4xl mx-auto bg-black rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl flex items-center justify-center">
            {/* Background mockup video image */}
            <img
              src="https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1200&auto=format&fit=crop&q=80"
              alt="Simulation"
              className="w-full h-full object-cover opacity-60"
            />

            {/* Pre-Roll Overlay in simulator */}
            {simShowPreRoll && (
              <div className="absolute inset-0 bg-black/95 z-30 flex flex-col items-center justify-center p-6 text-center">
                <div className="p-3 rounded-full bg-amber-500/20 text-amber-400 mb-3 animate-pulse">
                  <Play className="w-8 h-8" />
                </div>
                <h4 className="font-bold text-lg text-white mb-1">
                  {config.preRoll?.title || 'Publicité Sponsorisée'}
                </h4>
                <p className="text-xs text-zinc-400 mb-4 max-w-md">
                  Simulation du flux publicitaire vidéo en cours de lecture.
                </p>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSimShowPreRoll(false)}
                    className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer shadow-lg"
                  >
                    Passer l'annonce ▶
                  </button>
                  <a
                    href={config.preRoll?.targetUrl || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold"
                  >
                    Visiter le site ↗
                  </a>
                </div>
              </div>
            )}

            {/* Pause Ad Overlay in simulator */}
            {simShowPauseAd && (
              <div className="absolute top-8 right-8 z-30 max-w-xs bg-zinc-950/95 border border-zinc-700 rounded-2xl p-4 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                    Sponsorisé
                  </span>
                  <button onClick={() => setSimShowPauseAd(false)} className="text-zinc-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {config.pauseBanner?.imageUrl && (
                  <img
                    src={config.pauseBanner.imageUrl}
                    alt="Sponsor"
                    className="w-full h-28 object-cover rounded-xl mb-2.5 border border-white/10"
                  />
                )}
                <h5 className="font-semibold text-xs text-white leading-tight mb-1">
                  {config.pauseBanner?.title || 'Offre VIP'}
                </h5>
                <p className="text-[11px] text-zinc-400 leading-snug mb-3">
                  {config.pauseBanner?.subtitle || 'Profitez de la meilleure expérience de visionnage'}
                </p>
                <a
                  href={config.pauseBanner?.targetUrl || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full block py-2 text-center rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs"
                >
                  {config.pauseBanner?.ctaText || "Découvrir l'offre"}
                </a>
              </div>
            )}

            {/* Lower-Third Ticker Overlay in simulator */}
            {simShowTicker && (
              <div className="absolute bottom-6 left-6 z-30 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-black/90 border border-white/10 text-xs backdrop-blur-md shadow-2xl">
                <Megaphone className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-zinc-200 text-xs">{config.bottomOverlay?.text || 'Message sponsorisé'}</span>
                <a
                  href={config.bottomOverlay?.targetUrl || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="text-amber-400 hover:underline font-bold text-xs ml-1"
                >
                  {config.bottomOverlay?.linkText || 'En savoir plus'}
                </a>
                <button onClick={() => setSimShowTicker(false)} className="text-zinc-500 hover:text-white p-0.5 ml-2">
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: EXOPLAYER & VAST TAGS (MOBILE APPS) */}
      {activeTab === 'exoplayer' && (
        <div className="space-y-6">
          <div className="bg-[#12141e] border border-amber-500/30 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
                    SUPPORT PUBLICITAIRE EXOPLAYER (ANDROID) & BALISES VAST
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Diffusez vos publicités vidéo sur les applications mobiles natives Android utilisant ExoPlayer via la norme mondiale VAST 3.0 / 4.0 ou par injection de playlist MP4.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  config.enabled && config.preRoll?.enabled
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                }`}>
                  {config.enabled && config.preRoll?.enabled ? '● Pubs ExoPlayer Actives' : '○ Pubs Inactives'}
                </span>
              </div>
            </div>

            {/* Endpoints Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* VAST XML Endpoint */}
              <div className="p-4 rounded-xl bg-black/60 border border-amber-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-400" />
                    Balise VAST 3.0 / 4.0 (Google IMA SDK)
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={`${window.location.origin}/api/ads/vast.xml`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Voir XML
                    </a>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/api/ads/vast.xml`);
                        showToast('Balise VAST copiée !');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Copy className="w-3 h-3" />
                      Copier
                    </button>
                  </div>
                </div>
                <div className="font-mono text-xs text-amber-200/90 bg-zinc-900/90 p-2.5 rounded-lg border border-zinc-800 truncate select-all">
                  {`${window.location.origin}/api/ads/vast.xml`}
                </div>
                <p className="text-[11px] text-zinc-400">
                  À fournir à <code className="text-amber-300">MediaItem.AdsConfiguration.Builder(adTagUri)</code> avec l'extension <code className="text-zinc-200">media3-exoplayer-ima</code>.
                </p>
              </div>

              {/* JSON Ad API Endpoint */}
              <div className="p-4 rounded-xl bg-black/60 border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                    <FileCode className="w-4 h-4 text-sky-400" />
                    API JSON Pubs ExoPlayer (Playlist directe)
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={`${window.location.origin}/api/ads/exoplayer`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Voir JSON
                    </a>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/api/ads/exoplayer`);
                        showToast('URL API copiée !');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Copy className="w-3 h-3" />
                      Copier
                    </button>
                  </div>
                </div>
                <div className="font-mono text-xs text-sky-200/90 bg-zinc-900/90 p-2.5 rounded-lg border border-zinc-800 truncate select-all">
                  {`${window.location.origin}/api/ads/exoplayer`}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Renvoie l'URL directe du fichier MP4 de la pub, le timer de skip et les métadonnées pour créer une playlist ExoPlayer sans IMA SDK.
                </p>
              </div>
            </div>

            {/* Quick Pre-Roll Video Ad Settings */}
            <div className="p-5 rounded-xl bg-black/40 border border-zinc-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Play className="w-4 h-4 text-amber-400" />
                    Paramètres de la Publicité Pré-Roll (Injectée dans ExoPlayer)
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Cette vidéo se lancera avant chaque film ou épisode sur mobile.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.preRoll?.enabled ?? true}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...(config.preRoll || {}), enabled: e.target.checked } as any
                    })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Titre de l'Annonceur</label>
                  <input
                    type="text"
                    value={config.preRoll?.title || ''}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...(config.preRoll || {}), title: e.target.value } as any
                    })}
                    placeholder="Ex: Partenaire Officiel"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Délai avant Passer la Pub (Secondes)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={config.preRoll?.skipDelaySeconds ?? 5}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...(config.preRoll || {}), skipDelaySeconds: parseInt(e.target.value, 10) || 5 } as any
                    })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Durée Totale Estimée (Secondes)</label>
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={config.preRoll?.durationSeconds ?? 15}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...(config.preRoll || {}), durationSeconds: parseInt(e.target.value, 10) || 15 } as any
                    })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-zinc-400 mb-1 font-semibold">URL de la Vidéo Publicitaire (MP4 ou HLS)</label>
                  <input
                    type="url"
                    value={config.preRoll?.videoUrl || ''}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...(config.preRoll || {}), videoUrl: e.target.value } as any
                    })}
                    placeholder="https://domaine.com/video-pub.mp4"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">URL de Redirection au Clic</label>
                  <input
                    type="url"
                    value={config.preRoll?.targetUrl || ''}
                    onChange={(e) => setConfig({
                      ...config,
                      preRoll: { ...(config.preRoll || {}), targetUrl: e.target.value } as any
                    })}
                    placeholder="https://sponsor.com"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-white font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Implementation Guide for Android ExoPlayer */}
            <div className="p-5 rounded-xl bg-black/50 border border-zinc-800 space-y-3">
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Comment intégrer les publicités dans votre ExoPlayer Android (Kotlin) :
              </h4>

              <div className="space-y-2 text-xs text-zinc-300 leading-relaxed">
                <div className="p-3 rounded-lg bg-zinc-900/90 border border-zinc-800 font-mono text-[11px] text-zinc-300">
                  <span className="text-zinc-500">// 1. Dépendances build.gradle.kts :</span><br />
                  <span className="text-emerald-400">implementation</span>("androidx.media3:media3-exoplayer:1.3.1")<br />
                  <span className="text-emerald-400">implementation</span>("androidx.media3:media3-ui:1.3.1")<br />
                  <span className="text-emerald-400">implementation</span>("androidx.media3:media3-exoplayer-ima:1.3.1")
                </div>

                <div className="p-3 rounded-lg bg-zinc-900/90 border border-zinc-800 font-mono text-[11px] text-zinc-300">
                  <span className="text-zinc-500">// 2. Configuration ExoPlayer avec la balise VAST :</span><br />
                  <span className="text-sky-400">val</span> adsLoader = ImaAdsLoader.Builder(context).build()<br />
                  adsLoader.setPlayer(player)<br />
                  <br />
                  <span className="text-sky-400">val</span> vastUri = Uri.parse(<span className="text-amber-300">"{window.location.origin}/api/ads/vast.xml"</span>)<br />
                  <span className="text-sky-400">val</span> mediaItem = MediaItem.Builder()<br />
                  &nbsp;&nbsp;.setUri(videoStreamUrl)<br />
                  &nbsp;&nbsp;.setAdsConfiguration(MediaItem.AdsConfiguration.Builder(vastUri).build())<br />
                  &nbsp;&nbsp;.build()<br />
                  <br />
                  player.setMediaItem(mediaItem)<br />
                  player.prepare()<br />
                  player.play()
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      
      {/* TAB: SHORTS & DRAMAS VERTICAUX (100% BACKOFFICE CONTROLLED) */}
      {activeTab === 'shorts' && (
        <div className="space-y-6">
          {/* Header Banner */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-950/40 via-purple-950/20 to-black border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black uppercase tracking-wider">
                  Monétisation Shorts & Dramas Verticaux
                </span>
                <span className="text-xs text-zinc-400 font-mono">100% Contrôlé par Backoffice</span>
              </div>
              <h3 className="font-bebas text-2xl text-white tracking-wide">
                Régie Publicitaire & Incitation VIP (ReelShort / FlexTV / DramaWave)
              </h3>
              <p className="text-xs text-zinc-300 max-w-2xl leading-relaxed">
                Configurez les annonces vidéo interstitielles entre les épisodes et les coupures mid-roll pendant la lecture.
                Tous les utilisateurs abonnés au <strong className="text-amber-400">Pass VIP Koda</strong> bénéficient automatiquement d'une expérience <strong className="text-emerald-400">100% SANS PUBLICITÉ (0 pub)</strong>.
              </p>
            </div>

            {/* Master Toggle for Shorts */}
            <div className="flex items-center gap-3 bg-black/60 px-4 py-3 rounded-xl border border-zinc-800 shrink-0">
              <span className="text-xs font-bold text-zinc-300">Pubs sur les Shorts :</span>
              <button
                onClick={() => setConfig({
                  ...config,
                  shortsAds: {
                    ...(config.shortsAds || {}),
                    enabled: !(config.shortsAds?.enabled ?? true)
                  }
                })}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  (config.shortsAds?.enabled ?? true)
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'bg-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {(config.shortsAds?.enabled ?? true) ? '● ACTIVE' : '○ EN PAUSE'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Form Controls */}
            <div className="lg:col-span-2 space-y-6">
              {/* Card 1: Fréquence & Timers */}
              <div className="p-5 rounded-2xl bg-[#12141e] border border-zinc-800 space-y-4">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  Fréquence des Interstitiels & Coupures Mid-Roll
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      Nombre maximum de pubs par vidéo Short
                    </label>
                    <select
                      value={config.shortsAds?.maxAdsPerVideo ?? -1}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          maxAdsPerVideo: parseInt(e.target.value, 10)
                        }
                      })}
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white font-medium"
                    >
                      <option value={0}>0 (Aucune publicité)</option>
                      <option value={1}>1 publicité max / épisode</option>
                      <option value={2}>2 publicités max / épisode</option>
                      <option value={3}>3 publicités max / épisode</option>
                      <option value={-1}>Illimité (selon fréquence)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      Fréquence d'apparition (Interstitiel)
                    </label>
                    <select
                      value={config.shortsAds?.interstitialFrequency ?? 2}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          interstitialFrequency: parseInt(e.target.value, 10) || 2
                        }
                      })}
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white font-medium"
                    >
                      <option value="1">Chaque épisode (100% des épisodes)</option>
                      <option value="2">Tous les 2 épisodes (Recommandé - Ép. 2, 4, 6...)</option>
                      <option value="3">Tous les 3 épisodes</option>
                      <option value="5">Tous les 5 épisodes</option>
                    </select>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Affiche l'annonce vidéo avant de lancer l'épisode suivant.
                    </p>
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      Coupure Mid-Roll pendant la lecture (secondes)
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="120"
                      value={config.shortsAds?.midRollSeconds ?? 25}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          midRollSeconds: parseInt(e.target.value, 10) || 25
                        }
                      })}
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white"
                    />
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Pause le court métrage après X secondes de lecture pour inciter au VIP.
                    </p>
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      Délai avant passage (Bouton Passer en sec)
                    </label>
                    <input
                      type="number"
                      min="3"
                      max="30"
                      value={config.shortsAds?.skipDelaySeconds ?? 5}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          skipDelaySeconds: parseInt(e.target.value, 10) || 5
                        }
                      })}
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white"
                    />
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Compte à rebours avant que l'utilisateur puisse ignorer l'annonce (ex: 5s).
                    </p>
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      Durée totale de l'annonce (secondes)
                    </label>
                    <input
                      type="number"
                      min="5"
                      max="60"
                      value={config.shortsAds?.durationSeconds ?? 15}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          durationSeconds: parseInt(e.target.value, 10) || 15
                        }
                      })}
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white"
                    />
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Durée max de la vidéo publicitaire avant retour automatique au drama.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 2: Vidéo & Médias Sponsor */}
              <div className="p-5 rounded-2xl bg-[#12141e] border border-zinc-800 space-y-4">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Play className="w-4 h-4 text-emerald-400" />
                  Créatifs Publicitaires & Liens Sponsor
                </h4>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      URL Vidéo Publicitaire (MP4 / HLS direct)
                    </label>
                    <input
                      type="url"
                      value={config.shortsAds?.videoUrl || ''}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          videoUrl: e.target.value
                        }
                      })}
                      placeholder="https://.../video.mp4"
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white font-mono text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-400 mb-1.5 font-semibold">
                        Poster / Affiche de fond
                      </label>
                      <input
                        type="url"
                        value={config.shortsAds?.poster || ''}
                        onChange={(e) => setConfig({
                          ...config,
                          shortsAds: {
                            ...(config.shortsAds || {}),
                            poster: e.target.value
                          }
                        })}
                        placeholder="https://.../poster.jpg"
                        className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1.5 font-semibold">
                        Lien externe au clic (Sponsor)
                      </label>
                      <input
                        type="url"
                        value={config.shortsAds?.targetUrl || ''}
                        onChange={(e) => setConfig({
                          ...config,
                          shortsAds: {
                            ...(config.shortsAds || {}),
                            targetUrl: e.target.value
                          }
                        })}
                        placeholder="https://koda.app"
                        className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Textes & Incitations Conversion VIP */}
              <div className="p-5 rounded-2xl bg-[#12141e] border border-zinc-800 space-y-4">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Messages d'Incitation au Mode VIP (Zéro Pub)
                </h4>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      Titre de l'Annonce / Sponsor
                    </label>
                    <input
                      type="text"
                      value={config.shortsAds?.title || ''}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          title: e.target.value
                        }
                      })}
                      placeholder="Ex: Pass VIP Koda - Zéro Publicité"
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      Sous-titre / Argumentaire VIP
                    </label>
                    <textarea
                      rows={2}
                      value={config.shortsAds?.subtitle || ''}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          subtitle: e.target.value
                        }
                      })}
                      placeholder="Marre des interruptions ? Passez en mode VIP pour profiter de tous les Shorts sans aucune pub !"
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white text-xs leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1.5 font-semibold">
                      Texte du Bouton VIP CTA (Redirection vers plans VIP)
                    </label>
                    <input
                      type="text"
                      value={config.shortsAds?.vipCtaText || ''}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          vipCtaText: e.target.value
                        }
                      })}
                      placeholder="Ex: 👑 Passer VIP (Supprimer toutes les pubs)"
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-amber-300 font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Card 4: Bannière permanente bas de lecteur */}
              <div className="p-5 rounded-2xl bg-[#12141e] border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Radio className="w-4 h-4 text-cyan-400" />
                    Bandeau VIP Incitatif en Bas du Lecteur
                  </h4>
                  <button
                    onClick={() => setConfig({
                      ...config,
                      shortsAds: {
                        ...(config.shortsAds || {}),
                        bannerAd: {
                          text: config.shortsAds?.bannerAd?.text || '⚡ Passez VIP pour débloquer tous les épisodes sans pub',
                          ctaText: config.shortsAds?.bannerAd?.ctaText || 'Devenir VIP',
                          enabled: !(config.shortsAds?.bannerAd?.enabled ?? true)
                        }
                      }
                    })}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      (config.shortsAds?.bannerAd?.enabled ?? true)
                        ? 'bg-cyan-500 text-black shadow-md'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {(config.shortsAds?.bannerAd?.enabled ?? true) ? 'ACTIF' : 'DÉSACTIVÉ'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block text-zinc-400 mb-1 font-semibold">Texte du bandeau</label>
                    <input
                      type="text"
                      value={config.shortsAds?.bannerAd?.text || ''}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          bannerAd: {
                            ...(config.shortsAds?.bannerAd || { enabled: true, ctaText: 'Devenir VIP' }),
                            text: e.target.value
                          }
                        }
                      })}
                      placeholder="⚡ Passez VIP pour débloquer tous les épisodes en 4K sans pub"
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1 font-semibold">Texte bouton</label>
                    <input
                      type="text"
                      value={config.shortsAds?.bannerAd?.ctaText || 'Devenir VIP'}
                      onChange={(e) => setConfig({
                        ...config,
                        shortsAds: {
                          ...(config.shortsAds || {}),
                          bannerAd: {
                            ...(config.shortsAds?.bannerAd || { enabled: true, text: '' }),
                            ctaText: e.target.value
                          }
                        }
                      })}
                      className="w-full bg-black/60 border border-zinc-700 rounded-xl p-2.5 text-cyan-300 font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Col: Mobile Phone Simulator Preview */}
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#12141e] border border-zinc-800 space-y-3">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-amber-400" />
                  Aperçu en Direct sur Mobile (Format 9:16)
                </h4>
                <p className="text-[11px] text-zinc-400">
                  Simulation du rendu publicitaire dans le lecteur vertical mobile.
                </p>

                {/* Smartphone Mockup */}
                <div className="relative mx-auto w-full max-w-[260px] aspect-[9/16] rounded-3xl overflow-hidden border-4 border-zinc-700 shadow-2xl bg-black flex flex-col justify-between p-3.5">
                  {/* Poster / Video Background */}
                  <img
                    src={config.shortsAds?.poster || 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=1200&auto=format&fit=crop&q=80'}
                    alt="Ad Poster"
                    className="absolute inset-0 w-full h-full object-cover opacity-60"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/80" />

                  {/* Top Bar of Ad Overlay */}
                  <div className="relative z-10 flex items-center justify-between text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-black uppercase tracking-tight">
                      Sponsorisé
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-black/70 text-white font-mono border border-white/20">
                      Passer dans {config.shortsAds?.skipDelaySeconds ?? 5}s
                    </span>
                  </div>

                  {/* Center Content */}
                  <div className="relative z-10 text-center space-y-2 py-2">
                    <div className="w-10 h-10 mx-auto rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
                    </div>
                    <h5 className="text-xs font-black text-white leading-tight">
                      {config.shortsAds?.title || 'Pass VIP Koda'}
                    </h5>
                    <p className="text-[9.5px] text-zinc-300 line-clamp-3 leading-relaxed">
                      {config.shortsAds?.subtitle || 'Passez en mode VIP pour profiter de tous les Shorts sans aucune pub !'}
                    </p>
                  </div>

                  {/* Bottom Actions */}
                  <div className="relative z-10 space-y-2">
                    <button className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-black font-black text-[10.5px] shadow-lg flex items-center justify-center gap-1.5">
                      <span>{config.shortsAds?.vipCtaText || '👑 Passer VIP (Sans pub)'}</span>
                    </button>
                    <button className="w-full py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-[9px] flex items-center justify-center">
                      <span>Passer l'annonce ▶</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* VIP Absolute Immunity Banner */}
              <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 text-xs space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Immunité Totale des Abonnés VIP</span>
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-300">
                  Dès qu'un utilisateur souscrit à l'un des Pass VIP (Semaine, Mois ou Annuel), le lecteur vertical désactive <strong className="text-emerald-400">100% des publicités</strong> (aucun interstitiel, aucune coupure ni bannière).
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Campaign */}
      {showAddCampaignModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12141e] border border-zinc-700 w-full max-w-md rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-400" />
                AJOUTER UNE CAMPAGNE PUBLICITAIRE
              </h3>
              <button onClick={() => setShowAddCampaignModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCampaign} className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Nom de la Campagne</label>
                <input
                  type="text"
                  required
                  value={newCampName}
                  onChange={(e) => setNewCampName(e.target.value)}
                  placeholder="Ex: NordVPN Hiver 2026"
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">Nom de l'Annonceur</label>
                <input
                  type="text"
                  required
                  value={newCampAdvertiser}
                  onChange={(e) => setNewCampAdvertiser(e.target.value)}
                  placeholder="Ex: Nord Security"
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">Format</label>
                  <select
                    value={newCampFormat}
                    onChange={(e) => setNewCampFormat(e.target.value as any)}
                    className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="pre-roll">Pre-Roll Vidéo</option>
                    <option value="mid-roll">Mid-Roll Coupure</option>
                    <option value="pause-ad">Pause Ad</option>
                    <option value="ticker">Bandeau Ticker</option>
                    <option value="pop-under">Pop-Under</option>
                    <option value="banner">Bannière Display</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">eCPM (€)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={newCampCpm}
                    onChange={(e) => setNewCampCpm(parseFloat(e.target.value) || 3.5)}
                    className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">Lien de Destination (URL)</label>
                <input
                  type="url"
                  required
                  value={newCampUrl}
                  onChange={(e) => setNewCampUrl(e.target.value)}
                  placeholder="https://partenaire.com"
                  className="w-full bg-black/60 border border-zinc-800 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAddCampaignModal(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold shadow-lg"
                >
                  Créer la Campagne
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
