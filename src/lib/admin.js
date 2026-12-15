// Back office : appels aux fonctions SQL de docs/supabase-admin.sql. Chacune vérifie côté serveur que
// le compte connecté est dans dexup_admins ; masquer le lien dans l'app n'est qu'un confort.
import { useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';

async function rpc(name, args) {
  if (!supabase) throw new Error('Back office indisponible hors connexion à Supabase.');
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    // 42883 / PGRST202 : le script SQL n'a pas encore été exécuté.
    if (error.code === '42501') throw new Error("Ce compte n'est pas administrateur.");
    if (error.code === '42883' || error.code === 'PGRST202') throw new Error('Exécute docs/supabase-admin.sql dans Supabase (SQL Editor).');
    throw new Error(error.message);
  }
  return data;
}

export const adminOverview = () => rpc('admin_overview');
export const adminUsers = ({ q = '', limit = 50, offset = 0, sort = 'created' } = {}) => rpc('admin_users', { q, lim: limit, off: offset, sort });
export const adminUserDetail = (uid) => rpc('admin_user_detail', { uid });
export const adminSetPublic = (uid, pub) => rpc('admin_set_public', { uid, pub });
export const adminDeleteUser = (uid) => rpc('admin_delete_user', { uid });

let adminCache = null; // une seule vérification par session de l'app

/** `true` si le compte connecté est administrateur (faux tant que la réponse n'est pas arrivée). */
export function useIsAdmin() {
  const [admin, setAdmin] = useState(adminCache ?? false);
  useEffect(() => {
    if (adminCache !== null || !supabase) return;
    let alive = true;
    supabase.rpc('is_dexup_admin').then(({ data, error }) => {
      adminCache = !error && data === true;
      if (alive) setAdmin(adminCache);
    });
    return () => { alive = false; };
  }, []);
  return admin;
}

export const resetAdminCache = () => { adminCache = null; };
