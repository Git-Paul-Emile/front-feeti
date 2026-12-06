/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

interface ImportMetaEnv {
  readonly VITE_FEETIBLOG_URL?: string;
  /** Domaine du back-office, ex. admin.feetistore.com (vide = détection de « admin. »). */
  readonly VITE_ADMIN_HOSTNAME?: string;
  /** Adresse publique canonique (SEO), ex. https://www.feetistore.com */
  readonly VITE_SITE_URL?: string;
}
