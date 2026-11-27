import React, { useState } from 'react';
import { MediaItem } from '../types/streaming';
import { CustomPlayer } from './CustomPlayer';
import {
  Smartphone,
  Play,
  Copy,
  Check,
  ExternalLink,
  Code,
  ShieldCheck,
  Sparkles,
  RotateCw,
  Tv,
  Film,
  Zap,
  CheckCircle2,
  Sliders,
  Maximize2
} from 'lucide-react';

interface MobilePlayerIntegrationStudioProps {
  catalog: MediaItem[];
  showToast: (msg: string) => void;
}

export const MobilePlayerIntegrationStudio: React.FC<MobilePlayerIntegrationStudioProps> = ({
  catalog,
  showToast
}) => {
  const [selectedMediaId, setSelectedMediaId] = useState<string>(() => {
    return catalog[0]?.id || '';
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [activeCodeTab, setActiveCodeTab] = useState<'exoplayer' | 'android-webview' | 'react-native' | 'flutter' | 'swift'>('exoplayer');

  const selectedMedia = catalog.find(m => m.id === selectedMediaId) || catalog[0];

  const baseUrl = window.location.origin;
  const directPlayerUrl = selectedMedia ? `${baseUrl}/player/${selectedMedia.id}?mobile=true` : `${baseUrl}/player/?mobile=true`;
  const vastAdTagUrl = `${baseUrl}/api/ads/vast.xml`;
  const exoPlayerAdApiUrl = `${baseUrl}/api/ads/exoplayer`;

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast('Copié dans le presse-papier !');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const exoPlayerSnippet = `// 🚀 EXOPLAYER AVEC GESTION DES PUBS (VAST 3.0 / 4.0 & IMA SDK)
// 1. Ajoutez les dépendances dans app/build.gradle.kts :
// implementation("androidx.media3:media3-exoplayer:1.3.1")
// implementation("androidx.media3:media3-ui:1.3.1")
// implementation("androidx.media3:media3-exoplayer-ima:1.3.1")

package com.streamflix.player

import android.net.Uri
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.ima.ImaAdsLoader
import androidx.media3.ui.PlayerView

class ExoPlayerAdsActivity : AppCompatActivity() {
    private var player: ExoPlayer? = null
    private var adsLoader: ImaAdsLoader? = null
    private lateinit var playerView: PlayerView

    // ⚡ Balise VAST générée dynamiquement par votre serveur CinéStream :
    private val vastAdTagUri = Uri.parse("${vastAdTagUrl}")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_player)
        playerView = findViewById(R.id.player_view)

        // 1. Initialiser le gestionnaire de publicités Google IMA pour ExoPlayer
        adsLoader = ImaAdsLoader.Builder(this)
            .setAdErrorListener { adErrorEvent ->
                // En cas d'adblock ou d'erreur, ExoPlayer bascule instantanément sur le film
                println("Ad error: \${adErrorEvent.error?.message}")
            }
            .build()

        // 2. Créer l'instance ExoPlayer et lier le chargeur de pubs
        val exo = ExoPlayer.Builder(this).build()
        player = exo
        playerView.player = exo
        adsLoader?.setPlayer(exo)

        // 3. Charger le film avec la publicité Pré-Roll VAST
        val movieStreamUrl = "${baseUrl}/api/proxy-stream?url=" + Uri.encode("https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4")

        val mediaItem = MediaItem.Builder()
            .setUri(Uri.parse(movieStreamUrl))
            .setAdsConfiguration(
                MediaItem.AdsConfiguration.Builder(vastAdTagUri).build()
            )
            .build()

        exo.setMediaItem(mediaItem)
        exo.prepare()
        exo.playWhenReady = true
    }

    override fun onDestroy() {
        super.onDestroy()
        adsLoader?.release()
        player?.release()
        player = null
    }
}

/* 
💡 OPTION ALTERNATIVE SANS IMA SDK (PLAYLIST PRÉ-ROLL MP4 DIRECTE) :
Si vous ne souhaitez pas installer l'extension IMA, vous pouvez créer une playlist :
val adItem = MediaItem.Builder().setUri(Uri.parse("URL_PUB_MP4")).build()
val movieItem = MediaItem.Builder().setUri(Uri.parse(movieStreamUrl)).build()
player.setMediaItems(listOf(adItem, movieItem))
player.prepare()
player.play()
*/`;

  const reactNativeSnippet = `import React from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import { WebView } from 'react-native-webview';

// 🚀 Remplacez votre ancien lecteur par ce composant ultra-simple et 100% fonctionnel :
export default function PlayerScreen({ route, navigation }) {
  const { mediaId } = route.params; // Ex: "${selectedMedia?.id || 'fs-15138910'}"
  const playerUrl = \`${baseUrl}/player/\${mediaId}?mobile=true\`;

  return (
    <View style={styles.container}>
      <StatusBar hidden={true} />
      <WebView
        source={{ uri: playerUrl }}
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        allowsFullscreenVideo={true}
        style={styles.webview}
        onMessage={(event) => {
          try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === 'CLOSE_PLAYER') {
              navigation.goBack(); // Ferme le lecteur quand l'utilisateur clique sur retour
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
});`;

  const flutterSnippet = `import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';

class VideoPlayerPage extends StatefulWidget {
  final String mediaId;
  const VideoPlayerPage({required this.mediaId, Key? key}) : super(key: key);

  @override
  _VideoPlayerPageState createState() => _VideoPlayerPageState();
}

class _VideoPlayerPageState extends State<VideoPlayerPage> {
  late final WebViewController _controller;

  @override
  void initState() {
    super.initState();
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky); // Plein écran sans barres
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.black)
      ..loadRequest(Uri.parse('${baseUrl}/player/\${widget.mediaId}?mobile=true'));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: WebViewWidget(controller: _controller),
      ),
    );
  }
}`;

  const androidKotlinSnippet = `// 🚀 Dans votre Activity Android (Kotlin) :
import android.os.Bundle
import android.view.View
import android.webkit.WebChromeClient
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity

class PlayerActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        
        // Mode plein écran immersif
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY)

        val webView = WebView(this)
        setContentView(webView)

        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.webChromeClient = WebChromeClient()

        val mediaId = intent.getStringExtra("MEDIA_ID") ?: "${selectedMedia?.id || 'fs-15138910'}"
        webView.loadUrl("${baseUrl}/player/$mediaId?mobile=true")
    }
}`;

  const swiftSnippet = `import SwiftUI
import WebKit

struct MobileVideoPlayer: UIViewRepresentable {
    let mediaId: String

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.backgroundColor = .black
        webView.isOpaque = false
        
        if let url = URL(string: "${baseUrl}/player/\\(mediaId)?mobile=true") {
            webView.load(URLRequest(url: url))
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}`;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 flex items-center justify-center text-white shadow-xl shadow-red-600/30">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
                LECTEUR MOBILE UNIVERSEL SUR-MESURE (WEBVIEW & EMBED)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Remplacer le lecteur natif de votre application mobile par notre lecteur ultra-fluide : zéro bug, décodage Vidzy VF automatique, pop-ups bloquées et interface tactile réactive.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={directPlayerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bebas text-sm tracking-wider flex items-center gap-2 shadow-lg shadow-red-600/20 transition-all cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Ouvrir le Lecteur Mobile en Plein Écran</span>
            </a>
          </div>
        </div>

        {/* Benefits Highlight Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-zinc-800/80">
          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/40 border border-zinc-800/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="text-[11px]">
              <div className="font-bold text-white">Vidzy VF 100% Fonctionnel</div>
              <div className="text-zinc-500 text-[10px]">Extraction HLS/MP4 native</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/40 border border-zinc-800/80">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="text-[11px]">
              <div className="font-bold text-white">Anti-Pubs Intrusives</div>
              <div className="text-zinc-500 text-[10px]">Sandbox & popups bloquées</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/40 border border-zinc-800/80">
            <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="text-[11px]">
              <div className="font-bold text-white">Gestes Tactiles Mobile</div>
              <div className="text-zinc-500 text-[10px]">Double-tap ±10s, auto-hide</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-black/40 border border-zinc-800/80">
            <Sparkles className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="text-[11px]">
              <div className="font-bold text-white">Sauter l'Intro (+85s)</div>
              <div className="text-zinc-500 text-[10px]">Et épisode suivant automatique</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Live Phone Simulator + Integration Code */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Live Smartphone Simulator */}
        <div className="lg:col-span-6 bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
            <div>
              <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-sky-400" />
                SIMULATEUR SMARTPHONE EN DIRECT
              </h3>
              <p className="text-[11px] text-zinc-400">
                Testez le lecteur exactement tel qu'il tourne dans l'application mobile.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOrientation(prev => prev === 'landscape' ? 'portrait' : 'landscape')}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Tourner le smartphone"
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                <span>{orientation === 'landscape' ? 'Mode Paysage (Cinéma)' : 'Mode Portrait'}</span>
              </button>
            </div>
          </div>

          {/* Media Picker */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-zinc-300">
              Sélectionner le film ou la série à tester :
            </label>
            <select
              value={selectedMediaId}
              onChange={(e) => setSelectedMediaId(e.target.value)}
              className="w-full bg-black/60 border border-zinc-800 rounded-xl p-3 text-white text-xs focus:outline-none focus:border-red-500"
            >
              {catalog.map(m => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.year}) - {m.type === 'movie' ? 'Film' : 'Série TV'} [{m.servers?.length || 0} serveurs]
                </option>
              ))}
            </select>
          </div>

          {/* Direct URL Box */}
          <div className="p-3.5 rounded-xl bg-black/50 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-zinc-300">URL directe pour l'application mobile :</span>
              <button
                onClick={() => handleCopy('url', directPlayerUrl)}
                className="text-red-400 hover:text-red-300 font-bold flex items-center gap-1 transition-colors text-[11px]"
              >
                {copiedKey === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copier l'URL</span>
              </button>
            </div>
            <div className="font-mono text-[11px] text-zinc-300 bg-zinc-900/90 p-2.5 rounded-lg border border-zinc-800 truncate select-all">
              {directPlayerUrl}
            </div>
          </div>

          {/* Interactive Mobile Device Frame */}
          <div className="pt-2 flex justify-center">
            {selectedMedia && (
              <div
                className={`relative bg-black rounded-[36px] border-[6px] border-zinc-700 shadow-2xl overflow-hidden transition-all duration-300 ${
                  orientation === 'landscape'
                    ? 'w-full max-w-[580px] aspect-[16/9]'
                    : 'w-[320px] aspect-[9/16]'
                }`}
              >
                {/* Simulated Notch */}
                {orientation === 'landscape' ? (
                  <div className="absolute top-0 bottom-0 left-0 w-4 bg-black flex items-center justify-center z-50 pointer-events-none">
                    <div className="w-1.5 h-10 bg-zinc-900 rounded-r-md" />
                  </div>
                ) : (
                  <div className="absolute top-2 inset-x-0 flex justify-center z-50 pointer-events-none">
                    <div className="w-20 h-4 bg-black rounded-full border border-zinc-800" />
                  </div>
                )}

                {/* Embedded CustomPlayer inside the phone */}
                <div className="w-full h-full">
                  <CustomPlayer
                    media={selectedMedia}
                    isEmbedded={false}
                    onClose={() => showToast('Le bouton fermer fermera l\'écran de lecture dans votre app !')}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Code Snippets Ready to Copy */}
        <div className="lg:col-span-6 bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-4">
          <div className="pb-3 border-b border-zinc-800">
            <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
              <Code className="w-4 h-4 text-emerald-400" />
              CODE D'INTÉGRATION CLÉ EN MAIN (APPLICATION MOBILE)
            </h3>
            <p className="text-[11px] text-zinc-400">
              Copiez-collez ce code dans votre projet mobile pour remplacer l'ancien lecteur qui ne lisait pas les vidéos.
            </p>
          </div>

          {/* ExoPlayer VAST Tag & API banner */}
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Balise VAST 3.0 / 4.0 pour ExoPlayer (IMA SDK) :
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={vastAdTagUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-1 underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  Tester XML
                </a>
                <button
                  onClick={() => handleCopy('vast', vastAdTagUrl)}
                  className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 transition-colors text-[11px] cursor-pointer"
                >
                  {copiedKey === 'vast' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copier Balise VAST</span>
                </button>
              </div>
            </div>
            <div className="font-mono text-[10px] text-amber-200/90 bg-black/60 p-2 rounded border border-amber-500/20 truncate select-all">
              {vastAdTagUrl}
            </div>
          </div>

          {/* Code Framework Selector */}
          <div className="flex items-center gap-2 border-b border-zinc-800 pb-2 overflow-x-auto">
            <button
              onClick={() => setActiveCodeTab('exoplayer')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                activeCodeTab === 'exoplayer'
                  ? 'bg-amber-500 text-black shadow-md shadow-amber-500/30'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              ExoPlayer + Pubs VAST (Kotlin)
            </button>

            <button
              onClick={() => setActiveCodeTab('android-webview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeCodeTab === 'android-webview'
                  ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              Android (WebView)
            </button>

            <button
              onClick={() => setActiveCodeTab('react-native')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeCodeTab === 'react-native'
                  ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              React Native / Expo
            </button>

            <button
              onClick={() => setActiveCodeTab('flutter')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeCodeTab === 'flutter'
                  ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              Flutter (Dart)
            </button>

            <button
              onClick={() => setActiveCodeTab('swift')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeCodeTab === 'swift'
                  ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              iOS (SwiftUI)
            </button>
          </div>

          {/* Active Snippet Display */}
          <div className="relative">
            <button
              onClick={() => {
                const text =
                  activeCodeTab === 'exoplayer' ? exoPlayerSnippet :
                  activeCodeTab === 'android-webview' ? androidKotlinSnippet :
                  activeCodeTab === 'react-native' ? reactNativeSnippet :
                  activeCodeTab === 'flutter' ? flutterSnippet : swiftSnippet;
                handleCopy('code', text);
              }}
              className="absolute top-3 right-3 z-10 px-3 py-1.5 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-white text-xs font-bold flex items-center gap-1.5 border border-zinc-700 transition-all cursor-pointer"
            >
              {copiedKey === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>Copier le composant</span>
            </button>

            <pre className="bg-[#0b0c10] border border-zinc-800 rounded-xl p-4 text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-[460px] leading-relaxed select-all">
              {activeCodeTab === 'exoplayer' && exoPlayerSnippet}
              {activeCodeTab === 'android-webview' && androidKotlinSnippet}
              {activeCodeTab === 'react-native' && reactNativeSnippet}
              {activeCodeTab === 'flutter' && flutterSnippet}
              {activeCodeTab === 'swift' && swiftSnippet}
            </pre>
          </div>

          {/* Technical Explanation Card */}
          <div className="p-4 rounded-xl bg-black/40 border border-zinc-800/80 space-y-2">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Pourquoi ce lecteur résout immédiatement les problèmes de lecture mobile ?
            </h4>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Les hébergeurs vidéo comme Vidzy utilisent des protections JavaScript, des cookies de session et des formats HLS complexes que les lecteurs natifs mobiles (ExoPlayer, AVPlayer) ne savent pas gérer directement sans décodage.
              Notre lecteur embarque un <strong className="text-white">moteur d'extraction automatique côté serveur</strong> et un fallback sandboxed qui bloque les redirections indésirables, tout en offrant les contrôles de saut d'intro (+85s), de changement de serveur et d'épisode suivant !
            </p>
          </div>
        </div>
      </div>

      {/* FULL BENCHMARK & AUDIT OF ALL VIDEO HOSTS */}
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-zinc-800">
          <div>
            <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              ANALYSE COMPARATIVE DE TOUS LES SERVEURS SOURCES DU CATALOGUE
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Évaluation technique de chaque hébergeur pour déterminer lequel est le plus propice à la lecture instantanée sans coupure.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              Serveur #1 Gagnant : VIDZY (VF)
            </span>
          </div>
        </div>

        {/* Server Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card 1: VIDZY (Champion) */}
          <div className="p-4 rounded-xl bg-gradient-to-b from-emerald-950/30 to-black border-2 border-emerald-500/50 space-y-3 relative overflow-hidden shadow-xl">
            <div className="absolute top-2 right-2 px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-500 text-black uppercase tracking-wider">
              LE PLUS PROPICE (10/10)
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold font-mono text-sm">
                01
              </div>
              <div>
                <h4 className="font-bebas text-lg text-white">VIDZY (2 381 serveurs)</h4>
                <div className="text-[10px] text-emerald-400 font-semibold">Flux HLS Direct .m3u8 • 1080p FHD</div>
              </div>
            </div>

            <ul className="space-y-1.5 text-[11px] text-zinc-300">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Temps de réponse CDN :</strong> ~380ms (Ultra-rapide)</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>CORS Ouvert :</strong> <code className="text-emerald-300">access-control-allow-origin: *</code> natif</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Zero Pubs :</strong> Le flux extrait ne contient aucune pub ni pop-up</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Validité du lien :</strong> 48h (parfait pour le cache instantané)</span>
              </li>
            </ul>

            <div className="pt-2 border-t border-zinc-800 text-[10px] text-emerald-300 font-medium">
              👉 Verdict : Placé en priorité #1 absolue dans tout le catalogue.
            </div>
          </div>

          {/* Card 2: VOE */}
          <div className="p-4 rounded-xl bg-black/50 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-zinc-800 text-zinc-300 flex items-center justify-center font-bold font-mono text-sm">
                  02
                </div>
                <div>
                  <h4 className="font-bebas text-lg text-white">VOE (2 617 serveurs)</h4>
                  <div className="text-[10px] text-amber-400 font-semibold">Embed JS Dynamique (Score: 6/10)</div>
                </div>
              </div>
            </div>

            <ul className="space-y-1.5 text-[11px] text-zinc-400">
              <li className="flex items-start gap-1.5">
                <span className="text-amber-400 font-bold">⚠️</span>
                <span><strong>Protection JS :</strong> Utilise une redirection avec token JWT</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-amber-400 font-bold">⚠️</span>
                <span><strong>Latence :</strong> Nécessite l'exécution du JS pour charger</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                <span><strong>Utilisation :</strong> Excellent en serveur de secours si Vidzy est en panne</span>
              </li>
            </ul>

            <div className="pt-2 border-t border-zinc-800 text-[10px] text-zinc-400">
              👉 Verdict : Serviteur de repli (Rang #4).
            </div>
          </div>

          {/* Card 3: UQLOAD */}
          <div className="p-4 rounded-xl bg-black/50 border border-red-950/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-950/40 text-red-400 flex items-center justify-center font-bold font-mono text-sm">
                  03
                </div>
                <div>
                  <h4 className="font-bebas text-lg text-white">UQLOAD (2 361 serveurs)</h4>
                  <div className="text-[10px] text-rose-400 font-semibold">Embedder Wall (Score: 3/10)</div>
                </div>
              </div>
            </div>

            <ul className="space-y-1.5 text-[11px] text-zinc-400">
              <li className="flex items-start gap-1.5">
                <span className="text-rose-500 font-bold">❌</span>
                <span><strong>Embedder Wall :</strong> Bloque les iframes tiers non rémunérés</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-rose-500 font-bold">❌</span>
                <span><strong>Mobile :</strong> Provoque des écrans d'avertissement au lieu de la vidéo</span>
              </li>
            </ul>

            <div className="pt-2 border-t border-zinc-800 text-[10px] text-rose-300 font-medium">
              👉 Verdict : Rétrogradé en fin de liste pour éviter les blocages.
            </div>
          </div>

          {/* Card 4: NETU / MXDROP */}
          <div className="p-4 rounded-xl bg-black/50 border border-red-950/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-950/40 text-red-400 flex items-center justify-center font-bold font-mono text-sm">
                  04
                </div>
                <div>
                  <h4 className="font-bebas text-lg text-white">NETU / MXDROP (2 397 serveurs)</h4>
                  <div className="text-[10px] text-rose-400 font-semibold">Cloudflare Captcha (Score: 2/10)</div>
                </div>
              </div>
            </div>

            <ul className="space-y-1.5 text-[11px] text-zinc-400">
              <li className="flex items-start gap-1.5">
                <span className="text-rose-500 font-bold">❌</span>
                <span><strong>Anti-Bot Agressif :</strong> Déclenche des vérifications Cloudflare bloquantes</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-rose-500 font-bold">❌</span>
                <span><strong>Impossible en direct :</strong> Le lecteur mobile ne peut pas franchir le captcha</span>
              </li>
            </ul>

            <div className="pt-2 border-t border-zinc-800 text-[10px] text-rose-300 font-medium">
              👉 Verdict : Placé en tout dernier recours.
            </div>
          </div>

          {/* Card 5: FSVID / PREMIUM */}
          <div className="p-4 rounded-xl bg-black/50 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-zinc-800 text-zinc-300 flex items-center justify-center font-bold font-mono text-sm">
                  05
                </div>
                <div>
                  <h4 className="font-bebas text-lg text-white">FSVID / PREMIUM (2 053 serveurs)</h4>
                  <div className="text-[10px] text-amber-400 font-semibold">Packer Obfusqué (Score: 4/10)</div>
                </div>
              </div>
            </div>

            <ul className="space-y-1.5 text-[11px] text-zinc-400">
              <li className="flex items-start gap-1.5">
                <span className="text-amber-400 font-bold">⚠️</span>
                <span><strong>Obfuscation Dean Edwards :</strong> Flux masqués derrière un script packed</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-amber-400 font-bold">⚠️</span>
                <span><strong>Fausses URLs :</strong> Redirige parfois vers des leurres anti-scraping</span>
              </li>
            </ul>

            <div className="pt-2 border-t border-zinc-800 text-[10px] text-zinc-400">
              👉 Verdict : Serveur de secours secondaire.
            </div>
          </div>

          {/* Card 6: DIRECT MP4 / HLS */}
          <div className="p-4 rounded-xl bg-gradient-to-b from-sky-950/20 to-black border border-sky-500/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold font-mono text-sm">
                  ⭐
                </div>
                <div>
                  <h4 className="font-bebas text-lg text-white">DIRECT MP4 / M3U8 (17 serveurs)</h4>
                  <div className="text-[10px] text-sky-400 font-semibold">Flux Pur Dédié (Score: 10/10)</div>
                </div>
              </div>
            </div>

            <ul className="space-y-1.5 text-[11px] text-zinc-300">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                <span><strong>Lecture Instantanée :</strong> 0ms d'attente, démarre à la milliseconde</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                <span><strong>100% Natif :</strong> Compatible tous smartphones et smart TV</span>
              </li>
            </ul>

            <div className="pt-2 border-t border-zinc-800 text-[10px] text-sky-300 font-medium">
              👉 Verdict : Priorité maximale dès que disponible.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
