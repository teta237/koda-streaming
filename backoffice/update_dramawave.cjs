const fs = require('fs');

const serverPath = 'C:/Users/DELL/.gemini/antigravity/scratch/swimming-app/backoffice/server.ts';
let serverCode = fs.readFileSync(serverPath, 'utf8');

if (!serverCode.includes("id: 'dw-destin-brise'")) {
  const dwEntries = `  // DramaWave (https://dramawave.dramafren.org/)
  {
    id: 'dw-destin-brise',
    title: "Le Destin Brisé de l'Héritière (DramaWave)",
    originalTitle: "The Broken Heiress's Destiny",
    seriesUrl: 'https://dramawave.dramafren.org/series/broken-heiress-destiny',
    poster: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800',
    backdrop: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=1600',
    views: '▶ 2.1M',
    genres: ['Milliardaire', 'Romance', 'Vengeance', 'Shorts'],
    synopsis: "Bannie de sa famille par sa demi-sœur jalouse, l'héritière cachée revient 5 ans plus tard à la tête du plus grand conglomérat du pays.",
    language: 'VF (Français)',
    episodesCount: 80,
    status: 'Completed',
    source: 'dramawave',
    sourceName: 'DramaWave'
  },
  {
    id: 'dw-eveil-loup',
    title: "L'Éveil du Loup Suprême (DramaWave)",
    originalTitle: "Awakening of the Supreme Wolf",
    seriesUrl: 'https://dramawave.dramafren.org/series/awakening-supreme-wolf',
    poster: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800',
    backdrop: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1600',
    views: '▶ 3.4M',
    genres: ['Werewolf', 'Alpha', 'Fantastique', 'Destin'],
    synopsis: "Cruellement méprisé comme un loup sans pouvoirs, son sang royal s'éveille lors de la lune de sang, faisant de lui l'Alpha Suprême.",
    language: 'VF (Français)',
    episodesCount: 75,
    status: 'Completed',
    source: 'dramawave',
    sourceName: 'DramaWave'
  },
  {
    id: 'dw-mariage-force',
    title: "Le Mariage Forcé du PDG Impitoyable (DramaWave)",
    originalTitle: "Forced Marriage with the Ruthless CEO",
    seriesUrl: 'https://dramawave.dramafren.org/series/forced-marriage-ruthless-ceo',
    poster: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800',
    backdrop: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1600',
    views: '▶ 1.8M',
    genres: ['Milliardaire', 'Romance', 'Contrat', 'Shorts'],
    synopsis: "Pour sauver l'entreprise de son père, elle signe un contrat de mariage d'un an avec le PDG le plus craint de la ville.",
    language: 'VF (Français)',
    episodesCount: 85,
    status: 'Completed',
    source: 'dramawave',
    sourceName: 'DramaWave'
  },
`;

  serverCode = serverCode.replace(
    /const VERIFIED_PLATFORM_CATALOG:\s*any\[\]\s*=\s*\[\r?\n/,
    'const VERIFIED_PLATFORM_CATALOG: any[] = [\n' + dwEntries
  );
  fs.writeFileSync(serverPath, serverCode, 'utf8');
  console.log('Inserted DramaWave entries successfully into server.ts');
} else {
  console.log('DramaWave entries already in server.ts');
}
