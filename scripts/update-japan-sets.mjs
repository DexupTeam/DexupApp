// Extensions japonaises d'après CardCorpus (données CC BY 4.0,
// https://github.com/cardcorpus/pokemon-card-dataset) : extensions, cartes, numéros, images ;
// prix tendance du catalogue Cardmarket, relié par l'identifiant produit que donne CardCorpus.
//
//   node scripts/update-japan-sets.mjs
//     → src/data/japanSets.json          liste des extensions (embarquée dans l'app)
//     → public/extra/ja/<setId>.json     cartes de chaque extension
//
// Les images restent hébergées chez CardCorpus : on n'en garde que l'identifiant.
// Lancé chaque semaine par .github/workflows/refresh-data.yml.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { download, loadCatalog, robustPrice } from './cardmarket.mjs';
import { catalogSets, englishName, front, json, pool, shortNumber } from './cardcorpus.mjs';

const ROOT = new URL('../', import.meta.url);
const SETS_OUT = new URL('src/data/japanSets.json', ROOT);
const CARDS_DIR = new URL('public/extra/ja/', ROOT);
const ALIASES_OUT = new URL('src/data/cardAliases.json', ROOT);

// Extensions japonaises que CardCorpus n'a pas encore publiées : en attendant, on les prend dans le
// catalogue Cardmarket (nom, attaques et prix des cartes, ni numéro ni image, comme les chinoises).
// Dès que CardCorpus publie une extension du même nom, sa version remplace celle-ci, et les cartes
// déjà enregistrées sont reprises sous leur nouvel identifiant (src/data/cardAliases.json).
//
// Automatique : chaque extension japonaise sortie d'après le calendrier PokéCardex (« Aura Seeker (M7) »,
// avec sa date) et absente de CardCorpus est cherchée chez Cardmarket (produits scellés « Aura Seeker
// Booster… »). Une extension déjà ajoutée ainsi reste dans la liste (japanSets.json) tant que CardCorpus
// ne l'a pas, même quand le calendrier l'oublie. CARDMARKET_ONLY sert à en forcer une à la main.
const CARDMARKET_ONLY = [];
const norm = (s) => (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Extensions japonaises déjà sorties d'après le calendrier PokéCardex : [{ name, code, releaseDate }]. */
async function calendarJapaneseSets() {
  try {
    const res = await fetch('https://www.pokecardex.com/calendrier/sorties.ics', { headers: { 'User-Agent': 'Dexup/1.0 (release calendar)' } });
    const ics = (await res.text()).replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const out = [];
    for (const block of ics.split('BEGIN:VEVENT').slice(1)) {
      const field = (k) => block.match(new RegExp(`^${k}(?:;[^:\\n]*)?:(.*)$`, 'm'))?.[1]?.trim() ?? '';
      const date = field('DTSTART').slice(0, 8);
      if (!/japonaise/i.test(field('CATEGORIES')) || !/^\d{8}$/.test(date) || date > today) continue;
      for (const line of field('DESCRIPTION').split('\\n').map((l) => l.replace(/\\([,;\\])/g, '$1').trim())) {
        const m = line.match(/^(.+?)\s*\(([^)]+)\)$/);
        if (m) out.push({ name: m[1], code: m[2], releaseDate: `${date.slice(0, 4)}/${date.slice(4, 6)}/${date.slice(6)}` });
      }
    }
    return out;
  } catch (e) {
    console.warn(`Calendrier PokéCardex indisponible (${e.message}).`);
    return [];
  }
}

// Numéros et images d'une extension de secours d'après PokéCardex (pokecardex.com, liste publique de la
// série et ses scans), en attendant CardCorpus. Les cartes Cardmarket sont en anglais, PokéCardex en
// français : on les relie par le Pokémon (table FR ↔ EN de PokeAPI), dans l'ordre des numéros.
const fold = (s) => (s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/^(mega|méga)[- ]/i, '').replace(/\s+(ex|z ex)$/i, '').replace(/[^a-z0-9]+/g, ' ').trim();
let enToFr = null;
async function pokemonEnToFr() {
  if (enToFr) return enToFr;
  const query = '{ fr: pokemonspeciesname(where: {language_id: {_eq: 5}}, limit: 1500) { name pokemon_species_id } '
    + 'en: pokemonspeciesname(where: {language_id: {_eq: 9}}, limit: 1500) { name pokemon_species_id } }';
  const res = await fetch('https://graphql.pokeapi.co/v1beta2', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
  const { data } = await res.json();
  const fr = new Map(data.fr.map((n) => [n.pokemon_species_id, n.name]));
  enToFr = new Map(data.en.filter((n) => fr.has(n.pokemon_species_id)).map((n) => [fold(n.name), fold(fr.get(n.pokemon_species_id))]));
  return enToFr;
}
async function pokecardexSeries(code) {
  const res = await fetch(`https://www.pokecardex.com/series/jp/${code}`, { headers: { 'User-Agent': 'Dexup/1.0 (set list)' } });
  if (!res.ok) throw new Error(`PokéCardex ${code} : HTTP ${res.status}`);
  const html = (await res.text()).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&');
  return [...html.matchAll(/\/carte\/jp\/\d+">(\d+)\/\d+ ?([^<]*)<\/a>/g)].map(([, number, name]) => ({ number, name: name.trim() }));
}
/** Ajoute numéro et image PokéCardex aux cartes Cardmarket d'une extension, quand le Pokémon correspond. */
async function addPokecardex(cards, code) {
  try {
    const [list, names] = await Promise.all([pokecardexSeries(code), pokemonEnToFr()]);
    const byName = new Map();
    for (const c of list) if (c.name) (byName.get(fold(c.name)) ?? byName.set(fold(c.name), []).get(fold(c.name))).push(c);
    let linked = 0;
    for (const card of cards) {
      const en = fold(card.name);
      const slot = byName.get(names.get(en) ?? en)?.shift(); // même Pokémon : dans l'ordre (carte normale, puis rares)
      if (!slot) continue;
      card.number = slot.number;
      card.image = `https://pokecardex-scans.b-cdn.net/sets_jp/${code}/${parseInt(slot.number, 10)}.jpg?class=md`;
      linked++;
    }
    console.log(`PokéCardex ${code} : ${linked} cartes sur ${cards.length} avec numéro et image.`);
  } catch (e) {
    console.warn(`PokéCardex ${code} indisponible (${e.message}) : cartes sans numéro ni image.`);
  }
}

// « japanese/30th-celebration » → « ja_30th_celebration » ; le tiret sépare l'extension du numéro
// dans nos identifiants de carte, il n'apparaît donc ni dans l'un ni dans l'autre.
const setKey = (id) => `ja_${id.replace(/^japanese\//, '').replace(/-/g, '_')}`;
const cardKey = (num) => num.replace(/[-\s/]/g, '_');

const [ja, { priceGuides, createdAt }, { products: singles }, sealed, announced, previousSets] = await Promise.all([
  catalogSets('japanese'),
  download('priceGuide/price_guide_6.json'),
  download('productList/products_singles_6.json'),
  loadCatalog(),
  calendarJapaneseSets(),
  readFile(SETS_OUT, 'utf8').then(JSON.parse).catch(() => []),
]);

// Extensions de secours : celles de la semaine dernière, celles forcées à la main, et les sorties du
// calendrier que CardCorpus n'a pas (retirées plus bas si CardCorpus les a publiées entre-temps).
const ccNames = new Set(ja.map((s) => norm(englishName(s))));
const latestEra = [...ja].sort((a, b) => (b.released?.date ?? '').localeCompare(a.released?.date ?? ''))[0]?.era;
const fallbacks = new Map();
for (const f of [...previousSets.filter((s) => s.source === 'cardmarket'), ...CARDMARKET_ONLY]) fallbacks.set(norm(f.name), f);
for (const a of announced) {
  if (ccNames.has(norm(a.name)) || fallbacks.get(norm(a.name))?.idExpansion) continue;
  // L'extension Cardmarket dont un produit scellé porte ce nom (« Aura Seeker Booster Box »).
  const product = sealed.find((p) => norm(p.name).startsWith(norm(a.name)) && singles.some((c) => c.idExpansion === p.idExpansion));
  if (!product) { console.log(`${a.name} (${a.code}) : sortie, mais pas encore de cartes chez Cardmarket.`); continue; }
  fallbacks.set(norm(a.name), { idExpansion: product.idExpansion, name: a.name, code: a.code, era: englishName(latestEra) || null, releaseDate: a.releaseDate, pokecardex: a.code });
  console.log(`${a.name} (${a.code}) : ajoutée d'après Cardmarket (extension ${product.idExpansion}).`);
}
const guides = new Map(priceGuides.map((g) => [g.idProduct, g]));

const loaded = await pool(ja, 8, async (meta) => {
  const [set, market] = await Promise.all([json(`sets/${meta.id}.json`), json(`marketplaces/${meta.id}.json`, { optional: true })]);
  return { meta, set, market };
});

await mkdir(CARDS_DIR, { recursive: true });
// Cartes des extensions de secours publiées la semaine dernière (idProduct → identifiant), avant de tout réécrire.
const previousFallback = new Map();
for (const f of fallbacks.values()) {
  const file = new URL(`${setKey(`japanese/${f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)}.json`, CARDS_DIR);
  const old = await readFile(file, 'utf8').then(JSON.parse).catch(() => null);
  for (const c of old?.cards ?? []) if (c.idProduct && /-cm\d+$/.test(c.id)) previousFallback.set(c.idProduct, c.id);
}
for (const old of await readdir(CARDS_DIR)) await rm(new URL(old, CARDS_DIR));

const out = [];
const ccCards = new Map(); // nom normalisé → cartes, pour reconnaître une extension de secours publiée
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
    name: englishName(meta),
    era: englishName(meta.era) || null,
    total: cards.length,
    printedTotal: set.printedTotal ?? cards.length,
    logo: meta.logo ?? null,
    releaseDate: (meta.released?.date ?? '1996-01-01').replace(/-/g, '/'),
  });
  ccCards.set(norm(englishName(meta)), cards);
}

// Extensions de secours (Cardmarket), tant que CardCorpus ne les a pas.
const aliases = JSON.parse(await readFile(ALIASES_OUT, 'utf8').catch(() => '{}'));
for (const f of fallbacks.values()) {
  const published = ccCards.get(norm(f.name));
  if (published) {
    // CardCorpus l'a publiée : les cartes enregistrées sous l'identifiant Cardmarket passent au sien.
    for (const c of published) if (c.idProduct && previousFallback.has(c.idProduct)) aliases[previousFallback.get(c.idProduct)] = c.id;
    console.log(`${f.name} : publiée par CardCorpus, la version Cardmarket n'est plus utilisée.`);
    continue;
  }
  const id = setKey(`japanese/${f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
  const cards = singles.filter((p) => p.idExpansion === f.idExpansion).map((p) => {
    const price = robustPrice(guides.get(p.idProduct));
    if (price !== null) priced++;
    // « Victreebel [Acid Trap | Leaf Drain] » : le Pokémon, puis ses attaques (pour distinguer les cartes).
    const [, name, detail] = p.name.match(/^(.*?)\s*(?:\[(.*)\])?$/);
    return {
      id: `${id}-cm${p.idProduct}`,
      name,
      detail: detail ?? null,
      number: '',
      rarity: null,
      image: null,
      idProduct: p.idProduct,
      price: price === null ? null : Math.round(price * 100) / 100,
    };
  }).sort((a, b) => a.idProduct - b.idProduct);
  if (f.pokecardex) await addPokecardex(cards, f.pokecardex);
  if (!cards.length) { console.warn(`${f.name} : aucune carte chez Cardmarket (idExpansion ${f.idExpansion}).`); continue; }
  await writeFile(new URL(`${id}.json`, CARDS_DIR), JSON.stringify({ updated: createdAt.slice(0, 10), cards }));
  out.push({
    id, code: f.code, name: f.name, era: f.era, total: cards.length, printedTotal: cards.length, logo: null, releaseDate: f.releaseDate,
    source: 'cardmarket', idExpansion: f.idExpansion, pokecardex: f.pokecardex ?? null,
  });
}
await writeFile(ALIASES_OUT, `${JSON.stringify(aliases, null, 1)}\n`);

out.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || a.name.localeCompare(b.name));
await writeFile(SETS_OUT, `${JSON.stringify(out, null, 1)}\n`);
const total = out.reduce((n, s) => n + s.total, 0);
console.log(`Extensions japonaises : ${out.length}, ${total} cartes, ${imaged} avec image, ${priced} avec prix (CardCorpus + Cardmarket ${createdAt.slice(0, 10)}).`);
