import React from 'react';
import { Menu, Search, ShoppingBag, User } from 'lucide-react';

interface HeaderProps {
  onOpenVip: () => void;
  onOpenAccount?: () => void;
  isVip: boolean;
  showSearch?: boolean;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onOpenSearch?: () => void;
  transparent?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenVip,
  onOpenAccount,
  isVip,
  showSearch = false,
  searchQuery = '',
  onSearchChange,
  onOpenSearch,
  transparent = false,
}) => {
  return (
    <header className={`z-40 px-3.5 pt-2.5 pb-2 select-none transition-colors border-none ${
      transparent ? 'bg-transparent' : 'bg-black/95 backdrop-blur-md'
    }`}>
      <div className="max-w-md mx-auto space-y-2.5">
        {/* ROW 1: MENU/COMPTE + MOVIEBOX LOGO + VIP BAG + LOGIN */}
        <div className="flex items-center justify-between">
          {/* Left: Menu & Logo */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenAccount || onOpenVip}
              className="text-slate-300 hover:text-white p-1 active:scale-95 transition-transform"
              title="Mon Compte & Paramètres"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 cursor-pointer">
              <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-rose-500 via-amber-500 to-cyan-400 flex items-center justify-center shadow-sm">
                <span className="text-white text-[10px] font-black leading-none">K</span>
              </div>
              <span className="text-base font-black text-white tracking-tight">
                Koda
              </span>
            </div>
          </div>

          {/* Right: Golden VIP Bag + Login pill */}
          <div className="flex items-center gap-2">
            {/* Golden Circle Bag */}
            <button
              onClick={onOpenVip}
              className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#e6b86a] via-[#f7d692] to-[#dfab52] flex items-center justify-center text-slate-950 shadow-md active:scale-95 transition-transform border-none"
              title="Débloquer les avantages VIP"
            >
              <ShoppingBag className="w-3.5 h-3.5 fill-current stroke-[2.2]" />
            </button>

            {/* Login / Compte Pill */}
            <button
              onClick={onOpenAccount || onOpenVip}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-white text-xs font-semibold hover:bg-white/20 active:scale-95 transition-colors border border-white/15"
              title="Mon Compte & Forfait"
            >
              <div className="w-3.5 h-3.5 rounded-full bg-white/20 flex items-center justify-center text-white">
                <User className="w-2 h-2" />
              </div>
              <span className="text-[11px] font-bold">{isVip ? 'VIP' : 'Lo...'}</span>
            </button>
          </div>
        </div>

        {/* ROW 2: SEARCH PILL (ONLY SHOWN IF showSearch is TRUE, WITH BLURRED BG) */}
        {showSearch && (
          <div>
            <div className="flex items-center w-full bg-[#1b2230]/75 backdrop-blur-md rounded-full px-3.5 py-2 transition-colors border border-white/10">
              <Search className="w-4 h-4 text-slate-400 mr-2 flex-shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                onClick={onOpenSearch}
                placeholder="Search movies/ TV Shows"
                className="bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none w-full font-medium"
              />
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
