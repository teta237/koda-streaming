import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Users, Plus, Trash2, KeyRound, Ban, CheckCircle2 } from 'lucide-react';

interface AdminAccount {
  username: string;
  role: string;
  disabled: boolean;
  createdAt?: string | null;
  lastLoginAt?: string | null;
  builtin?: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Super-administrateur (tout)',
  admin: 'Administrateur (tout sauf les comptes)',
  moderator: 'Modérateur (contenu & utilisateurs, pas les réglages système)',
  viewer: 'Lecteur seul (consultation, aucun changement)',
};

const ROLE_BADGE: Record<string, string> = {
  superadmin: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  admin: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  moderator: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  viewer: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/40',
};

export const AdminAccountsStudio: React.FC<{ showToast: (msg: string) => void }> = ({ showToast }) => {
  const [myRole, setMyRole] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('moderator');
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState('');

  const fetchAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [vRes, aRes] = await Promise.all([
        fetch('/api/admin/verify', { credentials: 'include' }),
        fetch('/api/admin/accounts', { credentials: 'include' }),
      ]);
      const v = await vRes.json().catch(() => ({}));
      if (v.authenticated) setMyRole(String(v.role || 'superadmin'));
      const a = await aRes.json().catch(() => ({}));
      if (a.success) setAccounts(Array.isArray(a.accounts) ? a.accounts : []);
    } catch {
      showToast('⚠️ Erreur de chargement des comptes administrateurs.');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const api = async (method: string, path: string, body?: any) => {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      credentials: 'include',
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  const createAccount = async () => {
    if (!newUsername.trim() || newPassword.length < 6) {
      showToast('❌ Nom (3+ caractères) et mot de passe (6+ caractères) requis.');
      return;
    }
    const { res, data } = await api('POST', '/api/admin/accounts', { username: newUsername.trim(), password: newPassword, role: newRole });
    if (res.ok && data.success) {
      showToast(`✅ Compte administrateur « ${newUsername.trim()} » créé (${ROLE_LABELS[newRole] || newRole}).`);
      setNewUsername('');
      setNewPassword('');
      fetchAll();
    } else {
      showToast('❌ ' + (data.error || 'Échec de la création.'));
    }
  };

  const updateAccount = async (username: string, body: any, toast: string) => {
    const { res, data } = await api('PUT', `/api/admin/accounts/${encodeURIComponent(username)}`, body);
    if (res.ok && data.success) {
      showToast(toast);
      fetchAll();
    } else {
      showToast('❌ ' + (data.error || 'Échec de la modification.'));
    }
  };

  const deleteAccount = async (username: string) => {
    if (!confirm(`Supprimer définitivement le compte administrateur « ${username} » ? Il ne pourra plus se connecter au back-office.`)) return;
    const { res, data } = await api('DELETE', `/api/admin/accounts/${encodeURIComponent(username)}`);
    if (res.ok && data.success) {
      showToast(`🗑️ Compte « ${username} » supprimé.`);
      fetchAll();
    } else {
      showToast('❌ ' + (data.error || 'Échec de la suppression.'));
    }
  };

  if (myRole && myRole !== 'superadmin') {
    return (
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-8 text-center space-y-2">
        <ShieldCheck className="w-10 h-10 text-amber-400 mx-auto" />
        <p className="text-sm font-bold text-white">Accès réservé au super-administrateur</p>
        <p className="text-xs text-zinc-400 max-w-md mx-auto">
          Votre rôle actuel est « {ROLE_LABELS[myRole] || myRole} ». Seul le compte principal (super-administrateur) peut créer ou modifier les autres comptes administrateurs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 space-y-3">
        <h2 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
          <Users className="w-6 h-6 text-amber-400" />
          ADMINISTRATEURS & NIVEAUX D'ACCÈS
        </h2>
        <p className="text-xs text-zinc-400 leading-relaxed">
          Créez des sous-comptes pour laisser d'autres personnes administrer le back-office en votre absence. Chaque rôle limite automatiquement les actions possibles :
          <span className="text-zinc-200 font-bold"> Lecteur seul</span> ne peut rien modifier ·
          <span className="text-zinc-200 font-bold"> Modérateur</span> gère contenus et utilisateurs mais pas les réglages système/pub ·
          <span className="text-zinc-200 font-bold"> Administrateur</span> peut tout faire sauf gérer ces comptes ·
          <span className="text-zinc-200 font-bold"> Super-administrateur</span> (votre compte principal) peut tout.
        </p>
      </div>

      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 space-y-3">
        <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-emerald-400" /> Créer un compte administrateur
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="Nom d'utilisateur (ex : sara)"
            className="bg-black/50 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Mot de passe (6+ caractères)"
            className="bg-black/50 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
            className="bg-black/50 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
          >
            {Object.entries(ROLE_LABELS).filter(([r]) => r !== 'superadmin').map(([r, label]) => (
              <option key={r} value={r}>{label}</option>
            ))}
          </select>
          <button
            onClick={createAccount}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black cursor-pointer"
          >
            Créer le compte
          </button>
        </div>
      </div>

      <div className="bg-[#12141d] border border-zinc-800/80 rounded-2xl p-5 overflow-x-auto">
        {isLoading ? (
          <p className="text-xs text-zinc-400 text-center py-8">Chargement…</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 text-[10px] uppercase">
                <th className="py-2 pr-3">Compte</th>
                <th className="py-2 pr-3">Rôle</th>
                <th className="py-2 pr-3">Statut</th>
                <th className="py-2 pr-3">Dernière connexion</th>
                <th className="py-2 pr-3">Mot de passe</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {accounts.map((a) => (
                <tr key={a.username} className={a.disabled ? 'opacity-50' : ''}>
                  <td className="py-3 pr-3">
                    <span className="font-bold text-white block">{a.username}</span>
                    <span className="text-zinc-500">{a.builtin ? 'Compte principal (.env)' : 'Compte créé'}</span>
                  </td>
                  <td className="py-3 pr-3">
                    {a.builtin ? (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${ROLE_BADGE[a.role] || ''}`}>{ROLE_LABELS[a.role] || a.role}</span>
                    ) : (
                      <select
                        value={a.role}
                        onChange={(e) => updateAccount(a.username, { role: e.target.value }, `✅ Rôle de ${a.username} mis à jour.`)}
                        className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-[11px] text-white"
                      >
                        {Object.entries(ROLE_LABELS).map(([r, label]) => (
                          <option key={r} value={r}>{label}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    {a.disabled
                      ? <span className="text-rose-300 font-bold flex items-center gap-1"><Ban className="w-3.5 h-3.5" /> Désactivé</span>
                      : <span className="text-emerald-300 font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Actif</span>}
                  </td>
                  <td className="py-3 pr-3 text-zinc-300">{a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString('fr-FR') : '—'}</td>
                  <td className="py-3 pr-3">
                    {!a.builtin && (
                      resetFor === a.username ? (
                        <span className="flex items-center gap-1.5">
                          <input
                            type="password"
                            value={resetPassword}
                            onChange={(e) => setResetPassword(e.target.value)}
                            placeholder="Nouveau mot de passe"
                            className="bg-black border border-zinc-700 rounded-lg px-2 py-1 text-[11px] text-white w-36"
                          />
                          <button
                            onClick={async () => {
                              await updateAccount(a.username, { password: resetPassword }, `✅ Mot de passe de ${a.username} réinitialisé.`);
                              setResetFor(null);
                              setResetPassword('');
                            }}
                            className="px-2 py-1 rounded bg-emerald-500 text-black font-bold text-[10px]"
                          >
                            OK
                          </button>
                          <button onClick={() => setResetFor(null)} className="px-2 py-1 rounded bg-zinc-800 text-zinc-300 font-bold text-[10px]">Annuler</button>
                        </span>
                      ) : (
                        <button
                          onClick={() => { setResetFor(a.username); setResetPassword(''); }}
                          className="text-[11px] text-amber-300 font-bold flex items-center gap-1 hover:text-amber-200 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Réinitialiser
                        </button>
                      )
                    )}
                  </td>
                  <td className="py-3 text-right">
                    {!a.builtin && (
                      <span className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          onClick={() => updateAccount(a.username, { disabled: !a.disabled }, a.disabled ? `✅ ${a.username} réactivé.` : `🔒 ${a.username} désactivé (connexion bloquée).`)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${a.disabled ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/15 text-amber-300 border border-amber-500/40'}`}
                        >
                          {a.disabled ? 'Réactiver' : 'Désactiver'}
                        </button>
                        <button
                          onClick={() => deleteAccount(a.username)}
                          className="p-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-500/40 hover:bg-rose-600/30 cursor-pointer"
                          title="Supprimer le compte"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
