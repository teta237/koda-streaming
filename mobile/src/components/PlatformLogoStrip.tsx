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
  { id: 'kdrama', label: 'K-Drama' },
  { id: 'paramount', label: 'Paramount+' },
  { id: 'hbo', label: 'HBO Max' },
  { id: 'hulu', label: 'Hulu' },
  { id: 'starz', label: 'Starz' },
];

export const PlatformLogoBadge: React.FC<{ platformId: string; compact?: boolean }> = ({
  platformId,
  compact = false,
}) => {
  switch (platformId) {
    case 'netflix':
      return (
        <span
          className={`font-black tracking-[-0.04em] uppercase text-[#E50914] select-none leading-none ${
            compact ? 'text-[15px]' : 'text-[19px]'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          NETFLIX
        </span>
      );

    case 'disney':
      return (
        <div className="relative flex flex-col items-center justify-center leading-none pt-1">
          <svg
            viewBox="0 0 80 18"
            className={compact ? 'w-14 h-2.5 -mb-1' : 'w-[72px] h-3 -mb-1'}
            fill="none"
          >
            <path
              d="M6 15C22 2 56 1 73 10"
              stroke="#0055D4"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <div className="flex items-baseline gap-0.5 text-[#001D6E] font-extrabold tracking-tight">
            <span className={compact ? 'text-[14px]' : 'text-[17px]'} style={{ fontStyle: 'italic' }}>
              Disney
            </span>
            <span className={`${compact ? 'text-[13px]' : 'text-[16px]'} text-[#0055D4] font-black`}>
              +
            </span>
          </div>
        </div>
      );

    case 'prime':
      return (
        <div className="flex flex-col items-center justify-center leading-none">
          <span className={`font-extrabold tracking-tight text-[#00A8E1] ${compact ? 'text-[12px]' : 'text-[13.5px]'}`}>
            prime video
          </span>
          <svg viewBox="0 0 80 14" className={compact ? 'w-14 h-2.5 -mt-0.5' : 'w-[66px] h-2.5 -mt-0.5'} fill="none">
            <path
              d="M10 3C26 11 54 11 68 4"
              stroke="#00A8E1"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M64 2.5L70 4L67.5 9"
              stroke="#00A8E1"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    case 'apple':
      return (
        <div className="flex items-center justify-center gap-1 text-black leading-none">
          <svg viewBox="0 0 24 24" className={compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'} fill="currentColor">
            <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
          </svg>
          <span className={`font-black tracking-tight ${compact ? 'text-[14px]' : 'text-[17px]'}`}>
            tv+
          </span>
        </div>
      );

    case 'kdrama':
      return (
        <div className="flex items-center gap-1 leading-none">
          <span className={`px-1.5 py-0.5 rounded bg-[#E11D48] text-white font-black ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
            K
          </span>
          <span className={`font-black tracking-tight text-slate-900 ${compact ? 'text-[12px]' : 'text-[14px]'}`}>
            DRAMA
          </span>
        </div>
      );

    case 'paramount':
      return (
        <div className="flex flex-col items-center justify-center leading-none text-[#0064FF]">
          <svg viewBox="0 0 36 14" className="w-7 h-2.5 mb-0.5" fill="currentColor">
            <path d="M18 2L11 13H25L18 2Z" />
            <circle cx="8" cy="8" r="1.1" />
            <circle cx="11" cy="4.5" r="1.1" />
            <circle cx="25" cy="4.5" r="1.1" />
            <circle cx="28" cy="8" r="1.1" />
          </svg>
          <span className={`font-extrabold tracking-tight ${compact ? 'text-[11px]' : 'text-[12px]'}`}>
            Paramount+
          </span>
        </div>
      );

    case 'hbo':
      return (
        <div className="flex items-baseline gap-1 leading-none">
          <span className={`font-black tracking-tighter text-slate-900 ${compact ? 'text-[13px]' : 'text-[15px]'}`}>
            HBO
          </span>
          <span className={`font-extrabold text-[#5A2E98] ${compact ? 'text-[12px]' : 'text-[14px]'}`}>
            MAX
          </span>
        </div>
      );

    case 'hulu':
      return (
        <span className={`font-black tracking-tight lowercase text-[#00B85C] leading-none ${compact ? 'text-[16px]' : 'text-[20px]'}`}>
          hulu
        </span>
      );

    case 'starz':
      return (
        <span className={`font-black tracking-[0.12em] uppercase text-slate-900 leading-none ${compact ? 'text-[13px]' : 'text-[15px]'}`}>
          STARZ
        </span>
      );

    default:
      return (
        <span className="font-black text-xs text-slate-900 uppercase">
          {platformId}
        </span>
      );
  }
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
      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar px-3.5 py-0.5">
        {STREAMING_PLATFORMS.map((plat) => {
          const isActive = activePlatformId === plat.id;
          return (
            <button
              key={plat.id}
              type="button"
              onClick={() => onSelectPlatform(plat.id)}
              className={`bg-white rounded-xl h-12 min-w-[106px] px-3.5 shadow-md active:scale-95 transition-all flex items-center justify-center shrink-0 cursor-pointer ${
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
