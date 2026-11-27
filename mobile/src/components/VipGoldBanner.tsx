import React from 'react';
import { ShoppingBag } from 'lucide-react';

interface VipGoldBannerProps {
  onUnlock: () => void;
}

export const VipGoldBanner: React.FC<VipGoldBannerProps> = ({ onUnlock }) => {
  return (
    <div className="px-3 py-1 select-none">
      <div
        onClick={onUnlock}
        className="w-full px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-[#dfab52] via-[#f7d692] to-[#dfab52] shadow-lg flex items-center justify-between cursor-pointer active:scale-98 transition-transform border-none"
      >
        {/* Left: Gold Bag Icon inside circle */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#2a1a05]/20 flex items-center justify-center text-[#2a1a05] flex-shrink-0 shadow-inner">
            <ShoppingBag className="w-5 h-5 fill-current stroke-[2.2]" />
          </div>

          {/* Text: Unlock Premium Benefits (MovieBox Reference) */}
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-black text-[#211606] leading-tight truncate">
              Unlock Premium Benefits
            </h4>
            <p className="text-[10px] text-[#553c12] font-semibold truncate mt-0.5">
              No ads · HD · Premium Contents
            </p>
          </div>
        </div>

        {/* Right: Bouton Unlock */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onUnlock();
          }}
          className="px-4 py-1.5 rounded-full bg-[#fff6e6] hover:bg-white text-[#211606] font-black text-xs shadow-md flex-shrink-0 active:scale-95 transition-all border-none"
        >
          Unlock
        </button>
      </div>
    </div>
  );
};
