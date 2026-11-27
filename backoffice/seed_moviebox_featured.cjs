const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'catalog_db.json');
let catalog = [];
try {
  catalog = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
} catch (e) {
  catalog = [];
}

const movieBoxFeatured = [
  {
    id: "blade-runner-2099",
    title: "Blade Runner 2099",
    originalTitle: "Blade Runner 2099",
    type: "series",
    year: 2026,
    quality: "4K ULTRA HD",
    rating: 9.6,
    matchRate: 98,
    duration: "Saison 1 • 6 Épisodes",
    ageLimit: "16+",
    badge: "VOSTFR",
    genres: ["Action", "Drame", "Science-Fiction"],
    poster: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1508739773434-c26b3d09e071?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Cinquante ans après les événements de 2049, une nouvelle génération de répliquants émerge à Los Angeles dans une métropole hyper-connectée où la frontière entre humanité et synthétique disparaît.",
    featured: true,
    top10Rank: 1,
    isPublished: true,
    publishedAt: new Date().toISOString(),
    directVideoUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    servers: [
      {
        id: "srv-br-1",
        name: "Serveur 1 [4K Ultra HD HLS]",
        host: "direct",
        quality: "4K UHD",
        embedUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
        pingMs: 12,
        status: "online"
      },
      {
        id: "srv-br-2",
        name: "Serveur 2 [FHD MP4]",
        host: "direct",
        quality: "1080p FHD",
        embedUrl: "https://vjs.zencdn.net/v/oceans.mp4",
        pingMs: 22,
        status: "online"
      }
    ],
    seasons: [
      {
        seasonNumber: 1,
        title: "Saison 1 : Los Angeles 2099",
        episodesCount: 6,
        episodes: [
          {
            id: "ep-br-1",
            episodeNumber: 1,
            title: "Épisode 1 : L'Éveil de Corbeau",
            duration: "56 min",
            thumbnail: "https://images.unsplash.com/photo-1508739773434-c26b3d09e071?w=500&auto=format&fit=crop&q=80",
            synopsis: "Dans les bas-fonds brumeux de Los Angeles, une Blade Runner chevronnée traque une anomalie dans le réseau des Nexus-X.",
            directVideoUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
          },
          {
            id: "ep-br-2",
            episodeNumber: 2,
            title: "Épisode 2 : Les Tours de Wallace",
            duration: "52 min",
            thumbnail: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&auto=format&fit=crop&q=80",
            synopsis: "Une infiltration au sommet des mégastructures révèle une conspiration génétique sans précédent.",
            directVideoUrl: "https://vjs.zencdn.net/v/oceans.mp4"
          }
        ]
      }
    ]
  },
  {
    id: "the-remarried-empress",
    title: "The Remarried Empress",
    originalTitle: "The Remarried Empress",
    type: "series",
    year: 2026,
    quality: "4K ULTRA HD",
    rating: 9.4,
    matchRate: 96,
    duration: "Saison 1 • 12 Épisodes",
    ageLimit: "12+",
    badge: "VF",
    genres: ["Drame", "Romance", "Fantastique"],
    poster: "https://images.unsplash.com/photo-1518895949257-7621c3c786d7?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Navier Ellie Trovi était l'impératrice parfaite de l'Empire de l'Est. Lorsque son mari demande le divorce pour épouser sa maîtresse, Navier accepte à une condition : épouser immédiatement l'empereur voisin.",
    featured: true,
    top10Rank: 2,
    isPublished: true,
    publishedAt: new Date().toISOString(),
    directVideoUrl: "https://vjs.zencdn.net/v/oceans.mp4",
    servers: [
      {
        id: "srv-re-1",
        name: "Serveur 1 [VF 1080p]",
        host: "direct",
        quality: "1080p FHD",
        embedUrl: "https://vjs.zencdn.net/v/oceans.mp4",
        pingMs: 18,
        status: "online"
      }
    ],
    seasons: [
      {
        seasonNumber: 1,
        title: "Saison 1 : Le Divorce Royal",
        episodesCount: 12,
        episodes: [
          {
            id: "ep-re-1",
            episodeNumber: 1,
            title: "Épisode 1 : Le Couronnement Déchu",
            duration: "48 min",
            thumbnail: "https://images.unsplash.com/photo-1518895949257-7621c3c786d7?w=500&auto=format&fit=crop&q=80",
            synopsis: "Navier découvre les manigances de Rashta à la cour impériale.",
            directVideoUrl: "https://vjs.zencdn.net/v/oceans.mp4"
          }
        ]
      }
    ]
  },
  {
    id: "love-in-disguise",
    title: "Love in Disguise",
    originalTitle: "Love in Disguise",
    type: "series",
    year: 2026,
    quality: "4K ULTRA HD",
    rating: 9.3,
    matchRate: 95,
    duration: "Saison 1 • 16 Épisodes",
    ageLimit: "12+",
    badge: "VOSTFR",
    genres: ["Romance", "Comédie", "Drame"],
    poster: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Pour échapper aux projecteurs et vivre comme une personne ordinaire, une superstar de la musique se fait passer pour un étudiant timide dans une prestigieuse académie des arts.",
    featured: true,
    top10Rank: 3,
    isPublished: true,
    publishedAt: new Date().toISOString(),
    directVideoUrl: "https://vjs.zencdn.net/v/oceans.mp4"
  },
  {
    id: "steps-movie-2026",
    title: "Steps",
    originalTitle: "Steps",
    type: "movie",
    year: 2026,
    quality: "4K ULTRA HD",
    rating: 9.1,
    matchRate: 94,
    duration: "1h 48m",
    ageLimit: "Tous publics",
    badge: "VF",
    genres: ["Animation", "Comédie", "Famille", "Musique"],
    poster: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Deux demi-sœurs négligées par leur belle-famille se retrouvent entraînées dans un conte de fées musical contemporain où chaque pas de danse recèle un enchantement secret.",
    featured: true,
    top10Rank: 4,
    isPublished: true,
    publishedAt: new Date().toISOString(),
    directVideoUrl: "https://media.w3.org/2010/05/sintel/trailer.mp4"
  },
  {
    id: "dune-part-two",
    title: "Dune : Deuxième Partie",
    originalTitle: "Dune: Part Two",
    type: "movie",
    year: 2024,
    quality: "4K ULTRA HD",
    rating: 9.7,
    matchRate: 99,
    duration: "2h 46m",
    ageLimit: "12+",
    badge: "VOSTFR",
    genres: ["Science-Fiction", "Aventure", "Action"],
    poster: "https://images.unsplash.com/photo-1547234935-80c7145ec969?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Paul Atreides s'unit à Chani et aux Fremen tout en préparant sa revanche contre les conspirateurs qui ont détruit sa famille. Devant choisir entre l'amour de sa vie et le destin de l'univers, il doit empêcher un avenir terrible que lui seul peut prédire.",
    featured: true,
    top10Rank: 5,
    isPublished: true,
    publishedAt: new Date().toISOString(),
    directVideoUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
  },
  {
    id: "deadpool-and-wolverine",
    title: "Deadpool & Wolverine",
    originalTitle: "Deadpool & Wolverine",
    type: "movie",
    year: 2024,
    quality: "4K ULTRA HD",
    rating: 9.5,
    matchRate: 97,
    duration: "2h 08m",
    ageLimit: "16+",
    badge: "VF",
    genres: ["Action", "Comédie", "Aventure"],
    poster: "https://images.unsplash.com/photo-1563089145-599997674d42?w=600&auto=format&fit=crop&q=80",
    backdrop: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1600&auto=format&fit=crop&q=80",
    synopsis: "Wade Wilson mène une vie tranquille lorsqu'il est recruté par le Tribunal des Variations Anachroniques. Pour sauver son univers, il doit faire équipe avec un Wolverine hésitant.",
    featured: true,
    top10Rank: 6,
    isPublished: true,
    publishedAt: new Date().toISOString(),
    directVideoUrl: "https://vjs.zencdn.net/v/oceans.mp4"
  }
];

// Replace or prepend in catalog
const featuredIds = new Set(movieBoxFeatured.map(x => x.id));
const existingFiltered = catalog.filter(x => !featuredIds.has(x.id));
const updatedCatalog = [...movieBoxFeatured, ...existingFiltered];

fs.writeFileSync(dbPath, JSON.stringify(updatedCatalog, null, 2), 'utf8');
console.log('Seeded updated MovieBox featured with working 200 streams. Total:', updatedCatalog.length);
