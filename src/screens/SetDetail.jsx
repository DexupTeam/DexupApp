import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { WifiOff } from '../components/icons';
import { useCollection } from '../store/collection';
import { useLang } from '../utils/LanguageContext.jsx';
import { getLocalizedSetName } from '../utils/setNames';
import { formatEuro, loadSetCards, useSets } from '../lib/tcg';
import { useWallet } from '../lib/prices';
import { CARDCORPUS_URL, CHINA_SERIES, isEnglishExtraSet, isJapanSet } from '../lib/extraCards';
import { CardsView, OWNERSHIP_FILTERS, filterByOwnership } from '../components/cards';
import { ShareSetButton } from '../components/profile';
import { Empty, Loading, Page, Progress, Segmented, StarButton, TopBar, ViewToggle, pct, plural, usePersistedState } from '../components/ui';

const NO_PRICES = {};

/** Coût du set (une carte de chaque numéro, au prix tendance Cardmarket) : total, possédé, restant. */
function SetPrice({ cards, owned, wallet }) {
  if (!wallet) return <p className="small muted" style={{ marginTop: 12 }}>Calcul des prix…</p>;
  const sum = (list) => list.reduce((total, c) => total + (wallet.values[c.id] ?? 0), 0);
  const missing = sum(cards.filter((c) => !owned[c.id]));
  const total = sum(cards);
  const unpriced = cards.length - wallet.priced;
  if (!wallet.pending && !wallet.priced) {
    return <p className="small muted" style={{ marginTop: 12 }} role="status">Aucun prix disponible pour le moment, réessaie plus tard.</p>;
  }
  const rows = [['Set complet', total], ['Ce que tu as', total - missing], ['Il te manque', missing]];
  return (
    <div style={{ marginTop: 12, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
      {rows.map(([label, value]) => (
        <div key={label} className="row" style={{ justifyContent: 'space-between' }}>
          <span className="small muted">{label}</span>
          <b style={{ fontFamily: 'var(--mono)', fontSize: 14 }}>{formatEuro(value)}</b>
        </div>
      ))}
      <p className="tiny dim" style={{ marginTop: 8 }} role="status">
        {wallet.pending > 0
          ? `Prix en cours… ${plural(wallet.pending, 'carte')} à charger, le total va encore monter.`
          : unpriced > 0 ? `${plural(unpriced, 'carte')} sans prix, non comptée${unpriced > 1 ? 's' : ''}.` : 'Toutes les cartes ont un prix.'}
        {' '}Prix tendance Cardmarket, une version par carte (variantes reverse non comptées).
      </p>
    </div>
  );
}

export default function SetDetail() {
  const { setId } = useParams();
  const { lang } = useLang();
  const { owned, favSets, toggleFavSet } = useCollection();
  const { sets } = useSets();
  const [state, setState] = useState({ cards: [], loading: true, error: false });
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState('all');
  const [mode, setMode] = usePersistedState('pc_cards_view', 'grid');

  useEffect(() => {
    let alive = true;
    setState({ cards: [], loading: true, error: false });
    loadSetCards(setId)
      .then((cards) => alive && setState({ cards, loading: false, error: false }))
      .catch(() => alive && setState({ cards: [], loading: false, error: true }));
    return () => { alive = false; };
  }, [setId, attempt]);

  const set = sets.find((s) => s.id === setId);
  const { cards, loading, error } = state;
  const ownedCount = useMemo(() => cards.filter((c) => owned[c.id]).length, [cards, owned]);
  const shown = useMemo(() => filterByOwnership(cards, owned, filter), [cards, owned, filter]);
  // Les prix se chargent carte par carte : seulement à la demande, pour l'extension affichée.
  const [priceFor, setPriceFor] = useState(null);
  const showPrices = priceFor === setId && cards.length > 0;
  const toPrice = useMemo(() => (showPrices ? Object.fromEntries(cards.map((c) => [c.id, 1])) : NO_PRICES), [showPrices, cards]);
  const wallet = useWallet(toPrice);
  // Juste après la demande, `wallet` est encore celui d'avant (vide) : on attend le bon.
  const prices = showPrices && wallet?.total === cards.length ? wallet : null;
  const title = set ? getLocalizedSetName(set.name, lang) : cards[0]?.set?.name ?? setId.toUpperCase();

  return (
    <Page>
      <TopBar title={title} back="/sets">
        {set && <ShareSetButton setId={set.id} setName={title} />}
        {set && <StarButton on={!!favSets[set.id]} onClick={() => toggleFavSet(set)} />}
      </TopBar>

      {loading && <Loading label="Chargement des cartes…" />}
      {error && (
        <Empty icon={WifiOff} title="Impossible de charger ce set" text="Vérifie ta connexion internet puis réessaie.">
          <button className="btn btn-dark" onClick={() => setAttempt((n) => n + 1)}>Réessayer</button>
        </Empty>
      )}

      {!loading && !error && (
        <>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <span>
                <b style={{ fontFamily: 'var(--display)', fontSize: 22 }}>{ownedCount}</b>
                <span className="muted"> / {plural(cards.length, 'carte')}</span>
              </span>
              <b style={{ color: 'var(--violet-ink)' }}>{pct(ownedCount, cards.length)} %</b>
            </div>
            <Progress value={ownedCount} total={cards.length} />
            {showPrices
              ? <SetPrice cards={cards} owned={owned} wallet={prices} />
              : cards.length > 0 && <button className="link" style={{ marginTop: 12 }} onClick={() => setPriceFor(setId)}>Voir le prix du set</button>}
            {set && <p className="tiny dim" style={{ marginTop: 10 }}>{set.series} · {(set.code || set.id).toUpperCase()} · sortie le {set.releaseDate}</p>}
            {set && isJapanSet(set.id) && set.source === 'cardmarket' && (
              <p className="tiny dim" style={{ marginTop: 6 }}>
                Édition japonaise toute récente : cartes et prix d'après le catalogue Cardmarket, numéros et images
                d'après <a href="https://www.pokecardex.com" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>PokéCardex</a> quand
                ils sont connus, en attendant CardCorpus (repris automatiquement dès sa publication).
              </p>
            )}
            {set && isJapanSet(set.id) && set.source !== 'cardmarket' && (
              <p className="tiny dim" style={{ marginTop: 6 }}>
                Édition japonaise. Cartes, numéros et images :{' '}
                <a href={CARDCORPUS_URL} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>CardCorpus</a> (CC BY 4.0) ;
                prix Cardmarket de la version japonaise.
              </p>
            )}
            {set && isEnglishExtraSet(set.id) && (
              <p className="tiny dim" style={{ marginTop: 6 }}>
                Extension absente de notre source habituelle. Cartes, numéros et images :{' '}
                <a href={CARDCORPUS_URL} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>CardCorpus</a> (CC BY 4.0) ;
                prix Cardmarket, mis à jour chaque semaine.
              </p>
            )}
            {set?.series === CHINA_SERIES && (
              <p className="tiny dim" style={{ marginTop: 6 }}>
                Cartes et prix d'après le catalogue Cardmarket, les variantes d'une même carte listées séparément. Images et numéros :{' '}
                <a href={CARDCORPUS_URL} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>CardCorpus</a> (CC BY 4.0).
                Une carte sans image ? Ajoute ta photo depuis sa fiche.
              </p>
            )}
          </div>

          <div className="row" style={{ marginBottom: 16 }}>
            <div className="grow"><Segmented options={OWNERSHIP_FILTERS} value={filter} onChange={setFilter} /></div>
            <ViewToggle mode={mode} onChange={setMode} />
          </div>

          {shown.length === 0 ? (
            <Empty
              title={filter === 'owned' ? 'Aucune carte possédée' : 'Set complet !'}
              text={filter === 'owned' ? 'Touche le + sur une carte pour l\'ajouter à ta collection.' : 'Il ne te manque plus aucune carte de cette extension.'}
            />
          ) : (
            <CardsView cards={shown} mode={mode} caption="number" values={prices?.values} />
          )}
        </>
      )}
    </Page>
  );
}
