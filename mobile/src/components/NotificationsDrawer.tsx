import React from 'react';
import { Capacitor } from '@capacitor/core';
import { X, Bell, Crown, Download, Film, Sparkles, CheckCheck } from 'lucide-react';
import { getBaseApiUrl } from '../services/api';

export interface AppNotificationItem {
  id: string;
  title: string;
  body: string;
  type: 'vip' | 'update' | 'media' | 'payment' | 'info';
  createdAt: string;
  read: boolean;
  imageUrl?: string;
  actionType?: 'media' | 'url' | 'tab' | 'none';
  targetMediaId?: string;
  targetUrl?: string;
  targetTab?: string;
}

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotificationItem[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onSelectNotification?: (n: AppNotificationItem) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
  onClearAll,
  onSelectNotification,
}) => {
  if (!isOpen) return null;

  const getIcon = (type: AppNotificationItem['type']) => {
    switch (type) {
      case 'vip':
      case 'payment':
        return <Crown className="w-4 h-4 text-amber-400" />;
      case 'update':
        return <Download className="w-4 h-4 text-sky-400" />;
      case 'media':
        return <Film className="w-4 h-4 text-emerald-400" />;
      default:
        return <Sparkles className="w-4 h-4 text-cyan-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end select-none animate-fadeIn">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
      />
      <div className="relative w-[90%] max-w-[360px] h-full bg-[#0a0d14] text-white p-4 flex flex-col border-l border-white/10 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-white" />
            <span className="text-sm font-black">Notifications ({notifications.length})</span>
          </div>
          <div className="flex items-center gap-2">
            {notifications.length > 0 && (
              <button
                onClick={onMarkAllRead}
                className="text-[10px] font-bold text-slate-300 hover:text-white flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10"
              >
                <CheckCheck className="w-3 h-3" />
                <span>Tout lire</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar py-3 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              Aucune notification pour le moment.
            </div>
          ) : (
            notifications.map((n) => {
              const thumbSrc = n.imageUrl
                ? n.imageUrl.startsWith('http') && !Capacitor.isNativePlatform()
                  ? `${getBaseApiUrl()}/api/proxy-image?url=${encodeURIComponent(n.imageUrl)}`
                  : n.imageUrl
                : null;
              return (
                <div
                  key={n.id}
                  onClick={() => onSelectNotification?.(n)}
                  className={`p-3 rounded-2xl border flex items-start gap-3 transition-all ${
                    onSelectNotification ? 'cursor-pointer active:scale-[0.98]' : ''
                  } ${
                    n.read
                      ? 'bg-[#121824]/60 border-white/5'
                      : 'bg-[#121824] border-white/20'
                  }`}
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={n.title}
                      className="w-14 h-16 rounded-xl object-cover shrink-0 border border-white/10 bg-black"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                      {getIcon(n.type)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {thumbSrc && getIcon(n.type)}
                        <h4 className="text-xs font-bold text-white truncate">{n.title}</h4>
                      </div>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed line-clamp-2">{n.body}</p>
                    <span className="text-[9.5px] text-slate-500 block">
                      {new Date(n.createdAt).toLocaleString('fr-FR')}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {notifications.length > 0 && (
          <button
            onClick={onClearAll}
            className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-300"
          >
            Effacer les notifications
          </button>
        )}
      </div>
    </div>
  );
};
