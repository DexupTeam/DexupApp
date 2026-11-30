import React from 'react';
import Logo from './Logo';

/** App installée depuis l'ancienne adresse : où la retrouver, et comment la réinstaller. */
export default function Moved({ to }) {
  return (
    <div className="auth">
      <div className="auth-hero">
        <Logo size={64} />
        <h1>Dexup a<br /><mark>déménagé</mark></h1>
      </div>
      <div className="auth-card">
        <p>La nouvelle adresse est <b>app.dexup.fr</b>. Ta collection est liée à ton compte : reconnecte-toi pour la retrouver.</p>
        <p className="small muted">Ouvre app.dexup.fr dans ton navigateur, ajoute-la à l'écran d'accueil, puis supprime cette ancienne icône.</p>
        <a className="btn btn-dark btn-block" href={to}>Ouvrir app.dexup.fr</a>
      </div>
    </div>
  );
}
