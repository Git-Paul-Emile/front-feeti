import { Link } from 'react-router-dom';
import { Ticket, CalendarCheck, UserPlus, Share2, MessageCircle, Store } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SEO } from '../SEO';

// Barème identique à celui appliqué par le serveur (back/src/services/loyalty.service.ts).
// Toute modification du barème doit être faite aux deux endroits.
const EARNING_RULES = [
  { icon: Ticket, action: 'Acheter un billet', points: '1 point par tranche de 100 FCFA' },
  { icon: CalendarCheck, action: 'Participer à un événement', points: '200 points' },
  { icon: UserPlus, action: 'Parrainer un ami', points: '150 points à son inscription, 300 à son premier événement' },
  { icon: Share2, action: 'Partager un événement', points: '20 points (10 partages par jour au maximum)' },
  { icon: MessageCircle, action: 'Animer la communauté', points: '50 points par publication' },
  { icon: Store, action: 'Consommer chez un partenaire', points: '1 point par tranche de 1 000 FCFA' },
];

// Seuils identiques à ceux du serveur (loyalty.service.ts).
const LEVELS = [
  { name: 'Mobembo', threshold: 'Dès l’adhésion' },
  { name: 'Elengi', threshold: '500 points' },
  { name: 'Momi', threshold: '2 000 points' },
  { name: 'Mwana', threshold: '5 000 points' },
  { name: 'Boboto', threshold: '10 000 points' },
];

export function NaFeetiPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#f4f4f0]">
      <SEO
        title="Fééti Na Fééti — Le programme de fidélité"
        description="Gagnez des points à chaque billet, sortie, partage ou parrainage, et utilisez-les en réduction sur vos prochains billets Fééti."
        keywords="programme de fidélité, points, réduction billets, parrainage, Fééti Na Fééti"
      />

      <section className="bg-[#03033b] pb-24 pt-[180px] text-white">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <span className="inline-block rounded-full bg-[#16bda0] px-3 py-1 text-xs font-semibold text-[#03033b]">
            Fééti Na Fééti
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">
            Plus vous sortez, <span className="text-[#16bda0]">plus vous gagnez.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-white/70 sm:text-lg">
            Le programme de fidélité de Fééti : chaque billet, chaque sortie et chaque parrainage vous
            rapporte des points, à utiliser en réduction sur vos prochains billets.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {user ? (
              <Link to="/feeti-na-feeti" className="rounded-full bg-[#16bda0] px-6 py-3 text-sm font-semibold text-[#03033b] hover:bg-white">
                Voir mes points
              </Link>
            ) : (
              <>
                <Link to="/login?mode=signup" className="rounded-full bg-[#16bda0] px-6 py-3 text-sm font-semibold text-[#03033b] hover:bg-white">
                  Rejoindre le programme
                </Link>
                <Link
                  to="/login"
                  state={{ from: { pathname: '/feeti-na-feeti' } }}
                  className="rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:border-[#16bda0] hover:text-[#16bda0]"
                >
                  J’ai déjà un compte
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight text-gray-900">Comment gagner des points</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {EARNING_RULES.map(({ icon: Icon, action, points }) => (
            <article key={action} className="rounded-2xl bg-white p-6 shadow-sm">
              <Icon className="h-6 w-6 text-[#16bda0]" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-gray-900">{action}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">{points}</p>
            </article>
          ))}
        </div>
        <p className="mt-6 text-sm text-gray-600">
          Chaque point vaut 20 FCFA de réduction sur vos prochains billets, jusqu’à 50 % du prix du billet.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="rounded-3xl bg-white p-8 shadow-sm sm:p-12">
          <h2 className="text-3xl font-semibold tracking-tight text-gray-900">Cinq niveaux à atteindre</h2>
          <p className="mt-3 max-w-2xl text-gray-600">
            Plus vous cumulez de points, plus votre niveau monte et plus vos avantages grandissent.
          </p>
          <ol className="mt-8 flex flex-wrap gap-3">
            {LEVELS.map((level, index) => (
              <li key={level.name} className="flex items-center gap-3 rounded-full bg-[#f4f4f0] px-5 py-2.5">
                <span className="text-sm font-semibold text-[#16bda0]">{index + 1}</span>
                <span className="font-medium text-gray-900">{level.name}</span>
                <span className="text-sm text-gray-500">{level.threshold}</span>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-gray-600">
            Conditions complètes dans le{' '}
            <Link to="/legal/loyalty" className="font-semibold text-gray-900 underline underline-offset-4">
              règlement du programme
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  );
}
