// Dans l'app iOS (Capacitor), la page est servie depuis capacitor://localhost : les fonctions Netlify et
// les liens à partager doivent viser le site en ligne.
const SITE = 'https://dexup.netlify.app';
const IS_NATIVE = window.location.protocol === 'capacitor:';

/** Préfixe des fonctions Netlify : vide sur le web (même origine). */
export const API_ORIGIN = IS_NATIVE ? SITE : '';
/** Adresse publique de l'app, pour les liens ouverts hors de celle-ci. */
export const WEB_ORIGIN = IS_NATIVE ? SITE : window.location.origin;
