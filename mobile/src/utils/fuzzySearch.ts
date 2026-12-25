/**
 * Moteur de recherche intelligent (style Google) pour Koda Streaming :
 * - Insensible à la casse (MAJUSCULES / minuscules)
 * - Insensible aux accents (é, è, ê, à, ç, œ, etc.)
 * - Insensible à la ponctuation (:, -, ,, ', ., ?, !, etc.)
 * - Recherche par mots-clés dans n'importe quel ordre ("Doomsday Avengers" -> "Avengers: Doomsday")
 * - Tolérant aux fautes de frappe (distance de Levenshtein adaptative)
 * - Classement par pertinence (correspondance exacte > début de titre > phrase > tous les mots > mots partiels/flous)
 */

export interface SearchFields {
  primary?: string;
  secondary?: string;
  tags?: string[];
  body?: string;
}

export function normalizeSearchText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeSearch(raw: string): string[] {
  const norm = normalizeSearchText(raw);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

/**
 * Distance de Damerau-Levenshtein optimisée avec sortie anticipée (maxDist).
 * Gère les lettres manquantes, ajoutées, remplacées ou inversées (ex: "Avngers", "Domsdai").
 */
export function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (a === b) return 0;
  if (la === 0) return lb;
  if (lb === 0) return la;

  let prev2 = new Int32Array(lb + 1);
  let prev1 = new Int32Array(lb + 1);
  let curr = new Int32Array(lb + 1);

  for (let j = 0; j <= lb; j++) prev1[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);

    for (let j = 1; j <= lb; j++) {
      const cb = b.charCodeAt(j - 1);
      const cost = ca === cb ? 0 : 1;
      let val = Math.min(
        prev1[j] + 1,       // suppression
        curr[j - 1] + 1,    // insertion
        prev1[j - 1] + cost // substitution
      );
      // Transposition de 2 lettres adjacentes (ex: "narut" / "naurto")
      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === cb) {
        val = Math.min(val, prev2[j - 2] + 1);
      }
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev2;
    prev2 = prev1;
    prev1 = curr;
    curr = tmp;
  }

  return prev1[lb];
}

function maxTyposForLength(len: number): number {
  if (len <= 3) return 0;
  if (len <= 5) return 1;
  if (len <= 8) return 2;
  return 3;
}

function scoreTokenAgainstWordList(qt: string, words: string[]): number {
  let best = 0;
  const maxDist = maxTyposForLength(qt.length);

  for (const w of words) {
    if (!w) continue;
    if (w === qt) return 140;
    if (w.startsWith(qt)) {
      best = Math.max(best, 105);
      continue;
    }
    if (qt.length >= 3 && w.includes(qt)) {
      best = Math.max(best, 78);
      continue;
    }
    if (w.length >= 4 && qt.startsWith(w)) {
      best = Math.max(best, 72);
      continue;
    }
    if (maxDist > 0 && w.length >= 3) {
      const d = boundedEditDistance(qt, w, maxDist);
      if (d <= maxDist) {
        best = Math.max(best, Math.max(40, 95 - d * 24));
      }
    }
  }
  return best;
}

export function scoreFuzzySearch(query: string, fields: SearchFields): number {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return 1;

  const queryTokens = normQuery.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return 1;

  const primaryNorm = normalizeSearchText(fields.primary || '');
  const secondaryNorm = normalizeSearchText(fields.secondary || '');
  const tagsNorm = normalizeSearchText((fields.tags || []).join(' '));
  const bodyNorm = normalizeSearchText(fields.body || '');

  const primaryTokens = primaryNorm ? primaryNorm.split(' ') : [];
  const secondaryTokens = secondaryNorm ? secondaryNorm.split(' ') : [];
  const titleTokens = secondaryTokens.length > 0 ? [...primaryTokens, ...secondaryTokens] : primaryTokens;
  const tagTokens = tagsNorm ? tagsNorm.split(' ') : [];
  const bodyTokens = bodyNorm ? bodyNorm.split(' ') : [];

  let totalScore = 0;

  // 1. Bonus correspondance exacte / début / phrase complète sur le titre (sans ponctuation ni accents)
  if (primaryNorm === normQuery || (secondaryNorm && secondaryNorm === normQuery)) {
    totalScore += 1000;
  } else if (primaryNorm.startsWith(normQuery) || (secondaryNorm && secondaryNorm.startsWith(normQuery))) {
    totalScore += 650;
  } else if (primaryNorm.includes(normQuery) || (secondaryNorm && secondaryNorm.includes(normQuery))) {
    totalScore += 500;
  }

  // 2. Score mot par mot (dans n'importe quel ordre, avec tolérance aux fautes de frappe)
  let matchedTitleTokens = 0;
  let matchedAnyTokens = 0;
  let strongTitleHit = false;

  for (const qt of queryTokens) {
    const tScore = scoreTokenAgainstWordList(qt, titleTokens);
    if (tScore > 0) {
      totalScore += tScore;
      matchedTitleTokens++;
      matchedAnyTokens++;
      if (tScore >= 78 && qt.length >= 4) strongTitleHit = true;
      continue;
    }

    const tagScore = scoreTokenAgainstWordList(qt, tagTokens);
    if (tagScore > 0) {
      totalScore += Math.round(tagScore * 0.55);
      matchedAnyTokens++;
      continue;
    }

    if (qt.length >= 3 && bodyTokens.length > 0) {
      if (bodyNorm.includes(qt)) {
        totalScore += 28;
        matchedAnyTokens++;
      } else if (qt.length >= 5) {
        const bScore = scoreTokenAgainstWordList(qt, bodyTokens);
        if (bScore >= 70) {
          totalScore += 22;
          matchedAnyTokens++;
        }
      }
    }
  }

  if (matchedAnyTokens === 0) return 0;

  // 3. Règle de seuil intelligente :
  // - 1 mot : il suffit qu'il corresponde (exact, préfixe, sous-chaîne ou faute de frappe)
  // - 2+ mots : tous les mots matchent -> gros bonus (+260).
  //   Si l'utilisateur a tapé un mot en trop (ex: "Doomsday fatigué"), on garde tout de même
  //   les résultats qui ont un vrai hit fort sur un mot-clé du titre (ex: "Doomsday" -> "Avengers: Doomsday") !
  if (queryTokens.length >= 2) {
    const ratio = matchedAnyTokens / queryTokens.length;
    if (matchedTitleTokens === queryTokens.length) {
      totalScore += 280;
    } else if (matchedAnyTokens === queryTokens.length) {
      totalScore += 180;
    } else if (ratio < 0.5 && !strongTitleHit) {
      return 0;
    }
  }

  return totalScore;
}

export function fuzzyFilterAndRank<T>(
  items: T[],
  query: string,
  extractor: (item: T) => SearchFields
): T[] {
  const norm = normalizeSearchText(query);
  if (!norm) return items;

  const scored: Array<{ item: T; score: number }> = [];
  for (const item of items) {
    const score = scoreFuzzySearch(norm, extractor(item));
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
}
