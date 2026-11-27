import { OFFICIAL_COVERS_MAP } from '../utils/realCovers';

export interface AnimeSamaItem {
  id: string;
  slug: string;
  title: string;
  originalTitle: string;
  japaneseTitle?: string;
  type: 'series' | 'movie';
  category: 'anime';
  year: number;
  rating: number;
  studio: string;
  format: 'Série TV' | 'Film d’Animation' | 'OAV / Spécial';
  genres: string[];
  languages: ('VF' | 'VOSTFR')[];
  synopsis: string;
  poster: string;
  backdrop: string;
  totalSeasons: number;
  totalEpisodes: number;
  popularityBadge: string;
  animeSamaUrl: string;
  availableHosts: string[];
  seasonsList: {
    seasonNumber: number;
    title: string;
    episodesCount: number;
    hasVF: boolean;
    hasVOSTFR: boolean;
    episodes: {
      episodeNumber: number;
      title: string;
      duration: string;
    }[];
  }[];
}

export const ANIME_SAMA_MASTER_CATALOG: AnimeSamaItem[] = [
  {
    id: 'as-solo-leveling',
    slug: 'solo-leveling',
    title: 'Solo Leveling',
    originalTitle: 'Na Honjaman Rebeleob (Ore dake Level Up na Ken)',
    japaneseTitle: '俺だけレベルアップな件',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 9.3,
    studio: 'A-1 Pictures',
    format: 'Série TV',
    genres: ['Action', 'Fantasy', 'Aventure', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Dans un monde où des portails reliant notre monde à des donjons remplis de monstres sont apparus, Sung Jinwoo, considéré comme le plus faible des chasseurs de rang E, hérite d’un pouvoir unique lui permettant de monter de niveau sans limite.',
    poster: OFFICIAL_COVERS_MAP['solo leveling']?.poster || 'https://image.tmdb.org/t/p/w500/geCRueV3ElhRTr0xtJuPxJ8BGdM.jpg',
    backdrop: OFFICIAL_COVERS_MAP['solo leveling']?.backdrop || 'https://image.tmdb.org/t/p/original/4MCKNAc6AbWjEsM2crWs6hBYG9l.jpg',
    totalSeasons: 2,
    totalEpisodes: 24,
    popularityBadge: '🔥 #1 Anime-Sama 2024-2025',
    animeSamaUrl: 'https://anime-sama.to/catalogue/solo-leveling/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet (VOSTFR)', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1 (Arise)',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: [
          { episodeNumber: 1, title: 'Je suis habitué', duration: '24min' },
          { episodeNumber: 2, title: 'Si seulement j\'avais une seconde chance', duration: '24min' },
          { episodeNumber: 3, title: 'C\'est comme un jeu', duration: '24min' },
          { episodeNumber: 4, title: 'Je dois devenir plus fort', duration: '24min' },
          { episodeNumber: 5, title: 'Une transaction raisonnable', duration: '24min' },
          { episodeNumber: 6, title: 'Le vrai début', duration: '24min' },
          { episodeNumber: 7, title: 'Sortir du donjon', duration: '24min' },
          { episodeNumber: 8, title: 'Ce n\'est que le début', duration: '24min' },
          { episodeNumber: 9, title: 'Tu as bien caché ton jeu', duration: '24min' },
          { episodeNumber: 10, title: 'Que la chasse commence', duration: '24min' },
          { episodeNumber: 11, title: 'Un chevalier qui protège un trône vide', duration: '24min' },
          { episodeNumber: 12, title: 'Lève-toi', duration: '24min' }
        ]
      },
      {
        seasonNumber: 2,
        title: 'Saison 2 (Arise from the Shadow)',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: [
          { episodeNumber: 1, title: 'L\'Ombre grandissante', duration: '24min' },
          { episodeNumber: 2, title: 'L\'Éveil du Monarque', duration: '24min' },
          { episodeNumber: 3, title: 'L\'Île de Jeju', duration: '24min' },
          { episodeNumber: 4, title: 'Chasseurs de Rang S', duration: '24min' }
        ]
      }
    ]
  },
  {
    id: 'as-dandadan',
    slug: 'dandadan',
    title: 'Dandadan',
    originalTitle: 'Dandadan (Science SARU)',
    japaneseTitle: 'ダンダダン',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 9.2,
    studio: 'Science SARU',
    format: 'Série TV',
    genres: ['Action', 'Comédie', 'Surnaturel', 'Sci-Fi'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Momo Ayase croit aux fantômes mais pas aux extraterrestres. Okarun croit aux extraterrestres mais pas aux fantômes. Leurs croyances opposées vont les mener dans des combats surnaturels épiques et déjantés.',
    poster: OFFICIAL_COVERS_MAP['dandadan']?.poster || 'https://image.tmdb.org/t/p/w500/1XddMhI7xH6yq2fH2uYv4K1t9.jpg',
    backdrop: OFFICIAL_COVERS_MAP['dandadan']?.backdrop || 'https://image.tmdb.org/t/p/original/dandadan-backdrop.jpg',
    totalSeasons: 1,
    totalEpisodes: 12,
    popularityBadge: '⚡ Succès Planétaire Simulcast',
    animeSamaUrl: 'https://anime-sama.to/catalogue/dandadan/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: [
          { episodeNumber: 1, title: 'C\'est ainsi que commence l\'amour, peut-être ?', duration: '24min' },
          { episodeNumber: 2, title: 'C\'est un extraterrestre, pas vrai ?', duration: '24min' },
          { episodeNumber: 3, title: 'La Mémé Turbo attaque', duration: '24min' },
          { episodeNumber: 4, title: 'Combat supersonique', duration: '24min' },
          { episodeNumber: 5, title: 'Où sont passées les boules ?', duration: '24min' },
          { episodeNumber: 6, title: 'La femme acrobate en rouge', duration: '24min' }
        ]
      }
    ]
  },
  {
    id: 'as-jujutsu-kaisen',
    slug: 'jujutsu-kaisen',
    title: 'Jujutsu Kaisen',
    originalTitle: 'Jujutsu Kaisen (MAPPA)',
    japaneseTitle: '呪術廻戦',
    type: 'series',
    category: 'anime',
    year: 2023,
    rating: 9.4,
    studio: 'MAPPA',
    format: 'Série TV',
    genres: ['Action', 'Fantastique', 'Surnaturel', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Pour sauver un camarade, Yuji Itadori avale le doigt d’un redoutable démon millénaire, Ryomen Sukuna. Il rejoint alors l’école d’exorcisme de Tokyo sous la tutelle du légendaire Satoru Gojo.',
    poster: OFFICIAL_COVERS_MAP['jujutsu kaisen']?.poster || 'https://image.tmdb.org/t/p/w500/hD8pZ4m1aL6gX1p5c3gK.jpg',
    backdrop: OFFICIAL_COVERS_MAP['jujutsu kaisen']?.backdrop || 'https://image.tmdb.org/t/p/original/jujutsu-backdrop.jpg',
    totalSeasons: 2,
    totalEpisodes: 47,
    popularityBadge: '🏆 Anime le plus regardé au monde',
    animeSamaUrl: 'https://anime-sama.to/catalogue/jujutsu-kaisen/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1 (Initiation & Tournoi)',
        episodesCount: 24,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 24 }, (_, i) => ({
          episodeNumber: i + 1,
          title: `Épisode ${i + 1} : ${['Ryomen Sukuna', 'Pour moi-même', 'Jeune fille d\'acier', 'Existence d\'une matrice maudite', 'Après la pluie', 'Contemplation', 'Attaque surprise', 'L\'ennui', 'Les petits et les grands', 'Mutation passive', 'Fermeté', 'Pour toi, un jour', 'Demain', 'Le tournoi', 'Combat de magie', 'Cœur pur', 'Savoir-faire', 'Les sages', 'Éclair noir', 'Hors norme', 'Jusqu\'au bout', 'Obstacle', 'Complices', 'Complices 2'][i] || `Épisode ${i + 1}`}`,
          duration: '24min'
        }))
      },
      {
        seasonNumber: 2,
        title: 'Saison 2 (Trésor Caché & Incident de Shibuya)',
        episodesCount: 23,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 23 }, (_, i) => ({
          episodeNumber: i + 1,
          title: `Épisode ${i + 1} : ${['Trésor caché', 'Trésor caché 2', 'Trésor caché 3', 'Trésor caché 4', 'Fin prématurée', 'C\'est comme ça', 'Fête du soir', 'L\'incident de Shibuya', 'Portes closes', 'Confusion', 'Flou', 'Couteau émoussé', 'Lame rouge', 'Péché', 'Fluctuation', 'Métamorphose', 'Pandémonium', 'Bonne nuit', 'Bienvenue', 'Enfer', 'Enfer 2', 'Le rideau se lève', 'Le rideau tombe'][i] || `Épisode ${i + 1}`}`,
          duration: '24min'
        }))
      }
    ]
  },
  {
    id: 'as-demon-slayer',
    slug: 'demon-slayer',
    title: 'Demon Slayer: Kimetsu no Yaiba',
    originalTitle: 'Kimetsu no Yaiba (Ufotable)',
    japaneseTitle: '鬼滅の刃',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 9.5,
    studio: 'Ufotable',
    format: 'Série TV',
    genres: ['Action', 'Historique', 'Fantastique', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Le jeune Tanjiro Kamado devient pourfendeur de démons pour venger sa famille massacrée et trouver un remède pour sa sœur Nezuko, transformée en démon.',
    poster: OFFICIAL_COVERS_MAP['demon slayer']?.poster || 'https://image.tmdb.org/t/p/w500/xUfRZu2mi8jH69hm016e3fa.jpg',
    backdrop: OFFICIAL_COVERS_MAP['demon slayer']?.backdrop || 'https://image.tmdb.org/t/p/original/demon-slayer-backdrop.jpg',
    totalSeasons: 4,
    totalEpisodes: 55,
    popularityBadge: '💎 Masterclass Animation Ufotable',
    animeSamaUrl: 'https://anime-sama.to/catalogue/demon-slayer/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1 (L\'Évolution de Tanjiro)',
        episodesCount: 26,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 26 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Saison 2 (Le Train de l\'Infini & Quartier des Plaisirs)',
        episodesCount: 18,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 18 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 3,
        title: 'Saison 3 (Le Village des Forgerons)',
        episodesCount: 11,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 11 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 4,
        title: 'Saison 4 (L\'Entraînement des Piliers)',
        episodesCount: 8,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 8 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-kaiju-no-8',
    slug: 'kaiju-no-8',
    title: 'Kaiju No. 8',
    originalTitle: 'Kaijuu 8-gou (Production I.G)',
    japaneseTitle: '怪獣8号',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 8.9,
    studio: 'Production I.G',
    format: 'Série TV',
    genres: ['Action', 'Sci-Fi', 'Militaire', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Kafka Hibino nettoie les restes de Kaijus mais rêve d’intégrer les Forces de Défense. Après avoir ingéré un mystérieux parasite, il acquiert le pouvoir de se métamorphoser lui-même en Kaiju surpuissant.',
    poster: OFFICIAL_COVERS_MAP['kaiju no 8']?.poster || 'https://image.tmdb.org/t/p/w500/kaiju-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['kaiju no 8']?.backdrop || 'https://image.tmdb.org/t/p/original/kaiju-backdrop.jpg',
    totalSeasons: 1,
    totalEpisodes: 12,
    popularityBadge: '💥 Phénomène Shonen 2024',
    animeSamaUrl: 'https://anime-sama.to/catalogue/kaiju-no-8/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 12 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-one-piece',
    slug: 'one-piece',
    title: 'One Piece',
    originalTitle: 'One Piece (Toei Animation)',
    japaneseTitle: 'ワンピース',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 9.6,
    studio: 'Toei Animation',
    format: 'Série TV',
    genres: ['Aventure', 'Action', 'Comédie', 'Shonen', 'Pirates'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Monkey D. Luffy et son équipage de pirates sillonnent les mers de Grand Line à la recherche du légendaire trésor laissé par Gold Roger : le One Piece, afin de devenir le Roi des Pirates.',
    poster: OFFICIAL_COVERS_MAP['one piece']?.poster || 'https://image.tmdb.org/t/p/w500/one-piece-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['one piece']?.backdrop || 'https://image.tmdb.org/t/p/original/one-piece-backdrop.jpg',
    totalSeasons: 21,
    totalEpisodes: 1120,
    popularityBadge: '👑 Roi des Mangas Absolu',
    animeSamaUrl: 'https://anime-sama.to/catalogue/one-piece/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet (VOSTFR)', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 21,
        title: 'Arc Egghead (Île du Futur)',
        episodesCount: 35,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 35 }, (_, i) => ({ episodeNumber: 1086 + i, title: `Épisode ${1086 + i}`, duration: '24min' }))
      },
      {
        seasonNumber: 20,
        title: 'Arc Pays de Wano (Gear 5)',
        episodesCount: 195,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 195 }, (_, i) => ({ episodeNumber: 891 + i, title: `Épisode ${891 + i}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-attack-on-titan',
    slug: 'attack-on-titan',
    title: 'L\'Attaque des Titans (Shingeki no Kyojin)',
    originalTitle: 'Shingeki no Kyojin (Wit Studio & MAPPA)',
    japaneseTitle: '進撃の巨人',
    type: 'series',
    category: 'anime',
    year: 2023,
    rating: 9.7,
    studio: 'MAPPA / Wit Studio',
    format: 'Série TV',
    genres: ['Action', 'Drame', 'Guerre', 'Surnaturel', 'Seinen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Dans un monde où l’humanité vit recluse derrière d’immenses murs pour se protéger de créatures gigantesques appelées Titans, Eren Jäger jure d’exterminer jusqu’au dernier titan après la destruction de sa ville.',
    poster: OFFICIAL_COVERS_MAP['attack on titan']?.poster || 'https://image.tmdb.org/t/p/w500/snk-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['attack on titan']?.backdrop || 'https://image.tmdb.org/t/p/original/snk-backdrop.jpg',
    totalSeasons: 4,
    totalEpisodes: 89,
    popularityBadge: '⚔️ Chef d\'œuvre Légendaire',
    animeSamaUrl: 'https://anime-sama.to/catalogue/shingeki-no-kyojin/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 25,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 25 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Saison 2',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 12 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 3,
        title: 'Saison 3',
        episodesCount: 22,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 22 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 4,
        title: 'Saison Finale (Le Grand Terrassement)',
        episodesCount: 30,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 30 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-frieren',
    slug: 'frieren',
    title: 'Frieren: Beyond Journey’s End',
    originalTitle: 'Sousou no Frieren (Madhouse)',
    japaneseTitle: '葬送のフリーレン',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 9.6,
    studio: 'Madhouse',
    format: 'Série TV',
    genres: ['Fantasy', 'Aventure', 'Drame', 'Tranche de Vie'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'L’elfe magicienne Frieren a vaincu le Roi Démon avec ses compagnons héros. Dotée d’une longévité millénaire, elle entreprend un nouveau voyage initiatique pour comprendre la valeur du temps humain et des souvenirs.',
    poster: OFFICIAL_COVERS_MAP['frieren']?.poster || 'https://image.tmdb.org/t/p/w500/frieren-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['frieren']?.backdrop || 'https://image.tmdb.org/t/p/original/frieren-backdrop.jpg',
    totalSeasons: 1,
    totalEpisodes: 28,
    popularityBadge: '⭐ #1 Top All-Time MyAnimeList',
    animeSamaUrl: 'https://anime-sama.to/catalogue/frieren/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 28,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 28 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-bleach-tybw',
    slug: 'bleach-tybw',
    title: 'Bleach: Thousand-Year Blood War',
    originalTitle: 'Bleach: Sennen Kessen-hen (Studio Pierrot)',
    japaneseTitle: 'BLEACH 千年血戦篇',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 9.4,
    studio: 'Pierrot',
    format: 'Série TV',
    genres: ['Action', 'Surnaturel', 'Shonen', 'Épique'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'L’empire Quincy de Yhwach déclare la guerre à la Soul Society. Ichigo Kurosaki et les capitaines de la Soul Society mènent l’ultime bataille pour la survie des mondes.',
    poster: OFFICIAL_COVERS_MAP['bleach']?.poster || 'https://image.tmdb.org/t/p/w500/bleach-tybw.jpg',
    backdrop: OFFICIAL_COVERS_MAP['bleach']?.backdrop || 'https://image.tmdb.org/t/p/original/bleach-backdrop.jpg',
    totalSeasons: 3,
    totalEpisodes: 39,
    popularityBadge: '⚡ Arc Ultime Épique',
    animeSamaUrl: 'https://anime-sama.to/catalogue/bleach-thousand-year-blood-war/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Partie 1 (La Guerre Sanglante)',
        episodesCount: 13,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 13 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Partie 2 (La Séparation)',
        episodesCount: 13,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 13 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 3,
        title: 'Partie 3 (Le Conflit)',
        episodesCount: 13,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 13 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-chainsaw-man',
    slug: 'chainsaw-man',
    title: 'Chainsaw Man',
    originalTitle: 'Chainsaw Man (MAPPA)',
    japaneseTitle: 'チェンソーマン',
    type: 'series',
    category: 'anime',
    year: 2022,
    rating: 9.1,
    studio: 'MAPPA',
    format: 'Série TV',
    genres: ['Action', 'Gore', 'Surnaturel', 'Seinen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Denji vit dans la pauvreté la plus totale en chassant les démons avec Pochita, son chien-tronçonneuse. Après une trahison, il renaît sous la forme d’un hybride homme-démon doté de tronçonneuses.',
    poster: OFFICIAL_COVERS_MAP['chainsaw man']?.poster || 'https://image.tmdb.org/t/p/w500/chainsaw-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['chainsaw man']?.backdrop || 'https://image.tmdb.org/t/p/original/chainsaw-backdrop.jpg',
    totalSeasons: 1,
    totalEpisodes: 12,
    popularityBadge: '🪚 Carnage & Frénésie MAPPA',
    animeSamaUrl: 'https://anime-sama.to/catalogue/chainsaw-man/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 12 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-naruto-shippuden',
    slug: 'naruto-shippuden',
    title: 'Naruto Shippūden',
    originalTitle: 'Naruto Shippūden (Studio Pierrot)',
    japaneseTitle: 'NARUTO -ナルト- 疾風伝',
    type: 'series',
    category: 'anime',
    year: 2017,
    rating: 9.4,
    studio: 'Pierrot',
    format: 'Série TV',
    genres: ['Action', 'Aventure', 'Arts Martiaux', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Après deux ans et demi d’entraînement avec Jiraya, Naruto Uzumaki revient à Konoha plus déterminé que jamais à sauver son ami Sasuke et à contrer l’organisation Akatsuki.',
    poster: OFFICIAL_COVERS_MAP['naruto']?.poster || 'https://image.tmdb.org/t/p/w500/naruto-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['naruto']?.backdrop || 'https://image.tmdb.org/t/p/original/naruto-backdrop.jpg',
    totalSeasons: 21,
    totalEpisodes: 500,
    popularityBadge: '🍥 Mythique & Intemporel',
    animeSamaUrl: 'https://anime-sama.to/catalogue/naruto-shippuden/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet (VOSTFR)', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Arc Sauvetage de Gaara',
        episodesCount: 32,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 32 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 20,
        title: 'Arc Grande Guerre Ninja & Kaguya',
        episodesCount: 50,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 50 }, (_, i) => ({ episodeNumber: 450 + i, title: `Épisode ${450 + i}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-dragon-ball-z',
    slug: 'dragon-ball-z',
    title: 'Dragon Ball Z',
    originalTitle: 'Dragon Ball Z (Toei Animation)',
    japaneseTitle: 'ドラゴンボールZ',
    type: 'series',
    category: 'anime',
    year: 1996,
    rating: 9.5,
    studio: 'Toei Animation',
    format: 'Série TV',
    genres: ['Action', 'Sci-Fi', 'Arts Martiaux', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Son Goku, désormais père de famille, découvre ses origines extraterrestres saiyennes et affronte des ennemis d’une puissance colossale : Vegeta, Freezer, Cell et Boo.',
    poster: OFFICIAL_COVERS_MAP['dragon ball']?.poster || 'https://image.tmdb.org/t/p/w500/dbz-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['dragon ball']?.backdrop || 'https://image.tmdb.org/t/p/original/dbz-backdrop.jpg',
    totalSeasons: 9,
    totalEpisodes: 291,
    popularityBadge: '🔥 Monument du Manga',
    animeSamaUrl: 'https://anime-sama.to/catalogue/dragon-ball-z/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saga Saiyans & Namek / Freezer',
        episodesCount: 107,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 107 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Saga Cyborgs & Cell',
        episodesCount: 92,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 92 }, (_, i) => ({ episodeNumber: 108 + i, title: `Épisode ${108 + i}`, duration: '24min' }))
      },
      {
        seasonNumber: 3,
        title: 'Saga Majin Buu',
        episodesCount: 92,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 92 }, (_, i) => ({ episodeNumber: 200 + i, title: `Épisode ${200 + i}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-death-note',
    slug: 'death-note',
    title: 'Death Note',
    originalTitle: 'Death Note (Madhouse)',
    japaneseTitle: 'デスノート',
    type: 'series',
    category: 'anime',
    year: 2007,
    rating: 9.5,
    studio: 'Madhouse',
    format: 'Série TV',
    genres: ['Thriller', 'Psychologique', 'Surnaturel', 'Mystère'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Light Yagami, un brillant lycéen, trouve un carnet permettant de tuer toute personne dont il écrit le nom. Il décide d’éradiquer les criminels, mais le mystérieux détective L se dresse contre lui.',
    poster: OFFICIAL_COVERS_MAP['death note']?.poster || 'https://image.tmdb.org/t/p/w500/death-note-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['death note']?.backdrop || 'https://image.tmdb.org/t/p/original/death-note-backdrop.jpg',
    totalSeasons: 1,
    totalEpisodes: 37,
    popularityBadge: '🧠 Duel Psychologique Ultime',
    animeSamaUrl: 'https://anime-sama.to/catalogue/death-note/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Intégrale',
        episodesCount: 37,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 37 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-hunter-x-hunter',
    slug: 'hunter-x-hunter',
    title: 'Hunter x Hunter (2011)',
    originalTitle: 'Hunter x Hunter (Madhouse)',
    japaneseTitle: 'ハンター×ハンター',
    type: 'series',
    category: 'anime',
    year: 2014,
    rating: 9.6,
    studio: 'Madhouse',
    format: 'Série TV',
    genres: ['Action', 'Aventure', 'Fantasy', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Gon Freecss quitte son île natale pour passer le redoutable examen de Hunter et retrouver la trace de son père, Ging Freecss, l’un des plus grands Hunters du monde.',
    poster: OFFICIAL_COVERS_MAP['hunter x hunter']?.poster || 'https://image.tmdb.org/t/p/w500/hxh-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['hunter x hunter']?.backdrop || 'https://image.tmdb.org/t/p/original/hxh-backdrop.jpg',
    totalSeasons: 6,
    totalEpisodes: 148,
    popularityBadge: '🐜 Arc Fourmis Chimères Masterclass',
    animeSamaUrl: 'https://anime-sama.to/catalogue/hunter-x-hunter/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Arc Examen Hunter & Tour Céleste',
        episodesCount: 36,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 36 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Arc Brigade Fantôme & Greed Island',
        episodesCount: 39,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 39 }, (_, i) => ({ episodeNumber: 37 + i, title: `Épisode ${37 + i}`, duration: '24min' }))
      },
      {
        seasonNumber: 3,
        title: 'Arc Fourmis Chimères (Chimera Ants)',
        episodesCount: 61,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 61 }, (_, i) => ({ episodeNumber: 76 + i, title: `Épisode ${76 + i}`, duration: '24min' }))
      },
      {
        seasonNumber: 4,
        title: 'Arc Élection du Président',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 12 }, (_, i) => ({ episodeNumber: 137 + i, title: `Épisode ${137 + i}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-blue-lock',
    slug: 'blue-lock',
    title: 'Blue Lock',
    originalTitle: 'Blue Lock (8bit)',
    japaneseTitle: 'ブルーロック',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 9.0,
    studio: '8bit',
    format: 'Série TV',
    genres: ['Sport', 'Psychologique', 'Compétition', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Après une défaite en Coupe du Monde, le Japon crée le Blue Lock : un centre d’entraînement révolutionnaire regroupant 300 jeunes attaquants pour créer l’attaquant le plus égoïste et létal de la planète.',
    poster: OFFICIAL_COVERS_MAP['blue lock']?.poster || 'https://image.tmdb.org/t/p/w500/blue-lock-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['blue lock']?.backdrop || 'https://image.tmdb.org/t/p/original/blue-lock-backdrop.jpg',
    totalSeasons: 2,
    totalEpisodes: 38,
    popularityBadge: '⚽ Égoïsme & Football Explosif',
    animeSamaUrl: 'https://anime-sama.to/catalogue/blue-lock/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 24,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 24 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Saison 2 (Blue Lock vs Japon U20)',
        episodesCount: 14,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 14 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-spy-x-family',
    slug: 'spy-x-family',
    title: 'Spy x Family',
    originalTitle: 'Spy x Family (Wit Studio & CloverWorks)',
    japaneseTitle: 'スパイファミリー',
    type: 'series',
    category: 'anime',
    year: 2023,
    rating: 9.1,
    studio: 'Wit Studio & CloverWorks',
    format: 'Série TV',
    genres: ['Comédie', 'Action', 'Espionnage', 'Famille'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'L’espion d’élite Twilight doit fonder une fausse famille pour sa mission. Sans le savoir, il adopte une fille télépathe et épouse une redoutable tueuse à gages.',
    poster: OFFICIAL_COVERS_MAP['spy x family']?.poster || 'https://image.tmdb.org/t/p/w500/spy-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['spy x family']?.backdrop || 'https://image.tmdb.org/t/p/original/spy-backdrop.jpg',
    totalSeasons: 2,
    totalEpisodes: 37,
    popularityBadge: '🥜 Anya & Famille Forger',
    animeSamaUrl: 'https://anime-sama.to/catalogue/spy-x-family/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 25,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 25 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Saison 2',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 12 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-wind-breaker',
    slug: 'wind-breaker',
    title: 'Wind Breaker',
    originalTitle: 'Wind Breaker (CloverWorks)',
    japaneseTitle: 'ウィンドブレイカー',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 8.8,
    studio: 'CloverWorks',
    format: 'Série TV',
    genres: ['Action', 'Combats', 'Fūryō / Délinquants', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Haruka Sakura intègre le lycée Fûrin réputé pour ses délinquants dans le seul but de se hisser au sommet par la force. Mais il découvre que les élèves protègent la ville comme de véritables héros.',
    poster: 'https://image.tmdb.org/t/p/w500/sRghy65nptwQ27FkL6Zg6m4zC1A.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/sRghy65nptwQ27FkL6Zg6m4zC1A.jpg',
    totalSeasons: 1,
    totalEpisodes: 13,
    popularityBadge: '👊 Combats Explosifs CloverWorks',
    animeSamaUrl: 'https://anime-sama.to/catalogue/wind-breaker/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 13,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 13 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-tokyo-ghoul',
    slug: 'tokyo-ghoul',
    title: 'Tokyo Ghoul',
    originalTitle: 'Tokyo Ghoul (Studio Pierrot)',
    japaneseTitle: '東京喰種トーキョーグール',
    type: 'series',
    category: 'anime',
    year: 2014,
    rating: 9.0,
    studio: 'Pierrot',
    format: 'Série TV',
    genres: ['Horreur', 'Action', 'Psychologique', 'Seinen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'À Tokyo, des goules anthropophages se fondent parmi les humains. Ken Kaneki survit à l’attaque d’une goule et reçoit une greffe d’organes qui le transforme en demi-goule.',
    poster: OFFICIAL_COVERS_MAP['tokyo ghoul']?.poster || 'https://image.tmdb.org/t/p/w500/tokyo-ghoul-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['tokyo ghoul']?.backdrop || 'https://image.tmdb.org/t/p/original/tokyo-ghoul-backdrop.jpg',
    totalSeasons: 3,
    totalEpisodes: 48,
    popularityBadge: '🩸 Unravel & Goules de Tokyo',
    animeSamaUrl: 'https://anime-sama.to/catalogue/tokyo-ghoul/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 12 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Saison 2 (Root A)',
        episodesCount: 12,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 12 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 3,
        title: 'Saison 3 (:re)',
        episodesCount: 24,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 24 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-my-hero-academia',
    slug: 'my-hero-academia',
    title: 'My Hero Academia (Boku no Hero Academia)',
    originalTitle: 'Boku no Hero Academia (Bones)',
    japaneseTitle: '僕のヒーローアカデミア',
    type: 'series',
    category: 'anime',
    year: 2024,
    rating: 9.2,
    studio: 'Bones',
    format: 'Série TV',
    genres: ['Action', 'Super-héros', 'Sci-Fi', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Dans un monde où 80% de la population possède un alter, Izuku Midoriya est né sans pouvoir. Sa bravoure attire l’attention d’All Might, qui lui transmet son pouvoir : le One For All.',
    poster: OFFICIAL_COVERS_MAP['my hero academia']?.poster || 'https://image.tmdb.org/t/p/w500/mha-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['my hero academia']?.backdrop || 'https://image.tmdb.org/t/p/original/mha-backdrop.jpg',
    totalSeasons: 7,
    totalEpisodes: 159,
    popularityBadge: '🦸 Plus Ultra ! Saison 7',
    animeSamaUrl: 'https://anime-sama.to/catalogue/boku-no-hero-academia/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1',
        episodesCount: 13,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 13 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 7,
        title: 'Saison 7 (Guerre Finale)',
        episodesCount: 21,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 21 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-vinland-saga',
    slug: 'vinland-saga',
    title: 'Vinland Saga',
    originalTitle: 'Vinland Saga (Wit Studio & MAPPA)',
    japaneseTitle: 'ヴィンランド・サガ',
    type: 'series',
    category: 'anime',
    year: 2023,
    rating: 9.5,
    studio: 'MAPPA / Wit Studio',
    format: 'Série TV',
    genres: ['Historique', 'Action', 'Drame', 'Seinen', 'Vikings'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Thorfinn, fils d’un légendaire guerrier viking, grandit au sein de la bande du mercenaire Askeladd pour venger son père dans un duel loyal, sur fond d’invasion de l’Angleterre par les Danois.',
    poster: OFFICIAL_COVERS_MAP['vinland saga']?.poster || 'https://image.tmdb.org/t/p/w500/vinland-poster.jpg',
    backdrop: OFFICIAL_COVERS_MAP['vinland saga']?.backdrop || 'https://image.tmdb.org/t/p/original/vinland-backdrop.jpg',
    totalSeasons: 2,
    totalEpisodes: 48,
    popularityBadge: '⚔️ Épopée Historique Masterclass',
    animeSamaUrl: 'https://anime-sama.to/catalogue/vinland-saga/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE HD'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Saison 1 (Arc Prologue)',
        episodesCount: 24,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 24 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      },
      {
        seasonNumber: 2,
        title: 'Saison 2 (Arc Ferme de Ketil)',
        episodesCount: 24,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 24 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-fullmetal-alchemist-brotherhood',
    slug: 'fullmetal-alchemist-brotherhood',
    title: 'Fullmetal Alchemist: Brotherhood',
    originalTitle: 'Hagane no Renkinjutsushi (Bones)',
    japaneseTitle: '鋼の錬金術師 FULLMETAL ALCHEMIST',
    type: 'series',
    category: 'anime',
    year: 2010,
    rating: 9.8,
    studio: 'Bones',
    format: 'Série TV',
    genres: ['Action', 'Aventure', 'Fantastique', 'Alchimie', 'Shonen'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Edward et Alphonse Elric tentent une transmutation humaine interdite pour ressusciter leur mère. Après un échec tragique, ils parcourent le pays en quête de la Pierre Philosophale pour retrouver leurs corps.',
    poster: 'https://image.tmdb.org/t/p/w500/5ZFUEOULaVml7p19UP7DmA7YmUT.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/2rmK7mnchsl935x72DRI985bIZ5.jpg',
    totalSeasons: 1,
    totalEpisodes: 64,
    popularityBadge: '🏆 L\'Anime Parfait (Note 9.8/10)',
    animeSamaUrl: 'https://anime-sama.to/catalogue/fullmetal-alchemist-brotherhood/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: [
      {
        seasonNumber: 1,
        title: 'Intégrale Brotherhood',
        episodesCount: 64,
        hasVF: true,
        hasVOSTFR: true,
        episodes: Array.from({ length: 64 }, (_, i) => ({ episodeNumber: i + 1, title: `Épisode ${i + 1}`, duration: '24min' }))
      }
    ]
  },
  {
    id: 'as-your-name',
    slug: 'your-name',
    title: 'Your Name. (Kimi no Na wa.)',
    originalTitle: 'Kimi no Na wa. (Makoto Shinkai)',
    japaneseTitle: '君の名は。',
    type: 'movie',
    category: 'anime',
    year: 2016,
    rating: 9.6,
    studio: 'CoMix Wave Films',
    format: 'Film d’Animation',
    genres: ['Romance', 'Surnaturel', 'Drame', 'Animation'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Mitsuha, une lycéenne de la campagne, et Taki, un lycéen tokyoïte, échangent mystérieusement leurs corps durant leur sommeil. Un lien transcendant l’espace et le temps se crée alors entre eux.',
    poster: 'https://image.tmdb.org/t/p/w500/q719jXXEzOoYaps6qFsxWa93oMm.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/dIWwZWOPmtjjIPCWm29AOpQikAf.jpg',
    totalSeasons: 0,
    totalEpisodes: 1,
    popularityBadge: '🌸 Chef d’œuvre de Makoto Shinkai',
    animeSamaUrl: 'https://anime-sama.to/catalogue/kimi-no-na-wa/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: []
  },
  {
    id: 'as-spirited-away',
    slug: 'le-voyage-de-chihiro',
    title: 'Le Voyage de Chihiro',
    originalTitle: 'Sen to Chihiro no Kamikakushi (Studio Ghibli)',
    japaneseTitle: '千と千尋の神隠し',
    type: 'movie',
    category: 'anime',
    year: 2001,
    rating: 9.7,
    studio: 'Studio Ghibli',
    format: 'Film d’Animation',
    genres: ['Animation', 'Fantastique', 'Aventure', 'Ghibli'],
    languages: ['VF', 'VOSTFR'],
    synopsis: 'Chihiro, une fillette de 10 ans, pénètre dans le monde des esprits gouverné par la sorcière Yubaba. Pour sauver ses parents transformés en porcs, elle doit travailler dans les bains publics des dieux.',
    poster: 'https://image.tmdb.org/t/p/w500/dL11niApZX7ejMA8j45Qv4k471u.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/Ab8mkEnYmkoDO0uvElQSF97g0no.jpg',
    totalSeasons: 0,
    totalEpisodes: 1,
    popularityBadge: '🏰 Oscar du Meilleur Film d\'Animation',
    animeSamaUrl: 'https://anime-sama.to/catalogue/le-voyage-de-chihiro/',
    availableHosts: ['VIDZY (1080p VF)', 'Sendvid (VOSTFR)', 'Sibnet', 'VOE Fast'],
    seasonsList: []
  }
];

export const ANIME_SAMA_GENRE_PRESETS = [
  { slug: 'all', name: 'Tous les Animes', icon: '⛩️', count: 'Catalogue Global Anime-Sama' },
  { slug: 'shonen', name: 'Shōnen Populaires', icon: '🔥', count: 'Combats, Dépassement & Quêtes' },
  { slug: 'seinen', name: 'Seinen & Mature', icon: '⚔️', count: 'Histoires Sombres & Épiques' },
  { slug: 'isekai', name: 'Isekai & Autre Monde', icon: '🌀', count: 'Réincarnations & Pouvoirs' },
  { slug: 'action', name: 'Action & Arts Martiaux', icon: '💥', count: 'Duels & Super-Pouvoirs' },
  { slug: 'fantasy', name: 'Fantasy & Magie', icon: '🧙', count: 'Mondes Magiques & Monstres' },
  { slug: 'surnaturel', name: 'Surnaturel & Exorcisme', icon: '👻', count: 'Démons, Goules & Esprits' },
  { slug: 'films', name: 'Films d’Animation (Ghibli, Shinkai...)', icon: '🎬', count: 'Longs-Métrages Cinéma' },
  { slug: 'comedie', name: 'Comédie & Parodie', icon: '😂', count: 'Rires & Situations Décalées' },
  { slug: 'psychologique', name: 'Psychologique & Thriller', icon: '🧠', count: 'Duels Mentaux & Enquêtes' },
  { slug: 'sport', name: 'Sport & Compétition', icon: '⚽', count: 'Football, Basket, Volley' },
  { slug: 'romance', name: 'Romance & Sentiments', icon: '❤️', count: 'Histoires d’Amour & Émotions' },
  { slug: 'sci-fi', name: 'Science-Fiction & Mecha', icon: '🤖', count: 'Robots, Cyberpunk & Futur' }
];

export const ANIME_SAMA_STUDIO_PRESETS = [
  { name: 'Tous les Studios', slug: 'all' },
  { name: 'MAPPA (Jujutsu Kaisen, SNK, Chainsaw Man)', slug: 'mappa' },
  { name: 'Ufotable (Demon Slayer, Fate)', slug: 'ufotable' },
  { name: 'Toei Animation (One Piece, Dragon Ball)', slug: 'toei' },
  { name: 'Madhouse (Frieren, Death Note, HxH)', slug: 'madhouse' },
  { name: 'A-1 Pictures (Solo Leveling, SAO)', slug: 'a-1' },
  { name: 'Bones (MHA, FMA Brotherhood)', slug: 'bones' },
  { name: 'Wit Studio (SNK, Spy x Family, Vinland)', slug: 'wit' },
  { name: 'Studio Pierrot (Naruto, Bleach, Tokyo Ghoul)', slug: 'pierrot' },
  { name: 'Science SARU (Dandadan)', slug: 'science-saru' },
  { name: 'Studio Ghibli (Miyazaki)', slug: 'ghibli' }
];
