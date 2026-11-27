import React, { useState } from 'react';
import { MediaItem } from '../types';
import {
  X,
  Copy,
  Check,
  Share2,
  Send,
  MessageCircle,
} from 'lucide-react';

interface ShareDramaModalProps {
  isOpen: boolean;
  onClose: () => void;
  drama: MediaItem;
  episodeNumber?: number;
}

export const ShareDramaModal: React.FC<ShareDramaModalProps> = ({
  isOpen,
  onClose,
  drama,
  episodeNumber = 1,
}) => {
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const currentUrl = window.location.href;
  const shareTitle = `${drama.title} - Épisode ${episodeNumber}`;
  const shareText = `Regarde le short drama "${drama.title}" (Épisode ${episodeNumber}) en streaming VF 1080p sur MovieBox !`;
  const fullShareMessage = `${shareText}\n${currentUrl}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullShareMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: currentUrl,
        });
        onClose();
      } catch {}
    } else {
      handleCopyLink();
    }
  };

  const openSocial = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200 select-none">
      <div className="w-full max-w-md bg-[#13161f] rounded-t-3xl sm:rounded-2xl border-t sm:border border-white/10 p-4 pb-6 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3.5">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-rose-500" />
            <h3 className="text-sm font-extrabold text-white">Partager ce Short Drama</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center active:scale-90 transition-transform"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* ── RICH PREVIEW CARD (MINIATURE, TITRE, DESCRIPTION) ── */}
        <div className="bg-[#0b0e15] rounded-xl p-3 border border-white/10 flex gap-3 items-center mb-4 shadow-inner">
          <div className="relative shrink-0 w-16 aspect-[9/14] rounded-lg overflow-hidden bg-black border border-white/10 shadow">
            <img
              src={drama.poster}
              alt={drama.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute top-1 right-1">
              <span className="px-1 py-0.2 rounded bg-orange-500 text-white font-black text-[7px]">
                {drama.badge || 'VF'}
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <span className="inline-block px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 font-extrabold text-[8.5px] uppercase mb-1">
              Épisode {episodeNumber}
            </span>
            <h4 className="text-xs font-black text-white line-clamp-1 leading-snug">
              {drama.title}
            </h4>
            <p className="text-[10px] text-slate-400 line-clamp-2 mt-1 leading-relaxed">
              {drama.synopsis || `${drama.title} : Mini-série dramatique à suspense en format vertical 9:16.`}
            </p>
          </div>
        </div>

        {/* ── SOCIAL SHARE CHANNELS ── */}
        <div className="grid grid-cols-4 gap-2.5 mb-4">
          {/* WhatsApp */}
          <button
            onClick={() =>
              openSocial(`https://api.whatsapp.com/send?text=${encodeURIComponent(fullShareMessage)}`)
            }
            className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-[#1c2230] hover:bg-[#25D366]/20 border border-white/5 active:scale-95 transition-all group"
          >
            <div className="w-10 h-10 rounded-full bg-[#25D366] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <MessageCircle className="w-5 h-5 text-white fill-current" />
            </div>
            <span className="text-[10px] font-bold text-slate-200">WhatsApp</span>
          </button>

          {/* Facebook */}
          <button
            onClick={() =>
              openSocial(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl)}`)
            }
            className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-[#1c2230] hover:bg-[#1877F2]/20 border border-white/5 active:scale-95 transition-all group"
          >
            <div className="w-10 h-10 rounded-full bg-[#1877F2] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <span className="text-base font-black text-white">f</span>
            </div>
            <span className="text-[10px] font-bold text-slate-200">Facebook</span>
          </button>

          {/* Telegram */}
          <button
            onClick={() =>
              openSocial(
                `https://t.me/share/url?url=${encodeURIComponent(currentUrl)}&text=${encodeURIComponent(shareTitle)}`
              )
            }
            className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-[#1c2230] hover:bg-[#229ED9]/20 border border-white/5 active:scale-95 transition-all group"
          >
            <div className="w-10 h-10 rounded-full bg-[#229ED9] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Send className="w-4 h-4 text-white ml-0.5" />
            </div>
            <span className="text-[10px] font-bold text-slate-200">Telegram</span>
          </button>

          {/* Twitter / X */}
          <button
            onClick={() =>
              openSocial(
                `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(currentUrl)}`
              )
            }
            className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-[#1c2230] hover:bg-white/10 border border-white/5 active:scale-95 transition-all group"
          >
            <div className="w-10 h-10 rounded-full bg-black border border-white/20 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <span className="text-xs font-black text-white">𝕏</span>
            </div>
            <span className="text-[10px] font-bold text-slate-200">Twitter / X</span>
          </button>
        </div>

        {/* ── ACTION BUTTONS: COPIER LE LIEN & PARTAGE SYSTÈME ── */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyLink}
            className={`flex-1 py-3 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 border transition-all active:scale-98 ${
              copied
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-lg shadow-emerald-500/20'
                : 'bg-[#1e2330] hover:bg-[#272e40] text-white border-white/10'
            }`}
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Lien copié dans le presse-papier !' : 'Copier le lien'}</span>
          </button>

          {navigator.share && (
            <button
              onClick={handleNativeShare}
              className="py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-rose-600/30 active:scale-95 transition-transform"
            >
              <Share2 className="w-4 h-4" />
              <span>Plus</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
