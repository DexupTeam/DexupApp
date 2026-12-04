// Progression d'un collectionneur dans une extension, partagée par lien :
// #/community/<pseudo>/extension/<code>. Lecture seule, d'après l'instantané public de son profil,
// et lisible sans compte (App affiche alors cette page seule, sans le reste de l'app).
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Lock, WifiOff } from '../components/icons';
import { useCollection } from '../store/collection';
import { useLang } from '../utils/LanguageContext.jsx';
import { getLocalizedSetName } from '../utils/setNames';
import { getProfile } from '../lib/community';
import { loadSetCards, useSets } from '../lib/tcg';
import { renameId } from '../lib/renamedSets';
import { useCardName } from '../lib/cardNames';
import { CardPlaceholder, OWNERSHIP_FILTERS, cardLabel, filterByOwnership } from '../components/cards';
import { Avatar, ShareLinkButton, sharedSetUrl } from '../components/profile';
import Logo from '../components/Logo';
import { Empty, Loading, Page, Progress, Segmented, Sheet, TopBar, pct, plural } from '../components/ui';

function Tile({ card, entry, onOpen }) {
  const { name } = useCardName(card);
  const [loaded, setLoaded] = useState(false);
  const image = card.images?.small;
  return (
    <div className={`ctile${entry ? '' : ' is-missing'}`}>
      <button
        className={`ctile-img${loaded || !image ? ' is-loaded' : ''}`} onClick={() => onOpen(card)}
        aria-label={`${name}, ${entry ? 'possédée' : 'manquante'}`}
      >
        {image
          ? <img src={image} alt="" loading="lazy" onLoad={() => setLoaded(true)} onError={() => setLoaded(true)} />
          : <CardPlaceholder card={card} />}
        {entry?.g && <span className="ctile-grade">{entry.g}</span>}
      </button>
      {entry && <span className="ctile-toggle is-on" aria-hidden="true"><Check size={18} strokeWidth={3} /></span>}
      <div className="ctile-cap"><span className="clamp1">{cardLabel(card)}</span></div>
    </div>
  );
}

/** Visiteur sans compte : la carte en grand (la fiche complète demande un compte). */
function Zoom({ card, onClose }) {
  const { name } = useCardName(card);
  const image = card.images?.large ?? card.images?.small;
  return (
    <Sheet title={name} onClose={onClose}>
      {image
        ? <img src={image} alt={name} style={{ display: 'block', width: '100%', maxWidth: 360, margin: '0 auto', borderRadius: 12 }} />
        : <p className="muted small">Pas d'image pour cette carte.</p>}
    </Sheet>
  );
}

export default function SharedSet() {
  const params = useParams();
  const username = params.username.toLowerCase();
  const setId = renameId(params.setId.toLowerCase());
  const navigate = useNavigate();
  const { lang } = useLang();
  const collection = useCollection(); // null : visiteur sans compte
  const { sets } = useSets();
  const [state, setState] = useState({ loading: true, profile: null, cards: [], error: false });
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState('all');
  const [zoom, setZoom] = useState(null);

  useEffect(() => {
    let alive = true;
    setState({ loading: true, profile: null, cards: [], error: false });
    Promise.all([getProfile(username), loadSetCards(setId)])
      .then(([profile, cards]) => alive && setState({ loading: false, profile, cards, error: false }))
      .catch(() => alive && setState({ loading: false, profile: null, cards: [], error: true }));
    return () => { alive = false; };
  }, [username, setId, attempt]);

  const { loading, profile, cards, error } = state;
  // Section « collection » masquée ou profil privé : rien à montrer.
  const owned = profile?.isPublic && profile.settings.collection ? profile.collection.owned ?? {} : null;
  const ownedCount = useMemo(() => (owned ? cards.filter((c) => owned[c.id]).length : 0), [cards, owned]);
  const shown = owned ? filterByOwnership(cards, owned, filter) : [];

  const set = sets.find((s) => s.id === setId);
  const title = set ? getLocalizedSetName(set.name, lang) : cards[0]?.set?.name ?? setId.toUpperCase();
  useEffect(() => {
    if (!profile) return undefined;
    const previous = document.title;
    document.title = `${title} · ${profile.displayName} · Dexup`;
    return () => { document.title = previous; };
  }, [title, profile]);

  const open = (card) => (collection ? collection.openCard(card, shown) : setZoom(card));

  return (
    <Page>
      <TopBar
        title={title} back={collection ? `/community/${username}` : undefined}
        // Visiteur sans compte : pas de menu, le logo ramène à l'accueil.
        lead={collection ? null : <a className="icon-btn" href="#/" aria-label="Accueil Dexup" title="Accueil"><Logo size={24} /></a>}
      >
        {owned && cards.length > 0 && (
          <ShareLinkButton
            url={sharedSetUrl(profile, setId)} label="Partager cette progression"
            title={`${title} · ${profile.displayName}`}
            text={`La progression de ${profile.displayName} dans « ${title} » sur Dexup`}
          />
        )}
      </TopBar>

      {loading && <Loading label="Chargement des cartes…" />}
      {error && (
        <Empty icon={WifiOff} title="Impossible de charger la page" text="Vérifie ta connexion internet puis réessaie.">
          <button className="btn btn-dark" onClick={() => setAttempt((n) => n + 1)}>Réessayer</button>
        </Empty>
      )}
      {!loading && !error && !owned && (
        <Empty icon={Lock} title="Collection introuvable" text="Ce profil n'existe pas ou ne partage pas sa collection." />
      )}
      {!loading && !error && owned && !cards.length && <Empty title="Extension introuvable" text="Ce lien ne correspond à aucune extension." />}

      {!loading && !error && owned && cards.length > 0 && (
        <>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            {/* Le profil complet demande un compte : le nom n'est un lien que pour un utilisateur connecté. */}
            <button
              className="row" disabled={!collection} onClick={() => navigate(`/community/${profile.username}`)}
              style={{ gap: 10, marginBottom: 14, textAlign: 'left', color: 'inherit', opacity: 1 }}
            >
              <Avatar profile={profile} size={40} />
              <span><b className="clamp1">{profile.displayName}</b><span className="small muted">@{profile.username}</span></span>
            </button>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <span>
                <b style={{ fontFamily: 'var(--display)', fontSize: 22 }}>{ownedCount}</b>
                <span className="muted"> / {plural(cards.length, 'carte')}</span>
              </span>
              <b style={{ color: 'var(--violet-ink)' }}>{pct(ownedCount, cards.length)} %</b>
            </div>
            <Progress value={ownedCount} total={cards.length} />
            {set && <p className="tiny dim" style={{ marginTop: 10 }}>{set.series} · {(set.code || set.id).toUpperCase()} · sortie le {set.releaseDate}</p>}
          </div>

          <div style={{ marginBottom: 16 }}><Segmented options={OWNERSHIP_FILTERS} value={filter} onChange={setFilter} /></div>

          {shown.length === 0 ? (
            <Empty title={filter === 'owned' ? 'Aucune carte pour l\'instant' : 'Set complet !'} />
          ) : (
            <div className="card-grid">
              {shown.map((c) => <Tile key={c.id} card={c} entry={owned[c.id]} onOpen={open} />)}
            </div>
          )}
        </>
      )}

      {!collection && !loading && (
        <div className="card card-pad" style={{ marginTop: 24, textAlign: 'center' }}>
          <p className="row" style={{ justifyContent: 'center', gap: 8, marginBottom: 6 }}><Logo size={22} /><b>Dexup</b></p>
          <p className="small muted" style={{ marginBottom: 12 }}>Suis ta propre collection Pokémon et partage où tu en es.</p>
          {/* Un vrai lien : le changement d'adresse fait apparaître l'écran de connexion. */}
          <a className="btn btn-dark" href="#/" style={{ textDecoration: 'none' }}>Créer mon classeur</a>
        </div>
      )}
      {zoom && <Zoom card={zoom} onClose={() => setZoom(null)} />}
    </Page>
  );
}
