import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Database, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[CinéStream ErrorBoundary caught an error]:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetCache = () => {
    try {
      localStorage.removeItem('cinestream_catalog');
      localStorage.removeItem('cinestream_app_mode');
    } catch (e) {
      console.error('Error clearing localStorage:', e);
    }
    window.location.href = '/';
  };

  handleGoBackoffice = () => {
    try {
      localStorage.setItem('cinestream_app_mode', 'backoffice');
    } catch {}
    window.location.href = '/?mode=backoffice';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b0c10] text-[#e0e2ec] flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#12141e] border border-red-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center mx-auto text-red-500 shadow-lg shadow-red-950/50">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h1 className="font-bebas text-3xl sm:text-4xl text-white tracking-wide">
                RÉCUPÉRATION DU SYSTÈME CINÉSTREAM
              </h1>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Une anomalie temporaire a été interceptée par le système de protection pour éviter l'écran sombre. Vos données sont préservées sur le serveur.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 rounded-xl bg-black/60 border border-zinc-800 text-left font-mono text-xs text-red-300 max-h-32 overflow-y-auto">
                {this.state.error.toString()}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                onClick={this.handleReload}
                className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Recharger la page</span>
              </button>

              <button
                onClick={this.handleResetCache}
                className="w-full py-3 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 border border-zinc-700 transition-all cursor-pointer"
              >
                <Database className="w-4 h-4 text-amber-400" />
                <span>Nettoyer cache local</span>
              </button>
            </div>

            <button
              onClick={this.handleGoBackoffice}
              className="text-xs text-zinc-400 hover:text-white underline transition-colors cursor-pointer"
            >
              Accéder au Back-Office d'administration
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
