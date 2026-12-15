import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, WifiOff } from '../components/icons';
import { adminDeleteUser, adminOverview, adminSetPublic, adminUserDetail, adminUsers, useIsAdmin } from '../lib/admin';
import { Confirm, Empty, Loading, Page, SearchField, Segmented, Sheet, Tappable, TopBar, plural } from '../components/ui';

const PAGE = 50;
const SORTS = [
  { value: 'created', label: 'Récents' },
  { value: 'activity', label: 'Actifs' },
  { value: 'cards', label: 'Cartes' },
];

const nf = (n) => Number(n || 0).toLocaleString('fr-FR');
const day = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const dayTime = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const fromMs = (ms) => (ms ? new Date(Number(ms)).toISOString() : null);
const kb = (bytes) => (bytes < 1024 ? `${bytes} o` : `${(bytes / 1024).toFixed(1).replace('.', ',')} Ko`);

/** Il y a 3 min / 2 h / 5 j — pour voir d'un coup d'œil qui est actif. */
function ago(iso) {
  if (!iso) return 'jamais';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return "à l'instant";
  if (s < 5400) return `il y a ${Math.round(s / 60)} min`;
  if (s < 129600) return `il y a ${Math.round(s / 3600)} h`;
  if (s < 86400 * 60) return `il y a ${Math.round(s / 86400)} j`;
  return day(iso);
}

function Stat({ label, value, hint }) {
  return (
    <div className="card card-pad">
      <p className="tiny dim">{label}</p>
      <p className="h2" style={{ fontSize: 26, margin: '4px 0 0' }}>{value}</p>
      {hint && <p className="tiny dim">{hint}</p>}
    </div>
  );
}

function Signups({ days }) {
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <div className="card card-pad">
      <p className="tiny dim" style={{ marginBottom: 10 }}>Inscriptions, 30 derniers jours</p>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 90 }}>
        {days.map((d) => (
          <div
            key={d.day} title={`${day(d.day)} : ${plural(d.n, 'inscription')}`}
            style={{ flex: 1, height: `${Math.max(3, (d.n / max) * 100)}%`, background: d.n ? 'var(--ink)' : 'var(--surface-2)', borderRadius: 2 }}
          />
        ))}
      </div>
      <div className="row tiny dim" style={{ justifyContent: 'space-between', marginTop: 6 }}>
        <span>{day(days[0]?.day)}</span><span>{day(days[days.length - 1]?.day)}</span>
      </div>
    </div>
  );
}

function Overview({ data }) {
  const o = data;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="tiles" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
        <Stat label="Comptes" value={nf(o.users)} hint={`${nf(o.confirmed)} confirmés`} />
        <Stat label="Nouveaux (7 j)" value={nf(o.new_7d)} hint={`${nf(o.new_30d)} sur 30 j`} />
        <Stat label="Actifs (7 j)" value={nf(o.active_7d)} hint={`${nf(o.active_30d)} sur 30 j`} />
        <Stat label="Profils" value={nf(o.profiles)} hint={`${nf(o.public)} publics`} />
        <Stat label="Cartes possédées" value={nf(o.cards)} hint={o.users ? `≈ ${nf(Math.round(o.cards / o.users))} par compte` : null} />
        <Stat label="Abonnements" value={nf(o.follows)} />
      </div>
      <Signups days={o.signups || []} />
      <p className="tiny dim">« Actif » : a modifié sa collection (synchronisée) sur la période.</p>
    </div>
  );
}

function UserDetail({ id, onClose, onChanged }) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = useCallback(() => {
    adminUserDetail(id)
      .then((data) => setState({ loading: false, data, error: null }))
      .catch((e) => setState({ loading: false, data: null, error: e.message }));
  }, [id]);
  useEffect(load, [load]);

  const act = async (fn, closeAfter) => {
    setBusy(true);
    try {
      await fn();
      onChanged();
      if (closeAfter) onClose(); else load();
    } catch (e) {
      setState((s) => ({ ...s, error: e.message }));
    }
    setBusy(false);
  };

  const { loading, data, error } = state;
  const p = data?.profile;
  const a = data?.account;
  return (
    <Sheet title={p ? `@${p.username}` : a?.email || 'Compte'} onClose={onClose} tall>
      {loading && <Loading />}
      {error && <p className="small" style={{ color: 'var(--danger)', marginBottom: 12 }}>{error}</p>}
      {data && a && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="card card-pad stack" style={{ gap: 6 }}>
            <p className="small"><b>{a.email || '—'}</b></p>
            <p className="tiny dim">Inscrit le {day(a.created_at)} · {a.confirmed ? 'email confirmé' : 'email non confirmé'}</p>
            <p className="tiny dim">Dernière connexion : {dayTime(a.last_sign_in_at)}</p>
            <p className="tiny dim" style={{ wordBreak: 'break-all' }}>Identifiant : {a.id}</p>
          </div>

          <div className="card card-pad stack" style={{ gap: 6 }}>
            <p className="tiny dim">Profil</p>
            {p ? (
              <>
                <p className="small"><b>{p.display_name || p.username}</b> · @{p.username} · {p.is_public ? 'public' : 'masqué'}</p>
                {p.bio && <p className="small muted">{p.bio}</p>}
                <p className="tiny dim">
                  {nf(data.followers)} abonnés · {nf(data.following)} abonnements · valeur publiée : {p.stats?.value != null ? `${nf(Math.round(p.stats.value))} €` : '—'}
                </p>
              </>
            ) : <p className="small muted">Pas de profil (n'a pas terminé l'inscription).</p>}
          </div>

          <div className="card card-pad stack" style={{ gap: 6 }}>
            <p className="tiny dim">Contenu synchronisé · {plural(data.cards, 'carte')} possédée{data.cards > 1 ? 's' : ''}</p>
            {data.data.length === 0 && <p className="small muted">Rien de synchronisé.</p>}
            {data.data.map((d) => (
              <div key={d.key} className="row small" style={{ justifyContent: 'space-between' }}>
                <span>{d.key}</span>
                <span className="dim">{kb(d.bytes)} · {ago(fromMs(d.updated_at))}</span>
              </div>
            ))}
          </div>

          <div className="stack" style={{ gap: 8 }}>
            {p && (
              <>
                <a className="btn btn-ghost btn-block" href={`#/community/${p.username}`}>Voir le profil public</a>
                <button className="btn btn-soft btn-block" disabled={busy} onClick={() => act(() => adminSetPublic(id, !p.is_public))}>
                  {p.is_public ? 'Masquer le profil' : 'Rendre le profil public'}
                </button>
              </>
            )}
            <button className="btn btn-danger btn-block" disabled={busy} onClick={() => setConfirm(true)}>Supprimer le compte</button>
          </div>
        </div>
      )}
      {confirm && (
        <Confirm
          title="Supprimer ce compte ?"
          message={`${a?.email || 'Ce compte'} et toutes ses données (collection, profil, abonnements) seront supprimés définitivement.`}
          confirmLabel="Supprimer"
          onConfirm={() => act(() => adminDeleteUser(id), true)}
          onClose={() => setConfirm(false)}
        />
      )}
    </Sheet>
  );
}

function Users({ onOpen, refreshKey }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('created');
  const [limit, setLimit] = useState(PAGE);
  const [state, setState] = useState({ loading: true, rows: [], total: 0, error: null });

  useEffect(() => { setLimit(PAGE); }, [query, sort]);
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      adminUsers({ q: query.trim(), limit, sort })
        .then((r) => alive && setState({ loading: false, rows: r.rows, total: r.total, error: null }))
        .catch((e) => alive && setState({ loading: false, rows: [], total: 0, error: e.message }));
    }, query ? 300 : 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [query, sort, limit, refreshKey]);

  const { loading, rows, total, error } = state;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <SearchField value={query} onChange={setQuery} placeholder="Email, pseudo ou nom" />
      <Segmented options={SORTS} value={sort} onChange={setSort} />
      {error && <p className="small" style={{ color: 'var(--danger)' }}>{error}</p>}
      {loading && !rows.length && !error && <Loading />}
      {!loading && !error && !rows.length && <Empty title="Aucun compte" text="Aucun résultat pour cette recherche." />}
      {rows.map((u) => (
        <Tappable key={u.id} onClick={() => onOpen(u.id)}>
          <div className="grow" style={{ minWidth: 0 }}>
            <p className="small clamp1"><b>{u.username ? `@${u.username}` : u.email}</b>{u.username && u.is_public === false ? ' · masqué' : ''}</p>
            <p className="tiny dim clamp1">{u.username ? `${u.email} · ` : 'sans profil · '}inscrit {day(u.created_at)}</p>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <p className="small"><b>{nf(u.cards)}</b> <span className="dim">cartes</span></p>
            <p className="tiny dim">{ago(fromMs(u.data_at) || u.last_sign_in_at)}</p>
          </div>
        </Tappable>
      ))}
      {rows.length > 0 && <p className="tiny dim" style={{ textAlign: 'center' }}>{rows.length} sur {nf(total)}</p>}
      {rows.length < total && (
        <button className="btn btn-ghost btn-block" onClick={() => setLimit((l) => l + PAGE)}>Afficher plus</button>
      )}
    </div>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const admin = useIsAdmin();
  const [tab, setTab] = useState('stats');
  const [overview, setOverview] = useState({ loading: true, data: null, error: null });
  const [open, setOpen] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!admin) return;
    adminOverview()
      .then((data) => setOverview({ loading: false, data, error: null }))
      .catch((e) => setOverview({ loading: false, data: null, error: e.message }));
  }, [admin, refreshKey]);

  if (!admin) {
    return (
      <Page>
        <TopBar title="Back office" back="/profile" />
        <Empty icon={Lock} title="Accès réservé" text="Cette page est réservée à l'équipe Dexup." />
      </Page>
    );
  }
  return (
    <Page>
      <TopBar title="Back office" back="/profile" />
      <div className="stack" style={{ gap: 14 }}>
        <Segmented options={[{ value: 'stats', label: 'Statistiques' }, { value: 'users', label: 'Comptes' }]} value={tab} onChange={setTab} />
        {tab === 'stats' && (
          overview.error
            ? <Empty icon={WifiOff} title="Chargement impossible" text={overview.error}><button className="btn btn-ghost" onClick={() => setRefreshKey((k) => k + 1)}>Réessayer</button></Empty>
            : overview.data ? <Overview data={overview.data} /> : <Loading />
        )}
        {tab === 'users' && <Users onOpen={setOpen} refreshKey={refreshKey} />}
      </div>
      {open && <UserDetail id={open} onClose={() => setOpen(null)} onChanged={() => setRefreshKey((k) => k + 1)} />}
    </Page>
  );
}
