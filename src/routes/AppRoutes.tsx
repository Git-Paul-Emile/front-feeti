import { lazy, Suspense, useState, useCallback, useMemo, useEffect } from 'react';
import {
  Routes, Route, Navigate, Outlet,
  useNavigate, useParams, useLocation, useSearchParams,
} from 'react-router-dom';
import { toast } from 'sonner';

import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { useCountry } from '../context/CountryContext';
import { ProtectedRoute } from '../components/ProtectedRoute';
import EventsBackendAPI from '../services/api/EventsBackendAPI';
import type { BackendEvent } from '../services/api/EventsBackendAPI';
import AccessAPI from '../services/api/AccessAPI';
import FeetiPlayEventsAPI from '../services/api/FeetiPlayEventsAPI';
import type { FeetiPlayEvent } from '../services/api/FeetiPlayEventsAPI';
import type { Ticket } from '../context/AppContext';
import type { RegisterData } from '../services/api/AuthAPI';
import { isEventPromotionActive } from '../components/PromotionBadge';

// Adapter: BackendEvent → format attendu par les composants
function adaptEvent(e: BackendEvent) {
  return {
    id: e.id,
    title: e.title,
    description: e.description,
    date: e.date,
    time: e.time,
    location: e.location,
    image: e.image,
    price: e.price,
    currency: e.currency || 'FCFA',
    category: e.category,
    attendees: e.attendees,
    maxAttendees: e.maxAttendees,
    duration: e.duration || '',
    salesBlocked: e.salesBlocked ?? false,
    eventType: e.eventType,
    isLive: e.isLive,
    vipPrice: e.vipPrice,
    countryCode: e.countryCode,
    isFavorite: e.isFavorite ?? false,
    createdAt: e.createdAt,
    organizer: e.organizer?.name || 'Organisateur',
    organizerName: e.organizer?.name || 'Organisateur',
    tags: [] as string[],
    streamUrl: e.streamUrl,
    videoUrl: e.videoUrl,
    promotionType: e.promotionType ?? null,
    promotionStatus: e.promotionStatus ?? null,
    promotionStartDate: e.promotionStartDate ?? null,
    promotionEndDate: e.promotionEndDate ?? null,
    source: 'feeti2' as const,
    isReplay: false,
    externalUrl: undefined as string | undefined,
  };
}

const FEETIPLAY_URL = ((import.meta as any).env?.VITE_FEETIPLAY_URL ?? '').trim();
const FEETIPLAY_EVENT_PREFIX = 'feetiplay_';
// Préfixe utilisé côté backend (feetiPlaySync.service.ts) pour l'ID du miroir
// créé sur FeetiPlay des événements STREAMING_LIVE/MIXTE créés sur feeti2.
const FEETIPLAY_LIVE_MIRROR_PREFIX = 'feeti2_live_';

type AppEvent = ReturnType<typeof adaptEvent>;

function toFeetiPlayRouteId(id: string) {
  return `${FEETIPLAY_EVENT_PREFIX}${id}`;
}

function isFeetiPlayRouteId(id: string) {
  return id.startsWith(FEETIPLAY_EVENT_PREFIX);
}

function fromFeetiPlayRouteId(id: string) {
  return id.replace(FEETIPLAY_EVENT_PREFIX, '');
}

function adaptFeetiPlayEvent(e: FeetiPlayEvent): AppEvent {
  const viewers = e.viewerCount ?? 0;
  return {
    id: toFeetiPlayRouteId(e.id),
    title: e.title,
    description: e.description,
    date: e.date,
    time: e.time,
    location: e.location || `En streaming sur ${e.channelName}`,
    image: e.image || '',
    price: e.isFree ? 0 : (e.price ?? 0),
    currency: e.currency || 'FCFA',
    category: e.category,
    attendees: viewers,
    maxAttendees: Math.max(viewers + 1, 1000),
    duration: e.duration || '',
    salesBlocked: false,
    eventType: e.eventType ?? 'STREAMING_LIVE',
    isLive: e.isLive,
    vipPrice: undefined,
    countryCode: undefined,
    isFeatured: e.isFeatured ?? false,
    isFavorite: false,
    createdAt: e.createdAt,
    organizer: e.channelName || 'FeetiPlay',
    organizerName: e.channelName || 'FeetiPlay',
    tags: e.tags ?? [],
    streamUrl: e.streamUrl,
    videoUrl: e.isReplay ? (e.streamUrl ?? '') : undefined,
    promotionType: null,
    promotionStatus: null,
    promotionStartDate: null,
    promotionEndDate: null,
    source: 'feetiplay' as const,
    isReplay: e.isReplay ?? false,
    externalUrl: FEETIPLAY_URL ? `${FEETIPLAY_URL}/event/${e.id}` : undefined,
  };
}

// Même priorité que le tri backend (event.repository.ts) : OR=4, ARGENT=3,
// BRONZE=2, LITE=1, aucun=0. Sans ce rang, le tri par date écrase l'ordre de
// mise en avant calculé côté serveur — les événements promus se retrouvent
// noyés dans le flux une fois fusionnés avec les événements FeetiPlay
// (particulièrement visible en mode "Tous les pays", où le pool fusionné est
// bien plus grand).
const PROMO_RANK: Record<string, number> = { OR: 4, ARGENT: 3, BRONZE: 2, LITE: 1 };

function promoRank(event: AppEvent): number {
  return isEventPromotionActive(event) ? (PROMO_RANK[event.promotionType ?? ''] ?? 0) : 0;
}

function mergeEvents(primary: AppEvent[], secondary: AppEvent[]) {
  const seen = new Set<string>();
  return [...primary, ...secondary]
    .filter((event) => {
      if (seen.has(event.id)) return false;
      seen.add(event.id);
      return true;
    })
    .sort((a, b) => {
      const rankDiff = promoRank(b) - promoRank(a);
      if (rankDiff !== 0) return rankDiff;
      const aTime = new Date(`${a.date}T${a.time || '00:00'}`).getTime();
      const bTime = new Date(`${b.date}T${b.time || '00:00'}`).getTime();
      return bTime - aTime;
    });
}


import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { ScrollUpButton } from '../components/ScrollUpButton';
import { CookieBanner } from '../components/CookieBanner';
import { AdminAreaOnly, AdminHostGate } from '../components/AdminSiteGate';
import { allowPublicArea } from '../config/siteMode';
import { CookiePreferences } from '../components/CookiePreferences';
import { Toaster } from '../components/ui/sonner';
import { HomePage } from '../components/pages/HomePage';
import { LoginPage } from '../components/pages/LoginPage';

// Lazy load des pages lourdes
const AccountPage            = lazy(() => import('../components/pages/AccountPage').then(m => ({ default: m.AccountPage })));
const UserDashboard          = lazy(() => import('../components/pages/UserDashboard').then(m => ({ default: m.UserDashboard })));
const MyTicketsPage          = lazy(() => import('../components/pages/MyTicketsPage').then(m => ({ default: m.MyTicketsPage })));
const ControllerDashboard    = lazy(() => import('../components/pages/ControllerDashboard').then(m => ({ default: m.ControllerDashboard })));
const EventsListPage         = lazy(() => import('../components/pages/EventsListPage').then(m => ({ default: m.EventsListPage })));
const EventDetailPage        = lazy(() => import('../components/pages/EventDetailPage').then(m => ({ default: m.EventDetailPage })));
const TicketPurchasePage     = lazy(() => import('../components/pages/TicketPurchasePage').then(m => ({ default: m.TicketPurchasePage })));
const TicketVerificationPage = lazy(() => import('../components/pages/TicketVerificationPage').then(m => ({ default: m.TicketVerificationPage })));
const OrganizerDashboard     = lazy(() => import('../components/pages/OrganizerDashboard').then(m => ({ default: m.OrganizerDashboard })));
const EstablishmentOwnerSection = lazy(() => import('../components/pages/EstablishmentOwnerSection').then(m => ({ default: m.EstablishmentOwnerSection })));
const OrganizerEventDashboard= lazy(() => import('../components/pages/OrganizerEventDashboard').then(m => ({ default: m.OrganizerEventDashboard })));
const AdminDashboard         = lazy(() => import('../components/pages/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const BackOfficeDashboard    = lazy(() => import('../components/pages/BackOfficeDashboard').then(m => ({ default: m.BackOfficeDashboard })));
const LiveEventsPage         = lazy(() => import('../components/pages/LiveEventsPage').then(m => ({ default: m.LiveEventsPage })));
const ReplayPage             = lazy(() => import('../components/pages/ReplayPage').then(m => ({ default: m.ReplayPage })));
const BlogPage               = lazy(() => import('../components/pages/BlogPage').then(m => ({ default: m.BlogPage })));
const BlogDetailPage         = lazy(() => import('../components/pages/BlogDetailPage').then(m => ({ default: m.BlogDetailPage })));
const BlogAdminPage          = lazy(() => import('../components/pages/BlogAdminPage').then(m => ({ default: m.BlogAdminPage })));
const BonPlansPage           = lazy(() => import('../components/pages/BonPlansPage').then(m => ({ default: m.BonPlansPage })));
const BonPlanListPage        = lazy(() => import('../components/pages/BonPlanListPage').then(m => ({ default: m.BonPlanListPage })));
const BonPlanDetailPage      = lazy(() => import('../components/pages/BonPlanDetailPage').then(m => ({ default: m.BonPlanDetailPage })));
const LeisurePage            = lazy(() => import('../components/pages/LeisurePage').then(m => ({ default: m.LeisurePage })));
const HotelsPage             = lazy(() => import('../components/pages/HotelsPage').then(m => ({ default: m.HotelsPage })));
const RestaurantsPage        = lazy(() => import('../components/pages/RestaurantsPage').then(m => ({ default: m.RestaurantsPage })));
const SportsWellnessPage     = lazy(() => import('../components/pages/SportsWellnessPage').then(m => ({ default: m.SportsWellnessPage })));
const EnvoleePage            = lazy(() => import('../components/pages/EnvoleePage').then(m => ({ default: m.EnvoleePage })));
const LoisirsPage            = lazy(() => import('../components/pages/LoisirsPage').then(m => ({ default: m.LoisirsPage })));
const BarNightPage           = lazy(() => import('../components/pages/BarNightPage').then(m => ({ default: m.BarNightPage })));
const EstablishmentDetailPage= lazy(() => import('../components/pages/EstablishmentDetailPage').then(m => ({ default: m.EstablishmentDetailPage })));
const LegalPages             = lazy(() => import('../components/pages/LegalPages').then(m => ({ default: m.LegalPages })));
const FAQPage                = lazy(() => import('../components/pages/FAQPage').then(m => ({ default: m.FAQPage })));
const LegalDocumentPage      = lazy(() => import('../components/pages/LegalDocumentPage').then(m => ({ default: m.LegalDocumentPage })));
const ContactPage            = lazy(() => import('../components/pages/ContactPage').then(m => ({ default: m.ContactPage })));
const FeetiAccessPage        = lazy(() => import('../components/pages/FeetiAccessPage').then(m => ({ default: m.FeetiAccessPage })));
const NaFeetiPage            = lazy(() => import('../components/pages/NaFeetiPage').then(m => ({ default: m.NaFeetiPage })));
const MyFavoritesPage        = lazy(() => import('../components/pages/MyFavoritesPage').then(m => ({ default: m.MyFavoritesPage })));
const QRScannerPage          = lazy(() => import('../components/pages/QRScannerPage').then(m => ({ default: m.QRScannerPage })));
const OrganizerFinancialDashboard = lazy(() => import('../components/pages/OrganizerFinancialDashboard'));
const AdminFinancialDashboard     = lazy(() => import('../components/pages/AdminFinancialDashboard'));
const FeetiNaFeetiPage            = lazy(() => import('../components/pages/FeetiNaFeetiPage').then(m => ({ default: m.FeetiNaFeetiPage })));
const FeetiAccessDashboard        = lazy(() => import('../components/pages/FeetiAccessDashboard').then(m => ({ default: m.FeetiAccessDashboard })));
const WebScannerPage              = lazy(() => import('../components/pages/WebScannerPage').then(m => ({ default: m.WebScannerPage })));
const FeetiNaFeetiAdminPage       = lazy(() => import('../components/pages/FeetiNaFeetiAdminPage').then(m => ({ default: m.FeetiNaFeetiAdminPage })));
const UserProfilePage             = lazy(() => import('../components/pages/UserProfilePage').then(m => ({ default: m.UserProfilePage })));
const AdminAuditPage              = lazy(() => import('../components/pages/AdminAuditPage').then(m => ({ default: m.AdminAuditPage })));
const GoogleCompletionPage        = lazy(() => import('../components/pages/GoogleCompletionPage').then(m => ({ default: m.GoogleCompletionPage })));
const CreatorDashboard            = lazy(() => import('../components/pages/CreatorDashboard').then(m => ({ default: m.CreatorDashboard })));

// ── Correspondance page-name → route ─────────────────────────────────────────
const PAGE_ROUTES: Record<string, string> = {
  home: '/', events: '/events', 'live-events': '/live',
  deals: '/deals', 'deals-list': '/deals/list',
  leisure: '/leisure', hotels: '/leisure/hotels',
  restaurants: '/leisure/restaurants', 'sports-wellness': '/leisure/sports',
  envolee: '/leisure/envolee', 'loisirs-specific': '/leisure/loisirs',
  'bar-night': '/leisure/bar-night',
  blog: '/blog', 'blog-admin': '/blog/admin',
  'user-dashboard': '/dashboard',
  'organizer-dashboard': '/organizer',
  'establishment-dashboard': '/establishment',
  'controller-dashboard': '/controller',
  'admin-dashboard': '/admin', 'back-office': '/back-office',
  login: '/login', replay: '/replay', streaming: '/streaming',
  'ticket-verification': '/verify',
  legal: '/legal/terms',
  'legal-advertising': '/legal/advertising',
  'my-tickets': '/dashboard',
  'my-favorites': '/favorites',
  'qr-scanner': '/scan',
  'financial-dashboard': '/organizer/finance',
  'admin-financial': '/admin/finance',
  'admin-audit': '/admin/audit',
  'feeti-na-feeti': '/feeti-na-feeti',
  'na-feeti': '/na-feeti',            // présentation publique du programme
  'access-presentation': '/access',   // présentation publique de Fééti Access
  'user-profile': '/profile',
  'feeti-access': '/organizer',
  'creator-dashboard': '/creator',
};

// ── Loader ────────────────────────────────────────────────────────────────────
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <div className="animate-spin rounded-full h-16 w-16 border-4 border-gray-200 border-t-indigo-600" />
  </div>
);

// ── Scroll-to-top on route change (skip panels) ──────────────────────────────
const PANEL_PREFIXES = ['/organizer', '/admin', '/back-office', '/controller'];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    const isPanel = PANEL_PREFIXES.some(p => pathname === p || pathname.startsWith(p + '/'));
    if (!isPanel) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

// ── Layout principal (Navbar + Footer) ────────────────────────────────────────
function Layout() {
  const { user: currentUser, login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showCookiePreferences, setShowCookiePreferences] = useState(false);

  const { countries, selectedCountry, setSelectedCountry } = useCountry();

  const handleNavigate = useCallback((page: string, params?: Record<string, unknown>) => {
    const route = PAGE_ROUTES[page] ?? '/';
    navigate(route, { state: params });
  }, [navigate]);

  const handleLogin = useCallback(async (email: string, password: string): Promise<void> => {
    const user = await login(email, password);
    toast.success(`Bienvenue ${user.name} !`);
    const pendingFav = localStorage.getItem('feeti_pending_favorite');
    if (pendingFav) {
      try {
        const { eventId } = JSON.parse(pendingFav);
        await EventsBackendAPI.toggleFavorite(eventId);
        toast.success('Événement ajouté à vos favoris !');
      } catch {}
      localStorage.removeItem('feeti_pending_favorite');
      navigate('/dashboard', { replace: true, state: { initialTab: 'favorites' } });
      return;
    }
    const from = (location.state as any)?.from?.pathname;
    if (from && from !== '/') { navigate(from, { replace: true }); return; }
    const isAdminLike = user.adminRole && !['user', 'organizer', 'controller', 'establishment_owner'].includes(user.adminRole);
    if (user.role === 'controller') { navigate('/controller', { replace: true }); return; }
    if (isAdminLike) { navigate('/admin', { replace: true }); return; }
    navigate(user.role === 'admin' || user.role === 'super_admin' ? '/admin' : user.role === 'organizer' ? '/organizer' : user.role === 'establishment_owner' ? '/establishment' : '/dashboard', { replace: true });
  }, [login, navigate, location.state]);

  const handleLogout = useCallback(async () => {
    await logout();
    navigate('/');
    toast.success('Vous êtes déconnecté');
  }, [logout, navigate]);

  const isLoginPage = location.pathname === '/login';
  const isPanel = PANEL_PREFIXES.some(p => location.pathname === p || location.pathname.startsWith(p + '/'));

  return (
    <>
      <ScrollToTop />
      {!isLoginPage && allowPublicArea && (
        <Navbar
          currentUser={currentUser}
          onLogin={handleLogin}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
          currentPage={location.pathname.replace('/', '') || 'home'}
          countries={countries}
          selectedCountry={selectedCountry}
          onCountrySelect={setSelectedCountry}
        />
      )}

      <Suspense fallback={<PageLoader />}>
        <AdminHostGate>
          <Outlet context={{ currentUser, handleNavigate, handleLogin }} />
        </AdminHostGate>
      </Suspense>

      {!isLoginPage && allowPublicArea && <Footer onNavigate={handleNavigate} onLegalPageNavigate={(page) => navigate(`/legal/${page}`)} />}
      {!isPanel && <ScrollUpButton />}
      <CookieBanner onPreferencesClick={() => setShowCookiePreferences(true)} />
      {showCookiePreferences && (
        <CookiePreferences open={showCookiePreferences} onOpenChange={(open) => setShowCookiePreferences(open)} />
      )}
      <Toaster richColors position="top-right" />
    </>
  );
}

// ── Wrappers pour les routes avec paramètres ──────────────────────────────────

function EventDetailRoute() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [event, setEvent] = useState<AppEvent | null>(null);
  const [loading, setLoading] = useState(true);

  const loadEvent = useCallback((silent = false) => {
    if (!id) { if (!silent) setLoading(false); return; }
    if (isFeetiPlayRouteId(id)) {
      FeetiPlayEventsAPI.getEventById(fromFeetiPlayRouteId(id))
        .then(data => setEvent(adaptFeetiPlayEvent(data)))
        .catch(() => setEvent(null))
        .finally(() => { if (!silent) setLoading(false); });
      return;
    }
    EventsBackendAPI.getEventById(id)
      .then(data => setEvent(adaptEvent(data)))
      .catch(() => setEvent(null))
      .finally(() => { if (!silent) setLoading(false); });
  }, [id]);

  useEffect(() => {
    loadEvent();
    // Recharger quand l'utilisateur revient sur l'onglet (ex : après achat)
    const onVisible = () => { if (document.visibilityState === 'visible') loadEvent(true); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadEvent]);

  if (loading) return <PageLoader />;
  if (!event) return <Navigate to="/events" replace />;
  return (
    <EventDetailPage
      event={event}
      onBack={() => navigate('/events')}
      onPurchase={(eid: string) => {
        if (isFeetiPlayRouteId(eid)) {
          if (FEETIPLAY_URL) {
            window.open(`${FEETIPLAY_URL}/event/${fromFeetiPlayRouteId(eid)}`, '_blank', 'noopener,noreferrer');
          }
          return;
        }
        navigate(`/events/${eid}/buy`);
      }}
      onStreamWatch={(eid: string) => navigate(`/streaming/${eid}`)}
      currentUser={currentUser}
    />
  );
}

/**
 * return_url transmis par une page événement ({slug}.feetistore.com) : accepté seulement
 * pour un sous-domaine du domaine des pages (ou *.localhost en dev), jamais une URL arbitraire.
 */
const EVENT_PAGES_ROOT_DOMAIN = (import.meta.env.VITE_EVENT_PAGES_ROOT_DOMAIN as string | undefined) || 'feetistore.com';
function safeEventPageReturnUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    const isPage = url.protocol === 'https:' && host.endsWith(`.${EVENT_PAGES_ROOT_DOMAIN}`);
    const isDevPage = import.meta.env.DEV && url.protocol === 'http:' && host.endsWith('.localhost');
    return isPage || isDevPage ? url.toString() : null;
  } catch {
    return null;
  }
}

function PaymentRoute() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const eventPageReturnUrl = safeEventPageReturnUrl(searchParams.get('return_url'));
  const { user: currentUser } = useAuth();
  const { addTickets } = useApp();
  const { selectedCountry } = useCountry();
  const [event, setEvent] = useState<ReturnType<typeof adaptEvent> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    if (isFeetiPlayRouteId(id)) {
      if (FEETIPLAY_URL) {
        window.open(`${FEETIPLAY_URL}/event/${fromFeetiPlayRouteId(id)}`, '_blank', 'noopener,noreferrer');
      }
      setLoading(false);
      return;
    }
    EventsBackendAPI.getEventById(id)
      .then(data => setEvent(adaptEvent(data)))
      .catch(() => setEvent(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageLoader />;
  if (!event || !currentUser) return <Navigate to="/events" replace />;

  // Un événement purement live ne peut pas être acheté comme billet physique
  if (event.eventType === 'STREAMING_LIVE' || (!event.eventType && event.isLive)) {
    return <Navigate to={`/streaming/${id}`} replace />;
  }

  const handleComplete = (tickets: Ticket[]) => {
    addTickets(tickets);
    navigate('/dashboard');
  };
  return (
    <TicketPurchasePage
      event={event}
      onBack={() => (eventPageReturnUrl ? window.location.assign(eventPageReturnUrl) : navigate(`/events/${id}`))}
      onPurchaseComplete={handleComplete}
      currentUser={currentUser}
      headerCountryCode={selectedCountry?.code ?? null}
    />
  );
}

function StreamingRoute() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    if (!id) return;

    // Pour un ID FeetiPlay natif, redirection directe sans vérification
    if (isFeetiPlayRouteId(id)) {
      const eventId = fromFeetiPlayRouteId(id);
      if (FEETIPLAY_URL) window.location.href = `${FEETIPLAY_URL}/event/${eventId}`;
      return;
    }

    // Pour un ID local, charger l'événement pour vérifier son type
    EventsBackendAPI.getEventById(id)
      .then(data => {
        const eventType = data.eventType;
        const isLive = data.isLive;

        if (eventType === 'PRESENTIEL' || (!isLive && eventType !== 'MIXTE')) {
          // L'événement est devenu physique — rediriger vers sa page normale
          navigate(`/events/${id}`, { replace: true });
          return;
        }

        // STREAMING_LIVE ou MIXTE → redirection FeetiPlay
        // Le miroir FeetiPlay de cet événement local est stocké sous l'ID
        // préfixé feeti2_live_<id> (voir feetiPlaySync.service.ts côté backend).
        if (FEETIPLAY_URL) window.location.href = `${FEETIPLAY_URL}/event/${FEETIPLAY_LIVE_MIRROR_PREFIX}${id}`;
      })
      .catch(() => navigate('/events', { replace: true }));
  }, [id, navigate]);

  return <PageLoader />;
}

function BlogRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  return (
    <BlogPage
      onBack={() => navigate('/')}
      onPostSelect={(id: string) => navigate(`/blog/${id}`)}
      onNavigate={(page: string, params?: any) => navigate(PAGE_ROUTES[page] ?? '/', { state: params })}
      currentUser={currentUser}
    />
  );
}

function BlogDetailRoute() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  if (!id) return <Navigate to="/blog" replace />;
  return (
    <BlogDetailPage
      postId={id}
      onBack={() => navigate('/blog')}
      onNavigate={(page: string, params?: any) => navigate(PAGE_ROUTES[page] ?? '/', { state: params })}
      currentUser={currentUser}
    />
  );
}

function OrganizerEventRoute() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [event, setEvent] = useState<BackendEvent | null>(null);
  const [loading, setLoading] = useState(true);

  const initialTab = (location.state as any)?.initialTab as string | undefined;

  useEffect(() => {
    if (!eventId) { setLoading(false); return; }
    EventsBackendAPI.getEventById(eventId)
      .then(data => setEvent(data))
      .catch(() => setEvent(null))
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) return <PageLoader />;
  if (!event) return <Navigate to="/organizer" replace />;
  return (
    <OrganizerEventDashboard
      event={event as any}
      onBack={() => navigate('/organizer')}
      initialTab={initialTab}
      onAccessDashboard={() => navigate(`/organizer/event/${eventId}/access`)}
    />
  );
}

function FeetiAccessRoute() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [eventTitle, setEventTitle] = useState('');

  useEffect(() => {
    if (!eventId) return;
    if (eventId.startsWith('feeti2_live_')) {
      toast.error('Feeti Access est disponible uniquement pour les événements physiques Feeti2.');
      navigate(`/organizer/event/${eventId}`, { replace: true });
      return;
    }
    EventsBackendAPI.getEventById(eventId)
      .then(e => setEventTitle(e.title))
      .catch(() => {});
  }, [eventId, navigate]);

  if (!eventId) return <Navigate to="/organizer" replace />;
  return (
    <FeetiAccessDashboard
      eventId={eventId}
      eventTitle={eventTitle}
      onBack={() => navigate(`/organizer/event/${eventId}`)}
    />
  );
}

function AccessScannerRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const isAdminLike = user.adminRole && ['super_admin', 'admin', 'moderator', 'support'].includes(user.adminRole);
  const isAllowed = user.role === 'organizer' || user.role === 'controller' || isAdminLike;

  if (!isAllowed) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <WebScannerPage />;
}

function DealsListRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialFilter = (location.state as any)?.filter as string | undefined;
  return (
    <BonPlanListPage
      onBack={() => navigate('/deals')}
      initialFilter={initialFilter}
      onDealSelect={(id) => navigate(`/deals/${id}`)}
    />
  );
}

function DealsRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const filter = (location.state as any)?.filter as string | undefined;

  return (
    <BonPlansPage
      onBack={() => navigate('/')}
      onNavigate={(page, params) => navigate(PAGE_ROUTES[page] ?? '/', { state: params })}
      filter={filter}
    />
  );
}

function DealDetailRoute() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  if (!id) return <Navigate to="/deals/list" replace />;
  return <BonPlanDetailPage dealId={id} onBack={() => navigate('/deals/list')} />;
}

function EstablishmentRoute() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  return (
    <EstablishmentDetailPage
      establishmentId={id}
      onBack={() => navigate('/leisure')}
    />
  );
}

function LegalRoute() {
  const { page } = useParams<{ page: string }>();
  const navigate = useNavigate();
  return (
    <LegalPages
      page={(page as any) ?? 'terms'}
      onBack={() => navigate('/')}
    />
  );
}

// ── Wrappers simples pour les pages avec props de navigation ──────────────────

function HomeRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { selectedCountry } = useCountry();
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([
      EventsBackendAPI.getAllEvents(selectedCountry?.code),
      FeetiPlayEventsAPI.getLiveAndUpcoming().catch(() => [] as FeetiPlayEvent[]),
    ])
      .then(([localEvents, liveFeetiPlayEvents]) => {
        setEvents(mergeEvents(localEvents.map(adaptEvent), liveFeetiPlayEvents.map(adaptFeetiPlayEvent)));
      })
      .catch((err) => { console.error('[HomeRoute] Échec chargement events:', err?.message || err); });
  }, [selectedCountry?.code]);

  useEffect(() => {
    if (!currentUser) { setFavoriteIds(new Set()); return; }
    EventsBackendAPI.getMyFavorites()
      .then(favs => setFavoriteIds(new Set(favs.map(f => f.id))))
      .catch(() => {});
  }, [currentUser?.id]);

  const eventsWithFav = useMemo(
    () => events.map(e => ({ ...e, isFavorite: favoriteIds.has(e.id) })),
    [events, favoriteIds]
  );

  const handleWishlist = useCallback(async (eventId: string) => {
    if (isFeetiPlayRouteId(eventId)) return;
    if (!currentUser) {
      localStorage.setItem('feeti_pending_favorite', JSON.stringify({ eventId, type: 'event' }));
      navigate('/login');
      return;
    }
    try {
      const result = await EventsBackendAPI.toggleFavorite(eventId);
      setFavoriteIds(prev => {
        const next = new Set(prev);
        if (result.isFavorited) next.add(eventId); else next.delete(eventId);
        return next;
      });
    } catch {}
  }, [currentUser, navigate]);

  return (
    <HomePage
      events={eventsWithFav}
      onEventSelect={(id: string) => navigate(`/events/${id}`)}
      onNavigate={(page: string, params?: any) => navigate(PAGE_ROUTES[page] ?? '/', { state: params })}
      onStreamWatch={(id: string) => navigate(`/streaming/${id}`)}
      onPurchase={(id: string) => {
        if (isFeetiPlayRouteId(id)) {
          window.open(`${FEETIPLAY_URL}/event/${fromFeetiPlayRouteId(id)}`, '_blank', 'noopener,noreferrer');
          return;
        }
        navigate(`/events/${id}/buy`);
      }}
      onWishlist={handleWishlist}
    />
  );
}

function EventsRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user: currentUser } = useAuth();
  const { selectedCountry } = useCountry();
  const state = (location.state ?? {}) as Record<string, unknown>;
  // Filtre catégorie : état de navigation interne, sinon paramètre d'URL (?category=Concert),
  // utilisé par les liens entrants des autres sites Fééti (blog).
  const categoryFilter =
    (typeof state.categoryFilter === 'string' ? state.categoryFilter : undefined) ??
    (searchParams.get('category')?.trim() || undefined);
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([
      EventsBackendAPI.getAllEvents(selectedCountry?.code),
      FeetiPlayEventsAPI.getLiveAndUpcoming().catch(() => [] as FeetiPlayEvent[]),
    ])
      .then(([localEvents, liveFeetiPlayEvents]) => {
        setEvents(mergeEvents(localEvents.map(adaptEvent), liveFeetiPlayEvents.map(adaptFeetiPlayEvent)));
      })
      .catch((err) => { console.error('[EventsRoute] Échec chargement events:', err?.message || err); });
  }, [selectedCountry?.code]);

  useEffect(() => {
    if (!currentUser) { setFavoriteIds(new Set()); return; }
    EventsBackendAPI.getMyFavorites()
      .then(favs => setFavoriteIds(new Set(favs.map(f => f.id))))
      .catch(() => {});
  }, [currentUser?.id]);

  const eventsWithFav = useMemo(
    () => events.map(e => ({ ...e, isFavorite: favoriteIds.has(e.id) })),
    [events, favoriteIds]
  );

  const handleWishlist = useCallback(async (eventId: string) => {
    if (isFeetiPlayRouteId(eventId)) return;
    if (!currentUser) {
      localStorage.setItem('feeti_pending_favorite', JSON.stringify({ eventId, type: 'event' }));
      navigate('/login');
      return;
    }
    try {
      const result = await EventsBackendAPI.toggleFavorite(eventId);
      setFavoriteIds(prev => {
        const next = new Set(prev);
        if (result.isFavorited) next.add(eventId); else next.delete(eventId);
        return next;
      });
    } catch {}
  }, [currentUser, navigate]);

  return (
    <EventsListPage
      events={eventsWithFav}
      onEventSelect={(id: string) => navigate(`/events/${id}`)}
      onPurchase={(id: string) => {
        if (isFeetiPlayRouteId(id)) {
          window.open(`${FEETIPLAY_URL}/event/${fromFeetiPlayRouteId(id)}`, '_blank', 'noopener,noreferrer');
          return;
        }
        navigate(`/events/${id}/buy`);
      }}
      onStreamWatch={(id: string) => navigate(`/streaming/${id}`)}
      onWishlist={handleWishlist}
      initialCategoryFilter={categoryFilter}
      initialTypeFilter={state.typeFilter as 'all' | 'live' | 'in-person' | undefined}
      initialFeaturedFilter={state.featuredFilter === true}
      initialMonthFilter={state.monthFilter === true}
    />
  );
}

function LiveEventsRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { selectedCountry } = useCountry();
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([
      EventsBackendAPI.getAllEvents(selectedCountry?.code),
      FeetiPlayEventsAPI.getLiveAndUpcoming().catch(() => [] as FeetiPlayEvent[]),
    ])
      .then(([localEvents, liveFeetiPlayEvents]) => {
        setEvents(mergeEvents(
          localEvents.filter(e => e.isLive).map(adaptEvent),
          liveFeetiPlayEvents.map(adaptFeetiPlayEvent),
        ));
      })
      .catch(() => {});
  }, [selectedCountry?.code]);

  useEffect(() => {
    if (!currentUser) { setFavoriteIds(new Set()); return; }
    EventsBackendAPI.getMyFavorites()
      .then(favs => setFavoriteIds(new Set(favs.map(f => f.id))))
      .catch(() => {});
  }, [currentUser?.id]);

  const eventsWithFav = useMemo(
    () => events.map(e => ({ ...e, isFavorite: favoriteIds.has(e.id) })),
    [events, favoriteIds]
  );

  const handleWishlist = useCallback(async (eventId: string) => {
    if (isFeetiPlayRouteId(eventId)) return;
    if (!currentUser) {
      localStorage.setItem('feeti_pending_favorite', JSON.stringify({ eventId, type: 'event' }));
      navigate('/login');
      return;
    }
    try {
      const result = await EventsBackendAPI.toggleFavorite(eventId);
      setFavoriteIds(prev => {
        const next = new Set(prev);
        if (result.isFavorited) next.add(eventId); else next.delete(eventId);
        return next;
      });
    } catch {}
  }, [currentUser, navigate]);

  return (
    <LiveEventsPage
      events={eventsWithFav}
      onBack={() => navigate('/')}
      onEventSelect={(id: string) => navigate(`/events/${id}`)}
      onStreamWatch={(id: string) => navigate(`/streaming/${id}`)}
      onPurchase={(id: string) => {
        if (isFeetiPlayRouteId(id)) {
          window.open(`${FEETIPLAY_URL}/event/${fromFeetiPlayRouteId(id)}`, '_blank', 'noopener,noreferrer');
          return;
        }
        navigate(`/events/${id}/buy`);
      }}
      onWishlist={handleWishlist}
      currentUser={currentUser}
    />
  );
}

function OrganizerRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [organizerEvents, setOrganizerEvents] = useState<BackendEvent[]>([]);

  const refreshEvents = useCallback(() => {
    EventsBackendAPI.getMyEvents()
      .then(setOrganizerEvents)
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshEvents();
    const onVisible = () => { if (document.visibilityState === 'visible') refreshEvents(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshEvents]);

  // Read and display one-time admin notifications
  useEffect(() => {
    if (!currentUser?.id) return;
    const key = `feeti_org_notifications_${currentUser.id}`;
    const raw = localStorage.getItem(key);
    if (!raw) return;
    try {
      const notifications: { eventId: string; eventTitle: string; action: string; timestamp: number }[] = JSON.parse(raw);
      notifications.forEach(n => {
        if (n.action === 'approved') {
          toast.success(`Votre événement "${n.eventTitle}" a été approuvé et publié !`);
        } else {
          toast.error(`Votre événement "${n.eventTitle}" a été rejeté par l'administration.`);
        }
      });
      localStorage.removeItem(key);
    } catch {
      localStorage.removeItem(key);
    }
  }, [currentUser?.id]);

  // Création : chaque étape est signalée à l'interface (onStep) et une erreur est
  // renvoyée à l'appelant pour garder le formulaire ouvert.
  const handleEventCreate = useCallback(async (
    eventData: { title: string; description: string; date: string; time: string; location: string; countryCode?: string; eventType?: 'PRESENTIEL' | 'STREAMING_LIVE' | 'MIXTE'; imageFile?: File; price?: number; ticketTypes?: { type: string; price?: number }[]; category?: string; maxAttendees?: number; duration?: string; isLive?: boolean },
    onStep?: (label: string) => void,
  ) => {
    try {
      let imageUrl = '';
      if (eventData.imageFile instanceof File) {
        onStep?.("Envoi de l'affiche...");
        imageUrl = await EventsBackendAPI.uploadImage(eventData.imageFile);
      }
      onStep?.("Enregistrement de l'événement...");
      const created = await EventsBackendAPI.createEvent({
        title: eventData.title,
        description: eventData.description,
        date: eventData.date,
        time: eventData.time,
        location: eventData.location,
        countryCode: eventData.countryCode,
        eventType: eventData.eventType,
        image: imageUrl,
        price: eventData.price ?? 0,
        vipPrice: eventData.ticketTypes?.find((t: any) => t.type === 'VIP')?.price,
        ticketTypes: JSON.stringify(eventData.ticketTypes ?? []),
        currency: 'FCFA',
        category: eventData.category ?? '',
        maxAttendees: eventData.maxAttendees ?? 100,
        duration: eventData.duration,
        isLive: eventData.isLive,
        status: 'draft',
      });
      // Événement visible tout de suite dans la liste, sans attendre le rechargement
      setOrganizerEvents(prev => [created as any, ...prev.filter(e => e.id !== created.id)]);
      onStep?.("Configuration des accès...");
      try {
        await Promise.all([
          AccessAPI.applyDefaultZones(created.id),
          AccessAPI.applyDefaultCategories(created.id),
        ]);
        await AccessAPI.applyDefaultMatrix(created.id);
      } catch {
        // Configuration Access à compléter manuellement si nécessaire
      }
      toast.success('Événement soumis ! Il sera visible après validation par un administrateur.');
      refreshEvents();
      return created;
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Erreur lors de la création de l'événement");
      throw err;
    }
  }, []);

  const handleEventDelete = useCallback(async (eventId: string) => {
    try {
      await EventsBackendAPI.deleteEvent(eventId);
      toast.success('Événement supprimé !');
      refreshEvents();
    } catch {
      toast.error('Erreur lors de la suppression');
    }
  }, []);

  const handleEventEdit = useCallback(async (
    eventId: string,
    eventData: { title?: string; description?: string; date?: string; time?: string; location?: string; countryCode?: string; imageFile?: File; price?: number; ticketTypes?: { type: string; price?: number }[]; category?: string; maxAttendees?: number; duration?: string; isLive?: boolean; eventType?: string },
    onStep?: (label: string) => void,
  ) => {
    try {
      let imageUrl: string | undefined;
      if (eventData.imageFile instanceof File) {
        onStep?.("Envoi de l'affiche...");
        imageUrl = await EventsBackendAPI.uploadImage(eventData.imageFile);
      }
      onStep?.('Enregistrement des modifications...');
      const updated = await EventsBackendAPI.updateEvent(eventId, {
        title: eventData.title,
        description: eventData.description,
        date: eventData.date,
        time: eventData.time,
        location: eventData.location,
        ...(eventData.countryCode ? { countryCode: eventData.countryCode } : {}),
        ...(imageUrl ? { image: imageUrl } : {}),
        price: eventData.price ?? 0,
        vipPrice: eventData.ticketTypes?.find((t: any) => t.type === 'VIP')?.price,
        ticketTypes: JSON.stringify(eventData.ticketTypes ?? []),
        currency: 'FCFA',
        category: eventData.category ?? '',
        maxAttendees: eventData.maxAttendees ?? 100,
        duration: eventData.duration,
        isLive: eventData.isLive,
        eventType: eventData.eventType as any,
      });
      // Mise à jour immédiate du state local avec la réponse du backend
      if (updated) {
        setOrganizerEvents(prev => prev.map(e => e.id === eventId ? { ...e, ...updated } : e));
      }
      toast.success('Événement modifié avec succès !');
      refreshEvents();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Erreur lors de la modification de l'événement");
      throw err;
    }
  }, []);

  return (
    <OrganizerDashboard
      currentUser={currentUser}
      organizerEvents={organizerEvents as any[]}
      onEventCreate={handleEventCreate}
      onEventEdit={handleEventEdit}
      onEventDelete={handleEventDelete}
      onEventToggleSales={(id, salesBlocked) =>
        setOrganizerEvents(prev => prev.map(e => e.id === id ? { ...e, salesBlocked } : e))
      }
      onEventPromoted={(id, patch) =>
        setOrganizerEvents(prev => prev.map(e => e.id === id ? { ...e, ...patch } : e))
      }
      onEventSelect={(id: string) => navigate(`/organizer/event/${id}`)}
      onManageControllers={(id: string) => navigate(`/organizer/event/${id}/access`, { state: { initialTab: 'controleurs' } })}
      onFeetiAccess={(id: string) => navigate(`/organizer/event/${id}/access`)}
      onNavigate={(page: string, params?: any) => navigate(PAGE_ROUTES[page] ?? '/', { state: params })}
    />
  );
}

function LoginRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoading, login, register: registerUser, startGoogleAuth } = useAuth();

  useEffect(() => {
    if (window.sessionStorage.getItem("feeti2_google_pending_token")) {
      navigate("/login/google-complete", { replace: true });
      return;
    }
    // Si déjà connecté (profil trouvé), rediriger vers le dashboard approprié
    if (!isLoading && user) {
      if (user.role === 'controller') { navigate('/controller', { replace: true }); return; }
      const isAdminLike = user.adminRole && ['super_admin', 'admin', 'moderator', 'support'].includes(user.adminRole);
      if (isAdminLike) { navigate('/admin', { replace: true }); return; }
      navigate(user.role === 'organizer' ? '/organizer' : user.role === 'establishment_owner' ? '/establishment' : '/dashboard', { replace: true });
    }
  }, [isLoading, user, navigate]);

  const handleLogin = async (email: string, password: string) => {
    const user = await login(email, password);
    toast.success(`Bienvenue ${user.name} !`);
    const pendingFav = localStorage.getItem('feeti_pending_favorite');
    if (pendingFav) {
      try {
        const { eventId } = JSON.parse(pendingFav);
        await EventsBackendAPI.toggleFavorite(eventId);
        toast.success('Événement ajouté à vos favoris !');
      } catch {}
      localStorage.removeItem('feeti_pending_favorite');
      navigate('/dashboard', { replace: true, state: { initialTab: 'favorites' } });
      return;
    }
    const from = (location.state as any)?.from?.pathname;
    if (from && from !== '/') { navigate(from, { replace: true }); return; }
    if (user.role === 'controller') { navigate('/controller', { replace: true }); return; }
    const isAdminLikeLogin = user.role === 'admin' || user.role === 'super_admin' || (user.adminRole && !['user', 'organizer', 'controller', 'establishment_owner'].includes(user.adminRole));
    if (isAdminLikeLogin) { navigate('/admin', { replace: true }); return; }
    navigate(user.role === 'organizer' ? '/organizer' : user.role === 'establishment_owner' ? '/establishment' : '/dashboard', { replace: true });
  };

  const handleRegister = async (data: RegisterData) => {
    const user = await registerUser(data);
    toast.success(`Bienvenue ${user.name} ! Votre compte a été créé.`);
    // Chaque rôle arrive directement dans son espace
    const homeByRole: Record<string, string> = { admin: '/admin', super_admin: '/admin', organizer: '/organizer', establishment_owner: '/establishment' };
    navigate(homeByRole[user.role] ?? '/dashboard', { replace: true });
  };

  const handleGoogleLogin = async () => {
    const result = await startGoogleAuth();
    if (result.requiresCompletion) {
      navigate('/login/google-complete', { state: { prefill: result.prefill }, replace: true });
      return;
    }
    if (!result.user) throw new Error("Connexion Google impossible");
    toast.success(`Bienvenue ${result.user.name} !`);
    const isAdminGoogle = result.user.role === 'admin' || result.user.role === 'super_admin' || (result.user.adminRole && !['user', 'organizer', 'controller', 'establishment_owner'].includes(result.user.adminRole));
    navigate(isAdminGoogle ? '/admin' : result.user.role === 'organizer' ? '/organizer' : result.user.role === 'establishment_owner' ? '/establishment' : '/dashboard', { replace: true });
  };

  const handleGoogleRegister = async () => {
    const result = await startGoogleAuth();
    if (result.requiresCompletion) {
      navigate('/login/google-complete', { state: { prefill: result.prefill }, replace: true });
      return;
    }
    if (!result.user) throw new Error("Inscription Google impossible");
    toast.success(`Bienvenue ${result.user.name} !`);
    const isAdminGoogleReg = result.user.role === 'admin' || result.user.role === 'super_admin' || (result.user.adminRole && !['user', 'organizer', 'controller', 'establishment_owner'].includes(result.user.adminRole));
    navigate(isAdminGoogleReg ? '/admin' : result.user.role === 'organizer' ? '/organizer' : result.user.role === 'establishment_owner' ? '/establishment' : '/dashboard', { replace: true });
  };

  return (
    <LoginPage
      onLogin={handleLogin}
      onRegister={handleRegister}
      onGoogleLogin={handleGoogleLogin}
      onGoogleRegister={handleGoogleRegister}
      onBack={() => navigate(-1)}
    />
  );
}

function AdminRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  return <AdminDashboard currentUser={currentUser} onBack={() => navigate('/')} />;
}

// Mes billets détaillés : PDF, QR, demande de remboursement
function MyTicketsRoute() {
  const navigate = useNavigate();
  return <MyTicketsPage onBack={() => navigate('/dashboard')} />;
}

function MyFavoritesRoute() {
  return <MyFavoritesPage />;
}

function QRScannerRoute() {
  const navigate = useNavigate();
  return <QRScannerPage onBack={() => navigate('/organizer')} />;
}

function FeetiNaFeetiRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  return <FeetiNaFeetiPage onBack={() => navigate(-1)} currentUser={currentUser} />;
}

function ReferralCaptureRoute() {
  const { code } = useParams();
  const { user } = useAuth();

  useEffect(() => {
    if (code) localStorage.setItem('feeti_pending_referral', code);
  }, [code]);

  return <Navigate to={user ? '/' : '/login?mode=signup'} replace />;
}

function FeetiNaFeetiAdminRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  return <FeetiNaFeetiAdminPage onBack={() => navigate(-1)} currentUser={currentUser} />;
}

function BackOfficeRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  return <BackOfficeDashboard currentUser={currentUser} onBack={() => navigate('/')} />;
}

function ControllerRoute() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = async () => {
    await logout();
    navigate('/');
  };
  return <ControllerDashboard onLogout={handleLogout} />;
}

function ReplayRoute() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { selectedCountry } = useCountry();
  const [events, setEvents] = useState<AppEvent[]>([]);

  useEffect(() => {
    Promise.all([
      EventsBackendAPI.getAllEvents(selectedCountry?.code),
      FeetiPlayEventsAPI.getReplays().catch(() => [] as FeetiPlayEvent[]),
    ])
      .then(([localEvents, replayEvents]) => {
        setEvents(mergeEvents(localEvents.map(adaptEvent), replayEvents.map(adaptFeetiPlayEvent)));
      })
      .catch(() => {});
  }, [selectedCountry?.code]);

  return (
    <ReplayPage
      events={events}
      onBack={() => navigate('/')}
      onEventSelect={(id: string) => navigate(`/events/${id}`)}
      onStreamWatch={(id: string) => navigate(`/streaming/${id}`)}
      onPurchase={(id: string) => {
        if (isFeetiPlayRouteId(id)) {
          window.open(`${FEETIPLAY_URL}/event/${fromFeetiPlayRouteId(id)}`, '_blank', 'noopener,noreferrer');
          return;
        }
        navigate(`/events/${id}/buy`);
      }}
      currentUser={currentUser}
    />
  );
}

// ── Arbre des routes ─────────────────────────────────────────────────────────
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Pages publiques */}
        <Route path="/"                   element={<HomeRoute />} />
        <Route path="/events"             element={<EventsRoute />} />
        <Route path="/events/:id"         element={<EventDetailRoute />} />
        <Route path="/live"               element={<LiveEventsRoute />} />
        <Route path="/streaming/:id"      element={<StreamingRoute />} />
        <Route path="/replay"             element={<ReplayRoute />} />
        <Route path="/blog"               element={<BlogRoute />} />
        <Route path="/blog/:id"           element={<BlogDetailRoute />} />
        <Route path="/deals"              element={<DealsRoute />} />
        <Route path="/deals/list"         element={<DealsListRoute />} />
        <Route path="/deals/:id"          element={<DealDetailRoute />} />
        <Route path="/leisure"            element={<LeisurePage onBack={() => {}} onNavigate={() => {}} />} />
        <Route path="/leisure/hotels"     element={<HotelsPage onBack={() => {}} />} />
        <Route path="/leisure/restaurants" element={<RestaurantsPage onBack={() => {}} />} />
        <Route path="/leisure/sports"     element={<SportsWellnessPage onBack={() => {}} />} />
        <Route path="/leisure/envolee"    element={<EnvoleePage onBack={() => {}} />} />
        <Route path="/leisure/loisirs"    element={<LoisirsPage onBack={() => {}} />} />
        <Route path="/leisure/bar-night"  element={<BarNightPage onBack={() => {}} />} />
        <Route path="/leisure/establishment/:id" element={<EstablishmentRoute />} />
        <Route path="/legal/terms"        element={<LegalDocumentPage slug="terms" />} />
        <Route path="/legal/privacy"      element={<LegalDocumentPage slug="privacy" />} />
        <Route path="/legal/cookies"      element={<LegalDocumentPage slug="cookies" />} />
        <Route path="/legal/notice"       element={<LegalDocumentPage slug="notice" />} />
        <Route path="/legal/refund"       element={<LegalDocumentPage slug="refund" />} />
        <Route path="/legal/advertising"  element={<LegalDocumentPage slug="advertising" />} />
        <Route path="/legal/loyalty"      element={<LegalDocumentPage slug="loyalty" />} />
        <Route path="/legal/faq"          element={<FAQPage />} />
        <Route path="/legal/contact"      element={<Navigate to="/contact" replace />} />
        <Route path="/contact"            element={<ContactPage />} />
        <Route path="/access"             element={<FeetiAccessPage />} />
        <Route path="/na-feeti"           element={<NaFeetiPage />} />
        <Route path="/legal/:page"        element={<LegalRoute />} />
        <Route path="/login"              element={<LoginRoute />} />
        <Route path="/login/google-complete" element={<GoogleCompletionPage />} />
        <Route path="/ref/:code"          element={<ReferralCaptureRoute />} />

        {/* Routes protégées — utilisateur connecté */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard"        element={<UserDashboard />} />
          <Route path="/dashboard/tickets" element={<MyTicketsRoute />} />
          <Route path="/profile"          element={<UserProfilePage />} />
          <Route path="/events/:id/buy"   element={<PaymentRoute />} />
          <Route path="/favorites"        element={<MyFavoritesRoute />} />
          <Route path="/feeti-na-feeti"   element={<FeetiNaFeetiRoute />} />
          <Route path="/creator"          element={<CreatorDashboard />} />
        </Route>

        {/* Routes protégées — propriétaire d'établissement */}
        <Route element={<ProtectedRoute requiredRole="establishment_owner" />}>
          <Route path="/establishment" element={<EstablishmentOwnerSection />} />
        </Route>

        {/* Routes protégées — organisateur */}
        <Route element={<ProtectedRoute requiredRole="organizer" />}>
          <Route path="/organizer"        element={<OrganizerRoute />} />
          <Route path="/organizer/event/:eventId" element={<OrganizerEventRoute />} />
          <Route path="/organizer/event/:eventId/access" element={<FeetiAccessRoute />} />
          <Route path="/organizer/finance" element={<OrganizerFinancialDashboard />} />
          <Route path="/verify"           element={<TicketVerificationPage onBack={() => {}} />} />
          <Route path="/scan"             element={<QRScannerRoute />} />
          <Route path="/blog/admin"       element={<BlogAdminPage onBack={() => {}} currentUser={null} />} />
        </Route>

        {/* Routes protégées — contrôleur (et au-dessus) */}
        <Route element={<ProtectedRoute requiredRole="controller" />}>
          <Route path="/controller"       element={<ControllerRoute />} />
        </Route>

        <Route path="/scan/access/:eventId" element={<AccessScannerRoute />} />

        {/* Routes protégées — admin (servies uniquement sur le domaine d'administration) */}
        <Route element={<AdminAreaOnly />}>
          <Route element={<ProtectedRoute requiredRole="admin" />}>
            <Route path="/admin"            element={<AdminRoute />} />
            <Route path="/admin/finance"    element={<AdminFinancialDashboard />} />
            <Route path="/admin/audit"      element={<AdminAuditPage />} />
            <Route path="/admin/feeti-na-feeti" element={<FeetiNaFeetiAdminRoute />} />
            <Route path="/back-office"      element={<BackOfficeRoute />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

