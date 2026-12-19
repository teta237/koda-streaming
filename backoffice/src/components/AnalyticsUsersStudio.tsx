import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Users,
  Play,
  Eye,
  Activity,
  Crown,
  Search,
  RefreshCw,
  Send,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  X,
} from 'lucide-react';

interface OverviewData {
  usersTotal: number;
  playsToday: number;
  plays7d: number;
  plays30d: number;
  onlineNow: number;
  daily: Array<{ date: string; count: number }>;
  topMedia: Array<{ mediaId: string; title: string; plays: number }>;
  leastMedia: Array<{ mediaId: string; title: string; plays: number }>;
  adultPlaysToday?: number;
  adultPlays30d?: number;
  adultTopMedia?: Array<{ mediaId: string; title: string; plays: number }>;
  adultLeastMedia?: Array<{ mediaId: string; title: string; plays: number }>;
}

interface RowUser {
  id: string;
  username: string;
  email: string;
  status: string;
  vipTier?: string;
  vipActive?: boolean;
  vipExpiresAt?: number;
  createdAt?: string;
  lastLoginAt?: string;
}

const PAGE_SIZE = 25;

export const AnalyticsUsersStudio: React.FC<{ showToast: (msg: string) => void }> = ({ showToast }) => {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<RowUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [notifyUser, setNotifyUser] = useState<RowUser | null>(null);
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyBody, setNotifyBody] = useState('');
  const [isSending, setIsSending] = useState(false);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/analytics/overview', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data.success) setOverview(data);
      }
    } catch {}
  }, []);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/admin/users?${params.toString()}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setUsers(Array.isArray(data.users) ? data.users : []);
          setTotal(Number(data.total || 0));
        }
      }
    } catch {
      showToast('⚠️ Erreur chargement des utilisateurs.');
    } finally {
      setIsLoading(false);
    }
  }, [page, q, showToast]);

  useEffect(() => {
    fetchOverview();
    const t = setInterval(fetchOverview, 30000);
    return () => clearInterval(t);
  }, [fetchOverview]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const maxDaily = Math.max(1, ...(overview?.daily || []).map((d) => d.count));

  const sendNotification = async () => {
    if (!notifyUser || !notifyTitle.trim()) {
      showToast('❌ Titre de la notification requis.');
      return;
    }
    setIsSending(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(notifyUser.id)}/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ title: notifyTitle.trim(), body: notifyBody.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(`✅ Message envoyé à ${notifyUser.username} (visible dans son application).`);
        setNotifyUser(null);
        setNotifyTitle('');
        setNotifyBody('');
      } else {
        showToast('❌ ' + (data.error || 'Échec de l’envoi.'));
      }
    } catch {
      showToast('❌ Erreur réseau lors de l’envoi.');
    } finally {
      setIsSending(false);
    }
  };

  const fmtDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fr-FR');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-violet-400" />
              ANALYTICS & UTILISATEURS INSCRITS
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Comportement des utilisateurs dans l’application : lectures, films les plus/moins vus, comptes inscrits et messages directs.
            </p>
          </div>
          <button
            onClick={() => { fetchOverview(); fetchUsers(); }}
            className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-white flex items-center gap-2 hover:bg-zinc-800 cursor-pointer self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4">
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Users className="w-3 h-3" /> Comptes inscrits</span>
            <span className="font-bebas text-2xl text-white block mt-1">{overview?.usersTotal ?? total}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Play className="w-3 h-3" /> Lectures (aujourd’hui)</span>
            <span className="font-bebas text-2xl text-white block mt-1">{overview?.playsToday ?? 0}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400">Lectures (7 jours)</span>
            <span className="font-bebas text-2xl text-white block mt-1">{overview?.plays7d ?? 0}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400">Lectures (30 jours)</span>
            <span className="font-bebas text-2xl text-white block mt-1">{overview?.plays30d ?? 0}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Activity className="w-3 h-3 text-emerald-400" /> En ligne (5 min)</span>
            <span className="font-bebas text-2xl text-emerald-400 block mt-1">{overview?.onlineNow ?? 0}</span>
          </div>
        </div>
      </div>

      {/* Daily chart */}
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5">
        <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
          <Eye className="w-5 h-5 text-sky-400" />
          LECTURES PAR JOUR (14 DERNIERS JOURS)
        </h3>
        {!overview || overview.daily.length === 0 ? (
          <p className="text-xs text-zinc-500 py-8 text-center">Aucune lecture enregistrée pour le moment — les compteurs comptent dès la prochaine lecture dans l’application (mise à jour OTA en cours).</p>
        ) : (
          <div className="flex items-end gap-1.5 h-32 mt-4">
            {overview.daily.map((d) => (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1 min-w-0" title={`${d.date} : ${d.count}`}>
                <span className="text-[9px] text-zinc-400">{d.count > 0 ? d.count : ''}</span>
                <div
                  className="w-full max-w-[28px] rounded-t-md bg-gradient-to-t from-violet-700 to-fuchsia-500"
                  style={{ height: `${Math.max(3, Math.round((d.count / maxDaily) * 96))}px` }}
                />
                <span className="text-[9px] text-zinc-500 truncate w-full text-center">{d.date.slice(5)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top / Least */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5">
          <h3 className="font-bebas text-xl text-white tracking-wide mb-4">🏆 FILMS & SÉRIES LES PLUS VUS</h3>
          {!overview || overview.topMedia.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">Aucune vue enregistrée pour le moment.</p>
          ) : (
            <div className="space-y-2">
              {overview.topMedia.map((m, idx) => (
                <div key={m.mediaId} className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-zinc-800/60">
                  <span className="text-xs font-bold text-white truncate pr-3">
                    <span className="text-amber-400 font-black mr-2">{idx + 1}.</span>{m.title}
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-500/10 text-red-400 shrink-0">{m.plays} lecture{m.plays > 1 ? 's' : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5">
          <h3 className="font-bebas text-xl text-white tracking-wide mb-4">📉 LES MOINS VUS</h3>
          {!overview || overview.leastMedia.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">Aucune donnée.</p>
          ) : (
            <div className="space-y-2">
              {overview.leastMedia.map((m) => (
                <div key={m.mediaId} className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-zinc-800/60">
                  <span className="text-xs font-bold text-zinc-300 truncate pr-3">{m.title}</span>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-500/10 text-zinc-400 shrink-0">{m.plays} lecture{m.plays !== 1 ? 's' : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* AdultZone analytics */}
      <div className="bg-[#12141d] border border-rose-500/25 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-400" />
            ADULTZONE — VIDÉOS LES PLUS / MOINS REGARDÉES
          </h3>
          <span className="text-[11px] text-zinc-400">
            Lectures adulte aujourd'hui : <strong className="text-white">{overview?.adultPlaysToday ?? 0}</strong> • 30 jours : <strong className="text-white">{overview?.adultPlays30d ?? 0}</strong>
          </span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <p className="text-[11px] font-black text-zinc-300 uppercase tracking-wider mb-2">🏆 Les plus regardées</p>
            {!overview?.adultTopMedia?.length ? (
              <p className="text-xs text-zinc-500 py-4 text-center">Aucune lecture adulte enregistrée pour le moment.</p>
            ) : (
              <div className="space-y-2">
                {overview.adultTopMedia.map((m, idx) => (
                  <div key={m.mediaId} className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-zinc-800/60">
                    <span className="text-xs font-bold text-white truncate pr-3"><span className="text-rose-400 font-black mr-2">{idx + 1}.</span>{m.title}</span>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-300 shrink-0">{m.plays} lecture{m.plays > 1 ? 's' : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="text-[11px] font-black text-zinc-300 uppercase tracking-wider mb-2">📉 Les moins regardées</p>
            {!overview?.adultLeastMedia?.length ? (
              <p className="text-xs text-zinc-500 py-4 text-center">Aucune donnée.</p>
            ) : (
              <div className="space-y-2">
                {overview.adultLeastMedia.map((m) => (
                  <div key={m.mediaId} className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-zinc-800/60">
                    <span className="text-xs font-bold text-zinc-300 truncate pr-3">{m.title}</span>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-500/10 text-zinc-400 shrink-0">{m.plays} lecture{m.plays !== 1 ? 's' : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Registered users */}
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-bebas text-xl text-white tracking-wide flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            TOUS LES COMPTES INSCRITS ({total})
          </h3>
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 gap-2">
            <Search className="w-3.5 h-3.5 text-zinc-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Rechercher nom ou e-mail..."
              className="bg-transparent text-xs text-white focus:outline-none w-48"
            />
          </div>
        </div>

        {notifyUser && (
          <div className="p-4 rounded-xl bg-violet-500/10 border border-violet-500/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-white flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-violet-300" />
                Message à {notifyUser.username} ({notifyUser.email})
              </span>
              <button onClick={() => setNotifyUser(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              maxLength={120}
              value={notifyTitle}
              onChange={(e) => setNotifyTitle(e.target.value)}
              placeholder="Titre (ex : 🎁 Code promo)"
              className="w-full bg-black/50 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-violet-400"
            />
            <textarea
              maxLength={500}
              rows={2}
              value={notifyBody}
              onChange={(e) => setNotifyBody(e.target.value)}
              placeholder="Votre message (visible dans l’application de l’utilisateur)..."
              className="w-full bg-black/50 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-violet-400 resize-none"
            />
            <button
              onClick={sendNotification}
              disabled={isSending}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSending ? 'Envoi...' : 'Envoyer le message'}</span>
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 text-[10px] uppercase">
                <th className="py-2 pr-3">Utilisateur</th>
                <th className="py-2 pr-3">Statut</th>
                <th className="py-2 pr-3">Abonnement</th>
                <th className="py-2 pr-3">Inscription</th>
                <th className="py-2 pr-3">Dernière connexion</th>
                <th className="py-2 text-right">Message direct</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {users.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-zinc-500">Aucun compte inscrit trouvé.</td></tr>
              ) : users.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-3">
                    <span className="font-bold text-white block">{u.username}</span>
                    <span className="text-zinc-400">{u.email}</span>
                  </td>
                  <td className="py-3 pr-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${u.status === 'banned' ? 'bg-rose-500/15 text-rose-300' : u.status === 'suspended' ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
                      {u.status === 'banned' ? 'BANNI' : u.status === 'suspended' ? 'SUSPENDU' : 'ACTIF'}
                    </span>
                  </td>
                  <td className="py-3 pr-3">
                    {u.vipActive ? (
                      <span className="flex items-center gap-1 text-amber-300 font-bold"><Crown className="w-3.5 h-3.5" /> VIP {u.vipTier || ''}</span>
                    ) : (
                      <span className="text-zinc-400">Gratuit</span>
                    )}
                  </td>
                  <td className="py-3 pr-3 text-zinc-300">{fmtDate(u.createdAt)}</td>
                  <td className="py-3 pr-3 text-zinc-300">{fmtDate(u.lastLoginAt)}</td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => { setNotifyUser(u); setNotifyTitle(''); setNotifyBody(''); }}
                      className="px-3 py-1.5 rounded-lg bg-violet-600/20 border border-violet-500/40 text-violet-200 text-[11px] font-bold inline-flex items-center gap-1.5 hover:bg-violet-600/40 cursor-pointer"
                    >
                      <Send className="w-3 h-3" /> <span>Message</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Page {page} / {totalPages} — {total} compte(s)</span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-white font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Précédent
            </button>
            <button
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-white font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              Suivant <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
