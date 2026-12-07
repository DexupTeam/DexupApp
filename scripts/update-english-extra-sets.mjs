// Extensions anglaises absentes de l'API Pokémon TCG, d'après CardCorpus (données CC BY 4.0,
// https://github.com/cardcorpus/pokemon-card-dataset) : cartes, numéros, images ; prix tendance du
// catalogue Cardmarket, relié par l'identifiant produit que donne CardCorpus.
// L'API ne publie plus certaines extensions (les promos Méga-Évolution, par exemple) : on les ajoute ici.
//
//   node scripts/update-english-extra-sets.mjs
//     → src/data/englishExtraSets.json   liste des extensions (embarquée dans l'app)
//     → public/extra/en/<setId>.json     cartes de chaque extension
//
// Les images restent hébergées chez CardCorpus : on n'en garde que l'identifiant.
// Lancé chaque semaine par .github/workflows/refresh-data.yml.
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { download, robustPrice } from './cardmarket.mjs';
import { catalogSets, englishName, front, json, pool, shortNumber } from './cardcorpus.mjs';

// Extensions CardCorpus à ajouter → nom (anglais, français comme ses voisines « Promo SWSH »…) et série (celle de l'API pour ses voisines).
// Retirer une ligne quand l'API se met à publier l'extension, sinon elle apparaîtrait deux fois.
const EXTRA = {
  'english/me-black-star-promos': { name: 'MEP Black Star Promos', nameFr: 'Promo MEP', series: 'Mega Evolution' },
};

const ROOT = new URL('../', import.meta.url);
const SETS_OUT = new URL('src/data/englishExtraSets.json', ROOT);
const CARDS_DIR = new URL('public/extra/en/', ROOT);

// « english/me-black-star-promos » → « en_me_black_star_promos » ; le tiret sépare l'extension du
// numéro dans nos identifiants de carte, il n'apparaît donc ni dans l'un ni dans l'autre.
const setKey = (id) => `en_${id.replace(/^english\//, '').replace(/-/g, '_')}`;
const cardKey = (num) => num.replace(/[-\s/]/g, '_');

const [en, { priceGuides, createdAt }] = await Promise.all([
  catalogSets('english'),
  download('priceGuide/price_guide_6.json'),
]);
const guides = new Map(priceGuides.map((g) => [g.idProduct, g]));
const wanted = en.filter((s) => EXTRA[s.id]);
const missing = Object.keys(EXTRA).filter((id) => !wanted.some((s) => s.id === id));
if (missing.length) throw new Error(`absentes de CardCorpus : ${missing.join(', ')}`);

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
    code: meta.code ?? null,
    name: EXTRA[meta.id].name,
    nameFr: EXTRA[meta.id].nameFr ?? null,
    series: EXTRA[meta.id].series,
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
