import React, { useState, useEffect } from 'react';
import { ShieldAlert, ArrowRight, Eye } from 'lucide-react';

interface AdultOverviewCardProps {
  onOpenAdultZone: () => void;
}

export const AdultOverviewCard: React.FC<AdultOverviewCardProps> = ({ onOpenAdultZone }) => {
  const [publishedCount, setPublishedCount] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [activeCategories, setActiveCategories] = useState<number | null>(null);
  const [recent, setRecent] = useState<Array<{ id: string; title: string; categoryLabel?: string; source?: string }>>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/adult/admin/overview', { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (cancelled || !data.success) return;
        const videos: any[] = Array.isArray(data.videos) ? data.videos : [];
        const published = videos.filter((v) => v?.isPublished !== false);
        setPublishedCount(published.length);
        setTotalCount(videos.length);
        const cats: any[] = Array.isArray(data.categories) ? data.categories : [];
        setActiveCategories(cats.filter((c) => (c?.videoCount || 0) > 0).length);
        setRecent([...published].slice(-6).reverse());
      } catch {}
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="bg-[#12141d] border border-rose-500/25 rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-sm text-white uppercase tracking-wider flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            AdultZone — Contenus en ligne
          </h3>
          <p className="text-[11px] text-zinc-400 mt-1">
            {publishedCount === null
              ? 'Chargement…'
              : `${publishedCount} vidéo(s) publiée(s) sur ${totalCount ?? publishedCount} importée(s) • ${activeCategories ?? 0} catégorie(s) active(s)`}
          </p>
        </div>
        <button
          onClick={onOpenAdultZone}
          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Ouvrir AdultZone</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      {recent.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-4">
          {recent.map((v) => (
            <div key={v.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-black/40 border border-zinc-800/70 min-w-0">
              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-rose-600 text-white shrink-0">
                {v.source === 'pornhub' ? 'PH' : 'XV'}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-bold text-white truncate">{v.title}</span>
                {v.categoryLabel && <span className="block text-[10px] text-zinc-500 truncate">{v.categoryLabel}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
