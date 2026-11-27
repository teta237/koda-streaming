// Taxonomy & Genre Normalization Engine for Streaming Web & Mobile Applications

export interface CategoryDefinition {
  id: string;
  name: string;
  slug: string;
  iconName: string;
  color: string;
  keywords: string[];
  description: string;
}

export const CATEGORY_TAXONOMY: CategoryDefinition[] = [
  {
    id: 'horreur',
    name: 'Horreur & Épouvante',
    slug: 'horreur',
    iconName: 'Skull',
    color: '#ef4444',
    keywords: [
      'horreur', 'épouvante', 'epouvante', 'épouvante-horreur', 'epouvante-horreur',
      'terror', 'horror', 'gore', 'slasher', 'démon', 'demon', 'possession',
      'exorcisme', 'exorcist', 'zombie', 'paranormal', 'fantôme', 'ghost',
      'conjuring', 'insidious', 'annabelle', 'saw', 'terrifier', 'smile',
      'halloween', 'scream', 'nosferatu', 'dracula', 'alien: romulus', 'alien romulus',
      'evil dead', 'chucky', 'the substance', 'heretic', 'longlegs'
    ],
    description: 'Frissons, terreur, phénomènes paranormaux et angoisse psychologique.'
  },
  {
    id: 'action',
    name: 'Action & Aventure',
    slug: 'action',
    iconName: 'Flame',
    color: '#f97316',
    keywords: [
      'action', 'aventure', 'adventure', 'arts martiaux', 'combat', 'guerre',
      'bataille', 'super-héros', 'marvel', 'dc', 'espionnage', 'mission',
      'blockbuster', 'explosion', 'course-poursuite', 'gladiator', 'deadpool',
      'john wick', 'fast & furious'
    ],
    description: 'Sensations fortes, combats héroïques et courses-poursuites effrénées.'
  },
  {
    id: 'sci-fi',
    name: 'Science-Fiction & Fantastique',
    slug: 'sci-fi',
    iconName: 'Sparkles',
    color: '#8b5cf6',
    keywords: [
      'science-fiction', 'sci-fi', 'sf', 'fantastique', 'fantasy', 'spatial',
      'espace', 'extraterrestre', 'aliens', 'futuriste', 'cyberpunk',
      'dune', 'star wars', 'interstellar', 'matrix', 'fallout', 'house of the dragon',
      'game of thrones', 'seigneur des anneaux', 'rings of power', 'harry potter'
    ],
    description: 'Voyages interstellaires, futurs dystopiques et mondes féeriques.'
  },
  {
    id: 'animation',
    name: 'Animation & Animes',
    slug: 'animation',
    iconName: 'Tv',
    color: '#ec4899',
    keywords: [
      'animation', 'animé', 'anime', 'manga', 'japanim', 'dessin animé',
      'shonen', 'shōnen', 'seinen', 'isekai', 'shojo', 'shōjo', 'ecchi', 'mecha',
      'solo leveling', 'dandadan', 'jujutsu kaisen', 'demon slayer', 'kimetsu',
      'arcane', 'one piece', 'naruto', 'bleach', 'dragon ball', 'black clover',
      'frieren', 'chainsaw man', 'kaiju', 'attack on titan', 'shingeki', 'my hero academia',
      'boku no hero', 'hunter x hunter', 'death note', 'tokyo ghoul', 'overlord',
      're:zero', 'mushoku tensei', 'slime', 'haikyuu', 'blue lock', 'vinland saga'
    ],
    description: 'Chefs-d\'œuvre de l\'animation japonaise, shonens, isekai et séries animées cultes.'
  },
  {
    id: 'thriller',
    name: 'Thriller & Policier',
    slug: 'thriller',
    iconName: 'ShieldAlert',
    color: '#eab308',
    keywords: [
      'thriller', 'policier', 'crime', 'mystère', 'mystery', 'suspense',
      'psychologique', 'enquête', 'investigation', 'détective', 'detective',
      'mafia', 'gangster', 'braquage', 'meurtre', 'severance', 'the penguin',
      'peaky blinders', 'breaking bad', 'dexter'
    ],
    description: 'Suspense insoutenable, énigmes criminelles et traques sous haute tension.'
  },
  {
    id: 'comedie',
    name: 'Comédies & Humour',
    slug: 'comedie',
    iconName: 'Smile',
    color: '#10b981',
    keywords: [
      'comédie', 'comedie', 'comedy', 'humour', 'drôle', 'parodie',
      'comédie romantique', 'sitcom', 'stand-up', 'fou rire'
    ],
    description: 'Humour, légèreté et grands moments de divertissement.'
  },
  {
    id: 'drame',
    name: 'Drames & Émotion',
    slug: 'drame',
    iconName: 'Heart',
    color: '#06b6d4',
    keywords: [
      'drame', 'drama', 'émotion', 'tragédie', 'mélodrame', 'société',
      'biopic', 'histoire vraie', 'shogun', 'shōgun', 'squid game', 'the last of us'
    ],
    description: 'Récits profonds, destins bouleversants et histoires humaines captivantes.'
  },
  {
    id: 'romance',
    name: 'Romance & Sentimental',
    slug: 'romance',
    iconName: 'HeartHandshake',
    color: '#f43f5e',
    keywords: ['romance', 'amour', 'passion', 'romantique', 'sentimental'],
    description: 'Histoires d\'amour passionnées et romances inoubliables.'
  },
  {
    id: 'documentaire',
    name: 'Documentaires & Réel',
    slug: 'documentaire',
    iconName: 'Globe',
    color: '#64748b',
    keywords: ['documentaire', 'docu', 'nature', 'planète', 'science', 'histoire', 'biographie'],
    description: 'Exploration du monde réel, découvertes scientifiques et témoignages.'
  }
];

/**
 * Normalizes an array of genres and expands them with taxonomy synonyms
 * and title/synopsis keyword detection.
 */
export function normalizeMediaGenres(
  rawGenres: any,
  title: string = '',
  synopsis: string = ''
): string[] {
  const resultGenres = new Set<string>();

  // Helper string for keyword scanning
  const searchCorpus = `${title} ${synopsis} ${Array.isArray(rawGenres) ? rawGenres.join(' ') : String(rawGenres || '')}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // 1. Process explicit genres passed
  const initialList: string[] = Array.isArray(rawGenres)
    ? rawGenres.filter(g => typeof g === 'string' && g.trim().length > 0)
    : (typeof rawGenres === 'string' ? rawGenres.split(',').map(g => g.trim()).filter(Boolean) : []);

  for (const g of initialList) {
    const gClean = g.trim();
    const gNorm = gClean.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // Horror & Epouvante
    if (gNorm.includes('horreur') || gNorm.includes('epouvante') || gNorm.includes('terror') || gNorm.includes('gore') || gNorm.includes('slasher')) {
      resultGenres.add('Horreur');
      resultGenres.add('Épouvante-horreur');
    }
    // Sci-Fi
    else if (gNorm.includes('sci-fi') || gNorm.includes('science-fiction') || gNorm === 'sf' || gNorm.includes('cyberpunk')) {
      resultGenres.add('Science-Fiction');
      resultGenres.add('Sci-Fi');
    }
    // Action / Aventure
    else if (gNorm.includes('action') || gNorm.includes('arts martiaux') || gNorm.includes('combat')) {
      resultGenres.add('Action');
    }
    else if (gNorm.includes('aventure') || gNorm.includes('adventure')) {
      resultGenres.add('Aventure');
    }
    // Animation / Anime / Manga
    else if (gNorm.includes('animation') || gNorm.includes('anime') || gNorm.includes('manga') || gNorm.includes('dessin anime')) {
      resultGenres.add('Animation');
      resultGenres.add('Manga');
    }
    else if (gNorm.includes('shonen') || gNorm.includes('shounen')) {
      resultGenres.add('Shōnen');
      resultGenres.add('Animation');
      resultGenres.add('Manga');
    }
    else if (gNorm.includes('seinen')) {
      resultGenres.add('Seinen');
      resultGenres.add('Animation');
      resultGenres.add('Manga');
    }
    else if (gNorm.includes('isekai')) {
      resultGenres.add('Isekai');
      resultGenres.add('Animation');
      resultGenres.add('Fantasy');
    }
    else if (gNorm.includes('shojo') || gNorm.includes('shoujo')) {
      resultGenres.add('Shōjo');
      resultGenres.add('Animation');
    }
    // Comédie
    else if (gNorm.includes('comedie') || gNorm.includes('humour') || gNorm.includes('comedy')) {
      resultGenres.add('Comédie');
    }
    // Thriller / Polar / Policier
    else if (gNorm.includes('thriller') || gNorm.includes('suspense') || gNorm.includes('psychologique')) {
      resultGenres.add('Thriller');
    }
    else if (gNorm.includes('policier') || gNorm.includes('crime') || gNorm.includes('enquete') || gNorm.includes('detective')) {
      resultGenres.add('Policier');
      resultGenres.add('Crime');
    }
    // Fantastique / Fantasy
    else if (gNorm.includes('fantastique') || gNorm.includes('fantasy')) {
      resultGenres.add('Fantastique');
      resultGenres.add('Fantasy');
    }
    // Drame
    else if (gNorm.includes('drame') || gNorm.includes('drama')) {
      resultGenres.add('Drame');
    }
    // Romance
    else if (gNorm.includes('romance') || gNorm.includes('romantique')) {
      resultGenres.add('Romance');
    }
    // Guerre
    else if (gNorm.includes('guerre') || gNorm.includes('war') || gNorm.includes('militaire')) {
      resultGenres.add('Guerre');
    }
    // Famille
    else if (gNorm.includes('famille') || gNorm.includes('jeunesse') || gNorm.includes('enfants') || gNorm.includes('kids')) {
      resultGenres.add('Famille');
    }
    // Documentaire
    else if (gNorm.includes('documentaire') || gNorm.includes('docu')) {
      resultGenres.add('Documentaire');
    }
    // Mystère
    else if (gNorm.includes('mystere') || gNorm.includes('mystery')) {
      resultGenres.add('Mystère');
    }
    else {
      // Keep standard genre as is
      resultGenres.add(gClean);
    }
  }

  // 2. Keyword scan on title & synopsis for accurate taxonomy classification
  for (const cat of CATEGORY_TAXONOMY) {
    for (const kw of cat.keywords) {
      const kwNorm = kw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (searchCorpus.includes(kwNorm)) {
        if (cat.id === 'horreur') {
          resultGenres.add('Horreur');
          resultGenres.add('Épouvante-horreur');
        } else if (cat.id === 'sci-fi') {
          resultGenres.add('Science-Fiction');
          resultGenres.add('Sci-Fi');
        } else if (cat.id === 'animation') {
          resultGenres.add('Animation');
          resultGenres.add('Manga');
        } else if (cat.id === 'action') {
          resultGenres.add('Action');
        } else if (cat.id === 'thriller') {
          resultGenres.add('Thriller');
        } else if (cat.id === 'comedie') {
          resultGenres.add('Comédie');
        } else if (cat.id === 'drame') {
          resultGenres.add('Drame');
        }
        break;
      }
    }
  }

  // Fallback if completely empty
  if (resultGenres.size === 0) {
    resultGenres.add('Action');
    resultGenres.add('Drame');
  }

  return Array.from(resultGenres);
}

/**
 * Check if a media item matches a given category slug
 */
export function matchesCategory(item: any, categorySlug: string): boolean {
  if (!item) return false;
  if (!categorySlug || categorySlug === 'all') return true;

  const targetSlug = categorySlug.toLowerCase().trim();
  const catDef = CATEGORY_TAXONOMY.find(c => c.slug === targetSlug || c.id === targetSlug);

  const itemGenres = Array.isArray(item.genres) ? item.genres : [];
  const normalizedItemGenres = normalizeMediaGenres(itemGenres, item.title, item.synopsis);

  if (catDef) {
    // Check against taxonomy keywords and names
    for (const kw of catDef.keywords) {
      const kwNorm = kw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (
        normalizedItemGenres.some(g => g.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(kwNorm)) ||
        (item.title && item.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(kwNorm)) ||
        (item.synopsis && item.synopsis.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(kwNorm))
      ) {
        return true;
      }
    }
  }

  // Fallback direct match on genre string
  return normalizedItemGenres.some(g => g.toLowerCase().includes(targetSlug));
}
