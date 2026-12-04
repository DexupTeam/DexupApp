// images.pokemontcg.io coupe la connexion sur certains réseaux : la même image est alors demandée à
// images.scrydex.com (le nouvel hébergeur de l'API, qui sert déjà les extensions récentes).
const PRIMARY = /^https:\/\/images\.pokemontcg\.io\/([^/?]+)\/([^/?]+?)(_hires)?\.png$/;

/** Adresse de secours d'une image pokemontcg.io (carte ou logo d'extension), sinon null. */
export function fallbackImage(url) {
  const m = PRIMARY.exec(url || '');
  if (!m) return null;
  const [, set, name, hires] = m;
  const base = 'https://images.scrydex.com/pokemon';
  if (name === 'logo' || name === 'symbol') return `${base}/${set}-${name}/${name}`;
  return `${base}/${set}-${name}/${hires ? 'large' : 'small'}`;
}

/** Pour toutes les images de l'app : à la première erreur, on essaie l'adresse de secours. */
export function installImageFallback() {
  // En capture, avant les `onError` des composants : eux ne voient que l'échec définitif.
  window.addEventListener('error', (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement)) return;
    const next = fallbackImage(img.src);
    if (!next) return;
    event.stopPropagation();
    img.src = next;
  }, true);
}
