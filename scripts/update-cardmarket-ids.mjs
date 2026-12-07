// Produit Cardmarket de chaque carte anglaise, d'après CardCorpus (données CC BY 4.0,
// https://github.com/cardcorpus/pokemon-card-dataset), avec son prix tendance du jour.
//
// Les prix viennent de TCGdex (src/lib/prices.js), qui relie parfois une carte au mauvais produit
// Cardmarket : sur Call of Legends, Palkia 19 pointe vers Palkia SL8 et inversement, d'où un prix et un
// lien faux. CardCorpus relie chaque carte à son produit ; l'app s'en sert pour corriger TCGdex.
//
//   node scripts/update-cardmarket-ids.mjs
//     → public/cardmarket/<setId>.json   { "<id de carte pokemontcg.io>": [idProduct, prix en centimes | null] }
//
// Lancé chaque semaine par .github/workflows/refresh-data.yml.
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { download, robustPrice } from './cardmarket.mjs';
import { catalogSets, json, pool } from './cardcorpus.mjs';

const OUT = new URL('../public/cardmarket/', import.meta.url);
const PTCG = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master';

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url).catch(() => null);
    if (res?.ok) return res.json();
    if (res?.status === 404) return null;
    if (attempt >= 4) throw new Error(`${url} : HTTP ${res?.status ?? 'réseau'}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

const norm = (s) => (s ?? '').toLowerCase().replace(/&/g, 'and').replace(/é/g, 'e').replace(/[^a-z0-9]/g, '');
/** « 019 », « 19/95 » → « 19 » ; « SL8 » → « sl8 » (CardCorpus écrit ses numéros en minuscules). */
const num = (s) => (s ?? '').trim().replace(/\/.*/, '').replace(/^0+(?=\w)/, '').toLowerCase();

// Extension CardCorpus → extension pokemontcg.io : par le nom (quelques alias), sinon par le code.
const ALIAS = {
  'base set': 'base', 'xy base set': 'xy', 'scarlet & violet 151': '151', 'mega evolution base set': 'mega evolution',
  'sv black star promos': 'scarlet & violet black star promos',
};

const [ptcgSets, ccSets, { priceGuides, createdAt }] = await Promise.all([
  getJson(`${PTCG}/sets/en.json`),
  catalogSets('english'),
  download('priceGuide/price_guide_6.json'),
]);
const guides = new Map(priceGuides.map((g) => [g.idProduct, g]));
const byName = new Map();
for (const s of ptcgSets) if (!byName.has(norm(s.name))) byName.set(norm(s.name), s);
const byCode = new Map(ptcgSets.filter((s) => s.ptcgoCode).map((s) => [s.ptcgoCode.toUpperCase(), s]));

function ptcgSetFor(meta) {
  const name = meta.englishName ?? meta.name;
  for (const key of [ALIAS[name.toLowerCase()], name, name.replace(/^EX /, ''), name.replace(/ Base Set$/, '')]) {
    if (key && byName.has(norm(key))) return byName.get(norm(key));
  }
  return meta.code ? byCode.get(meta.code.toUpperCase()) ?? null : null;
}

// Les galeries (Trainer Gallery, Shiny Vault…) sont des extensions à part chez pokemontcg.io, une seule chez CardCorpus.
const pairs = ccSets.map((meta) => {
  const main = ptcgSetFor(meta);
  if (!main) return null;
  const related = ptcgSets.filter((s) => s === main || (s.series === main.series && norm(s.name).startsWith(norm(main.name)) && s !== main));
  return { meta, related };
}).filter(Boolean);

const loaded = await pool(pairs, 8, async ({ meta, related }) => {
  const [set, market, ...cards] = await Promise.all([
    json(`sets/${meta.id}.json`),
    json(`marketplaces/${meta.id}.json`, { optional: true }),
    ...related.map((s) => getJson(`${PTCG}/cards/en/${s.id}.json`)),
  ]);
  return { set, market, related, cards };
});

const out = {}; // setId → { cardId: [idProduct, cents] }
let linked = 0;
for (const { set, market, related, cards } of loaded) {
  if (!market?.cards) continue;
  const names = new Map((set?.cards ?? []).map((c) => [num(c.id), c.englishName ?? c.name]));
  related.forEach((ptcgSet, i) => {
    for (const card of cards[i] ?? []) {
      const key = num(card.number);
      const m = market.cards[key];
      const ccName = names.get(key);
      // Même numéro mais autre carte (numérotations différentes) : on ne corrige rien.
      if (!m || (ccName && !norm(ccName).includes(norm(card.name)) && !norm(card.name).includes(norm(ccName)))) continue;
      const standard = Object.values(m.variants ?? {}).find((v) => v.cardmarket?.product && !v.cardmarket.reverseHolo);
      const idProduct = standard?.cardmarket?.product ?? m.cardmarket?.[0];
      if (!idProduct) continue;
      const price = robustPrice(guides.get(idProduct));
      (out[ptcgSet.id] ||= {})[card.id] = [idProduct, price == null ? null : Math.round(price * 100)];
      linked++;
    }
  });
}

if (linked < 10_000) throw new Error(`correspondance suspecte : ${linked} cartes`);
await mkdir(OUT, { recursive: true });
for (const old of await readdir(OUT)) await rm(new URL(old, OUT));
for (const [setId, cards] of Object.entries(out)) await writeFile(new URL(`${setId}.json`, OUT), JSON.stringify({ updated: createdAt.slice(0, 10), cards }));
console.log(`Produits Cardmarket : ${linked} cartes dans ${Object.keys(out).length} extensions (CardCorpus, prix du ${createdAt.slice(0, 10)}).`);
