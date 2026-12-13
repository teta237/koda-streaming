import React from 'react';
import { ExternalLink } from 'lucide-react';

export const DiscoverMoreRow: React.FC = () => {
  return (
    <div className="w-full py-2 px-3.5 select-none">
      <div className="flex items-center justify-between mb-1.5">
        <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
          Discover More
        </h3>
      </div>

      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {/* Card 1: MakiVue AI (NO BORDER) */}
        <div className="flex-shrink-0 w-60 rounded-2xl overflow-hidden bg-[#121620] shadow-md flex flex-col">
          <div className="relative aspect-[16/9] w-full bg-slate-900 overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=480&auto=format&fit=crop&q=75"
              alt="MakiVue"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-2.5">
              <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                IT DESERVES TO BE SEEN.
              </span>
            </div>
          </div>
          <div className="p-2.5 flex items-center justify-between">
            <div className="min-w-0 pr-2">
              <h4 className="text-xs font-bold text-white truncate">MakiVue</h4>
              <p className="text-[10px] text-slate-400 truncate">Create AI short dramas and anima...</p>
            </div>
            <button className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold flex-shrink-0 transition-colors">
              <span>Visit</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>

        {/* Card 2: DoResumes Pro (NO BORDER) */}
        <div className="flex-shrink-0 w-60 rounded-2xl overflow-hidden bg-[#121620] shadow-md flex flex-col">
          <div className="relative aspect-[16/9] w-full bg-slate-900 overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=480&auto=format&fit=crop&q=75"
              alt="DoResumes"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-2.5">
              <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                PRO RESUME BUILDER
              </span>
            </div>
          </div>
          <div className="p-2.5 flex items-center justify-between">
            <div className="min-w-0 pr-2">
              <h4 className="text-xs font-bold text-white truncate">DoResumes</h4>
              <p className="text-[10px] text-slate-400 truncate">Create a professional resume in min...</p>
            </div>
            <button className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold flex-shrink-0 transition-colors">
              <span>Visit</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
