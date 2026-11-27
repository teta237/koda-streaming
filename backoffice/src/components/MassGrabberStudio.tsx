import React, { useState } from 'react';
import {
  Sparkles,
  Download,
  Server,
  Layers,
  Code,
  Terminal,
  Play,
  CheckCircle2,
  AlertCircle,
  Clock,
  Zap,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
  Film,
  Tv,
  Eye,
  Sliders
} from 'lucide-react';
import { MediaItem } from '../types/streaming';
import {
  simulateGrabberProcess,
  extractEmbedsFromText,
  analyzeEmbedLink,
  FRENCH_STREAM_PRESETS
} from '../utils/grabberEngine';

interface MassGrabberStudioProps {
  onClose: () => void;
  onImportToCatalog: (newItem: MediaItem) => void;
  onTestPlayer: (customItem: MediaItem) => void;
}

export const MassGrabberStudio: React.FC<MassGrabberStudioProps> = ({
  onClose,
  onImportToCatalog,
  onTestPlayer,
}) => {
  const [activeTab, setActiveTab] = useState<'grabber' | 'embedder' | 'architecture'>('grabber');

  // Grabber State
  const [targetUrl, setTargetUrl] = useState('https://french-stream.net/index.php?newsid=15138910');
  const [isGrabbing, setIsGrabbing] = useState(false);
  const [grabProgress, setGrabProgress] = useState(0);
  const [grabStepText, setGrabStepText] = useState('');
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [grabbedResult, setGrabbedResult] = useState<MediaItem | null>(null);
  const [hasImported, setHasImported] = useState(false);

  // Embedder State
  const [rawEmbedInput, setRawEmbedInput] = useState(
    `<iframe src="https://upstream.to/embed-demo1.html" width="100%" height="480" frameborder="0"></iframe>\nhttps://vidoza.net/embed-demo2.html\nhttps://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4`
  );
  const [extractedServers, setExtractedServers] = useState<any[]>([]);
  const [isAnalyzingEmbeds, setIsAnalyzingEmbeds] = useState(false);

  // Architecture state
  const [copiedCode, setCopiedCode] = useState(false);

  // Run Grabber
  const handleStartGrabber = async () => {
    if (!targetUrl.trim()) return;
    setIsGrabbing(true);
    setGrabProgress(0);
    setTerminalLogs([`[Initialisation] Démarrage du crawler ciblant: ${targetUrl}`]);
    setGrabbedResult(null);
    setHasImported(false);

    try {
      const item = await simulateGrabberProcess(
        targetUrl,
        (percent, step, log) => {
          setGrabProgress(percent);
          setGrabStepText(step);
          setTerminalLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${log}`]);
        }
      );
      setGrabbedResult(item);
    } catch (e) {
      setTerminalLogs((prev) => [...prev, `[ERREUR] Échec du grabber: ${(e as Error).message}`]);
    } finally {
      setIsGrabbing(false);
    }
  };

  // Run Mass Embedder
  const handleAnalyzeEmbeds = () => {
    setIsAnalyzingEmbeds(true);
    setTimeout(() => {
      const servers = extractEmbedsFromText(rawEmbedInput);
      setExtractedServers(servers);
      setIsAnalyzingEmbeds(false);
    }, 400);
  };

  const handleImportWithStatus = (publishImmediately: boolean) => {
    if (!grabbedResult) return;
    const itemToImport: MediaItem = {
      ...grabbedResult,
      isPublished: publishImmediately,
      publishedAt: publishImmediately ? new Date().toISOString() : undefined,
    };
    onImportToCatalog(itemToImport);
    setHasImported(true);
  };

  const handleTestExtractedInPlayer = () => {
    if (extractedServers.length === 0) return;
    const testItem: MediaItem = {
      id: `test-embed-${Date.now()}`,
      title: 'Flux de test WPS Mass Embedder',
      originalTitle: 'Mass Embedder Stream Test',
      type: 'movie',
      year: 2024,
      quality: '1080p FHD',
      rating: 9.0,
      matchRate: 99,
      duration: 'Test de flux',
      ageLimit: 'Tous publics',
      synopsis: 'Flux vidéo généré et extrait automatiquement par l’outil WPS Mass Embedder pour tester la compatibilité du lecteur et la politique anti-pub.',
      genres: ['Démo', 'Test Streaming'],
      languages: ['VF'],
      poster: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&auto=format&fit=crop&q=80',
      backdrop: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80',
      directVideoUrl: extractedServers.find(s => s.host === 'direct')?.embedUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      servers: extractedServers,
      cast: ['Technologie WPS Embedder'],
      director: 'CinéStream Engine',
      sourceSite: 'mass_grabbed',
    };
    onTestPlayer(testItem);
  };

  // Sample NodeJS / Cheerio / Puppeteer crawler code ready for production
  const nodeCrawlerCode = `// ========================================================
// MOTEUR DE SCRAPING AUTOMATISÉ : FRENCH-STREAM & WPS GRABBER
// Stack : Node.js / Express / Cheerio / Axios
// ========================================================

import axios from 'axios';
import * as cheerio from 'cheerio';

export async function grabFrenchStreamMedia(url) {
  // 1. Contournement Cloudflare / User-Agent rotatif
  const { data: html } = await axios.get(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      'Referer': 'https://french-stream.net/',
      'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8',
    },
    timeout: 10000,
  });

  const $ = cheerio.load(html);

  // 2. Extraction des Métadonnées (Architecture French-Stream)
  const rawTitle = $('h1.entry-title, .f-title, .f-desc h1').first().text().trim();
  const cleanTitle = rawTitle.replace(/Streaming (VF|VOSTFR) en HD complet gratuit/gi, '').trim();
  const poster = $('.f-poster img, .poster img').first().attr('src');
  const synopsis = $('.f-desc, .entry-content p, #f-desc').first().text().trim();
  const releaseYear = parseInt($('.f-date, .release-year').first().text()) || 2024;

  // 3. Extraction WPS Mass Embedder (Onglets Serveurs)
  const servers = [];
  $('#player-tabs li, .keremiya_part li, .server-item').each((index, el) => {
    const serverName = $(el).text().trim();
    const embedSrc = $(el).attr('data-embed') || $(el).find('a').attr('href');
    
    if (embedSrc) {
      servers.push({
        id: \`srv-\${index + 1}\`,
        name: serverName || \`Serveur \${index + 1}\`,
        embedUrl: embedSrc,
        quality: embedSrc.includes('1080') ? '1080p' : '720p',
        language: rawTitle.includes('VOSTFR') ? 'VOSTFR' : 'VF',
        status: 'online'
      });
    }
  });

  return {
    title: cleanTitle,
    year: releaseYear,
    synopsis,
    poster,
    servers,
  };
}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-[#11131c] border border-zinc-700/80 rounded-2xl shadow-2xl overflow-hidden my-auto text-white flex flex-col max-h-[94vh]">
        {/* Header bar */}
        <div className="p-4 sm:p-6 border-b border-zinc-800 flex items-center justify-between bg-gradient-to-r from-red-950/40 via-zinc-900 to-amber-950/20">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-red-600 to-amber-600 shadow-lg shadow-red-600/30">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-bebas text-xl sm:text-2xl tracking-wider text-white flex items-center gap-2">
                STUDIO MASS GRABBER & WPS MASS EMBEDDER
              </h2>
              <p className="text-xs text-zinc-400">
                Moteur d'extraction automatisée depuis <span className="text-red-400 font-semibold">french-stream.net</span> et gestionnaire multi-serveurs
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-300 text-xs font-medium transition-colors"
          >
            Fermer ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-zinc-800 bg-[#0d0f16] px-6 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('grabber')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'grabber'
                ? 'border-red-500 text-white bg-white/5'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            <Download className="w-4 h-4 text-red-500" />
            1. Mass Grabber (Scraper French-Stream)
          </button>

          <button
            onClick={() => setActiveTab('embedder')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'embedder'
                ? 'border-amber-500 text-white bg-white/5'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            <Server className="w-4 h-4 text-amber-500" />
            2. WPS Mass Embedder & Lecteurs
          </button>

          <button
            onClick={() => setActiveTab('architecture')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'architecture'
                ? 'border-sky-500 text-white bg-white/5'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            <Code className="w-4 h-4 text-sky-400" />
            3. Guide Technique & Code Backend
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {/* TAB 1: MASS GRABBER */}
          {activeTab === 'grabber' && (
            <div className="space-y-6">
              {/* Top controls: URL input + presets */}
              <div className="bg-[#151824] border border-zinc-800 p-4 rounded-xl space-y-3">
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block">
                  Cible de l'extraction (URL French-Stream ou titre à chercher)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="ex: https://french-stream.net/film/19420-le-robot-sauvage-2024.html"
                    className="flex-1 px-3.5 py-2.5 rounded-lg bg-black/60 border border-zinc-700 text-xs sm:text-sm text-white focus:outline-none focus:border-red-500 font-mono"
                  />
                  <button
                    onClick={handleStartGrabber}
                    disabled={isGrabbing}
                    className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 cursor-pointer"
                  >
                    {isGrabbing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Extraction en cours...
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        Lancer le Grabber
                      </>
                    )}
                  </button>
                </div>

                {/* Presets buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-zinc-400">
                  <span className="font-semibold text-zinc-300">Exemples rapides french-stream :</span>
                  {FRENCH_STREAM_PRESETS.map((preset) => (
                    <button
                      key={preset.title}
                      onClick={() => setTargetUrl(preset.url)}
                      className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 text-[11px] transition-colors"
                    >
                      {preset.title} ({preset.year})
                    </button>
                  ))}
                </div>
              </div>

              {/* Progress bar */}
              {isGrabbing && (
                <div className="space-y-1.5 bg-[#151824] p-3 rounded-xl border border-zinc-800">
                  <div className="flex justify-between text-xs text-zinc-300">
                    <span className="font-semibold text-amber-400">{grabStepText}</span>
                    <span className="font-mono">{grabProgress}%</span>
                  </div>
                  <div className="h-2 w-full bg-black rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-red-500 to-amber-500 transition-all duration-300"
                      style={{ width: `${grabProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Terminal Logs View */}
              <div className="bg-[#0b0c12] border border-zinc-800 rounded-xl p-3.5 font-mono text-xs text-zinc-300 space-y-1 max-h-48 overflow-y-auto">
                <div className="flex items-center gap-2 text-zinc-500 border-b border-zinc-800/80 pb-1.5 mb-2">
                  <Terminal className="w-3.5 h-3.5 text-red-400" />
                  <span>Terminal d’exécution WPS Mass Grabber</span>
                </div>
                {terminalLogs.length === 0 ? (
                  <div className="text-zinc-600 italic">En attente du lancement... Cliquez sur "Lancer le Grabber"</div>
                ) : (
                  terminalLogs.map((log, idx) => (
                    <div key={idx} className="leading-relaxed">
                      {log}
                    </div>
                  ))
                )}
              </div>

              {/* Grabbed Result Card Preview & Instant Import */}
              {grabbedResult && (
                <div className="bg-gradient-to-br from-[#161a29] to-[#12141e] border border-emerald-500/40 rounded-xl p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                      <CheckCircle2 className="w-4 h-4" />
                      Élément extrait avec succès !
                    </div>
                    <span className="text-[11px] text-zinc-400 font-mono">
                      {grabbedResult.servers.length} lecteurs prêts
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4">
                    <img
                      src={grabbedResult.poster}
                      alt={grabbedResult.title}
                      className="w-24 h-36 object-cover rounded-lg shadow-lg shrink-0"
                    />
                    <div className="space-y-2 flex-1">
                      <h3 className="font-bebas text-2xl tracking-wide text-white">
                        {grabbedResult.title} ({grabbedResult.year})
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded bg-red-600/80 text-white font-bold text-[10px]">
                          {grabbedResult.quality}
                        </span>
                        <span className="text-amber-300 font-semibold">
                          {grabbedResult.languages.join(' • ')}
                        </span>
                        <span>•</span>
                        <span className="text-zinc-400">{grabbedResult.genres.join(', ')}</span>
                      </div>
                      <p className="text-xs text-zinc-300 line-clamp-2">
                        {grabbedResult.synopsis}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {grabbedResult.servers.map((s) => (
                          <span
                            key={s.id}
                            className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-zinc-300 flex items-center gap-1.5"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            {s.name} ({s.pingMs}ms)
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-800">
                    {hasImported ? (
                      <div className="px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 bg-emerald-600 text-white shadow-lg">
                        <Check className="w-4 h-4" />
                        Ajouté au catalogue du site !
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => handleImportWithStatus(true)}
                          className="px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg cursor-pointer transition-all"
                          title="Rendre immédiatement visible sur le Front-Office pour les visiteurs"
                        >
                          <Download className="w-4 h-4" />
                          <span>Publier sur le Front-Office</span>
                        </button>

                        <button
                          onClick={() => handleImportWithStatus(false)}
                          className="px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 bg-amber-600/80 hover:bg-amber-600 text-white shadow cursor-pointer transition-all"
                          title="Enregistrer dans le Back-Office sans afficher aux visiteurs"
                        >
                          <Download className="w-4 h-4" />
                          <span>Enregistrer en Brouillon</span>
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => onTestPlayer(grabbedResult)}
                      className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current text-white" />
                      Tester dans Mon Lecteur
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: WPS MASS EMBEDDER */}
          {activeTab === 'embedder' && (
            <div className="space-y-6">
              <div className="bg-[#151824] border border-zinc-800 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block">
                    Extracteur d'Embeds & Liens Multi-Hébergeurs (WPS Mass Embedder)
                  </label>
                  <span className="text-[11px] text-amber-400">
                    Supporte : Upstream, Vidoza, Doodstream, Streamtape, Supervideo, HLS/MP4
                  </span>
                </div>

                <textarea
                  rows={4}
                  value={rawEmbedInput}
                  onChange={(e) => setRawEmbedInput(e.target.value)}
                  placeholder="Collez ici du code HTML avec iframes, des URLs brutes ou des flux direct MP4/M3U8..."
                  className="w-full p-3 rounded-lg bg-black/60 border border-zinc-700 text-xs font-mono text-zinc-200 focus:outline-none focus:border-amber-500"
                />

                <div className="flex justify-between items-center pt-1">
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Application automatique de sandbox anti-popup et anti-redirection</span>
                  </div>

                  <button
                    onClick={handleAnalyzeEmbeds}
                    disabled={isAnalyzingEmbeds}
                    className="px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-black font-bold text-xs flex items-center gap-2 cursor-pointer transition-all"
                  >
                    {isAnalyzingEmbeds ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Analyse...
                      </>
                    ) : (
                      <>
                        <Zap className="w-3.5 h-3.5 fill-current" />
                        Analyser et Extraire ({extractEmbedsFromText(rawEmbedInput).length})
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Extracted Servers Table */}
              {extractedServers.length > 0 && (
                <div className="bg-[#151824] border border-zinc-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white uppercase tracking-wider">
                      Lecteurs configurés ({extractedServers.length})
                    </span>
                    <button
                      onClick={handleTestExtractedInPlayer}
                      className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 shadow"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Lancer le test dans Mon Lecteur
                    </button>
                  </div>

                  <div className="divide-y divide-zinc-800/80">
                    {extractedServers.map((srv, idx) => (
                      <div key={srv.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-zinc-500 w-5">#{idx + 1}</span>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-2">
                              {srv.name}
                              <span className="px-1.5 py-0.2 rounded bg-white/10 text-[10px] text-zinc-300">
                                {srv.quality}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-zinc-400 truncate max-w-md mt-0.5">
                              {srv.embedUrl}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <span className="text-emerald-400 font-mono text-[11px]">
                            Ping: {srv.pingMs}ms
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-600/30 text-emerald-300 text-[10px] font-medium">
                            {srv.status === 'online' ? 'Opérationnel' : 'Moyen'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ARCHITECTURE GUIDE & BACKEND SCRAPER CODE */}
          {activeTab === 'architecture' && (
            <div className="space-y-6 text-xs text-zinc-300 leading-relaxed">
              <div className="bg-[#151824] border border-zinc-800 rounded-xl p-5 space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400" />
                  Comment fonctionne l'écosystème French-Stream + WPS Mass Grabber / Embedder
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div className="bg-black/40 p-3.5 rounded-lg border border-white/5 space-y-2">
                    <div className="font-bold text-red-400 flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5" />
                      1. French-Stream.net
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      Les sites comme French-Stream ne stockent aucune vidéo sur leurs serveurs. Ils utilisent WordPress avec des thèmes comme Dooplay ou Keremiya, qui publient des iframes vers des hébergeurs tiers (UpStream, Vidoza, DoodStream).
                    </p>
                  </div>

                  <div className="bg-black/40 p-3.5 rounded-lg border border-white/5 space-y-2">
                    <div className="font-bold text-amber-400 flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" />
                      2. WPS Mass Grabber
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      Crawl automatique par cron ou à la demande : parse le DOM HTML, extrait les tags, récupère les affiches haute résolution (TMDB API), les genres, synopsis et structure des saisons/épisodes.
                    </p>
                  </div>

                  <div className="bg-black/40 p-3.5 rounded-lg border border-white/5 space-y-2">
                    <div className="font-bold text-sky-400 flex items-center gap-1.5">
                      <Server className="w-3.5 h-3.5" />
                      3. WPS Mass Embedder
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      Isole les liens des lecteurs vidéos, filtre les scripts publicitaires intempestifs grâce à des balises sandbox sécurisées, effectue des tests de santé (ping) et configure le basculement multi-serveurs.
                    </p>
                  </div>
                </div>
              </div>

              {/* Code snippet */}
              <div className="bg-[#0c0e16] border border-zinc-800 rounded-xl overflow-hidden">
                <div className="p-3 bg-zinc-900/70 flex items-center justify-between border-b border-zinc-800">
                  <span className="font-mono text-[11px] text-zinc-300 flex items-center gap-2">
                    <Code className="w-3.5 h-3.5 text-sky-400" />
                    crawler-french-stream.mjs (Script Node.js autonome pour votre serveur)
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(nodeCrawlerCode);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    }}
                    className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-zinc-200 text-[10px] font-mono transition-colors"
                  >
                    {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedCode ? 'Copié !' : 'Copier le code'}
                  </button>
                </div>
                <pre className="p-4 font-mono text-[11px] text-zinc-300 overflow-x-auto">
                  {nodeCrawlerCode}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
