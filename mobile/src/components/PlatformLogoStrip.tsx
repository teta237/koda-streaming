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

export const PlatformLogoBadge: React.FC<{ platformId: string; compact?: boolean }> = ({
  platformId,
  compact = false,
}) => {
  const uid = React.useId().replace(/:/g, '');
  const netflixArchId = `koda-netflix-arch-${uid}`;
  const maxGradId = `koda-max-grad-${uid}`;
  switch (platformId) {
    case 'netflix':
      return (
        <svg
          viewBox="0 0 118 32"
          className={compact ? 'w-[76px] h-[22px]' : 'w-[88px] h-[25px]'}
          aria-label="NETFLIX"
        >
          <defs>
            <mask id={netflixArchId}>
              <rect x="0" y="0" width="118" height="32" fill="white" />
              <path d="M 2,31 Q 59,23.5 116,31 L 118,34 L 0,34 Z" fill="black" />
            </mask>
          </defs>
          <text
            x="59"
            y="28"
            textAnchor="middle"
            fill="#E50914"
            fontSize="26"
            fontWeight="900"
            letterSpacing="0.8"
            fontFamily="'Arial Narrow', 'Impact', 'Roboto Condensed', 'Helvetica Neue', sans-serif"
            transform="scale(0.84, 1.08) translate(11, -1)"
            mask={`url(#${netflixArchId})`}
          >
            NETFLIX
          </text>
        </svg>
      );

    case 'disney':
      return (
        <svg
          viewBox="0 0 124 46"
          className={compact ? 'w-[80px] h-[28px]' : 'w-[92px] h-[34px]'}
          fill="none"
          aria-label="Disney+"
        >
          {/* Authentic sweeping Disney arc over the wordmark */}
          <path
            d="M 20,21 C 34,3 82,2 104,17"
            stroke="#113CCF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <text
            x="54"
            y="34"
            textAnchor="middle"
            fill="#0A1E64"
            fontSize="22"
            fontWeight="700"
            fontStyle="italic"
            fontFamily="'Brush Script MT', 'Segoe Script', 'Georgia', serif"
            letterSpacing="0.3"
          >
            Disney
          </text>
          <path
            d="M 96,26.5 H 109 M 102.5,20 V 33"
            stroke="#113CCF"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'prime':
      return (
        <svg
          viewBox="0 0 128 38"
          className={compact ? 'w-[84px] h-[25px]' : 'w-[96px] h-[28px]'}
          fill="none"
          aria-label="prime video"
        >
          <text
            x="64"
            y="18"
            textAnchor="middle"
            fontSize="17"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif"
            letterSpacing="-0.3"
          >
            <tspan fill="#00A8E1">prime </tspan>
            <tspan fill="#134E76">video</tspan>
          </text>
          {/* Signature Amazon smile arrow */}
          <path
            d="M 28,24 C 48,34 80,33 98,23.5"
            stroke="#00A8E1"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          <path
            d="M 92,22.2 L 100,22.8 L 96.5,29.5"
            stroke="#00A8E1"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'apple':
      return (
        <svg
          viewBox="0 0 110 34"
          className={compact ? 'w-[74px] h-[23px]' : 'w-[84px] h-[26px]'}
          fill="none"
          aria-label="Apple tv+"
        >
          {/* Apple Silhouette */}
          <g transform="translate(15, 4) scale(1.02)">
            <path
              fill="#000000"
              d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"
            />
          </g>
          <text
            x="43"
            y="26"
            fill="#000000"
            fontSize="24"
            fontWeight="700"
            letterSpacing="-0.6"
            fontFamily="system-ui, -apple-system, 'SF Pro Display', sans-serif"
          >
            tv+
          </text>
        </svg>
      );

    case 'paramount':
      return (
        <svg
          viewBox="0 0 132 34"
          className={compact ? 'w-[86px] h-[23px]' : 'w-[98px] h-[26px]'}
          fill="none"
          aria-label="Paramount+"
        >
          <text
            x="63"
            y="24"
            textAnchor="middle"
            fill="#0064FF"
            fontSize="19.5"
            fontWeight="700"
            fontStyle="italic"
            fontFamily="Georgia, 'Times New Roman', serif"
            letterSpacing="-0.4"
          >
            Paramount+
          </text>
        </svg>
      );

    case 'hbo':
      return (
        <svg
          viewBox="0 0 124 34"
          className={compact ? 'w-[82px] h-[22px]' : 'w-[92px] h-[25px]'}
          fill="none"
          aria-label="HBO Max"
        >
          <defs>
            <linearGradient id={maxGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#5B2EFF" />
              <stop offset="100%" stopColor="#8F2CFF" />
            </linearGradient>
          </defs>
          <text
            x="6"
            y="27"
            fill="#000000"
            fontSize="24"
            fontWeight="900"
            fontFamily="'Arial Narrow', 'Impact', sans-serif"
            transform="scale(0.84, 1.05)"
          >
            HBO
          </text>
          <circle cx="49" cy="17.5" r="2.6" fill="#000000" />
          <text
            x="66"
            y="27"
            fill={`url(#${maxGradId})`}
            fontSize="23.5"
            fontWeight="700"
            fontFamily="'Arial Narrow', 'Helvetica Neue', sans-serif"
            transform="scale(0.92, 1.05)"
          >
            max
          </text>
        </svg>
      );

    case 'hulu':
      return (
        <svg
          viewBox="0 0 100 32"
          className={compact ? 'w-[68px] h-[22px]' : 'w-[78px] h-[25px]'}
          fill="none"
          aria-label="hulu"
        >
          <text
            x="50"
            y="24.5"
            textAnchor="middle"
            fill="#1CE783"
            fontSize="27"
            fontWeight="900"
            letterSpacing="-0.8"
            fontFamily="system-ui, -apple-system, 'Arial Black', sans-serif"
          >
            hulu
          </text>
        </svg>
      );

    case 'starz':
      return (
        <svg
          viewBox="0 0 112 32"
          className={compact ? 'w-[76px] h-[22px]' : 'w-[86px] h-[24px]'}
          fill="none"
          aria-label="STARZ"
        >
          <text
            x="56"
            y="24"
            textAnchor="middle"
            fill="#005766"
            fontSize="22"
            fontWeight="900"
            letterSpacing="0.8"
            fontFamily="system-ui, -apple-system, 'Arial Black', sans-serif"
          >
            STARZ
          </text>
        </svg>
      );

    case 'kdrama':
      return (
        <div className="flex items-center gap-1 leading-none">
          <span
            className={`px-1.5 py-0.5 rounded bg-[#E11D48] text-white font-black ${
              compact ? 'text-[10px]' : 'text-[11px]'
            }`}
          >
            K
          </span>
          <span
            className={`font-black tracking-tight text-slate-900 ${
              compact ? 'text-[12px]' : 'text-[14px]'
            }`}
          >
            DRAMA
          </span>
        </div>
      );

    default:
      return (
        <span className="font-black text-xs text-slate-900 uppercase">
          {platformId}
        </span>
      );
  }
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
              className={`bg-white rounded-[10px] h-[44px] min-w-[104px] px-2.5 border border-white shadow-md active:scale-95 transition-all flex items-center justify-center shrink-0 cursor-pointer ${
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
