import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Ellipsis, Layers, Pencil, Plus, Star, Trash2, Trophy } from '../components/icons';
import { useCollection } from '../store/collection';
import { PRODUCTS } from '../data/products';
import { isGraded, loadCardsByIds } from '../lib/tcg';
import { fold, useCardMatcher } from '../lib/cardSearch';
import { useLang } from '../utils/LanguageContext.jsx';
import { getLocalizedSetName } from '../utils/setNames';
import { CardsView } from '../components/cards';
import { PokeBall } from '../components/PokeBall';
import { ListEditorSheet } from '../components/sheets';
import { Confirm, Empty, Loading, Page, Pills, Progress, SearchField, Segmented, Sheet, StarButton, Tappable, TopBar, plural, usePersistedState } from '../components/ui';
import { ProductRow, ProductSheet } from './Products';

function ListsTab() {
  const navigate = useNavigate();
  const { owned, lists, deleteList } = useCollection();
  const [editor, setEditor] = useState(null); // null | 'new' | list
  const [menu, setMenu] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const total = Object.keys(owned).length;
  const graded = useMemo(() => Object.values(owned).filter(isGraded).length, [owned]);
  const sorted = Object.values(lists).sort((a, b) => b.createdAt - a.createdAt);

  return (
    <>
      <div className="tiles" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <button className="tile tile-white" onClick={() => navigate('/binder/collection')}>
          <Layers size={24} />
          <div><b>Ma collection</b><span>{plural(total, 'carte')}</span></div>
        </button>
        <button className="tile tile-white" onClick={() => navigate('/binder/graded')}>
          <Trophy size={24} />
          <div><b>Cartes gradées</b><span>{plural(graded, 'carte')}</span></div>
        </button>
      </div>

      <section className="section">
        <div className="section-head" style={{ alignItems: 'center' }}>
          <h2 className="h2">Mes listes</h2>
          <button className="btn btn-dark btn-sm" onClick={() => setEditor('new')}><Plus size={17} /> Nouvelle liste</button>
        </div>

        {sorted.length === 0 ? (
          <Empty title="Aucune liste pour l'instant" text="Wishlist, échanges, master set… crée une liste pour organiser tes cartes.">
            <PokeBall id="poke" size={44} />
          </Empty>
        ) : (
          <div className="stack">
            {sorted.map((list) => {
              const ids = Object.keys(list.cards || {});
              const have = ids.filter((id) => owned[id]).length;
              return (
                <Tappable key={list.id} onClick={() => navigate(`/binder/list/${list.id}`)}>
                  <PokeBall id={list.icon} size={42} />
                  <div className="grow">
                    <b className="clamp1">{list.name}</b>
                    <p className="small muted">{plural(ids.length, 'carte')}{ids.length > 0 ? ` · ${have} possédée${have > 1 ? 's' : ''}` : ''}</p>
                    {ids.length > 0 && <div style={{ marginTop: 6 }}><Progress value={have} total={ids.length} /></div>}
                  </div>
                  <button
                    className="icon-btn plain" aria-label={`Options de la liste ${list.name}`}
                    onClick={(e) => { e.stopPropagation(); setMenu(list); }}
                  >
                    <Ellipsis size={20} />
                  </button>
                  <ChevronRight size={18} color="var(--ink-3)" />
                </Tappable>
              );
            })}
          </div>
        )}
      </section>

      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          <button className="menu-item" onClick={() => { setEditor(menu); setMenu(null); }}><Pencil size={19} /> Renommer / changer l'icône</button>
          <button className="menu-item danger" onClick={() => { setToDelete(menu); setMenu(null); }}><Trash2 size={19} /> Supprimer la liste</button>
        </Sheet>
      )}
      {editor && <ListEditorSheet list={editor === 'new' ? null : editor} onClose={() => setEditor(null)} />}
      {toDelete && (
        <Confirm
          title="Supprimer la liste ?"
          message={`« ${toDelete.name} » sera supprimée. Tes cartes restent dans ta collection.`}
          confirmLabel="Supprimer"
          onConfirm={() => deleteList(toDelete.id)}
          onClose={() => setToDelete(null)}
        />
      )}
    </>
  );
}

function FavoritesTab() {
  const navigate = useNavigate();
  const { favCards, favSets, favProducts, toggleFavSet } = useCollection();
  const [kind, setKind] = usePersistedState('pc_fav_kind', 'cards');
  const [product, setProduct] = useState(null);

  const cards = Object.values(favCards);
  const sets = Object.values(favSets);
  const products = Object.values(favProducts).map((p) => PRODUCTS.find((x) => x.id === p.id) ?? p);

  if (cards.length + sets.length + products.length === 0) {
    return <Empty icon={Star} title="Aucun favori" text="Touche l'étoile sur une carte, une extension ou un produit pour le retrouver ici." />;
  }

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <Pills
          value={kind} onChange={setKind}
          options={[
            { value: 'cards', label: 'Cartes', count: cards.length },
            { value: 'sets', label: 'Extensions', count: sets.length },
            { value: 'products', label: 'Produits', count: products.length },
          ]}
        />
      </div>

      {kind === 'cards' && (cards.length
        ? <CardsView cards={cards} caption="name" dimMissing={false} />
        : <Empty title="Aucune carte favorite" text="Ouvre une carte et touche l'étoile." />)}

      {kind === 'sets' && (sets.length ? (
        <div className="stack">
          {sets.map((s) => (
            <Tappable key={s.id} onClick={() => navigate(`/sets/${s.id}`)}>
              <div className="thumb-box"><img src={s.images?.logo} alt="" loading="lazy" /></div>
              <div className="grow">
                <b className="clamp1">{s.name}</b>
                <p className="small muted clamp1">{s.series} · {s.total} cartes</p>
              </div>
              <StarButton on onClick={() => toggleFavSet(s)} />
            </Tappable>
          ))}
        </div>
      ) : <Empty title="Aucune extension favorite" text="Touche l'étoile d'une extension pour l'épingler ici." />)}

      {kind === 'products' && (products.length ? (
        <div className="stack">
          {products.map((p) => <ProductRow key={p.id} product={p} onOpen={setProduct} />)}
        </div>
      ) : <Empty title="Aucun produit favori" text="Retrouve les produits depuis l'accueil et touche leur étoile." />)}

      {product && <ProductSheet product={product} onClose={() => setProduct(null)} />}
    </>
  );
}

/**
 * Recherche dans tout le classeur : cartes possédées, cartes des listes et favoris (nom français ou
 * anglais, numéro, extension, nom de liste), plus les listes, extensions et produits dont le nom correspond.
 */
function BinderSearch({ query }) {
  const navigate = useNavigate();
  const { owned, customCards, lists, favCards, favSets, favProducts, toggleFavSet } = useCollection();
  const { lang } = useLang();
  const matches = useCardMatcher(query);
  const [product, setProduct] = useState(null);

  // Les cartes possédées ne sont qu'une liste d'identifiants : leurs données se chargent à la première recherche.
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    let alive = true;
    loadCardsByIds(Object.keys(owned)).then(({ map }) => alive && setLoaded(map));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chaque carte une fois, avec les listes où elle se trouve (pour chercher aussi par nom de liste).
  const pool = useMemo(() => {
    const all = {};
    const inLists = {};
    for (const list of Object.values(lists)) {
      for (const card of Object.values(list.cards || {})) {
        all[card.id] ||= card;
        (inLists[card.id] ||= []).push(list.name);
      }
    }
    for (const card of Object.values(favCards)) all[card.id] ||= card;
    for (const [id, card] of Object.entries(loaded || {})) all[id] = card;
    for (const [id, card] of Object.entries(customCards)) if (owned[id]) all[id] = card;
    return Object.values(all).map((card) => ({ card, inLists: inLists[card.id] || [] }));
  }, [lists, favCards, loaded, customCards, owned]);

  const q = fold(query);
  const setTexts = (set) => [set?.name, getLocalizedSetName(set?.name, lang), set?.label, set?.code].filter(Boolean);
  const cards = pool
    .filter(({ card, inLists }) => matches(card, [...setTexts(card.set), ...inLists]))
    .map(({ card }) => card)
    .sort((a, b) => !owned[a.id] - !owned[b.id] || a.name.localeCompare(b.name));
  const foundLists = Object.values(lists).filter((l) => fold(l.name).includes(q));
  const foundSets = Object.values(favSets).filter((s) => setTexts(s).some((t) => fold(t).includes(q)));
  const foundProducts = Object.values(favProducts)
    .map((p) => PRODUCTS.find((x) => x.id === p.id) ?? p)
    .filter((p) => [p.name, p.nameFr, p.setName].some((t) => fold(t).includes(q)));
  const searchingOwned = !loaded && Object.keys(owned).length > 0;

  if (!cards.length && !foundLists.length && !foundSets.length && !foundProducts.length) {
    return searchingOwned ? <Loading /> : <Empty title="Rien trouvé dans ton classeur" text="Essaie un autre nom, un numéro ou une extension." />;
  }

  return (
    <>
      {foundLists.length > 0 && (
        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head"><h2 className="h2">Listes</h2></div>
          <div className="stack">
            {foundLists.map((list) => (
              <Tappable key={list.id} onClick={() => navigate(`/binder/list/${list.id}`)}>
                <PokeBall id={list.icon} size={36} />
                <div className="grow"><b className="clamp1">{list.name}</b><p className="small muted">{plural(Object.keys(list.cards || {}).length, 'carte')}</p></div>
                <ChevronRight size={18} color="var(--ink-3)" />
              </Tappable>
            ))}
          </div>
        </section>
      )}
      {cards.length > 0 && (
        <section className="section" style={foundLists.length ? undefined : { marginTop: 0 }}>
          <div className="section-head"><h2 className="h2">Cartes</h2><span className="small muted">{plural(cards.length, 'carte')}{searchingOwned ? ' · recherche dans ta collection…' : ''}</span></div>
          <CardsView cards={cards} caption="name" />
        </section>
      )}
      {foundSets.length > 0 && (
        <section className="section">
          <div className="section-head"><h2 className="h2">Extensions favorites</h2></div>
          <div className="stack">
            {foundSets.map((s) => (
              <Tappable key={s.id} onClick={() => navigate(`/sets/${s.id}`)}>
                <div className="thumb-box"><img src={s.images?.logo} alt="" loading="lazy" /></div>
                <div className="grow"><b className="clamp1">{getLocalizedSetName(s.name, lang)}</b><p className="small muted clamp1">{s.series} · {s.total} cartes</p></div>
                <StarButton on onClick={() => toggleFavSet(s)} />
              </Tappable>
            ))}
          </div>
        </section>
      )}
      {foundProducts.length > 0 && (
        <section className="section">
          <div className="section-head"><h2 className="h2">Produits favoris</h2></div>
          <div className="stack">{foundProducts.map((p) => <ProductRow key={p.id} product={p} onOpen={setProduct} />)}</div>
        </section>
      )}
      {product && <ProductSheet product={product} onClose={() => setProduct(null)} />}
    </>
  );
}

export default function Binder() {
  // Toujours ouvert sur les listes (l'onglet n'est pas mémorisé d'une visite à l'autre).
  const [tab, setTab] = useState('lists');
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  return (
    <Page>
      <TopBar title="Classeur" />
      <div style={{ marginBottom: 12 }}>
        <SearchField value={query} onChange={setQuery} placeholder="Chercher une carte, une liste, une extension…" />
      </div>
      {searching ? (
        <div className="view-swap"><BinderSearch query={query} /></div>
      ) : (
        <>
          <div style={{ marginBottom: 18 }}>
            <Segmented
              value={tab} onChange={setTab}
              options={[{ value: 'lists', label: 'Listes' }, { value: 'favs', label: 'Favoris' }]}
            />
          </div>
          <div key={tab} className="view-swap">{tab === 'lists' ? <ListsTab /> : <FavoritesTab />}</div>
        </>
      )}
    </Page>
  );
}
