import { useEffect, useState } from 'react';
import { pokemonApiUrl } from '../utils/api';
import { getApiCache, setApiCache, CARDS_TTL } from '../utils/sharedCache';
import { chinaSets, englishExtraSets, getCustomCards, isCustomSet, isExtraCard, japanSets, loadRegionCards, setRegion } from './extraCards';

const DAY = 24 * 60 * 60 * 1000;

const API_MAX_PAGE = 250;

export const setIdOf = (cardId) => {
  const i = cardId.lastIndexOf('-');
  return i > 0 ? cardId.slice(0, i) : cardId;
};

export const setLogoUrl = (setId) => `https://images.pokemontcg.io/${setId}/logo.png`;
/** Logo d'une extension : le sien, sinon celui de l'API (les extensions à code n'en ont pas chez elle). */
export const setLogo = (set) => set?.images?.logo ?? (!set || set.code ? null : setLogoUrl(set.id));

export const isGraded = (v) => !!v && typeof v === 'object' && v.graded === true;

export function ownedCountBySet(owned) {
  const counts = {};
  for (const id of Object.keys(owned)) {
    const sid = setIdOf(id);
    counts[sid] = (counts[sid] || 0) + 1;
  }
  return counts;
}

// L'API renvoie régulièrement des 5xx passagers : on réessaie avant d'abandonner.
async function getJson(url, attempts = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
      if (res.status < 500 || i >= attempts) throw Object.assign(new Error(`HTTP ${res.status}`), { final: true });
    } catch (e) {
      if (e.final || i >= attempts) throw e;
    }
    await new Promise((r) => setTimeout(r, 500 * i));
  }
}

let setsPromise = null;

export function loadSets() {
  if (!setsPromise) {
    setsPromise = (async () => {
      // Relue chaque jour : une nouvelle extension apparaît le lendemain de son ajout à l'API.
      // Les extensions chinoises et japonaises (hors API) viennent après toutes les autres.
      // Les extensions anglaises absentes de l'API (promos Méga-Évolution…) se rangent parmi les autres, par date.
      const withExtra = (api) => [...api, ...englishExtraSets.filter((e) => !api.some((s) => s.id === e.id))]
        .sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || ''));
      const cached = await getApiCache('sets:en', DAY);
      if (cached) return [...withExtra(cached), ...chinaSets, ...japanSets];
      const json = await getJson(pokemonApiUrl('/sets', { orderBy: '-releaseDate', pageSize: API_MAX_PAGE }));
      const sets = json.data || [];
      await setApiCache('sets:en', sets);
      return [...withExtra(sets), ...chinaSets, ...japanSets];
    })().catch((e) => { setsPromise = null; throw e; });
  }
  return setsPromise;
}

export function useSets() {
  const [state, setState] = useState({ sets: [], loading: true, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    loadSets()
      .then((sets) => alive && setState({ sets, loading: false, error: null }))
      .catch((e) => alive && setState({ sets: [], loading: false, error: e.message || 'Erreur réseau' }));
    return () => { alive = false; };
  }, [attempt]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

function parseNumber(n) {
  const m = String(n).match(/^([a-zA-Z]*)(\d+)([a-zA-Z]*)$/);
  if (!m) return { prefix: String(n), num: 0, suffix: '' };
  return { prefix: m[1].toUpperCase(), num: parseInt(m[2], 10), suffix: m[3] };
}

export function sortCards(cards) {
  return [...cards].sort((a, b) => {
    const pa = parseNumber(a.number);
    const pb = parseNumber(b.number);
    if (pa.prefix !== pb.prefix) {
      if (!pa.prefix) return -1;
      if (!pb.prefix) return 1;
      return pa.prefix.localeCompare(pb.prefix);
    }
    if (pa.num !== pb.num) return pa.num - pb.num;
    return pa.suffix.localeCompare(pb.suffix);
  });
}

// Au-delà de ~150 cartes par page l'API devient lente et instable : on pagine par 75.
const PAGE_SIZE = 75;
const cardsInMemory = new Map();
const cardsInFlight = {};

export function loadSetCards(setId) {
  if (isCustomSet(setId)) return Promise.resolve(getCustomCards());
  if (setRegion(setId)) return loadRegionCards(setId);
  if (cardsInMemory.has(setId)) return Promise.resolve(cardsInMemory.get(setId));
  if (!cardsInFlight[setId]) {
    cardsInFlight[setId] = (async () => {
      const key = `cards:${setId}`;
      // Une extension récente se complète au fil des jours dans l'API : on la relit chaque jour.
      const set = (await loadSets().catch(() => [])).find((s) => s.id === setId);
      const recent = set && Date.now() - new Date(set.releaseDate.replace(/\//g, '-')).getTime() < 60 * DAY;
      const cached = await getApiCache(key, recent ? DAY : CARDS_TTL);
      // Un cache d'exactement 250 cartes peut venir d'une ancienne requête tronquée par l'API.
      const verifiedKey = `pc_cards_full:${setId}`;
      let cards;
      if (cached?.length && (cached.length !== API_MAX_PAGE || localStorage.getItem(verifiedKey))) {
        cards = sortCards(cached);
      } else {
        const all = [];
        for (let page = 1, total = Infinity; all.length < total; page++) {
          const json = await getJson(pokemonApiUrl('/cards', { q: `set.id:${setId}`, pageSize: PAGE_SIZE, page }));
          const batch = json.data || [];
          total = json.totalCount ?? batch.length;
          all.push(...batch);
          if (batch.length < PAGE_SIZE) break;
        }
        cards = sortCards(all);
        if (cards.length) {
          await setApiCache(key, cards);
          try { localStorage.setItem(verifiedKey, '1'); } catch (_) {}
        }
      }
      if (cards.length) cardsInMemory.set(setId, cards);
      return cards;
    })().finally(() => { delete cardsInFlight[setId]; });
  }
  return cardsInFlight[setId];
}

/**
 * Charge les données complètes d'une sélection de cartes, plusieurs sets en parallèle.
 * Un set lent ou en échec ne bloque pas les autres : il est listé dans `failed`.
 */
export async function loadCardsByIds(cardIds, concurrency = 5) {
  const bySet = {};
  for (const id of cardIds) (bySet[setIdOf(id)] ||= new Set()).add(id);
  const queue = Object.keys(bySet);
  const map = {};
  const failed = [];
  const worker = async () => {
    while (queue.length) {
      const sid = queue.shift();
      try {
        for (const c of await loadSetCards(sid)) if (bySet[sid].has(c.id)) map[c.id] = c;
      } catch (_) {
        failed.push(sid);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
  return { map, failed };
}

export const formatEuro = (v) => `${v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

const SEARCH_SELECT = 'id,name,number,rarity,set,images';
// Le scanner a besoin des PV et des attaques pour départager les cartes d'un même Pokémon.
export const SCAN_SELECT = `${SEARCH_SELECT},hp,attacks,abilities`;

export async function searchCards({ name, exactName, rarity, number, printedTotal, page = 1, pageSize = 60, orderBy, select = SEARCH_SELECT }) {
  const parts = [];
  if (name) parts.push(`name:"*${name}*"`);
  if (exactName) parts.push(`!name:"${exactName}"`);
  if (number) parts.push(`number:${number}`);
  if (printedTotal) parts.push(`set.printedTotal:${printedTotal}`);
  if (rarity) parts.push(`rarity:"${rarity}"`);
  const params = { q: parts.join(' '), pageSize, page, select };
  if (orderBy) params.orderBy = orderBy;
  else if (!number) params.orderBy = 'name';
  const json = await getJson(pokemonApiUrl('/cards', params));
  return { cards: json.data || [], total: json.totalCount || 0 };
}

// Copie publique des données de l'API (même format, sans les prix), lue quand l'API est en panne.
const API_MIRROR = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master';
const mirrorSets = new Map();

async function loadCardFromMirror(cardId) {
  const setId = setIdOf(cardId);
  if (!mirrorSets.has(setId)) {
    mirrorSets.set(setId, fetch(`${API_MIRROR}/cards/en/${setId}.json`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    }).catch((e) => { mirrorSets.delete(setId); throw e; }));
  }
  const card = (await mirrorSets.get(setId)).find((c) => c.id === cardId);
  if (!card) return null;
  const set = (await loadSets().catch(() => [])).find((s) => s.id === setId);
  return { ...card, set: set ?? { id: setId, name: setId } };
}

export async function loadFullCard(cardId) {
  if (isExtraCard(cardId)) return null; // pas de fiche dans l'API : la carte affichée est déjà complète
  try {
    const json = await getJson(pokemonApiUrl(`/cards/${cardId}`));
    return json.data;
  } catch (e) {
    const card = await loadCardFromMirror(cardId).catch(() => null);
    if (card) return card;
    throw e;
  }
}

export const openUrl = (url) => window.open(url, '_blank', 'noopener,noreferrer');
