import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Loader2, Play } from 'lucide-react';
import {
  AdultVideoItem,
  getAdultEmbedUrl,
  getBaseApiUrl,
  resolveAdultThumbUrl,
} from '../services/api';
import {
  ResolvedAdultPreview,
  prefetchAdultStream,
  resolveAdultPreview,
} from '../services/nativeStreamExtractor';
import { ProgressiveImage } from './ProgressiveImage';

export interface ActiveAdultPreview extends ResolvedAdultPreview {
  id: string;
}

export function useAdultGrazePreview(videos: AdultVideoItem[], enabled = true) {
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const [activePreviewData, setActivePreviewData] = useState<ActiveAdultPreview | null>(null);
  const [previewPlayingId, setPreviewPlayingId] = useState<string | null>(null);

  const cardRefsMap = useRef<Map<string, HTMLDivElement>>(new Map());
  const visibleRatiosRef = useRef<Map<string, number>>(new Map());
  const lastDirectTouchAtRef = useRef<number>(0);
  const scrollDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafMoveRef = useRef<number | null>(null);
  const videosRef = useRef<AdultVideoItem[]>(videos);

  useEffect(() => {
    videosRef.current = videos;
  }, [videos]);

  useEffect(() => {
    return () => {
      if (scrollDebounceRef.current) clearTimeout(scrollDebounceRef.current);
      if (rafMoveRef.current !== null) cancelAnimationFrame(rafMoveRef.current);
    };
  }, []);

  const registerCardRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) cardRefsMap.current.set(id, el);
    else cardRefsMap.current.delete(id);
  }, []);

  const activateCard = useCallback((video: AdultVideoItem) => {
    if (!video?.id) return;
    lastDirectTouchAtRef.current = Date.now();
    prefetchAdultStream(getAdultEmbedUrl(video));
    setActivePreviewId((cur) => (cur === video.id ? cur : video.id));
  }, []);

  const deactivateCard = useCallback((videoId: string) => {
    setActivePreviewId((cur) => (cur === videoId ? null : cur));
  }, []);

  const clearPreview = useCallback(() => {
    setActivePreviewId(null);
    setActivePreviewData(null);
    setPreviewPlayingId(null);
  }, []);

  const handleGridTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const touch = e.touches?.[0];
      if (!touch) return;
      const clientX = touch.clientX;
      const clientY = touch.clientY;
      if (rafMoveRef.current !== null) return;
      rafMoveRef.current = requestAnimationFrame(() => {
        rafMoveRef.current = null;
        try {
          const hit = document
            .elementFromPoint(clientX, clientY)
            ?.closest('[data-adult-id]') as HTMLElement | null;
          const hitId = hit?.dataset?.adultId;
          if (!hitId) return;
          const target = videosRef.current.find((v) => v.id === hitId);
          if (target) activateCard(target);
        } catch {}
      });
    },
    [activateCard]
  );

  // Proactive background preview pre-resolution for first 6 items (batches of 2)
  useEffect(() => {
    if (!enabled || videos.length === 0) return;
    let cancelled = false;
    const base = getBaseApiUrl();
    const batchTarget = videos.slice(0, 6);
    (async () => {
      for (let i = 0; i < batchTarget.length; i += 2) {
        if (cancelled) return;
        const chunk = batchTarget.slice(i, i + 2);
        await Promise.all(
          chunk.map((item) => resolveAdultPreview(item, base).catch(() => null))
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, videos]);

  // IntersectionObserver auto-preview during scroll (yields to direct finger-graze for 1.2s)
  useEffect(() => {
    if (!enabled || videos.length === 0) {
      setActivePreviewId(null);
      visibleRatiosRef.current.clear();
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;

    const pickCenteredCard = () => {
      if (Date.now() - lastDirectTouchAtRef.current < 1200) return;
      const vpCenterY = window.innerHeight * 0.5;
      let bestId: string | null = null;
      let bestScore = -1;
      for (const [id, ratio] of visibleRatiosRef.current.entries()) {
        if (ratio < 0.45) continue;
        const el = cardRefsMap.current.get(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const cardCenter = rect.top + rect.height / 2;
        const dist = Math.abs(cardCenter - vpCenterY);
        const score = ratio * 100 - dist * 0.12;
        if (score > bestScore) {
          bestScore = score;
          bestId = id;
        }
      }
      if (bestId) setActivePreviewId(bestId);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.adultId;
          if (!id) continue;
          if (entry.isIntersecting && entry.intersectionRatio > 0.25) {
            visibleRatiosRef.current.set(id, entry.intersectionRatio);
          } else {
            visibleRatiosRef.current.delete(id);
          }
        }
        if (scrollDebounceRef.current) clearTimeout(scrollDebounceRef.current);
        scrollDebounceRef.current = setTimeout(pickCenteredCard, 120);
      },
      { threshold: [0.3, 0.55, 0.85], rootMargin: '-10% 0px -12% 0px' }
    );

    cardRefsMap.current.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      if (scrollDebounceRef.current) clearTimeout(scrollDebounceRef.current);
    };
  }, [enabled, videos]);

  // Resolve real distant preview URL whenever activePreviewId switches
  useEffect(() => {
    setPreviewPlayingId(null);
    if (!activePreviewId) {
      setActivePreviewData(null);
      return;
    }
    const target = videos.find((x) => x.id === activePreviewId);
    if (!target) {
      setActivePreviewData(null);
      return;
    }
    let cancelled = false;
    resolveAdultPreview(target, getBaseApiUrl())
      .then((res) => {
        if (cancelled) return;
        if (res?.url) {
          setActivePreviewData({ id: target.id, ...res });
        } else {
          setActivePreviewData(null);
        }
      })
      .catch(() => {
        if (!cancelled) setActivePreviewData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activePreviewId, videos]);

  const handlePreviewPlaying = useCallback((id: string) => {
    setPreviewPlayingId(id);
  }, []);

  const handlePreviewError = useCallback((id: string) => {
    setPreviewPlayingId((cur) => (cur === id ? null : cur));
    setActivePreviewData((cur) => (cur?.id === id ? null : cur));
  }, []);

  return {
    activePreviewId,
    activePreviewData,
    previewPlayingId,
    registerCardRef,
    activateCard,
    deactivateCard,
    clearPreview,
    handleGridTouchMove,
    handlePreviewPlaying,
    handlePreviewError,
  };
}

interface AdultPreviewCardProps {
  video: AdultVideoItem;
  index: number;
  isActiveCard: boolean;
  previewData: ActiveAdultPreview | null;
  isPreviewPlaying: boolean;
  registerCardRef: (id: string, el: HTMLDivElement | null) => void;
  onActivate: (video: AdultVideoItem) => void;
  onDeactivate?: (videoId: string) => void;
  onPreviewPlaying: (id: string) => void;
  onPreviewError: (id: string) => void;
  onClick: (video: AdultVideoItem) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (e: React.MouseEvent, video: AdultVideoItem) => void;
  showFavoriteButton?: boolean;
  showCategoryBadge?: boolean;
}

export const AdultPreviewCard: React.FC<AdultPreviewCardProps> = ({
  video,
  index,
  isActiveCard,
  previewData,
  isPreviewPlaying,
  registerCardRef,
  onActivate,
  onDeactivate,
  onPreviewPlaying,
  onPreviewError,
  onClick,
  isFavorite = false,
  onToggleFavorite,
  showFavoriteButton = false,
  showCategoryBadge = false,
}) => {
  const thumbUrl = resolveAdultThumbUrl(video.thumbnail);
  const hasStreamForThis = previewData?.id === video.id && Boolean(previewData.url);
  const isPlayingThis = hasStreamForThis && isPreviewPlaying;
  const isResolvingThis = isActiveCard && !isPlayingThis;

  return (
    <div
      data-adult-id={video.id}
      ref={(el) => registerCardRef(video.id, el)}
      onPointerEnter={() => onActivate(video)}
      onMouseEnter={() => onActivate(video)}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') onDeactivate?.(video.id);
      }}
      onTouchStart={() => onActivate(video)}
      onClick={() => onClick(video)}
      className="flex flex-col rounded-xl overflow-hidden bg-[#141418] border border-white/5 cursor-pointer active:scale-[0.98] transition-transform group"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-black">
        <ProgressiveImage
          src={thumbUrl}
          alt={video.title}
          priority={index < 6}
          containerClassName="relative w-full h-full overflow-hidden bg-[#18181f]"
          className="w-full h-full object-cover"
          fallback={
            <span className="w-8 h-8 rounded-[6px] border-2 border-white/30 flex items-center justify-center text-xs font-black text-white/40">
              18+
            </span>
          }
        />

        {hasStreamForThis && previewData && (
          <video
            key={`${video.id}-${previewData.url}`}
            src={previewData.url}
            autoPlay
            muted
            loop={previewData.isClip}
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => {
              const vidEl = e.currentTarget;
              vidEl.muted = true;
              if (
                previewData.startSec > 0 &&
                Number.isFinite(vidEl.duration) &&
                vidEl.duration > previewData.startSec + 2
              ) {
                try {
                  vidEl.currentTime = previewData.startSec;
                } catch {}
              }
            }}
            onPlaying={() => onPreviewPlaying(video.id)}
            onTimeUpdate={(e) => {
              if (!previewData.isClip && previewData.endSec > 0) {
                const vidEl = e.currentTarget;
                if (vidEl.currentTime >= previewData.endSec) {
                  try {
                    vidEl.currentTime = previewData.startSec;
                    vidEl.play().catch(() => {});
                  } catch {}
                }
              }
            }}
            onError={() => onPreviewError(video.id)}
            className={`absolute inset-0 w-full h-full object-cover z-[1] pointer-events-none transition-opacity duration-150 ${
              isPlayingThis ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25 pointer-events-none z-[2]" />

        <span className="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-[5px] bg-white/95 text-black text-[9.5px] font-black leading-none shadow">
          {video.duration || 'HD'}
        </span>

        {showFavoriteButton && onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => onToggleFavorite(e, video)}
            className="absolute top-1.5 left-1.5 z-10 p-1 rounded-full bg-black/55 text-white/85 hover:text-rose-400 cursor-pointer"
            aria-label="Favori"
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        )}

        {showCategoryBadge && video.categoryLabel && (
          <span className="absolute bottom-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded bg-black/75 text-emerald-300 text-[8.5px] font-bold">
            {video.categoryLabel}
          </span>
        )}

        {isPlayingThis ? (
          <span className="absolute bottom-1.5 right-1.5 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600/90 text-white text-[8.5px] font-black uppercase tracking-wider shadow">
            <Play className="w-2 h-2 fill-current" />
            Aperçu
          </span>
        ) : isResolvingThis ? (
          <span className="absolute bottom-1.5 right-1.5 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/75 text-white/90 text-[8.5px] font-bold shadow">
            <Loader2 className="w-2.5 h-2.5 animate-spin text-rose-400" />
          </span>
        ) : null}
      </div>

      <div className="px-2 py-2">
        <p className="text-[11.5px] font-bold text-white line-clamp-2 leading-snug">
          {video.title}
        </p>
      </div>
    </div>
  );
};
