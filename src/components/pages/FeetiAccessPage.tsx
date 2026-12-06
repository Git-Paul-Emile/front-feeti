import { Link } from 'react-router-dom';
import { Layers, QrCode, ScanLine, Users, Activity, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SEO } from '../SEO';

// Contenu limité aux fonctions présentes dans le MVP (document technique Feeti Access).
// Les fonctions prévues après le MVP (QR rotatif, carte de chaleur, alertes fraude) ne sont pas annoncées.
const FEATURES = [
  {
    icon: Layers,
    title: 'Des zones à votre mesure',
    text: 'Accès général, scène, VIP, backstage… Activez, renommez ou désactivez les zones de votre événement.',
  },
  {
    icon: Users,
    title: 'Des droits par catégorie',
    text: 'Artistes, staff, presse, partenaires, invités : chaque catégorie de participants n’entre que là où elle est autorisée.',
  },
  {
    icon: QrCode,
    title: 'Des badges QR uniques',
    text: 'Chaque participant reçoit un badge personnel. Un badge ne vaut que pour les zones qui lui sont attribuées.',
  },
  {
    icon: ScanLine,
    title: 'Un scan simple sur le terrain',
    text: 'Vos agents scannent depuis leur téléphone : accès autorisé ou refusé en un instant, à plusieurs scanners en même temps.',
  },
  {
    icon: Activity,
    title: 'Les flux en temps réel',
    text: 'Suivez depuis votre tableau de bord qui est entré, dans quelle zone et à quelle heure, avec l’historique complet.',
  },
  {
    icon: ShieldCheck,
    title: 'Moins de fraude',
    text: 'Fini les listes papier et les bracelets copiés : chaque passage est vérifié et enregistré.',
  },
];

const STEPS = [
  'Créez votre événement sur Fééti Store.',
  'Définissez vos zones et les catégories de participants.',
  'Générez les badges et confiez le scan à vos équipes.',
];

export function FeetiAccessPage() {
  const { user } = useAuth();
  const isOrganizer = user?.role === 'organizer';

  return (
    <div className="min-h-screen bg-[#f4f4f0]">
      <SEO
        title="Fééti Access — Contrôle d’accès et badges"
        description="Contrôlez l’accès à chaque zone de votre événement avec des badges QR, des droits par catégorie et un suivi des entrées en temps réel."
        keywords="contrôle d'accès événement, badges QR, accréditation, gestion des zones, Fééti Access"
      />

      <section className="bg-[#03033b] pb-24 pt-[180px] text-white">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <span className="inline-block rounded-full bg-[#16bda0] px-3 py-1 text-xs font-semibold text-[#03033b]">
            Fééti Access
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">
            Chaque personne, <span className="text-[#16bda0]">à la bonne place.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-white/70 sm:text-lg">
            Le contrôle d’accès de Fééti pour les organisateurs : zones, accréditations, badges QR et
            suivi des entrées, depuis un seul tableau de bord.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {isOrganizer ? (
              <Link to="/organizer" className="rounded-full bg-[#16bda0] px-6 py-3 text-sm font-semibold text-[#03033b] hover:bg-white">
                Ouvrir mon espace organisateur
              </Link>
            ) : (
              <Link to="/login?mode=signup" className="rounded-full bg-[#16bda0] px-6 py-3 text-sm font-semibold text-[#03033b] hover:bg-white">
                Créer un compte organisateur
              </Link>
            )}
            <Link to="/contact" className="rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:border-[#16bda0] hover:text-[#16bda0]">
              Parler à l’équipe
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight text-gray-900">Ce que Fééti Access vous apporte</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-2xl bg-white p-6 shadow-sm">
              <Icon className="h-6 w-6 text-[#16bda0]" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-gray-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="rounded-3xl bg-white p-8 shadow-sm sm:p-12 lg:grid lg:grid-cols-[1fr_1.2fr] lg:gap-12">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-gray-900">En place en trois étapes</h2>
            <p className="mt-3 text-gray-600">
              Fééti Access fonctionne avec les événements que vous publiez sur Fééti Store.
            </p>
          </div>
          <ol className="mt-8 space-y-4 lg:mt-0">
            {STEPS.map((step, index) => (
              <li key={step} className="flex items-start gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#03033b] text-sm font-semibold text-white">
                  {index + 1}
                </span>
                <p className="pt-1 text-gray-800">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
