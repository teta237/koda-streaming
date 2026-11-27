const fs = require('fs');
const path = require('path');

const dbPath = path.resolve(__dirname, '..', 'catalog_db.json');
let catalog = [];
try {
  catalog = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
} catch (e) {
  catalog = [];
}

const swimItems = [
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
    isPublished: true,
    publishedAt: new Date().toISOString(),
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
    isPublished: true,
    publishedAt: new Date().toISOString(),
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
    isPublished: true,
    publishedAt: new Date().toISOString(),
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
    featured: true,
    top10Rank: 4,
    isPublished: true,
    publishedAt: new Date().toISOString(),
    directVideoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
    servers: [
      { id: "srv-resp-1", name: "Serveur 1 [FHD Direct]", host: "direct", quality: "1080p FHD", embedUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4", pingMs: 18, status: "online" }
    ]
  }
];

const filteredCatalog = catalog.filter(c => !swimItems.some(s => s.id === c.id));
const combined = [...swimItems, ...filteredCatalog];
fs.writeFileSync(dbPath, JSON.stringify(combined, null, 2), 'utf-8');
console.log('Successfully seeded ' + swimItems.length + ' swimming masterclasses! Total catalog size: ' + combined.length);
