// Extensions anglaises absentes de l'API Pokémon TCG, d'après CardCorpus (données CC BY 4.0,
// https://github.com/cardcorpus/pokemon-card-dataset) : cartes, numéros, images ; prix tendance du
// catalogue Cardmarket, relié par l'identifiant produit que donne CardCorpus.
//
// L'API ne publie pas tout : promos Méga-Évolution, McDonald's récents, calendriers de l'Avent,
// Trick or Trade, énergies annuelles… Chaque semaine, on compare son catalogue à celui de CardCorpus
// et on ajoute les promos et produits spéciaux qui lui manquent. Les decks (Trainer Kits, Championnats
// du monde) et les Prize Packs (réimpressions tamponnées) sont laissés de côté.
//
//   node scripts/update-english-extra-sets.mjs
//     → src/data/englishExtraSets.json   liste des extensions (embarquée dans l'app)
//     → public/extra/en/<setId>.json     cartes de chaque extension
//
// Les images restent hébergées chez CardCorpus : on n'en garde que l'identifiant.
// Lancé chaque semaine par .github/workflows/refresh-data.yml.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { download, robustPrice } from './cardmarket.mjs';
import { catalogSets, englishName, front, json, pool, shortNumber } from './cardcorpus.mjs';

// Types CardCorpus repris : promos, produits dérivés (McDonald's…), coffrets et calendriers, énergies.
const TYPES = new Set(['promo', 'tie_in', 'box', 'energy']);
// Nom imposé (français comme ses voisines « Promo SWSH »…), sinon celui de CardCorpus.
const NAMES = {
  'english/me-black-star-promos': { name: 'MEP Black Star Promos', nameFr: 'Promo MEP' },
  'english/mega-evolution-basic-energy': { nameFr: 'Énergies de base Méga-Évolution' },
};
// Ère CardCorpus → série de l'API, pour ranger l'extension avec ses voisines.
const SERIES = {
  'Original Series': 'Base', 'Neo Series': 'Neo', 'e-Card Series': 'E-Card', 'EX Ruby & Sapphire': 'EX',
  'Legendary Collection': 'Other', 'Call of Legends': 'HeartGold & SoulSilver',
};

const ROOT = new URL('../', import.meta.url);
const SETS_OUT = new URL('src/data/englishExtraSets.json', ROOT);
const CARDS_DIR = new URL('public/extra/en/', ROOT);

// « english/me-black-star-promos » → « en_me_black_star_promos » ; le tiret sépare l'extension du
// numéro dans nos identifiants de carte, il n'apparaît donc ni dans l'un ni dans l'autre.
const setKey = (id) => `en_${id.replace(/^english\//, '').replace(/-/g, '_')}`;
const cardKey = (num) => num.replace(/[-\s/]/g, '_');
// Code court quand CardCorpus n'en donne pas : initiales et année (« Holiday Calendar 2025 » → « HC25 »),
// pour ne pas afficher notre identifiant interne à la place.
const shortCode = (name) => {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const year = words.find((w) => /^(19|20)\d\d$/.test(w));
  return words.filter((w) => /^[A-Za-z]/.test(w) && !/^(of|or|the|and)$/i.test(w)).map((w) => w[0].toUpperCase()).join('') + (year ? year.slice(2) : '');
};
const norm = (s) => (s ?? '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');

/** Extensions de l'API (avec nouvelles tentatives : elle coupe souvent), ou null si elle ne répond pas. */
async function apiSets() {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch('https://api.pokemontcg.io/v2/sets?pageSize=250&select=id,name,ptcgoCode,releaseDate,total',
        { signal: AbortSignal.timeout(60_000) });
      if (res.ok) {
        const { data } = await res.json();
        if (data?.length > 100) return data;
      }
    } catch (_) { /* nouvelle tentative */ }
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
  return null;
}

const [en, api, { priceGuides, createdAt }] = await Promise.all([
  catalogSets('english'),
  apiSets(),
  download('priceGuide/price_guide_6.json'),
]);
const guides = new Map(priceGuides.map((g) => [g.idProduct, g]));

let wanted;
if (api) {
  // Présente dans l'API si le nom, le code ou (même jour de sortie, même nombre de cartes à 3 près) correspond.
  const names = new Set(api.map((s) => norm(s.name)));
  const codes = new Set(api.map((s) => s.ptcgoCode?.toUpperCase()).filter(Boolean));
  const inApi = (s) => names.has(norm(s.englishName ?? s.name)) || (s.code && codes.has(s.code.toUpperCase()))
    || api.some((a) => a.releaseDate.replace(/\//g, '-') === s.released?.date && Math.abs(a.total - (s.cardCount ?? 0)) <= 3);
  wanted = en.filter((s) => TYPES.has(s.type) && !inApi(s));
} else {
  // API injoignable : on garde la liste de la semaine dernière plutôt que de tout retirer.
  const previous = new Set(JSON.parse(await readFile(SETS_OUT, 'utf8')).map((s) => s.source));
  wanted = en.filter((s) => previous.has(s.id));
  console.warn('API Pokémon TCG injoignable : liste de la semaine dernière conservée.');
}
if (!wanted.some((s) => s.id === 'english/me-black-star-promos')) throw new Error('promos MEP absentes : réponse suspecte');

const loaded = await pool(wanted, 4, async (meta) => {
  const [set, market] = await Promise.all([json(`sets/${meta.id}.json`), json(`marketplaces/${meta.id}.json`, { optional: true })]);
  return { meta, set, market };
});

await mkdir(CARDS_DIR, { recursive: true });
for (const old of await readdir(CARDS_DIR)) await rm(new URL(old, CARDS_DIR));

const out = [];
let imaged = 0;
let priced = 0;
for (const { meta, set, market } of loaded) {
  if (!set.cards?.length) continue;
  const id = setKey(meta.id);
  const cards = set.cards.map((c) => {
    const m = market?.cards?.[c.id];
    // Prix de la version standard de la carte, sinon de la première cotée.
    const standard = c.variants?.find((v) => v.id === c.defaultCopy) ?? c.variants?.[0];
    const idProduct = m?.variants?.[standard?.id]?.cardmarket?.product ?? m?.cardmarket?.[0] ?? null;
    const price = idProduct ? robustPrice(guides.get(idProduct)) : null;
    const image = front(c) ?? front(standard);
    if (image) imaged++;
    if (price !== null) priced++;
    return {
      id: `${id}-${cardKey(c.id)}`,
      name: englishName(c),
      number: shortNumber(c.number) ?? c.id,
      rarity: c.rarity ?? null,
      image,
      idProduct,
      price: price === null ? null : Math.round(price * 100) / 100,
    };
  });
  await writeFile(new URL(`${id}.json`, CARDS_DIR), JSON.stringify({ updated: createdAt.slice(0, 10), cards }));
  out.push({
    id,
    code: meta.code ?? shortCode(NAMES[meta.id]?.name ?? englishName(meta)),
    source: meta.id,
    name: NAMES[meta.id]?.name ?? englishName(meta),
    nameFr: NAMES[meta.id]?.nameFr ?? null,
    series: SERIES[meta.era?.name] ?? meta.era?.name ?? 'Other',
    total: cards.length,
    printedTotal: set.printedTotal ?? cards.length,
    logo: meta.logo ?? null,
    releaseDate: (meta.released?.date ?? '1996-01-01').replace(/-/g, '/'),
  });
}
out.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || a.name.localeCompare(b.name));
await writeFile(SETS_OUT, `${JSON.stringify(out, null, 1)}\n`);
const total = out.reduce((n, s) => n + s.total, 0);
console.log(`Extensions anglaises hors API : ${out.length}, ${total} cartes, ${imaged} avec image, ${priced} avec prix (CardCorpus + Cardmarket ${createdAt.slice(0, 10)}).`);
