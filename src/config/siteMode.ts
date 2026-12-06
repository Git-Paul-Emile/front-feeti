/**
 * Séparation espace public / espace d'administration (FEETI-SPEC-DNS-001, R2/R3, EX-02/EX-04).
 *
 * - www.feetistore.com   → site public : les écrans d'administration n'y sont pas servis.
 * - admin.feetistore.com → back-office : seules les routes d'administration et la connexion.
 *
 * Il s'agit d'une séparation d'interface. La sécurité réelle reste côté serveur :
 * chaque route /api/admin vérifie le jeton et le rôle (requireRole).
 * En développement local, les deux espaces restent accessibles sur localhost.
 */
const configuredAdminHostname = import.meta.env.VITE_ADMIN_HOSTNAME?.trim().toLowerCase();
const currentHostname = typeof window === 'undefined' ? '' : window.location.hostname.toLowerCase();

const isAdminHost = configuredAdminHostname
  ? currentHostname === configuredAdminHostname
  : currentHostname.startsWith('admin.');

/** Les écrans d'administration peuvent être affichés sur ce domaine. */
export const allowAdminArea = isAdminHost || import.meta.env.DEV;
/** Les pages publiques peuvent être affichées sur ce domaine. */
export const allowPublicArea = !isAdminHost || import.meta.env.DEV;

const ADMIN_PATH_PREFIXES = ['/admin', '/back-office'];
/** Chemins publics restant accessibles sur le domaine d'administration (authentification). */
const ADMIN_HOST_PUBLIC_PATHS = ['/login', '/login/google-complete'];

export function isAdminPath(pathname: string): boolean {
  return ADMIN_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function isAllowedOnAdminHost(pathname: string): boolean {
  return isAdminPath(pathname) || ADMIN_HOST_PUBLIC_PATHS.includes(pathname);
}

const ADMIN_ROLES = ['super_admin', 'admin', 'moderator', 'support'];

export function isAdminLikeRole(adminRole: string | undefined): boolean {
  return Boolean(adminRole && ADMIN_ROLES.includes(adminRole));
}

/** URL absolue d'un chemin sur le domaine d'administration. */
export function adminSiteUrl(path: string): string {
  const hostname =
    configuredAdminHostname ?? `admin.${currentHostname.replace(/^www\./, '')}`;
  return `https://${hostname}${path}`;
}
