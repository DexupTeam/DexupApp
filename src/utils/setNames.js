// Noms des extensions en français.
// Les noms officiels viennent de TCGdex (setNamesFr.json, régénéré chaque semaine par
// scripts/update-set-names.mjs) : une nouvelle extension est traduite sans intervention.
// La table ci-dessous complète ces noms et sert d'alias pour la recherche.
import OFFICIAL_EN_TO_FR from '../data/setNamesFr.json';
import ENGLISH_EXTRA_SETS from '../data/englishExtraSets.json';


const SET_FR_TO_EN = {
  // Mega Evolution (2025-2026)
  'règne delta': 'delta reign',
  'nuit noire': 'pitch black',
  '30e anniversaire': '30th celebration',
  'chaos ascendant': 'chaos rising',
  'ordre parfait': 'perfect order',
  'héros ascendants': 'ascended heroes',
  'flammes fantasmagoriques': 'phantasmal flames',
  'méga évolution': 'mega evolution',
  'blanc éblouissant': 'white flare',
  'foudre noire': 'black bolt',

  // Scarlet & Violet (2023-2025)
  'rivaux du destin': 'destined rivals',
  'ensemble, on avance': 'journey together',
  'évolutions prismatiques': 'prismatic evolutions',
  'étincelles déferlantes': 'surging sparks',
  'couronne stellaire': 'stellar crown',
  'la fable voilée': 'shrouded fable',
  'mascarade crépusculaire': 'twilight masquerade',
  'forces temporelles': 'temporal forces',
  'destinées de paldea': 'paldean fates',
  'fissure paradoxe': 'paradox rift',
  '151': '151',
  'flammes obsidiennes': 'obsidian flames',
  'évolutions à paldea': 'paldea evolved',
  'écarlate et violet': 'scarlet & violet',
  'scarlet & violet': 'scarlet & violet',

  // Sword & Shield (2020-2023)
  'zénith suprême': 'crown zenith',
  'galerie galatique': 'crown zenith galarian gallery',
  'tempête argentée': 'silver tempest',
  'origine perdue': 'lost origin',
  'radiance astrale': 'astral radiance',
  'étoiles brillantes': 'brilliant stars',
  'poing de fusion': 'fusion strike',
  'ciel évolutif': 'evolving skies',
  'règne de glace': 'chilling reign',
  'styles de combat': 'battle styles',
  'destinées radieuses': 'shining fates',
  'voltage éclatant': 'vivid voltage',
  'parcours du champion': "champion's path",
  'ténèbres embrasées': 'darkness ablaze',
  'règne du clash': 'rebel clash',
  'épée et bouclier': 'sword & shield',

  // Sun & Moon (2017-2019)
  'éclipse cosmique': 'cosmic eclipse',
  'destinées cachées': 'hidden fates',
  'destins cachés': 'hidden fates',
  'connexion des esprits': 'unified minds',
  'liens indéfectibles': 'unbroken bonds',
  'alliance infaillible': 'team up',
  'tonnerre perdu': 'lost thunder',
  'majesté des dragons': 'dragon majesty',
  'tempête céleste': 'celestial storm',
  'lumière interdite': 'forbidden light',
  'ultra-prisme': 'ultra prism',
  'invasion carmin': 'crimson invasion',
  'légendes brillantes': 'shining legends',
  'ombres ardentes': 'burning shadows',
  'gardiens ascendants': 'guardians rising',
  'soleil et lune': 'sun & moon',

  // XY (2013-2016)
  'évolutions': 'evolutions',
  'offensive vapeur': 'steam siege',
  'feux croisés': 'fates collide',
  'point de break': 'breakpoint',
  'break évolution': 'breakthrough',
  'origines antiques': 'ancient origins',
  'ciel rugissant': 'roaring skies',
  'double crise': 'double crisis',
  'clash primordial': 'primal clash',
  'forces fantômes': 'phantom forces',
  'poings furieux': 'furious fists',
  'torches enflammées': 'flashfire',
  'xy': 'xy',

  // Black & White (2011-2013)
  'trésors légendaires': 'legendary treasures',
  'détonation plasma': 'plasma blast',
  'gel plasma': 'plasma freeze',
  'tempête plasma': 'plasma storm',
  'frontières franchies': 'boundaries crossed',
  'dragons exaltés': 'dragons exalted',
  'explorateurs des ténèbres': 'dark explorers',
  'destinées futures': 'next destinies',
  'nobles victoires': 'noble victories',
  'pouvoirs émergents': 'emerging powers',
  'noir et blanc': 'black & white',
  'noir & blanc': 'black & white',

  // HeartGold & SoulSilver (2010-2011)
  'appel des légendes': 'call of legends',
  'hs triomphant': 'hs—triumphant',
  'hs indomptable': 'hs—undaunted',
  'hs déchaîné': 'hs—unleashed',
  'or heartgold soulsilver': 'heartgold & soulsilver',
  'heartgold soulsilver': 'heartgold & soulsilver',

  // Platinum (2009)
  'arceus': 'arceus',
  'suprême vainqueur': 'supreme victors',
  'rivaux majestueux': 'rising rivals',
  'platine': 'platinum',

  // Diamond & Pearl (2007-2008)
  'tonnerre tempétueux': 'stormfront',
  'éveil des légendes': 'legends awakened',
  'aube majestueuse': 'majestic dawn',
  'grande rencontre': 'great encounters',
  'trésors mystérieux': 'mysterious treasures',
  'diamant et perle': 'diamond & pearl',

  // EX (2003-2007)
  'gardiens du pouvoir': 'power keepers',
  'frontières des dragons': 'dragon frontiers',
  'cristal gardien': 'crystal guardians',
  'fantômes holon': 'holon phantoms',
  'création de légendes': 'legend maker',
  'espèces delta': 'delta species',
  'forces invisibles': 'unseen forces',
  'émeraude': 'emerald',
  'deoxys': 'deoxys',
  'retour de la team rocket': 'team rocket returns',
  'feu rouge feuille verte': 'firered & leafgreen',
  'légendes cachées': 'hidden legends',
  'équipe magma vs équipe aqua': 'team magma vs team aqua',
  'dragon': 'dragon',
  'tempête de sable': 'sandstorm',
  'rubis et saphir': 'ruby & sapphire',

  // Promos Black Star
  'promos méga-évolution': 'mep black star promos',
  'promos mep': 'mep black star promos',
  'promos black star écarlate et violet': 'scarlet & violet black star promos',
  'promos ecarlate et violet': 'scarlet & violet black star promos',
  'promos épée et bouclier': 'swsh black star promos',
  'promos soleil et lune': 'sm black star promos',
  'promos xy': 'xy black star promos',
  'promos noir et blanc': 'bw black star promos',
  'promos noir & blanc': 'bw black star promos',
  'promos heartgold soulsilver': 'hgss black star promos',
  'promos dp': 'dp black star promos',
  'promos nintendo': 'nintendo black star promos',
  'promos wizards': 'wizards black star promos',

  // Générations / séries spéciales
  'générations': 'generations',
  'celebrations': 'celebrations',
  'célébrations': 'celebrations',
  'collection ile du sud': 'southern islands',
  'iles du sud': 'southern islands',
};

// Dictionnaire mot-à-mot pour les recherches partielles
const WORD_FR_TO_EN = {
  'écarlate': 'scarlet', 'ecarlate': 'scarlet',
  'épée': 'sword', 'epee': 'sword',
  'bouclier': 'shield',
  'évolution': 'evolution', 'evolution': 'evolution',
  'évolutions': 'evolutions', 'evolutions': 'evolutions',
  'prismatique': 'prismatic', 'prismatiques': 'prismatic',
  'étincelles': 'sparks', 'etincelles': 'sparks',
  'déferlantes': 'surging', 'deferlantes': 'surging',
  'coronaire': 'crown', 'couronne': 'crown', 'zénith': 'zenith', 'zenith': 'zenith',
  'stellaire': 'stellar',
  'mascarade': 'masquerade',
  'crépusculaire': 'twilight', 'crepusculaire': 'twilight',
  'temporelles': 'temporal', 'temporelle': 'temporal',
  'destinées': 'fates', 'destinees': 'fates', 'destins': 'fates',
  'paldea': 'paldea',
  'paradoxe': 'paradox',
  'obsidiennes': 'obsidian', 'obsidienne': 'obsidian',
  'flammes': 'flames', 'flamme': 'flames',
  'argentée': 'silver', 'argentee': 'silver',
  'radiance': 'radiance',
  'astrale': 'astral',
  'brillantes': 'brilliant', 'brillants': 'brilliant',
  'fusion': 'fusion',
  'éclipse': 'eclipse', 'eclipse': 'eclipse',
  'cosmique': 'cosmic',
  'tempête': 'storm', 'tempete': 'storm',
  'ombres': 'shadows',
  'ardentes': 'ablaze', 'ardent': 'ablaze',
  'ténèbres': 'darkness', 'tenebres': 'darkness',
  'soleil': 'sun',
  'lune': 'moon',
  'lumieres': 'lights', 'lumière': 'light',
  'voltage': 'voltage',
  'éclatant': 'vivid', 'eclatant': 'vivid',
  'fantômes': 'phantom', 'fantomes': 'phantom',
  'méga': 'mega', 'mega': 'mega',
  'héros': 'heroes', 'heros': 'heroes',
  'rivaux': 'rivals',
  'ensemble': 'journey',
  'fable': 'fable',
  'voilée': 'shrouded', 'voilee': 'shrouded',
  'origine': 'origin', 'origines': 'origins',
  // Nouveaux mots
  'chaos': 'chaos',
  'break': 'break',
  'offensive': 'siege',
  'vapeur': 'steam',
  'feux': 'fates',
  'croisés': 'collide', 'croises': 'collide',
  'trésors': 'treasures', 'tresors': 'treasures',
  'légendes': 'legends', 'legendes': 'legends',
  'légendaires': 'legendary', 'legendaires': 'legendary',
  'détonation': 'blast', 'detonation': 'blast',
  'plasma': 'plasma',
  'frontières': 'boundaries', 'frontieres': 'boundaries',
  'franchies': 'crossed',
  'exaltés': 'exalted', 'exaltes': 'exalted',
  'dragons': 'dragons',
  'explorateurs': 'explorers',
  'futures': 'destinies',
  'nobles': 'noble',
  'victoires': 'victories',
  'pouvoirs': 'powers',
  'émergents': 'emerging', 'emergents': 'emerging',
  'noir': 'black',
  'blanc': 'white',
  'platine': 'platinum',
  'diamant': 'diamond',
  'perle': 'pearl',
  'générations': 'generations', 'generations': 'generations',
  'célébrations': 'celebrations', 'celebrations': 'celebrations',
  'promos': 'promos',
  'promo': 'promo',
};

const normalize = (str) =>
  str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

// ─── Reverse mapping: EN set name (lowercase) → French name (sentence case) ──
const _EN_TO_FR = {};
for (const [fr, en] of Object.entries(SET_FR_TO_EN)) {
  const key = en.toLowerCase();
  if (!_EN_TO_FR[key]) {
    // Skip identity entries ('scarlet & violet': 'scarlet & violet', '151': '151', etc.)
    const frNorm = normalize(fr);
    const enNorm = normalize(en);
    if (frNorm !== enNorm) {
      _EN_TO_FR[key] = fr.charAt(0).toUpperCase() + fr.slice(1);
    }
  }
}
// Les noms officiels priment sur la table manuelle, et deviennent aussi cherchables en français.
for (const [en, fr] of Object.entries(OFFICIAL_EN_TO_FR)) {
  _EN_TO_FR[en] = fr;
  SET_FR_TO_EN[fr.toLowerCase()] ??= en;
}
// Extensions anglaises hors API (promos Méga-Évolution…) : nom français choisi dans scripts/update-english-extra-sets.mjs.
for (const s of ENGLISH_EXTRA_SETS) {
  if (!s.nameFr || OFFICIAL_EN_TO_FR[s.name.toLowerCase()]) continue;
  _EN_TO_FR[s.name.toLowerCase()] = s.nameFr;
  SET_FR_TO_EN[s.nameFr.toLowerCase()] ??= s.name.toLowerCase();
}

/**
 * Returns the localized set name when lang === 'fr', otherwise returns the original.
 * Falls back to the English name if no French translation is available.
 */
export function getLocalizedSetName(setName, lang) {
  if (lang !== 'fr' || !setName) return setName;
  return _EN_TO_FR[setName.toLowerCase()] ?? setName;
}

/**
 * Extension citée dans un nom de produit (« Blister - Booster Règne Delta - … »), en français ou en
 * anglais. Si plusieurs sont citées (« Méga-Évolution - Règne Delta » : série puis extension), la plus
 * récente l'emporte.
 */
export function findSetInText(text, sets) {
  const t = ` ${normalize(text.replace(/ᵉ/g, 'e')).replace(/[^a-z0-9]+/g, ' ')} `;
  let best = null;
  for (const set of sets) {
    const fr = _EN_TO_FR[set.name.toLowerCase()];
    for (const name of [set.name, fr].filter(Boolean)) {
      const n = normalize(name).replace(/[^a-z0-9]+/g, ' ').trim();
      if (n.length > 3 && t.includes(` ${n} `) && (!best || (set.releaseDate ?? '') > (best.releaseDate ?? ''))) best = set;
    }
  }
  return best;
}

/**
 * Traduit une query FR en EN pour rechercher dans les noms de sets.
 * Retourne { translated: string, wasFrench: boolean }
 */
export function resolveSetQuery(query) {
  const q = query.trim().toLowerCase();
  const qNorm = normalize(q);

  if (!q) return { translated: q, wasFrench: false };

  // 1. Correspondance exacte dans le map FR→EN complet
  const exact = SET_FR_TO_EN[q] || SET_FR_TO_EN[qNorm];
  if (exact) return { translated: exact, wasFrench: true };

  // 2. Correspondance partielle : le nom FR contient la query
  const partial = Object.entries(SET_FR_TO_EN).find(
    ([fr]) => normalize(fr).includes(qNorm)
  );
  if (partial) return { translated: partial[1], wasFrench: true };

  // 3. Traduction mot-à-mot
  const words = qNorm.split(/\s+/);
  const translatedWords = words.map((w) => WORD_FR_TO_EN[w] || WORD_FR_TO_EN[normalize(w)] || w);
  const wordTranslation = translatedWords.join(' ');

  if (wordTranslation !== qNorm) {
    return { translated: wordTranslation, wasFrench: true };
  }

  return { translated: q, wasFrench: false };
}

/**
 * Filtre une liste de sets selon une query (supporte FR et EN).
 */
export function filterSets(sets, query) {
  if (!query.trim()) return sets;

  const { translated, wasFrench } = resolveSetQuery(query);

  // On cherche dans le nom ET dans la série, avec la query originale ET traduite
  const searchTerms = [normalize(query)];
  if (wasFrench) searchTerms.push(normalize(translated));

  return sets.filter((s) => {
    const name = normalize(s.name);
    const series = normalize(s.series || '');
    const id = (s.id || '').toLowerCase();
    return searchTerms.some((term) => name.includes(term) || series.includes(term) || id.includes(term.toLowerCase()));
  });
}
