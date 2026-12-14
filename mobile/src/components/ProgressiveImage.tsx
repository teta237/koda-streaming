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
  const [shouldLoad, setShouldLoad] = useState<boolean>(priority);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [errored, setErrored] = useState<boolean>(false);
  const [triedProxy, setTriedProxy] = useState<boolean>(false);

  const cleanSrc = String(src || '').trim();
  const effectiveSrc = triedProxy && cleanSrc
    ? `${getBaseApiUrl()}/api/proxy-image?url=${encodeURIComponent(cleanSrc)}`
    : cleanSrc;

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
    setTriedProxy(false);
    if (priority) {
      setShouldLoad(true);
    }
  }, [cleanSrc, priority]);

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
      { rootMargin: '220px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [priority, shouldLoad]);

  const handleError = () => {
    if (
      enableProxyFallback &&
      !triedProxy &&
      cleanSrc.startsWith('http') &&
      !cleanSrc.includes('/api/proxy-image') &&
      !cleanSrc.includes('/api/adult/thumb/')
    ) {
      setTriedProxy(true);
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
