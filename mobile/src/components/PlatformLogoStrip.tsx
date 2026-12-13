import React from 'react';

export interface StreamingPlatformDef {
  id: string;
  label: string;
}

export const STREAMING_PLATFORMS: StreamingPlatformDef[] = [
  { id: 'netflix', label: 'Netflix' },
  { id: 'disney', label: 'Disney+' },
  { id: 'prime', label: 'Prime Video' },
  { id: 'apple', label: 'Apple TV+' },
  { id: 'paramount', label: 'Paramount+' },
  { id: 'hbo', label: 'HBO Max' },
  { id: 'hulu', label: 'Hulu' },
  { id: 'starz', label: 'Starz' },
  { id: 'kdrama', label: 'K-Drama' },
];

const PLATFORM_LABEL_MAP = new Map(STREAMING_PLATFORMS.map((p) => [p.id, p.label]));

export const PlatformLogoBadge: React.FC<{ platformId: string; compact?: boolean }> = ({
  platformId,
  compact = false,
}) => {
  const label = PLATFORM_LABEL_MAP.get(platformId) || platformId.toUpperCase();
  const hasLogoAsset = PLATFORM_LABEL_MAP.has(platformId);
  if (!hasLogoAsset) {
    return (
      <span className="font-black text-xs text-slate-900 uppercase">
        {platformId}
      </span>
    );
  }
  return (
    <img
      src={`./logos/${platformId}.png`}
      alt={label}
      decoding="async"
      draggable={false}
      className={
        compact
          ? 'h-[26px] w-auto max-w-[84px] object-contain select-none'
          : 'h-[34px] w-auto max-w-[96px] object-contain select-none'
      }
    />
  );
};

export const PlatformMiniBadge: React.FC<{ platformId?: string; className?: string }> = ({
  platformId,
  className = '',
}) => {
  if (!platformId) return null;

  const renderMark = () => {
    switch (platformId) {
      case 'netflix':
        return (
          <span className="font-black text-[9px] tracking-[-0.04em] text-[#E50914] leading-none">
            NETFLIX
          </span>
        );
      case 'disney':
        return (
          <span
            className="font-extrabold italic text-[9px] text-[#0A1E64] leading-none"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            Disney<span className="text-[#113CCF] not-italic font-black">+</span>
          </span>
        );
      case 'prime':
        return (
          <span className="font-extrabold text-[8.5px] tracking-tight text-[#00A8E1] leading-none">
            prime
          </span>
        );
      case 'apple':
        return (
          <span className="font-black text-[8.5px] tracking-tight text-black leading-none flex items-center gap-0.5">
            <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-black shrink-0">
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
            </svg>
            tv+
          </span>
        );
      case 'paramount':
        return (
          <span
            className="font-bold italic text-[8.5px] text-[#0064FF] leading-none"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            P+
          </span>
        );
      case 'hbo':
        return (
          <span className="font-black text-[8.5px] tracking-tighter text-black leading-none">
            HBO<span className="text-[#6D28D9]">Max</span>
          </span>
        );
      case 'hulu':
        return (
          <span className="font-black lowercase text-[9px] text-[#059669] leading-none">
            hulu
          </span>
        );
      case 'starz':
        return (
          <span className="font-black text-[8px] tracking-wider text-[#005766] leading-none">
            STARZ
          </span>
        );
      case 'kdrama':
        return (
          <span className="font-black text-[8px] tracking-tight text-[#E11D48] leading-none">
            K-DRAMA
          </span>
        );
      default:
        return (
          <span className="font-black text-[8px] uppercase text-slate-900 leading-none">
            {platformId}
          </span>
        );
    }
  };

  return (
    <div
      className={`bg-white/95 rounded-[5px] px-1.5 h-[17px] inline-flex items-center justify-center shadow-md border border-black/15 ${className}`}
    >
      {renderMark()}
    </div>
  );
};

interface PlatformLogoStripProps {
  onSelectPlatform: (platformId: string) => void;
  activePlatformId?: string | null;
}

export const PlatformLogoStrip: React.FC<PlatformLogoStripProps> = ({
  onSelectPlatform,
  activePlatformId,
}) => {
  return (
    <div className="w-full py-2.5 bg-black select-none">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-3.5 py-0.5">
        {STREAMING_PLATFORMS.map((plat) => {
          const isActive = activePlatformId === plat.id;
          return (
            <button
              key={plat.id}
              type="button"
              onClick={() => onSelectPlatform(plat.id)}
              className={`bg-white rounded-[10px] h-[44px] min-w-[104px] px-2 border border-white shadow-md active:scale-95 transition-all flex items-center justify-center shrink-0 cursor-pointer ${
                isActive ? 'ring-2 ring-emerald-400 scale-[1.03]' : 'hover:brightness-95'
              }`}
              aria-label={plat.label}
            >
              <PlatformLogoBadge platformId={plat.id} />
            </button>
          );
        })}
      </div>
    </div>
  );
};
