import React from 'react';
import {
  X,
  User,
  Crown,
  ShieldCheck,
  HardDrive,
  Globe,
  Film,
  Sparkles,
  Info,
  CheckCircle2,
  Trash2,
  ChevronRight,
  Sliders,
  DownloadCloud,
  Mail,
  Calendar,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';

interface AccountDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isVip: boolean;
  onToggleVip: () => void;
  onOpenSubscriptions: () => void;
  onClearHistory: () => void;
  historyCount: number;
  favoritesCount: number;
}

export const AccountDrawer: React.FC<AccountDrawerProps> = ({
  isOpen,
  onClose,
  isVip,
  onToggleVip,
  onOpenSubscriptions,
  onClearHistory,
  historyCount,
  favoritesCount,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex select-none animate-fadeIn">
      {/* Fond obscurci cliquable */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
      />

      {/* Conteneur du tiroir latéral */}
      <div className="relative w-[88%] max-w-[350px] h-full bg-[#0a0d14] text-white p-4 overflow-y-auto no-scrollbar shadow-2xl flex flex-col justify-between border-r border-white/10 animate-slideRight">
        <div className="space-y-4">
          {/* En-tête : Titre + Croix de fermeture */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-400 to-emerald-400 flex items-center justify-center shadow-md">
                <span className="text-black text-xs font-black">▶</span>
              </div>
              <span className="text-base font-black tracking-tight text-white">
                Mon <span className="text-emerald-400">Compte</span>
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 1. FICHE UTILISATEUR COMPLÈTE */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#121824] to-[#182335] border border-white/10 shadow-lg space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-amber-400 to-emerald-400 p-0.5 flex-shrink-0 shadow-md">
                <div className="w-full h-full rounded-full bg-[#0d121c] flex items-center justify-center text-white font-black text-base">
                  👤
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-black text-white truncate">Alexandre D.</h3>
                  <span className={`px-2 py-0.2 rounded-full text-[9px] font-black uppercase tracking-wider ${
                    isVip ? 'bg-amber-400 text-black shadow-sm' : 'bg-slate-700 text-slate-200'
                  }`}>
                    {isVip ? 'VIP 4K' : 'MEMBRE'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                  <Mail className="w-3 h-3 text-slate-500" />
                  <span>alexandre.stream@cinestream.fr</span>
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-500" />
                <span>Inscrit en Novembre 2026</span>
              </span>
              <span className="text-emerald-400 font-bold">Compte Actif</span>
            </div>
          </div>

          {/* 2. STATUT DE L'ABONNEMENT ET INTERRUPTEUR VIP IMMÉDIAT */}
          <div className={`p-3.5 rounded-2xl border transition-all shadow-md ${
            isVip
              ? 'bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-600/20 border-amber-500/40'
              : 'bg-[#121824] border-white/10'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Crown className={`w-4 h-4 ${isVip ? 'text-amber-400 fill-amber-400' : 'text-slate-400'}`} />
                <span className="text-xs font-bold text-white">Formule d'abonnement</span>
              </div>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                isVip ? 'bg-amber-400 text-black shadow-sm' : 'bg-white/10 text-slate-300'
              }`}>
                {isVip ? 'VIP ILLIMITÉ' : 'GRATUIT'}
              </span>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed mb-3">
              {isVip
                ? '🌟 Mode VIP Actif : 100% zéro publicité, flux 4K Ultra HD activés et serveurs prioritaires.'
                : 'Mode Gratuit : Publicités natives de 5 secondes actives avant vos vidéos.'}
            </p>

            {/* INTERRUPTEUR À BASCULE 1-CLIC POUR TESTER FACILEMENT */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-white/10 mb-2">
              <div>
                <span className="text-xs font-bold text-white block">Mode VIP (Sans Pub)</span>
                <span className="text-[10px] text-slate-400">
                  {isVip ? 'Publicités désactivées' : 'Publicités actives'}
                </span>
              </div>

              <button
                onClick={onToggleVip}
                className={`w-12 h-6 rounded-full transition-colors relative flex items-center p-0.5 ${
                  isVip ? 'bg-amber-400' : 'bg-slate-700'
                }`}
                title="Basculer le mode VIP"
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                    isVip ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <button
              onClick={() => {
                onOpenSubscriptions();
                onClose();
              }}
              className="w-full py-1.5 text-center text-xs font-bold text-amber-300 hover:text-amber-200 hover:underline"
            >
              Voir la grille des forfaits &amp; tarifs &gt;
            </button>
          </div>

          {/* 3. PRÉFÉRENCES PAR DÉFAUT */}
          <div className="space-y-1.5">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
              Paramètres & Préférences de lecture
            </h4>

            <div className="bg-[#121824]/80 rounded-xl p-2 border border-white/5 space-y-1">
              <div className="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors">
                <div className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-semibold text-slate-200">Qualité par défaut</span>
                </div>
                <span className="text-xs font-black text-amber-300 bg-amber-400/10 border border-amber-400/30 px-2 py-0.5 rounded">
                  4K Ultra HD
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-semibold text-slate-200">Langue audio</span>
                </div>
                <span className="text-xs font-bold text-cyan-300 bg-cyan-400/10 px-2 py-0.5 rounded">
                  VF (Français)
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-semibold text-slate-200">Bloqueur de pubs</span>
                </div>
                <span className={`text-xs font-bold ${isVip ? 'text-emerald-400' : 'text-slate-400'}`}>
                  {isVip ? 'Actif (Zéro pub)' : 'Pubs natives'}
                </span>
              </div>
            </div>
          </div>

          {/* 4. STOCKAGE & HISTORIQUE */}
          <div className="space-y-1.5">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
              Stockage & Cache local
            </h4>

            <div className="bg-[#121824]/80 rounded-xl p-3 border border-white/5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                  <span>Titres enregistrés</span>
                </span>
                <span className="font-bold text-white">
                  {historyCount + favoritesCount} éléments sauvegardés
                </span>
              </div>

              <button
                onClick={() => {
                  onClearHistory();
                  alert('Le cache et l\'historique de lecture ont été vidés avec succès.');
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>Vider le cache de l'application</span>
              </button>
            </div>
          </div>
        </div>

        {/* Pied de page du tiroir */}
        <div className="pt-3 border-t border-white/10 text-center space-y-1">
          <p className="text-[10px] text-slate-500 font-medium">
            Koda Streaming • v2.4.0 (Android Native)
          </p>
          <p className="text-[9px] text-slate-600">
            Serveur API : Connecté (Port 3005) • Langue : Français
          </p>
        </div>
      </div>
    </div>
  );
};
