import { useEffect, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  adminSiteUrl,
  allowAdminArea,
  allowPublicArea,
  isAdminLikeRole,
  isAllowedOnAdminHost,
} from '../config/siteMode';

/**
 * Encadre les routes d'administration. Sur le site public, elles ne sont pas affichées :
 * le navigateur est renvoyé vers le même chemin sur le domaine d'administration.
 */
export function AdminAreaOnly() {
  const location = useLocation();
  const target = adminSiteUrl(`${location.pathname}${location.search}`);

  useEffect(() => {
    if (!allowAdminArea) window.location.replace(target);
  }, [target]);

  return allowAdminArea ? <Outlet /> : null;
}

/**
 * Sur le domaine d'administration : seules les routes d'administration et la connexion
 * sont servies, et un compte sans rôle d'administration voit un refus d'accès.
 */
export function AdminHostGate({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { user, isLoading, logout } = useAuth();

  if (allowPublicArea) return <>{children}</>;
  if (isLoading) return null;

  if (user && !isAdminLikeRole(user.adminRole)) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#f4f4f0] px-4">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#03033b]" />
          <h1 className="mt-4 text-2xl font-semibold text-gray-900">Accès réservé</h1>
          <p className="mt-2 text-sm text-gray-600">
            Cet espace est réservé à l’équipe d’administration Fééti. Votre compte n’y a pas accès.
          </p>
          <button
            type="button"
            onClick={() => { void logout(); }}
            className="mt-6 rounded-full bg-[#03033b] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#16bda0] hover:text-[#03033b]"
          >
            Se déconnecter
          </button>
        </div>
      </main>
    );
  }

  if (!isAllowedOnAdminHost(location.pathname)) return <Navigate to="/admin" replace />;

  // Sur le domaine d'administration, la barre de navigation publique est masquée :
  // cette barre porte l'identité du compte connecté et la déconnexion.
  return (
    <>
      {user && <AdminSessionBar name={user.name} role={user.adminRole} onLogout={logout} />}
      {children}
    </>
  );
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super administrateur',
  admin: 'Administrateur',
  moderator: 'Modérateur',
  support: 'Support',
};

function AdminSessionBar({ name, role, onLogout }: { name: string; role?: string; onLogout: () => Promise<void> }) {
  const navigate = useNavigate();
  return (
    <div className="sticky top-0 z-50 flex items-center justify-between gap-4 bg-[#03033b] px-4 py-2 text-sm text-white sm:px-6">
      <span className="truncate">
        <span className="font-semibold">{name}</span>
        {role && <span className="ml-2 text-white/60">· {ROLE_LABELS[role] ?? role}</span>}
      </span>
      <button
        type="button"
        onClick={async () => {
          await onLogout();
          navigate('/login', { replace: true });
        }}
        className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/30 px-4 py-1.5 font-medium hover:border-[#16bda0] hover:text-[#16bda0]"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Se déconnecter
      </button>
    </div>
  );
}
