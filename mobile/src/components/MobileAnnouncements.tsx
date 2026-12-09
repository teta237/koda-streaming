import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bell, X, Play, ExternalLink, ChevronRight, Sparkles } from 'lucide-react';
import { MediaItem } from '../types';
import { getBaseApiUrl } from '../services/api';

export interface PushNotificationPayload {
  id: string;
  title: string;
  body: string;
  imageUrl?: string;
  actionType: 'media' | 'url' | 'tab' | 'none';
  targetMediaId?: string;
  targetUrl?: string;
  targetTab?: string;
  targetAudience?: string;
  priority?: string;
  sentAt?: string;
}

export interface InAppAnnouncementPayload {
  id: string;
  title: string;
  message: string;
  format?: 'modal' | 'banner_top' | 'bottom_sheet';
  theme?: 'cinema_red' | 'info_blue' | 'promo_gold' | 'neon_purple';
  imageUrl?: string;
  actionLabel?: string;
  actionType?: 'media' | 'url' | 'tab' | 'dismiss';
  targetMediaId?: string;
  targetUrl?: string;
  targetTab?: string;
  dismissible?: boolean;
  active?: boolean;
}

interface PushNotificationBannerProps {
  notification: PushNotificationPayload | null;
  onDismiss: () => void;
  onAction: (notification: PushNotificationPayload) => void;
  catalog: MediaItem[];
}

export const PushNotificationBanner: React.FC<PushNotificationBannerProps> = ({
  notification,
  onDismiss,
  onAction,
  catalog,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (notification) {
      setIsVisible(true);
      // Auto dismiss after 25 seconds if not interacted with
      const timer = setTimeout(() => {
        setIsVisible(false);
        setTimeout(onDismiss, 300);
      }, 25000);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [notification]);

  if (!notification) return null;

  // Find linked media item if targetMediaId is set
  const linkedMedia = notification.targetMediaId
    ? catalog.find(
        (m) =>
          m.id === notification.targetMediaId ||
          m.id === `fs-${notification.targetMediaId}` ||
          m.id === notification.targetMediaId?.replace(/^fs-/, '')
      )
    : null;

  const rawImage = notification.imageUrl || linkedMedia?.poster || linkedMedia?.backdrop;
  const displayImage = rawImage
    ? rawImage.startsWith('http') && !Capacitor.isNativePlatform()
      ? `${getBaseApiUrl()}/api/proxy-image?url=${encodeURIComponent(rawImage)}`
      : rawImage
    : null;

  return (
    <div
      className={`fixed top-3 inset-x-3 max-w-md mx-auto z-50 transition-all duration-300 transform ${
        isVisible ? 'translate-y-0 opacity-100 scale-100' : '-translate-y-6 opacity-0 scale-95 pointer-events-none'
      }`}
    >
      <div
        onClick={() => onAction(notification)}
        className="relative overflow-hidden rounded-2xl bg-zinc-900/95 border border-amber-500/40 p-3.5 shadow-2xl shadow-black/80 backdrop-blur-xl cursor-pointer active:scale-98 transition-transform group"
      >
        {/* Glow ambient accent */}
        <div className="absolute -top-10 -right-10 w-24 h-24 bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-start gap-3">
          {/* Notification Thumbnail / Icon */}
          <div className="relative shrink-0 w-12 h-14 rounded-xl overflow-hidden bg-black/60 border border-white/10 flex items-center justify-center">
            {displayImage ? (
              <img
                src={displayImage}
                alt=""
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-amber-600 to-rose-600 flex items-center justify-center">
                <Bell className="w-5 h-5 text-white animate-bounce" />
              </div>
            )}
            <div className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] font-black text-amber-300 text-center py-0.5 uppercase tracking-tighter">
              PUSH
            </div>
          </div>

          {/* Text Content */}
          <div className="flex-1 min-w-0 pr-6">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                {notification.actionType === 'media'
                  ? 'Nouveau Film / Série'
                  : 'Annonce En Direct'}
              </span>
            </div>
            <h4 className="text-xs font-black text-white leading-snug line-clamp-1 group-hover:text-amber-300 transition-colors">
              {notification.title}
            </h4>
            <p className="text-[11px] text-zinc-300 line-clamp-2 mt-0.5 leading-tight">
              {notification.body}
            </p>

            {/* CTA hint */}
            <div className="flex items-center gap-1 mt-1.5 text-[10px] font-bold text-amber-400">
              {notification.actionType === 'media' && (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>Cliquer pour regarder le film</span>
                </>
              )}
              {notification.actionType === 'url' && (
                <>
                  <ExternalLink className="w-3 h-3" />
                  <span>Ouvrir le lien</span>
                </>
              )}
              {notification.actionType === 'tab' && (
                <>
                  <Sparkles className="w-3 h-3" />
                  <span>Découvrir maintenant</span>
                </>
              )}
              <ChevronRight className="w-3 h-3 ml-auto text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>

          {/* Close button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsVisible(false);
              setTimeout(onDismiss, 300);
            }}
            className="absolute top-2 right-2 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface InAppAnnouncementModalProps {
  announcement: InAppAnnouncementPayload | null;
  onDismiss: () => void;
  onAction: (announcement: InAppAnnouncementPayload) => void;
  catalog: MediaItem[];
}

export const InAppAnnouncementModal: React.FC<InAppAnnouncementModalProps> = ({
  announcement,
  onDismiss,
  onAction,
  catalog,
}) => {
  if (!announcement || announcement.active === false) return null;

  const linkedMedia = announcement.targetMediaId
    ? catalog.find(
        (m) =>
          m.id === announcement.targetMediaId ||
          m.id === `fs-${announcement.targetMediaId}` ||
          m.id === announcement.targetMediaId?.replace(/^fs-/, '')
      )
    : null;

  const displayImage = announcement.imageUrl || linkedMedia?.backdrop || linkedMedia?.poster;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm rounded-3xl bg-[#12141f] border border-amber-500/40 overflow-hidden shadow-2xl shadow-black">
        {/* Backdrop Image */}
        {displayImage && (
          <div className="relative w-full h-44 overflow-hidden bg-black">
            <img
              src={displayImage}
              alt=""
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#12141f] via-[#12141f]/40 to-transparent" />
          </div>
        )}

        {/* Close Button */}
        {announcement.dismissible !== false && (
          <button
            onClick={onDismiss}
            className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Content */}
        <div className="p-5 text-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-wider mb-2">
            <Sparkles className="w-3 h-3" />
            Annonce Importante
          </span>

          <h3 className="text-lg font-black text-white leading-tight mb-2">
            {announcement.title}
          </h3>

          <p className="text-xs text-zinc-300 leading-relaxed mb-5">
            {announcement.message}
          </p>

          <div className="space-y-2">
            <button
              onClick={() => onAction(announcement)}
              className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-400 via-rose-500 to-purple-600 text-white font-extrabold text-xs shadow-lg shadow-rose-950/40 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{announcement.actionLabel || 'Regarder maintenant'}</span>
            </button>

            {announcement.dismissible !== false && (
              <button
                onClick={onDismiss}
                className="w-full py-2.5 text-xs font-bold text-zinc-400 hover:text-white transition-colors"
              >
                Fermer
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
