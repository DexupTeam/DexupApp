// Dans l'app iOS (Capacitor), la page est servie depuis capacitor://localhost : les fonctions Netlify et
// les liens à partager doivent viser le site en ligne.
const SITE = 'https://app.dexup.fr';
const IS_NATIVE = window.location.protocol === 'capacitor:';

/** Préfixe des fonctions Netlify : vide sur le web (même origine). */
export const API_ORIGIN = IS_NATIVE ? SITE : '';
/** Adresse publique de l'app, pour les liens ouverts hors de celle-ci. */
export const WEB_ORIGIN = IS_NATIVE ? SITE : window.location.origin;

// Ancienne adresse : elle sert toujours la même app, qui renvoie vers la nouvelle. La redirection se fait
// ici et non côté Netlify : une app déjà installée garde ses fichiers en cache (service worker) et ne
// recevrait jamais une redirection du serveur. Hors ligne, on la laisse fonctionner où elle est.
const OLD_HOST = 'dexup.netlify.app';
const { hostname, pathname, search, hash } = window.location;
/** Même page à la nouvelle adresse (le lien « mot de passe oublié » garde son jeton), ou null. */
export const MOVED_TO = hostname === OLD_HOST && navigator.onLine ? `${SITE}${pathname}${search}${hash}` : null;
