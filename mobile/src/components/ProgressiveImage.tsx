import React, { useEffect, useRef, useState } from 'react';
import { getBaseApiUrl } from '../services/api';

interface ProgressiveImageProps {
  src?: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  priority?: boolean;
  fallback?: React.ReactNode;
  enableProxyFallback?: boolean;
  onLoadComplete?: () => void;
}

function appendRetryParam(url: string, retryCount: number): string {
  if (retryCount <= 0 || !url) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}r=${retryCount}`;
}

export const ProgressiveImage: React.FC<ProgressiveImageProps> = React.memo(({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative w-full h-full overflow-hidden bg-[#161922]',
  priority = false,
  fallback = null,
  enableProxyFallback = true,
  onLoadComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [shouldLoad, setShouldLoad] = useState<boolean>(priority);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [errored, setErrored] = useState<boolean>(false);
  const [triedProxy, setTriedProxy] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);

  const cleanSrc = String(src || '').trim();
  const baseUrl =
    triedProxy && cleanSrc
      ? `${getBaseApiUrl()}/api/proxy-image?url=${encodeURIComponent(cleanSrc)}`
      : cleanSrc;
  const effectiveSrc = appendRetryParam(baseUrl, retryCount);

  useEffect(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setLoaded(false);
    setErrored(false);
    setTriedProxy(false);
    setRetryCount(0);
    if (priority) {
      setShouldLoad(true);
    }
  }, [cleanSrc, priority]);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (priority || shouldLoad) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '400px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [priority, shouldLoad]);

  const handleError = () => {
    if (retryCount < 2) {
      const nextRetry = retryCount + 1;
      const delayMs = nextRetry === 1 ? 700 : 1800;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        setRetryCount(nextRetry);
      }, delayMs);
      return;
    }
    if (
      enableProxyFallback &&
      !triedProxy &&
      cleanSrc.startsWith('http') &&
      !cleanSrc.includes('/api/proxy-image') &&
      !cleanSrc.includes('/api/adult/thumb/')
    ) {
      setTriedProxy(true);
      setRetryCount(0);
      return;
    }
    setErrored(true);
  };

  return (
    <div ref={containerRef} className={containerClassName}>
      {!loaded && !errored && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#1A1D28] via-[#141720] to-[#0E1017] animate-pulse"
        />
      )}

      {shouldLoad && effectiveSrc && !errored ? (
        <img
          src={effectiveSrc}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          // @ts-ignore fetchPriority supported in Chromium/Android WebView
          fetchpriority={priority ? 'high' : 'low'}
          onLoad={() => {
            setLoaded(true);
            onLoadComplete?.();
          }}
          onError={handleError}
          className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : null}

      {(!cleanSrc || errored) && fallback ? (
        <div className="relative z-10 w-full h-full flex items-center justify-center">
          {fallback}
        </div>
      ) : null}
    </div>
  );
});

ProgressiveImage.displayName = 'ProgressiveImage';
