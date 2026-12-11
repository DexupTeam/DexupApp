// Extensions dont l'identifiant a changé (il vient du nom que leur donne CardCorpus) : les
// collections, listes, favoris et profils déjà enregistrés portent encore l'ancien. On les traduit
// à la lecture ; l'ancien identifiant disparaît à l'enregistrement suivant.
// Quand une extension de public/extra change de nom, l'ajouter ici.
// Cartes renommées une à une (extension japonaise d'abord prise chez Cardmarket, puis publiée par
// CardCorpus) : src/data/cardAliases.json, tenu à jour par scripts/update-japan-sets.mjs.
import CARD_ALIASES from '../data/cardAliases.json';

const RENAMED = {
  ja_japanese_black_bolt: 'ja_black_bolt',
  ja_japanese_white_flare: 'ja_white_flare',
};

const OLD_IDS = Object.keys(RENAMED).join('|');
const OLD_ID = new RegExp(`^(${OLD_IDS})(?=$|-)`); // l'extension seule, ou une de ses cartes
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MENTIONS_OLD_ID = new RegExp([OLD_IDS, ...Object.keys(CARD_ALIASES).map(escape)].join('|'));

/** Identifiant actuel d'une extension ou d'une carte (inchangé s'il n'a jamais été renommé). */
export const renameId = (id) => (typeof id === 'string' ? CARD_ALIASES[id] ?? id.replace(OLD_ID, (setId) => RENAMED[setId]) : id);

function walk(value) {
  if (typeof value === 'string') return renameId(value);
  if (Array.isArray(value)) return value.map(walk);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    const id = renameId(key);
    const next = walk(item);
    // La même carte sous ses deux identifiants (rajoutée après le changement) : on garde l'entrée
    // détaillée (gradation, prix…) plutôt qu'un simple « possédée », sinon la plus récente.
    if (Object.hasOwn(out, id)) {
      const detailed = (v) => typeof v === 'object' && v !== null;
      const keepPrevious = detailed(out[id]) !== detailed(next) ? detailed(out[id]) : id !== key;
      if (keepPrevious) continue;
    }
    out[id] = next;
  }
  return out;
}

/** Les mêmes données avec les identifiants actuels, clés comprises. */
export function renameIds(data) {
  return data && MENTIONS_OLD_ID.test(JSON.stringify(data)) ? walk(data) : data;
}
