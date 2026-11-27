import React, { useState } from 'react';
import { getBaseApiUrl, setBaseApiUrl, pingBackOffice } from '../services/api';
import {
  Server,
  ShieldCheck,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  Smartphone,
  Radio,
  Sliders,
  Sparkles
} from 'lucide-react';

interface SettingsScreenProps {
  serverStatus: { ok: boolean; message: string; latencyMs: number };
  onRefreshData: () => void;
  isSimulatorFrame: boolean;
  onToggleSimulatorFrame: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  serverStatus,
  onRefreshData,
  isSimulatorFrame,
  onToggleSimulatorFrame,
}) => {
  const [customUrl, setCustomUrl] = useState<string>(getBaseApiUrl());
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSaveAndTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    setBaseApiUrl(customUrl);
    const res = await pingBackOffice();
    setIsTesting(false);
    setTestResult(res);
    onRefreshData();
  };

  return (
    <div className="w-full min-h-screen px-4 pt-3 pb-24 max-w-md mx-auto select-none">
      {/* Title */}
      <div className="mb-4">
        <h1 className="text-xl font-black text-white">Connexion Back-Office</h1>
        <p className="text-xs text-slate-400">Paramètres réseau et synchronisation de l'application</p>
      </div>

      {/* 1. SERVER STATUS CARD */}
      <div className={`p-4 rounded-2xl border mb-5 ${
        serverStatus.ok
          ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
          : 'bg-amber-950/20 border-amber-500/30 text-amber-300'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            serverStatus.ok ? 'bg-emerald-500/20' : 'bg-amber-500/20'
          }`}>
            <Server className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${serverStatus.ok ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <h3 className="text-sm font-bold text-white">
                {serverStatus.ok ? 'Back-Office Connecté' : 'Mode Hors-Ligne'}
              </h3>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {serverStatus.message} {serverStatus.latencyMs > 0 && `(${serverStatus.latencyMs} ms)`}
            </p>
          </div>
        </div>
      </div>

      {/* 2. SERVER URL CONFIGURATION */}
      <div className="p-4 rounded-2xl bg-white/5 border border-white/5 mb-5 space-y-3">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
          <Radio className="w-4 h-4 text-cyan-400" />
          <span>Adresse du serveur Back-Office</span>
        </h3>
        <p className="text-[11px] text-slate-400">
          Par défaut, l'application utilise le proxy local (<code className="text-cyan-300 bg-white/5 px-1 rounded">localhost:3005</code>).
          Pour tester sur un smartphone physique sur le même WiFi, entrez l'IP locale de votre machine (ex: <code className="text-cyan-300 bg-white/5 px-1 rounded">http://192.168.1.50:3005</code>).
        </p>

        <div>
          <input
            type="text"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="http://localhost:3005 (ou laisser vide pour proxy)"
            className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>

        <button
          onClick={handleSaveAndTest}
          disabled={isTesting}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 active:scale-98 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
          <span>{isTesting ? 'Test en cours...' : 'Tester et Synchroniser'}</span>
        </button>

        {testResult && (
          <div className={`p-2.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
            testResult.ok ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-500/20' : 'bg-rose-950/40 text-rose-300 border border-rose-500/20'
          }`}>
            {testResult.ok ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{testResult.message}</span>
          </div>
        )}
      </div>

      {/* 3. SIMULATOR DISPLAY TOGGLE */}
      <div className="p-4 rounded-2xl bg-white/5 border border-white/5 mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-5 h-5 text-cyan-400" />
          <div>
            <h4 className="text-xs font-bold text-white">Cadre Simulateur Mobile</h4>
            <p className="text-[10px] text-slate-400">Afficher la coque smartphone réaliste à l'écran</p>
          </div>
        </div>
        <button
          onClick={onToggleSimulatorFrame}
          className={`w-12 h-6 rounded-full transition-colors relative ${
            isSimulatorFrame ? 'bg-cyan-500' : 'bg-white/20'
          }`}
        >
          <span
            className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
              isSimulatorFrame ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* 4. SECURITY & ANTI-AD BADGE */}
      <div className="p-4 rounded-2xl bg-cyan-950/20 border border-cyan-500/20">
        <div className="flex items-center gap-2.5 mb-1.5">
          <ShieldCheck className="w-5 h-5 text-cyan-400" />
          <h4 className="text-xs font-bold text-white">Bouclier Anti-Pub Natif Actif</h4>
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed">
          Le lecteur de SwimBox filtre les flux vidéo à la source. Toutes les redirections intempestives, bannières et fenêtres popups générées par les hébergeurs de vidéos externes sont totalement bloquées.
        </p>
      </div>
    </div>
  );
};
