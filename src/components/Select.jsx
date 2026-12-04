// Liste de choix à la façon de Dexup, à la place du menu natif : un champ qui ouvre une feuille,
// avec logos d'extension, groupes par série, compteurs et recherche quand la liste est longue.
import React, { useState } from 'react';
import { Check, ChevronDown } from './icons';
import { SearchField, Sheet } from './ui';

const SEARCH_FROM = 13;
const plain = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function Mark({ option }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="opt-mark" aria-hidden="true">
      {option.logo && !broken
        ? <img src={option.logo} alt="" loading="lazy" onError={() => setBroken(true)} />
        : option.code}
    </span>
  );
}

/**
 * `options` : [{ value, label, count?, logo?, code?, group? }] — `group` (série) fait un intertitre,
 * `logo` / `code` une vignette. `label` : titre de la feuille.
 */
export default function Select({ value, options, onChange, label, className = '' }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find((o) => o.value === value) ?? options[0];
  const marked = options.some((o) => o.logo || o.code);
  const searchable = options.length >= SEARCH_FROM;
  const q = plain(query.trim());
  const shown = q ? options.filter((o) => plain(`${o.label} ${o.group ?? ''} ${o.code ?? ''}`).includes(q)) : options;

  const close = () => { setOpen(false); setQuery(''); };
  const pick = (next) => { close(); onChange(next); };

  return (
    <>
      <button
        type="button" className={`input select ${className}`} onClick={() => setOpen(true)}
        aria-haspopup="dialog" aria-label={`${label} : ${current?.label ?? ''}`}
      >
        <span className="clamp1 grow">{current?.label}</span>
        {current?.count != null && <span className="opt-count">{current.count}</span>}
        <ChevronDown size={18} />
      </button>
      {open && (
        <Sheet title={label} onClose={close} tall={searchable} level={2}>
          {searchable && (
            <div style={{ marginBottom: 12 }}>
              <SearchField value={query} onChange={setQuery} placeholder="Rechercher" />
            </div>
          )}
          <div className="opt-list">
            {shown.map((o, i) => (
              <React.Fragment key={o.value}>
                {o.group && o.group !== shown[i - 1]?.group && <p className="label opt-group">{o.group}</p>}
                <button type="button" className={`opt${o.value === value ? ' is-on' : ''}`} aria-pressed={o.value === value} onClick={() => pick(o.value)}>
                  {marked && <Mark option={o} />}
                  <span className="grow clamp2">{o.label}</span>
                  {o.count != null && <span className="opt-count">{o.count}</span>}
                  <span className="opt-check">{o.value === value && <Check size={18} />}</span>
                </button>
              </React.Fragment>
            ))}
            {!shown.length && <p className="muted small">Aucun résultat.</p>}
          </div>
        </Sheet>
      )}
    </>
  );
}
