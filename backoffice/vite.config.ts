import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve('.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Exclude data files from the file watcher to prevent page reloads when
      // the server writes to catalog_db.json, sources_db.json, etc.
      watch: process.env.DISABLE_HMR === 'true' ? null : {
        ignored: [
          '**/catalog_db.json',
          '**/catalog_db_backup.json',
          '**/sources_db.json',
          '**/firebase-service-account.json',
          '**/*_db.json',
          '**/*_db_backup.json',
          '**/firestore_*.json',
          '**/.firestore_quota_marker.json',
          '**/data/**',
          '**/*.log',
          '**/node_modules/**',
          '**/dist/**',
        ],
      },
    },
  };
});
