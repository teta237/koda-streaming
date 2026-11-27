import React, { useState, useEffect } from 'react';
import { Search, Bell, Sparkles, SlidersHorizontal, Film, Tv, Heart, Check, X, ShieldCheck } from 'lucide-react';
import { MediaItem } from '../types/streaming';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenBackOffice: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  catalog: MediaItem[];
  onSelectMedia: (item: MediaItem) => void;
  myListCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenBackOffice,
  searchQuery,
  setSearchQuery,
  catalog,
  onSelectMedia,
  myListCount,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 40) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const searchResults = searchQuery.trim().length > 1
    ? catalog.filter(m =>
        m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.genres.some(g => g.toLowerCase().includes(searchQuery.toLowerCase())) ||
        m.cast.some(c => c.toLowerCase().includes(searchQuery.toLowerCase()))
      ).slice(0, 6)
    : [];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'bg-[#0b0c10]/95 backdrop-blur-md shadow-2xl border-b border-white/5 py-3'
          : 'bg-gradient-to-b from-[#0b0c10]/90 via-[#0b0c10]/40 to-transparent py-4'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Left branding & Nav */}
        <div className="flex items-center gap-6 lg:gap-8">
          <button
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2 group text-left focus:outline-none"
          >
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-red-600 to-rose-700 flex items-center justify-center shadow-lg shadow-red-600/30 group-hover:scale-105 transition-transform">
              <span className="font-bebas text-2xl text-white tracking-wider leading-none">C</span>
            </div>
            <div className="flex flex-col">
              <span className="font-bebas text-2xl tracking-wider text-white flex items-center gap-1.5">
                CINÉ<span className="text-red-500">STREAM</span>
              </span>
              <span className="text-[9px] uppercase tracking-widest text-zinc-400 font-medium -mt-1 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                French-Stream & Prime Engine
              </span>
            </div>
          </button>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
            <button
              onClick={() => setActiveTab('home')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                activeTab === 'home'
                  ? 'text-white bg-white/10 font-semibold'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              Accueil
            </button>
            <button
              onClick={() => setActiveTab('movies')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'movies'
                  ? 'text-white bg-white/10 font-semibold'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Film className="w-4 h-4 text-red-500" />
              Films (VF/VOSTFR)
            </button>
            <button
              onClick={() => setActiveTab('series')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'series'
                  ? 'text-white bg-white/10 font-semibold'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Tv className="w-4 h-4 text-sky-400" />
              Séries
            </button>
            <button
              onClick={() => setActiveTab('animes')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'animes'
                  ? 'text-white bg-white/10 font-semibold'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <span className="text-sm">⛩️</span>
              Animés & Mangas
            </button>
            <button
              onClick={() => setActiveTab('mylist')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'mylist'
                  ? 'text-white bg-white/10 font-semibold'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Heart className="w-4 h-4 text-rose-500" />
              Ma Liste
              {myListCount > 0 && (
                <span className="px-1.5 py-0.2 text-[11px] font-bold rounded-full bg-red-600 text-white">
                  {myListCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Right actions: Search, Studio button, notifications */}
        <div className="flex items-center gap-3">
          {/* Back-Office Access Button */}
          <button
            onClick={onOpenBackOffice}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold border border-zinc-700/60 hover:border-red-500/40 transition-all cursor-pointer shadow"
            title="Accéder au Back-Office (Gestion & Publication des flux)"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-red-400" />
            <span className="hidden sm:inline">Back-Office</span>
          </button>

          {/* Search box */}
          <div className="relative">
            <div className={`flex items-center transition-all duration-300 ${
              showSearchInput ? 'w-52 sm:w-64 bg-black/70 border border-white/20' : 'w-9 bg-white/5 border border-transparent'
            } rounded-full px-2.5 py-1.5`}>
              <Search
                className="w-4 h-4 text-zinc-400 cursor-pointer shrink-0"
                onClick={() => setShowSearchInput(!showSearchInput)}
              />
              {showSearchInput && (
                <input
                  type="text"
                  placeholder="Titre, genre, acteur..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-full bg-transparent text-xs sm:text-sm text-white focus:outline-none pl-2 pr-1"
                />
              )}
              {showSearchInput && searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Instant Search Dropdown */}
            {showSearchInput && searchResults.length > 0 && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-[#12141c] border border-zinc-800 rounded-xl shadow-2xl p-2 z-50 overflow-hidden">
                <div className="text-[11px] font-semibold text-zinc-400 px-2 py-1 uppercase tracking-wider">
                  Résultats suggérés ({searchResults.length})
                </div>
                <div className="divide-y divide-zinc-800/60 max-h-80 overflow-y-auto">
                  {searchResults.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        onSelectMedia(item);
                        setShowSearchInput(false);
                      }}
                      className="p-2 flex items-center gap-3 hover:bg-white/5 rounded-lg cursor-pointer transition-colors"
                    >
                      <img
                        src={item.poster}
                        alt={item.title}
                        className="w-10 h-14 object-cover rounded shadow shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {item.title}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                          <span className="text-red-400 font-medium">{item.year}</span>
                          <span>•</span>
                          <span className="text-emerald-400">{item.quality}</span>
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate mt-0.5">
                          {item.genres.join(', ')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Notifications bell */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 rounded-full hover:bg-white/10 text-zinc-300 hover:text-white transition-colors relative"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[#0b0c10]"></span>
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-72 bg-[#141620] border border-zinc-800 rounded-xl shadow-2xl p-3 z-50 text-xs">
                <div className="font-semibold text-white border-b border-zinc-800 pb-2 mb-2 flex items-center justify-between">
                  <span>Centre de notifications</span>
                  <span className="text-[10px] text-zinc-400">À l'instant</span>
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-start gap-2 text-zinc-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                    <div>
                      <p className="font-medium text-white">Mass Grabber actif</p>
                      <p className="text-[11px] text-zinc-400">10 nouveaux films et épisodes importés de french-stream.net.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-zinc-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500 mt-1.5 shrink-0"></span>
                    <div>
                      <p className="font-medium text-white">Serveurs vidéo vérifiés</p>
                      <p className="text-[11px] text-zinc-400">UpStream, Vidoza et Direct HLS sont 100% opérationnels.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* User Profile Avatar */}
          <div className="w-8 h-8 rounded-md bg-gradient-to-tr from-red-600 to-indigo-600 flex items-center justify-center font-bold text-xs text-white shadow ring-1 ring-white/20">
            FS
          </div>
        </div>
      </div>
    </header>
  );
};
