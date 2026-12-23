import React, { useState, useEffect } from 'react';
import {
  Users,
  Crown,
  Ban,
  ShieldAlert,
  Trash2,
  Edit3,
  Check,
  X,
  RefreshCw,
  MessageSquare,
  Search,
  UserCheck,
  Clock,
} from 'lucide-react';

interface AdminUser {
  id: string;
  username: string;
  email: string;
  status: 'active' | 'suspended' | 'banned';
  banReason?: string;
  createdAt: string;
  lastLoginAt?: string;
  vipExpiresAt: number;
  vipActive: boolean;
  vipRemainingMs: number;
}

interface AdminComment {
  id: string;
  mediaId: string;
  mediaTitle: string;
  author: string;
  text: string;
  rating: number;
  createdAt: string;
  likes: number;
  replies?: { id: string; author: string; text: string; createdAt: string; likes: number }[];
}

interface UsersAndModerationStudioProps {
  showToast: (msg: string) => void;
}

function formatVipMs(ms: number): string {
  if (!ms || ms <= 0) return 'Inactif';
  const totalMins = Math.floor(ms / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}j ${hours}h`;
  return `${hours}h ${mins.toString().padStart(2, '0')}m`;
}

export const UsersAndModerationStudio: React.FC<UsersAndModerationStudioProps> = ({ showToast }) => {
  const [subTab, setSubTab] = useState<'users' | 'comments'>('users');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'vip' | 'banned'>('all');

  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');

  const [editingComment, setEditingComment] = useState<{ mediaId: string; id: string; text: string } | null>(null);

  const fetchAll = async () => {
    setIsLoading(true);
    try {
      const [uRes, cRes] = await Promise.all([
        fetch('/api/admin/users'),
        fetch('/api/admin/comments'),
      ]);
      if (uRes.ok) {
        const uData = await uRes.json();
        if (uData.success) setUsers(uData.users || []);
      }
      if (cRes.ok) {
        const cData = await cRes.json();
        if (cData.success) setComments(cData.comments || []);
      }
    } catch {
      showToast('⚠️ Erreur chargement des comptes et commentaires.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    const timer = setInterval(fetchAll, 15000);
    return () => clearInterval(timer);
  }, []);

  const updateUser = async (id: string, body: Record<string, any>, toastMsg: string) => {
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        showToast(toastMsg);
        fetchAll();
      } else {
        showToast('❌ ' + (data.error || 'Échec'));
      }
    } catch {
      showToast('❌ Erreur réseau');
    }
  };

  const bulkRevokeVip = async () => {
    const ok = confirm(
      `Passer tous les comptes gratuits/essai en mode Gratuit (les abonnés payants restent VIP) ?\n\nCes comptes verront immédiatement les publicités activées.`
    );
    if (!ok) return;
    try {
      const res = await fetch('/api/admin/users/bulk-revoke-vip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includePaid: false }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`✅ ${data.updatedCount} compte(s) passé(s) en mode Gratuit.`);
        fetchAll();
      } else {
        showToast('❌ ' + (data.error || 'Échec'));
      }
    } catch {
      showToast('❌ Erreur réseau');
    }
  };

  const deleteUser = async (user: AdminUser) => {
    if (!confirm(`Supprimer définitivement le compte "${user.username}" (${user.email}) ?`)) return;
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showToast(`🗑️ Compte ${user.username} supprimé (Local + Firestore).`);
        fetchAll();
      }
    } catch {}
  };

  const saveEditComment = async () => {
    if (!editingComment) return;
    try {
      const res = await fetch(
        `/api/admin/comments/${encodeURIComponent(editingComment.mediaId)}/${encodeURIComponent(editingComment.id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: editingComment.text }),
        }
      );
      const data = await res.json();
      if (data.success) {
        showToast('✅ Commentaire modifié.');
        setEditingComment(null);
        fetchAll();
      }
    } catch {}
  };

  const deleteComment = async (mediaId: string, commentId: string) => {
    if (!confirm('Supprimer ce commentaire ?')) return;
    try {
      const res = await fetch(
        `/api/admin/comments/${encodeURIComponent(mediaId)}/${encodeURIComponent(commentId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (data.success) {
        showToast('🗑️ Commentaire supprimé.');
        fetchAll();
      }
    } catch {}
  };

  const filteredUsers = users.filter((u) => {
    if (statusFilter === 'vip' && !u.vipActive) return false;
    if (statusFilter === 'banned' && u.status === 'active') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    }
    return true;
  });

  const filteredComments = comments.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.author.toLowerCase().includes(q) ||
      c.text.toLowerCase().includes(q) ||
      c.mediaTitle.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header + Stats */}
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              COMPTES INSCRITS, ABONNEMENTS VIP & MODÉRATION
            </h2>
            <p className="text-xs text-zinc-400">
              Gérez en temps réel les comptes enregistrés (Local + Firestore), prolongez/révoquez les pass VIP, bannissez des utilisateurs ou modérez les commentaires.
            </p>
          </div>
          <button
            onClick={fetchAll}
            disabled={isLoading}
            className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-white flex items-center gap-2 hover:bg-zinc-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400 block">Comptes inscrits</span>
            <span className="font-bebas text-2xl text-white">{users.length}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400 block">Abonnés VIP actifs</span>
            <span className="font-bebas text-2xl text-amber-400">{users.filter((u) => u.vipActive).length}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400 block">Bannis / Suspendus</span>
            <span className="font-bebas text-2xl text-rose-400">{users.filter((u) => u.status !== 'active').length}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-zinc-800">
            <span className="text-[11px] text-zinc-400 block">Commentaires réels</span>
            <span className="font-bebas text-2xl text-emerald-400">{comments.length}</span>
          </div>
        </div>
      </div>

      {/* Sub-tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubTab('users')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${
              subTab === 'users' ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Comptes & Abonnements ({users.length})</span>
          </button>
          <button
            onClick={() => setSubTab('comments')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${
              subTab === 'comments' ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Modération Commentaires ({comments.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'users' && (
            <>
              <button
                type="button"
                onClick={bulkRevokeVip}
                className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Passer tous en Gratuit
              </button>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="all">Tous les statuts</option>
                <option value="vip">VIP actifs uniquement</option>
                <option value="banned">Bannis / Suspendus</option>
              </select>
            </>
          )}
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 gap-2">
            <Search className="w-3.5 h-3.5 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher..."
              className="bg-transparent text-xs text-white focus:outline-none w-40"
            />
          </div>
        </div>
      </div>

      {/* USERS TABLE */}
      {subTab === 'users' && (
        <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-4 overflow-x-auto">
          {filteredUsers.length === 0 ? (
            <div className="text-center py-10 text-xs text-zinc-500">
              Aucun compte inscrit trouvé. Dès qu'un utilisateur crée un compte sur l'app Koda, il apparaît ici en temps réel.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400 text-[10px] uppercase">
                  <th className="py-2 pr-3">Utilisateur</th>
                  <th className="py-2 pr-3">Statut</th>
                  <th className="py-2 pr-3">Abonnement VIP</th>
                  <th className="py-2 pr-3">Inscription</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3">
                      {editingUser?.id === u.id ? (
                        <div className="space-y-1">
                          <input
                            type="text"
                            value={editUsername}
                            onChange={(e) => setEditUsername(e.target.value)}
                            className="bg-black border border-zinc-700 rounded px-2 py-1 text-xs text-white w-full"
                          />
                          <input
                            type="email"
                            value={editEmail}
                            onChange={(e) => setEditEmail(e.target.value)}
                            className="bg-black border border-zinc-700 rounded px-2 py-1 text-xs text-white w-full"
                          />
                          <div className="flex gap-1">
                            <button
                              onClick={async () => {
                                await updateUser(u.id, { username: editUsername, email: editEmail }, '✅ Compte mis à jour');
                                setEditingUser(null);
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-500 text-black font-bold text-[10px]"
                            >
                              Sauver
                            </button>
                            <button
                              onClick={() => setEditingUser(null)}
                              className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px]"
                            >
                              Annuler
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="font-bold text-white">{u.username}</div>
                          <div className="text-[11px] text-zinc-400">{u.email}</div>
                        </div>
                      )}
                    </td>

                    <td className="py-3 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          u.status === 'banned'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : u.status === 'suspended'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {u.status === 'banned' ? 'Banni' : u.status === 'suspended' ? 'Suspendu' : 'Actif'}
                      </span>
                    </td>

                    <td className="py-3 pr-3">
                      {u.vipActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 font-bold text-[11px]">
                          <Crown className="w-3 h-3" />
                          <span>VIP ({formatVipMs(u.vipRemainingMs)})</span>
                        </span>
                      ) : (
                        <span className="text-zinc-500">Gratuit (720p)</span>
                      )}
                    </td>

                    <td className="py-3 pr-3 text-[11px] text-zinc-400">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(u.createdAt).toLocaleDateString('fr-FR')}</span>
                      </div>
                    </td>

                    <td className="py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          onClick={() => {
                            setEditingUser(u);
                            setEditUsername(u.username);
                            setEditEmail(u.email);
                          }}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                          title="Modifier"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => updateUser(u.id, { vipHours: 48 }, `👑 +48h VIP ajouté à ${u.username}`)}
                          className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold"
                        >
                          +48h VIP
                        </button>

                        <button
                          onClick={() => updateUser(u.id, { vipHours: 720 }, `👑 +30j VIP Pro activé pour ${u.username}`)}
                          className="px-2 py-1 rounded-lg bg-amber-500/25 text-amber-200 border border-amber-500/40 text-[10px] font-bold"
                        >
                          +30j Pro
                        </button>

                        {u.vipActive && (
                          <button
                            onClick={() => updateUser(u.id, { vipHours: 0 }, `VIP révoqué pour ${u.username}`)}
                            className="px-2 py-1 rounded-lg bg-zinc-800 text-zinc-300 text-[10px] font-bold"
                          >
                            Couper VIP
                          </button>
                        )}

                        {u.status === 'active' ? (
                          <>
                            <button
                              onClick={() =>
                                updateUser(
                                  u.id,
                                  { status: 'suspended', banReason: 'Compte suspendu par l\'administrateur' },
                                  `⏸️ ${u.username} suspendu`
                                )
                              }
                              className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-[10px] font-bold"
                              title="Suspendre"
                            >
                              <ShieldAlert className="w-3.5 h-3.5 inline mr-0.5" />
                              Suspendre
                            </button>
                            <button
                              onClick={() => {
                                const reason = prompt('Motif du bannissement :', 'Non-respect des conditions Koda') || 'Compte banni';
                                updateUser(u.id, { status: 'banned', banReason: reason }, `🚫 ${u.username} banni de l'application`);
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold"
                              title="Bannir"
                            >
                              <Ban className="w-3.5 h-3.5 inline mr-0.5" />
                              Bannir
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() =>
                              updateUser(u.id, { status: 'active', banReason: '' }, `✅ ${u.username} réactivé`)
                            }
                            className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold"
                          >
                            <UserCheck className="w-3.5 h-3.5 inline mr-0.5" />
                            Réactiver
                          </button>
                        )}

                        <button
                          onClick={() => deleteUser(u)}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300"
                          title="Supprimer définitivement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* COMMENTS MODERATION TABLE */}
      {subTab === 'comments' && (
        <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-4 space-y-3">
          {filteredComments.length === 0 ? (
            <div className="text-center py-10 text-xs text-zinc-500">
              Aucun commentaire enregistré pour le moment.
            </div>
          ) : (
            filteredComments.map((c) => (
              <div key={c.id} className="p-3.5 rounded-xl bg-black/40 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white">{c.author}</span>
                    <span className="text-[10px] text-zinc-500 ml-2">
                      sur <strong className="text-sky-300">{c.mediaTitle}</strong> • {new Date(c.createdAt).toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setEditingComment({ mediaId: c.mediaId, id: c.id, text: c.text })}
                      className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                      title="Modifier"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteComment(c.mediaId, c.id)}
                      className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300"
                      title="Supprimer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {editingComment?.id === c.id ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editingComment.text}
                      onChange={(e) => setEditingComment({ ...editingComment, text: e.target.value })}
                      className="flex-1 bg-black border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <button onClick={saveEditComment} className="p-1.5 rounded-lg bg-emerald-500 text-black">
                      <Check className="w-4 h-4" />
                    </button>
                    <button onClick={() => setEditingComment(null)} className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-300">{c.text}</p>
                )}

                {Array.isArray(c.replies) && c.replies.length > 0 && (
                  <div className="pl-3 ml-2 border-l border-zinc-800 space-y-1.5 pt-1">
                    {c.replies.map((rep) => (
                      <div key={rep.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-zinc-900/60">
                        <div className="text-[11px] text-zinc-300">
                          <strong className="text-cyan-300">{rep.author}:</strong> {rep.text}
                        </div>
                        <button
                          onClick={() => deleteComment(c.mediaId, rep.id)}
                          className="p-1 rounded bg-rose-500/15 text-rose-300"
                          title="Supprimer la réponse"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
