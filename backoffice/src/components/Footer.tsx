import React from 'react';
import { Film, Shield, Server, Heart, Lock, ShieldCheck } from 'lucide-react';

interface FooterProps {
  onOpenBackOffice: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenBackOffice }) => {
  return (
    <footer className="mt-20 border-t border-white/5 bg-[#08090d] text-zinc-400 text-xs py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top brand & Back-Office Access banner */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-red-950/20 via-zinc-900 to-black border border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 to-rose-700 flex items-center justify-center font-bebas text-2xl text-white shadow-lg shadow-red-600/20">
              C
            </div>
            <div>
              <div className="font-bebas text-xl text-white tracking-wider">
                CINÉSTREAM FRONT-OFFICE
              </div>
              <p className="text-[11px] text-zinc-400">
                Plateforme de streaming haute définition avec lecteurs multi-serveurs et bouclier anti-pub.
              </p>
            </div>
          </div>

          <button
            onClick={onOpenBackOffice}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-semibold text-xs flex items-center gap-2 border border-zinc-700 transition-all cursor-pointer"
            title="Accéder au panneau d'administration"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-red-400" />
            Accès Administration (Back-Office)
          </button>
        </div>

        {/* Links grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-[11px] text-zinc-400">
          <div className="space-y-2">
            <div className="font-bold text-zinc-200 uppercase tracking-wider text-xs mb-1">Navigation</div>
            <p className="hover:text-white cursor-pointer transition-colors">Accueil</p>
            <p className="hover:text-white cursor-pointer transition-colors">Films récents VF / VOSTFR</p>
            <p className="hover:text-white cursor-pointer transition-colors">Séries en streaming gratuit</p>
            <p className="hover:text-white cursor-pointer transition-colors">Top 10 en France</p>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-zinc-200 uppercase tracking-wider text-xs mb-1">Lecteurs & Qualité</div>
            <p className="hover:text-white cursor-pointer transition-colors">Lecteur HTML5 Haute Définition</p>
            <p className="hover:text-white cursor-pointer transition-colors">Bouclier Anti-Pub Sécurisé</p>
            <p className="hover:text-white cursor-pointer transition-colors">Multi-Serveurs Vidzy & FSVid</p>
            <p className="hover:text-white cursor-pointer transition-colors">Audio VF & VOSTFR</p>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-zinc-200 uppercase tracking-wider text-xs mb-1">Hébergeurs Disponibles</div>
            <p className="hover:text-white cursor-pointer transition-colors">Vidzy (Ultra Rapide)</p>
            <p className="hover:text-white cursor-pointer transition-colors">FSVid / Premium (FHD)</p>
            <p className="hover:text-white cursor-pointer transition-colors">VOE & Uqload</p>
            <p className="hover:text-white cursor-pointer transition-colors">Flux Direct MP4</p>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-zinc-200 uppercase tracking-wider text-xs mb-1">Administration</div>
            <p onClick={onOpenBackOffice} className="hover:text-white text-red-400 cursor-pointer font-semibold transition-colors">
              Tableau de bord Back-Office
            </p>
            <p onClick={onOpenBackOffice} className="hover:text-white cursor-pointer transition-colors">
              Gestionnaire des vidéos
            </p>
            <p onClick={onOpenBackOffice} className="hover:text-white cursor-pointer transition-colors">
              Mass Grabber French-Stream
            </p>
            <p onClick={onOpenBackOffice} className="hover:text-white cursor-pointer transition-colors">
              Ajout manuel de film / série
            </p>
          </div>
        </div>

        {/* Bottom copyright & disclaimer */}
        <div className="pt-6 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-zinc-500">
          <div>
            © {new Date().getFullYear()} CinéStream Front-Office. Tous droits réservés.
          </div>
          <div className="flex items-center gap-1 text-zinc-400">
            <span>Diffusion vidéo multi-serveurs sécurisée</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
