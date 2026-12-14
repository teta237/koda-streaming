import React, { useState } from 'react';
import {
  X,
  Crown,
  ShieldCheck,
  HardDrive,
  Globe,
  Film,
  Trash2,
  Mail,
  Clock,
  LogOut,
  UserPlus,
  LogIn,
  DownloadCloud,
  ChevronRight,
} from 'lucide-react';
import { authenticateAccount } from '../services/api';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  createdAt?: string;
  vipTier?: string;
  vipExpiresAt: number;
  vipActive: boolean;
  vipRemainingMs: number;
  entitlements?: {
    tier: string;
    vipActive: boolean;
    vipExpiresAt: number;
    vipRemainingMs: number;
    noAds: boolean;
    hd4K: boolean;
    unlimitedDownloads: boolean;
    dailyDownloadsLimit: number;
    adultZoneUnlimited: boolean;
    pipMode: boolean;
    paymentProvider: string;
    paymentConfigured: boolean;
  };
}

interface AccountDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isVip: boolean;
  authUser: AuthUser | null;
  onAuthSuccess: (user: AuthUser, token?: string) => void;
  onLogout: () => void;
  onOpenSubscriptions: () => void;
  onOpenDownloads?: () => void;
  downloadsCount?: number;
  onClearHistory: () => void;
  historyCount: number;
  favoritesCount: number;
}

function formatVipRemaining(ms: number): string {
  if (!ms || ms <= 0) return 'Expiré';
  const totalMins = Math.floor(ms / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hours}h ${mins.toString().padStart(2, '0')}m restantes`;
}

export const AccountDrawer: React.FC<AccountDrawerProps> = ({
  isOpen,
  onClose,
  isVip,
  authUser,
  onAuthSuccess,
  onLogout,
  onOpenSubscriptions,
  onOpenDownloads,
  downloadsCount = 0,
  onClearHistory,
  historyCount,
  favoritesCount,
}) => {
  const [authMode, setAuthMode] = useState<'register' | 'login' | null>(null);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [welcomeMsg, setWelcomeMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setWelcomeMsg(null);
    setIsSubmitting(true);
    try {
      const payload = authMode === 'register' ? { username, email, password } : { email, password };
      const { ok, data } = await authenticateAccount(authMode || 'login', payload);
      if (!ok || !data?.success || !data?.user) {
        setAuthError(data?.error || 'Erreur lors de la connexion.');
        return;
      }
      onAuthSuccess(data.user, data.token);
      setWelcomeMsg(data.message || `Bienvenue, ${data.user.username} !`);
      setTimeout(() => setWelcomeMsg(null), 4000);
      setAuthMode(null);
      setUsername('');
      setEmail('');
      setPassword('');
    } catch {
      setAuthError('Serveur inaccessible. Réessayez.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex select-none animate-fadeIn">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
      />

      <div className="relative w-[88%] max-w-[350px] h-full bg-[#0a0d14] text-white p-4 overflow-y-auto no-scrollbar shadow-2xl flex flex-col justify-between border-r border-white/10 animate-slideRight">
        <div className="space-y-4">
          {/* En-tête sobre */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <span className="text-base font-black tracking-tight text-white">
              Mon Compte
            </span>
            <button
              onClick={onClose}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {welcomeMsg && (
            <div className="p-3 rounded-xl bg-white/5 border border-emerald-500/30 text-xs font-bold text-emerald-300">
              {welcomeMsg}
            </div>
          )}

          {/* 1. FICHE COMPTE */}
          <div className="p-3.5 rounded-2xl bg-[#121824] border border-white/10 space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white font-black text-base shrink-0">
                {authUser ? authUser.username.charAt(0).toUpperCase() : '👤'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-black text-white truncate">
                    {authUser ? authUser.username : 'Compte Gratuit'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-white/10 text-slate-200">
                    {isVip ? 'VIP' : 'GRATUIT'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                  <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                  <span>{authUser ? authUser.email : 'Aucun email enregistré'}</span>
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-400">
              {authUser && authUser.vipActive ? (
                <span className="flex items-center gap-1 text-emerald-400 font-bold">
                  <Clock className="w-3 h-3" />
                  <span>VIP 48h : {formatVipRemaining(authUser.vipRemainingMs)}</span>
                </span>
              ) : (
                <span>{authUser ? `Bienvenue, ${authUser.username}` : 'Mode invité (publicités actives)'}</span>
              )}
              {authUser && (
                <button
                  onClick={() => {
                    setWelcomeMsg(null);
                    onLogout();
                  }}
                  className="text-slate-300 hover:text-white font-bold flex items-center gap-1"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Déconnexion</span>
                </button>
              )}
            </div>
          </div>

          {/* 2. INSCRIPTION / CONNEXION = 48H VIP GRATUIT */}
          {!authUser && (
            <div className="p-3.5 rounded-2xl bg-[#121824] border border-white/15 space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-slate-200" />
                <span className="text-xs font-black text-white">
                  Créez un compte pour 48h VIP offert
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Créez votre compte pour activer 48 heures en mode VIP sans publicité et gérer votre abonnement.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setAuthError(null);
                    setAuthMode('register');
                  }}
                  className="flex-1 py-2 rounded-xl bg-white text-black font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Créer un compte</span>
                </button>
                <button
                  onClick={() => {
                    setAuthError(null);
                    setAuthMode('login');
                  }}
                  className="px-3 py-2 rounded-xl bg-white/10 text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Connexion</span>
                </button>
              </div>
            </div>
          )}

          {/* FORMULAIRE INSCRIPTION / CONNEXION */}
          {authMode && !authUser && (
            <form onSubmit={handleAuthSubmit} className="p-3.5 rounded-2xl bg-[#121824] border border-white/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-white">
                  {authMode === 'register' ? 'Créer un compte (48h VIP)' : 'Connexion'}
                </span>
                <button type="button" onClick={() => setAuthMode(null)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {authMode === 'register' && (
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nom d'utilisateur"
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-white/40"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Adresse email"
                className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-white/40"
              />
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mot de passe (4+ caractères)"
                className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-white/40"
              />

              {authError && <p className="text-[11px] text-rose-400 font-bold">{authError}</p>}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-white text-black font-black text-xs cursor-pointer disabled:opacity-60"
              >
                {isSubmitting
                  ? 'Enregistrement...'
                  : authMode === 'register'
                    ? 'Valider et activer 48h VIP'
                    : 'Se connecter'}
              </button>
            </form>
          )}

          {/* 2b. TÉLÉCHARGEMENTS (AVANT MON ABONNEMENT) */}
          {onOpenDownloads && (
            <button
              onClick={() => {
                onOpenDownloads();
                onClose();
              }}
              className="w-full p-3.5 rounded-2xl bg-[#121824] hover:bg-[#182032] border border-white/10 flex items-center justify-between transition-colors active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                  <DownloadCloud className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold text-white">Téléchargements</div>
                  <div className="text-[10px] text-slate-400">
                    {isVip ? 'Illimité (VIP)' : `${Math.min(2, downloadsCount)} / 2 gratuits`} • Hors-ligne
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {downloadsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-black text-[10px] font-black">
                    {downloadsCount}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </button>
          )}

          {/* 3. ABONNEMENT & PAIEMENT */}
          <div className="p-3.5 rounded-2xl bg-[#121824] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-slate-300" />
                <span className="text-xs font-bold text-white">Abonnement</span>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/10 text-slate-200">
                {isVip ? 'VIP ACTIF' : 'GRATUIT'}
              </span>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isVip
                ? 'Mode VIP activé : lecture sans publicité et qualité 4K Ultra HD active (se désactive automatiquement à la fin des 48h sauf passage Pro).'
                : 'Mode gratuit : créez un compte pour profiter de 48h VIP ou souscrire un abonnement.'}
            </p>

            {authUser && authUser.vipActive && authUser.vipRemainingMs < 12 * 3600 * 1000 && (
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-[11px] text-amber-200 font-semibold">
                Votre essai VIP 48h expire bientôt ({formatVipRemaining(authUser.vipRemainingMs)}). Passez à la version Pro pour conserver la 4K et zéro pub !
              </div>
            )}

            <button
              onClick={() => {
                if (!authUser) {
                  setAuthError(null);
                  setAuthMode('register');
                  return;
                }
                onOpenSubscriptions();
                onClose();
              }}
              className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-center text-xs font-bold text-white"
            >
              {authUser ? 'Gérer mon abonnement & paiement >' : 'Créer un compte pour activer VIP >'}
            </button>
          </div>

          {/* 4. PRÉFÉRENCES DE LECTURE */}
          <div className="space-y-1.5">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
              Paramètres & Préférences de lecture
            </h4>

            <div className="bg-[#121824] rounded-xl p-2 border border-white/10 space-y-1">
              <div className="flex items-center justify-between p-2 rounded-lg">
                <div className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-200">Qualité par défaut</span>
                </div>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded ${
                    isVip
                      ? 'text-amber-300 bg-amber-400/15 border border-amber-400/30 font-black'
                      : 'text-slate-200 bg-white/10'
                  }`}
                >
                  {isVip ? '4K Ultra HD' : '720p'}
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-200">Langue audio</span>
                </div>
                <span className="text-xs font-bold text-slate-200 bg-white/10 px-2 py-0.5 rounded">
                  VF (Français)
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-200">Bloqueur de pubs</span>
                </div>
                <span className={`text-xs font-bold ${isVip ? 'text-emerald-400' : 'text-slate-300'}`}>
                  {isVip ? 'Actif (Zéro pub)' : 'Publicité active'}
                </span>
              </div>
            </div>
          </div>

          {/* 5. STOCKAGE & CACHE */}
          <div className="space-y-1.5">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
              Stockage & Cache local
            </h4>

            <div className="bg-[#121824] rounded-xl p-3 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                  <span>Titres enregistrés</span>
                </span>
                <span className="font-bold text-white">{historyCount + favoritesCount} éléments</span>
              </div>

              <button
                onClick={() => {
                  onClearHistory();
                  alert('Le cache et l\'historique de lecture ont été vidés.');
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>Vider le cache de l'application</span>
              </button>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-white/10 text-center">
          <p className="text-[10px] text-slate-500 font-medium">Koda Streaming • Android Native</p>
        </div>
      </div>
    </div>
  );
};
