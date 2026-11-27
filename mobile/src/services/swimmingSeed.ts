import { MediaItem, AdConfig, CategoryInfo } from '../types';

export const SWIMMING_CATEGORIES: CategoryInfo[] = [
  { id: 'all', name: 'Tous', slug: 'all', icon: 'Waves' },
  { id: 'crawl', name: 'Crawl & Vitesse', slug: 'crawl', icon: 'Zap' },
  { id: 'brasse', name: 'Brasse & Puissance', slug: 'brasse', icon: 'Activity' },
  { id: 'papillon', name: 'Papillon & Ondulation', slug: 'papillon', icon: 'Flame' },
  { id: 'dos', name: 'Dos Crawlé', slug: 'dos', icon: 'Compass' },
  { id: 'programmes', name: 'Programmes 30 Jours', slug: 'programmes', icon: 'Calendar' },
  { id: 'respiration', name: 'Respiration & Endurance', slug: 'respiration', icon: 'Wind' },
  { id: 'debutant', name: 'Fondamentaux Débutant', slug: 'debutant', icon: 'Award' },
];

export const DEFAULT_AD_CONFIG: AdConfig = {
  enabled: true,
  preRoll: {
    enabled: true,
    title: "Partenaire SwimBox • Équipement Pro Speedo & Arena",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    poster: "https://images.unsplash.com/photo-1530549387789-4c1017266635?w=1200&auto=format&fit=crop&q=80",
    targetUrl: "https://swimbox.app",
    skipDelaySeconds: 5,
    durationSeconds: 15
  },
  pauseBanner: {
    enabled: true,
    title: "SwimBox Club Pass 🏊‍♂️",
    subtitle: "Accédez à toutes les fiches d'exercices et au mode hors-ligne sans limite.",
    imageUrl: "https://images.unsplash.com/photo-1519315901367-f34ff9154487?w=800&auto=format&fit=crop&q=80",
    targetUrl: "https://swimbox.app",
    ctaText: "Découvrir le Pass"
  },
  bottomOverlay: {
    enabled: true,
    text: "Sponsorisé • Lunettes & Maillots de Natation Haute Performance",
    linkText: "En savoir plus",
    targetUrl: "https://swimbox.app"
  }
};

export const SEED_SWIMMING_MEDIA: MediaItem[] = [
  {
    id: "swim-crawl-masterclass",
    title: "Masterclass Crawl : Glisse, Roulis & Propulsion Ultime",
    originalTitle: "Freestyle Masterclass - Ultimate Propulsion",
    type: "series",
    year: 2026,
    quality: "4K ULTRA HD",
    rating: 9.8,
    matchRate: 99,
    duration: "4 Semaines • 6 Séances",
    ageLimit: "Tous niveaux",
    level: "Intermédiaire",
    coach: "Lucas Mallet (Entraîneur FFN)",
    genres: ["Crawl", "Technique", "Programmes"],
    poster: "https://images.unsplash.com/photo-1530549387789-4c1017266635?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1519315901367-f34ff9154487?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Apprenez à réduire votre résistance dans l'eau et à décupler la puissance de votre traction de bras. Une méthode visuelle étape par étape pour passer un cap définitif sur votre 100m et 400m nage libre.",
    featured: true,
    top10Rank: 1,
    directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    servers: [
      { id: "srv-1", name: "Serveur 1 [FHD Direct]", host: "direct", quality: "1080p FHD", embedUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4", pingMs: 14, status: "online" },
      { id: "srv-2", name: "Serveur 2 [HLS Stream]", host: "direct", quality: "720p HD", embedUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", pingMs: 25, status: "online" }
    ],
    seasons: [
      {
        seasonNumber: 1,
        title: "Phase 1 : Alignement & Roulis",
        episodesCount: 3,
        episodes: [
          {
            id: "ep-1",
            episodeNumber: 1,
            title: "Le Roulis du Tronc et la Position Hydrodynamique",
            duration: "18 min",
            thumbnail: "https://images.unsplash.com/photo-1530549387789-4c1017266635?w=500&auto=format&fit=crop&q=80",
            synopsis: "Comprendre comment engager les hanches pour fendre l'eau sans dépenser d'énergie superflue.",
            directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
          },
          {
            id: "ep-2",
            episodeNumber: 2,
            title: "Prise d'Appui (Catch) et Coude Haut Sous l'Eau",
            duration: "22 min",
            thumbnail: "https://images.unsplash.com/photo-1519315901367-f34ff9154487?w=500&auto=format&fit=crop&q=80",
            synopsis: "Exercices filmés sous l'eau pour verrouiller le coude haut et ancrer la main comme une rame.",
            directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4"
          },
          {
            id: "ep-3",
            episodeNumber: 3,
            title: "Battements Économiques à 2 Temps",
            duration: "15 min",
            thumbnail: "https://images.unsplash.com/photo-1600965962361-9035dbfd1c50?w=500&auto=format&fit=crop&q=80",
            synopsis: "Synchroniser le battement pour maintenir le bas du corps en surface sans s'essouffler.",
            directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
          }
        ]
      }
    ]
  },
  {
    id: "swim-butterfly-secrets",
    title: "Le Secret du Papillon : Ondulation Fluide & Rythme",
    originalTitle: "Butterfly Stroke Mastery",
    type: "movie",
    year: 2026,
    quality: "4K ULTRA HD",
    rating: 9.7,
    matchRate: 98,
    duration: "34 min",
    ageLimit: "Avancé",
    level: "Avancé",
    coach: "Camille Lacourt / Invité d'Honneur",
    genres: ["Papillon", "Technique"],
    poster: "https://images.unsplash.com/photo-1560089000-7433a4ebbd64?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1560089000-7433a4ebbd64?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Démystifiez la nage la plus spectaculaire. Apprenez à faire partir l'ondulation de la poitrine et du bassin plutôt que des genoux pour voler au-dessus de l'eau.",
    featured: true,
    top10Rank: 2,
    directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    servers: [
      { id: "srv-bf-1", name: "Serveur 1 [FHD Direct]", host: "direct", quality: "1080p FHD", embedUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4", pingMs: 12, status: "online" }
    ]
  },
  {
    id: "swim-breaststroke-power",
    title: "Brasse Moderne : Ciseau Propulsif et Glisse Parfaite",
    originalTitle: "Modern Breaststroke - Kick & Glide",
    type: "movie",
    year: 2026,
    quality: "1080p FHD",
    rating: 9.5,
    matchRate: 95,
    duration: "28 min",
    ageLimit: "Tous niveaux",
    level: "Intermédiaire",
    coach: "Sarah Perez",
    genres: ["Brasse", "Technique"],
    poster: "https://images.unsplash.com/photo-1565992441121-4367c2967103?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1565992441121-4367c2967103?w=1600&auto=format&fit=crop&q=80",
    synopsis: "La brasse moderne se joue sur le temps de glisse et la trajectoire des talons. Découvrez les correctifs essentiels pour préserver vos genoux et gagner 2 mètres par cycle.",
    featured: true,
    top10Rank: 3,
    directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    servers: [
      { id: "srv-br-1", name: "Serveur 1 [FHD Direct]", host: "direct", quality: "1080p FHD", embedUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4", pingMs: 19, status: "online" }
    ]
  },
  {
    id: "swim-breathing-control",
    title: "Respiration Bilatérale & Gestion du Souffle",
    originalTitle: "Breathing & Endurance Control",
    type: "movie",
    year: 2026,
    quality: "4K ULTRA HD",
    rating: 9.6,
    matchRate: 96,
    duration: "25 min",
    ageLimit: "Tous niveaux",
    level: "Débutant",
    coach: "Julien Mercier",
    genres: ["Respiration", "Crawl", "Débutant"],
    poster: "https://images.unsplash.com/photo-1576610616656-d3aa5d1f4534?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1576610616656-d3aa5d1f4534?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Fini l'essoufflement après seulement 2 longueurs de bassin ! Maîtrisez l'expiration aquatique continue et l'inspiration rapide dans le creux de la vague d'étrave.",
    featured: false,
    top10Rank: 4,
    directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
    servers: [
      { id: "srv-resp-1", name: "Serveur 1 [FHD Direct]", host: "direct", quality: "1080p FHD", embedUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4", pingMs: 18, status: "online" }
    ]
  },
  {
    id: "swim-backstroke-flow",
    title: "Dos Crawlé : Stabilité de Tête et Balayage des Bras",
    originalTitle: "Backstroke Balance & Arm Sweep",
    type: "movie",
    year: 2026,
    quality: "1080p FHD",
    rating: 9.3,
    matchRate: 92,
    duration: "30 min",
    ageLimit: "Tous niveaux",
    level: "Intermédiaire",
    coach: "Chloé Vandevelde",
    genres: ["Dos", "Technique"],
    poster: "https://images.unsplash.com/photo-1575429198097-0414ec08e8cd?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1575429198097-0414ec08e8cd?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Nagez parfaitement droit en dos sans zigzaguer, avec une tête fixe et une rotation fluide des épaules pour engager la prise d'appui profonde.",
    featured: false,
    top10Rank: 5,
    directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    servers: [
      { id: "srv-dos-1", name: "Serveur 1 [FHD Direct]", host: "direct", quality: "1080p FHD", embedUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4", pingMs: 22, status: "online" }
    ]
  },
  {
    id: "swim-turns-tumble",
    title: "Virage Culbute Parfait : Vitesse & Poussée Murale",
    originalTitle: "Flip Turns Mastery",
    type: "movie",
    year: 2026,
    quality: "4K ULTRA HD",
    rating: 9.4,
    matchRate: 94,
    duration: "19 min",
    ageLimit: "Intermédiaire",
    level: "Intermédiaire",
    coach: "Lucas Mallet",
    genres: ["Crawl", "Technique", "Programmes"],
    poster: "https://images.unsplash.com/photo-1519315901367-f34ff9154487?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1519315901367-f34ff9154487?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Gagnez 1.5 seconde par virage grâce à une approche cadencée, une rotation compacte et une coulée hydrodynamique explosive à 50 cm sous l'eau.",
    featured: false,
    top10Rank: 6,
    directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    servers: [
      { id: "srv-turn-1", name: "Serveur 1 [FHD Direct]", host: "direct", quality: "1080p FHD", embedUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4", pingMs: 15, status: "online" }
    ]
  }
,
];
