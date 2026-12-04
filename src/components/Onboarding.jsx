// Dernière étape de l'inscription : tant que le compte n'a pas de profil, on ne voit que cet écran
// (ni menu ni autre page). La seule autre sortie est la déconnexion.
import React, { useEffect } from 'react';
import { useProfile } from '../store/profile';
import { forgetLocalUser } from '../utils/persist';
import { signOut } from '../utils/supabase';
import { CreateProfile } from '../screens/Profile';
import Logo from './Logo';

// Compte dont on sait qu'il a un profil : l'app s'ouvre sans attendre la réponse du serveur.
const KNOWN_KEY = 'pc_has_profile';
const isKnown = (userId) => { try { return localStorage.getItem(KNOWN_KEY) === userId; } catch (_) { return false; } };
const remember = (userId) => { try { if (userId) localStorage.setItem(KNOWN_KEY, userId); else localStorage.removeItem(KNOWN_KEY); } catch (_) {} };

const leave = async () => { await forgetLocalUser(); await signOut(); window.location.reload(); };

/**
 * Affiche `children` (l'app) seulement si le compte a un profil. Hors ligne, serveur en erreur ou
 * communauté non activée : on laisse passer, on ne peut ni vérifier ni créer le profil.
 */
export default function RequireProfile({ email, children }) {
  const { status, guest, userId } = useProfile();

  useEffect(() => {
    if (status === 'ready') remember(userId);
    else if (status === 'none') remember(null);
  }, [status, userId]);

  if (guest) return children; // sans compte (développement), pas d'inscription à terminer
  if (status === 'loading' && !isKnown(userId)) {
    return <div className="splash" aria-busy="true"><Logo size={96} /><b>Dexup</b></div>;
  }
  if (status !== 'none') return children;

  return (
    <div className="auth" role="dialog" aria-modal="true" aria-label="Créer mon profil">
      <div className="auth-hero">
        <Logo size={64} />
        <h1>Plus qu'une<br />étape : ton <mark>profil</mark></h1>
      </div>
      <div className="auth-card">
        <CreateProfile email={email} />
        <button type="button" className="link auth-link" onClick={leave}>Se déconnecter</button>
      </div>
    </div>
  );
}
