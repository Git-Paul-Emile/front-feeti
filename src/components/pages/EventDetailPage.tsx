import { useState, useEffect } from 'react';
import { SEO } from '../SEO';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Separator } from '../ui/separator';
import { EventPromotionBadge, isEventPromotionActive } from '../PromotionBadge';
import PromotionAPI, { type PackConfig } from '../../services/api/PromotionAPI';
import {
  Calendar,
  MapPin,
  Users,
  Clock,
  Share2,
  Heart,
  Eye,
  Ticket,
  ArrowLeft,
  Info,
  Shield,
  Play
} from 'lucide-react';
import { ImageWithFallback } from '../figma/ImageWithFallback';
import { toast } from 'sonner';
import EventsBackendAPI from '../../services/api/EventsBackendAPI';
import TicketAPI from '../../services/api/TicketAPI';
import { loyaltyApi } from '../../api/loyalty';

interface Event {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  image: string;
  price: number;
  currency: string;
  category: string;
  attendees: number;
  maxAttendees: number;
  duration?: string;
  isLive: boolean;
  streamUrl?: string | null;
  videoUrl?: string | null;
  organizer: string;
  organizerName?: string;
  source?: 'feeti2' | 'feetiplay';
  isReplay?: boolean;
  externalUrl?: string;
  promotionType?: string | null;
  promotionStatus?: string | null;
  promotionStartDate?: string | null;
  promotionEndDate?: string | null;
}

const FEETIPLAY_URL = ((import.meta as any).env?.VITE_FEETIPLAY_URL ?? '').trim();

interface EventDetailPageProps {
  event: Event;
  onBack: () => void;
  onPurchase: (eventId: string) => void;
  onStreamWatch: (eventId: string) => void;
  currentUser: any;
}

export function EventDetailPage({ event, onBack, onPurchase, onStreamWatch, currentUser }: EventDetailPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isFavorited, setIsFavorited] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [packConfig, setPackConfig] = useState<PackConfig | null>(null);

  // Charger la config du pack si l'événement a une promotion active
  useEffect(() => {
    if (isEventPromotionActive(event) && event.promotionType) {
      PromotionAPI.getPackConfigs()
        .then(configs => {
          const cfg = configs.find(c => c.type === event.promotionType);
          setPackConfig(cfg ?? null);
        })
        .catch(() => {});
    }
  }, [event.promotionType, event.promotionStatus]);
  const [selectedTickets, setSelectedTickets] = useState(1);
  const [userTicketCount, setUserTicketCount] = useState(0);
  const MAX_TICKETS_PER_EVENT = 3;
  const isFeetiPlayEvent = event.source === 'feetiplay';
  const canWatchNow = event.isLive || !!event.videoUrl || !!event.streamUrl || !!event.isReplay;
  const externalEventUrl = event.externalUrl ?? (FEETIPLAY_URL ? `${FEETIPLAY_URL}/event/${event.id}` : undefined);

  // Charger l'état favori depuis l'API au montage (si connecté)
  useEffect(() => {
    if (isFeetiPlayEvent) {
      setIsFavorited(false);
      return;
    }
    if (!currentUser?.id) return;
    EventsBackendAPI.checkFavorite(event.id)
      .then(setIsFavorited)
      .catch(() => {});
  }, [currentUser?.id, event.id, isFeetiPlayEvent]);

  // Charger le nombre de billets déjà achetés par l'utilisateur pour cet événement
  useEffect(() => {
    if (!currentUser?.id || isFeetiPlayEvent) return;
    TicketAPI.getMyTickets()
      .then(tickets => {
        const count = tickets.filter(t => t.eventId === event.id).length;
        setUserTicketCount(count);
      })
      .catch(() => {});
  }, [currentUser?.id, event.id, isFeetiPlayEvent]);

  const toggleFavorite = async () => {
    if (isFeetiPlayEvent) {
      if (externalEventUrl) {
        window.open(externalEventUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    if (!currentUser) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setFavoriteLoading(true);
    try {
      const result = await EventsBackendAPI.toggleFavorite(event.id);
      setIsFavorited(result.isFavorited);
      toast.success(result.isFavorited ? 'Ajouté aux favoris' : 'Retiré des favoris');
    } catch {
      toast.error('Erreur lors de la mise à jour des favoris');
    } finally {
      setFavoriteLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  };

  const formatPrice = (price: number, currency: string) => {
    if (price === 0) return 'Gratuit';
    if (currency === 'FCFA') {
      return new Intl.NumberFormat('fr-FR').format(price) + ' FCFA';
    }
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: currency
    }).format(price);
  };

  const isUpcoming = new Date(event.date) > new Date();
  const isSoldOut = event.attendees >= event.maxAttendees;
  const availableTickets = event.maxAttendees - event.attendees;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: event.title,
          text: event.description,
          url: window.location.href,
        });
      } catch {
        return; // partage annulé : aucun point crédité
      }
    } else {
      const url = window.location.href;
      let copied = false;
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        // Secours pour les navigateurs qui refusent l'API presse-papiers
        const area = document.createElement('textarea');
        area.value = url;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        try { copied = document.execCommand('copy'); } catch { copied = false; }
        area.remove();
      }
      if (copied) {
        toast.success('Lien de l\'événement copié');
      } else {
        toast.info(`Copiez ce lien pour partager : ${url}`);
        return;
      }
    }
    // Créditer les points de partage Feeti Na Feeti
    if (currentUser) {
      loyaltyApi.shareEvent(event.id)
        .then((res: any) => {
          const pts = res?.data?.points;
          if (pts) toast.success(`+${pts} points Feeti Na Feeti pour ce partage`);
        })
        .catch((err: any) => {
          const msg = err?.response?.data?.message;
          if (msg) toast.info(msg);
        });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <SEO
        title={event.title}
        description={event.description?.slice(0, 160) || `Achetez vos billets pour ${event.title} sur Feeti.`}
        url={`https://www.feetistore.com/events/${event.id}`}
        image={event.image || undefined}
        type="article"
        keywords={`${event.title}, billets, événement, ${event.location || 'afrique'}`}
      />
      {/* Header with back button */}
      <div className="bg-white border-b border-gray-200 sticky top-16 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Button
            variant="ghost"
            onClick={onBack}
            className="flex items-center space-x-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour aux événements</span>
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Hero Image */}
            <div className="relative">
              <ImageWithFallback
                src={event.image}
                alt={event.title}
                className="w-full h-64 md:h-96 object-cover rounded-xl"
              />
              {/* Badges superposés en haut à gauche */}
              <div className="absolute top-4 left-4 flex flex-col gap-2">
                {event.isLive && (
                  <Badge className="bg-red-600 text-white px-3 py-1">
                    <Eye className="w-4 h-4 mr-2" />
                    EN DIRECT
                  </Badge>
                )}
              </div>
              <Badge
                variant="secondary"
                className="absolute top-4 right-4 bg-white/90 text-gray-700"
              >
                {event.category}
              </Badge>
            </div>

            {/* Event Info */}
            <div className="bg-white rounded-xl p-6 border border-gray-200">

              {/* Bandeau promotion actif */}
              {isEventPromotionActive(event) && event.promotionType && (
                <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <EventPromotionBadge promotionType={event.promotionType as any} size="sm" />
                    <span className="text-sm font-medium text-amber-800">Événement mis en avant</span>
                  </div>
                  {packConfig && packConfig.advantages.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {packConfig.advantages.map((adv, i) => (
                        <span key={i} className="text-xs bg-white border border-amber-200 text-amber-700 rounded-full px-2 py-0.5">
                          {adv}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h1 className="text-3xl font-bold text-gray-900 mb-2">
                    {event.title}
                  </h1>
                  <p className="text-gray-600 mb-4">
                    Organisé par <span className="font-medium text-indigo-600">{event.organizer}</span>
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={toggleFavorite}
                    disabled={favoriteLoading}
                    className={isFavorited ? 'text-red-600 border-red-200' : ''}
                  >
                    <Heart className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleShare}>
                    <Share2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Quick Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="flex items-center space-x-3">
                  <Calendar className="w-5 h-5 text-indigo-600" />
                  <div>
                    <p className="font-medium text-gray-900">{formatDate(event.date)}</p>
                    <p className="text-sm text-gray-600">à partir de {event.time}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <MapPin className="w-5 h-5 text-indigo-600" />
                  <div>
                    <p className="font-medium text-gray-900">{event.location}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <Users className="w-5 h-5 text-indigo-600" />
                  <div>
                    <p className="font-medium text-gray-900">
                      {event.attendees} participants
                    </p>
                    <p className="text-sm text-gray-600">
                      {availableTickets} places restantes
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  <div>
                    <p className="font-medium text-gray-900">Durée estimée</p>
                    <p className="text-sm text-gray-600">
                      {event.duration ? event.duration : 'Non précisée'}
                    </p>
                  </div>
                </div>
              </div>

              <Separator className="my-6" />

              {/* Description */}
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-4">
                  À propos de cet événement
                </h3>
                <div className="prose prose-gray max-w-none">
                  <p className="text-gray-700 leading-relaxed">
                    {event.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Additional Info */}
            <div className="bg-white rounded-xl p-6 border border-gray-200">
              <h3 className="text-xl font-semibold text-gray-900 mb-4">
                Informations pratiques
              </h3>

              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <Info className="w-5 h-5 text-indigo-600 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-gray-900">Conditions d'accès</h4>
                    <p className="text-sm text-gray-600">
                      Présentation obligatoire du billet (numérique ou imprimé) et d'une pièce d'identité
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Shield className="w-5 h-5 text-indigo-600 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-gray-900">Politique d'annulation</h4>
                    <p className="text-sm text-gray-600">
                      Remboursement intégral jusqu'à 48h avant l'événement
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Ticket className="w-5 h-5 text-indigo-600 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-gray-900">Type de billets</h4>
                    <p className="text-sm text-gray-600">
                      Billets électroniques avec QR code - Pas de billets physiques
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar - Ticket Purchase */}
          <div className="lg:col-span-1">
            <div className="sticky top-32">
              <Card className="border-gray-200">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Réserver</span>
                    {event.isLive && (
                      <Badge variant="destructive" className="text-xs">
                        <Eye className="w-3 h-3 mr-1" />
                        LIVE
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="text-center">
                    <p className="text-3xl font-bold text-indigo-600">
                      {formatPrice(event.price, event.currency)}
                    </p>
                    <p className="text-sm text-gray-600">par personne</p>
                  </div>

                  {isUpcoming && !isSoldOut && (
                    <div className="space-y-4">
                      {currentUser && !isFeetiPlayEvent && userTicketCount > 0 && (
                        <div className="bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2 text-sm text-indigo-700">
                          Vous avez déjà <strong>{userTicketCount}</strong> billet{userTicketCount > 1 ? 's' : ''} pour cet événement
                          {userTicketCount >= MAX_TICKETS_PER_EVENT
                            ? ' (limite atteinte)'
                            : ` (${MAX_TICKETS_PER_EVENT - userTicketCount} achat${MAX_TICKETS_PER_EVENT - userTicketCount > 1 ? 's' : ''} restant${MAX_TICKETS_PER_EVENT - userTicketCount > 1 ? 's' : ''})`
                          }
                        </div>
                      )}

                      {(!currentUser || isFeetiPlayEvent || userTicketCount < MAX_TICKETS_PER_EVENT) && (
                        <>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Nombre de billets
                            </label>
                            <select
                              value={selectedTickets}
                              onChange={(e) => setSelectedTickets(Number(e.target.value))}
                              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            >
                              {[...Array(Math.min(10, availableTickets, MAX_TICKETS_PER_EVENT - userTicketCount))].map((_, i) => (
                                <option key={i + 1} value={i + 1}>
                                  {i + 1} billet{i > 0 ? 's' : ''}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="bg-gray-50 p-4 rounded-lg">
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-sm text-gray-600">
                                {selectedTickets} × {formatPrice(event.price, event.currency)}
                              </span>
                              <span className="font-medium">
                                {formatPrice(event.price * selectedTickets, event.currency)}
                              </span>
                            </div>
                            <Separator className="my-2" />
                            <div className="flex justify-between items-center font-bold">
                              <span>Total</span>
                              <span className="text-indigo-600">
                                {formatPrice(event.price * selectedTickets, event.currency)}
                              </span>
                            </div>
                          </div>

                          <Button
                            onClick={() => {
                              if (isFeetiPlayEvent && canWatchNow) {
                                onStreamWatch(event.id);
                                return;
                              }
                              if (currentUser && userTicketCount >= MAX_TICKETS_PER_EVENT) {
                                toast.error(`Limite atteinte : maximum ${MAX_TICKETS_PER_EVENT} billets par événement`);
                                return;
                              }
                              onPurchase(event.id);
                            }}
                            className="w-full bg-indigo-600 hover:bg-indigo-700"
                            size="lg"
                            disabled={!currentUser && !isFeetiPlayEvent}
                          >
                            {isFeetiPlayEvent
                              ? (event.isReplay ? 'Voir le replay' : 'Regarder maintenant')
                              : (!currentUser
                                ? 'Connectez-vous pour réserver'
                                : userTicketCount > 0
                                  ? 'Achat supplémentaire'
                                  : 'Réserver maintenant'
                              )}
                          </Button>
                        </>
                      )}

                      {currentUser && !isFeetiPlayEvent && userTicketCount >= MAX_TICKETS_PER_EVENT && (
                        <Button disabled className="w-full" size="lg" variant="outline">
                          Limite de {MAX_TICKETS_PER_EVENT} billets atteinte
                        </Button>
                      )}

                      <div className="text-xs text-gray-500 text-center space-y-1">
                        {isFeetiPlayEvent ? (
                          <>
                            <p>Lecture intégrée depuis le catalogue FeetiPlay</p>
                            <p>L'expérience visuelle reste celle de Feeti</p>
                          </>
                        ) : (
                          <>
                            <p>Paiement sécurisé par Stripe</p>
                            <p>Billets envoyés reçus instantanément</p>
                          </>
                        )}
                      </div>

                      {canWatchNow && (
                        <Button
                          onClick={() => onStreamWatch(event.id)}
                          variant="outline"
                          className="w-full border-red-200 text-red-600 hover:bg-red-50"
                          size="lg"
                        >
                          <Play className="w-4 h-4 mr-2" />
                          {event.isReplay ? 'Voir le replay' : 'Voir le Live'}
                        </Button>
                      )}

                      {canWatchNow && externalEventUrl && (
                        <a
                          href={externalEventUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block"
                        >
                          <Button
                            variant="outline"
                            className="w-full border-purple-300 text-purple-700 hover:bg-purple-50"
                            size="lg"
                          >
                            <Play className="w-4 h-4 mr-2" />
                            {event.isReplay ? 'Ouvrir le replay sur FeetiPlay' : 'Regarder sur FeetiPlay'}
                          </Button>
                        </a>
                      )}
                    </div>
                  )}

                  {isSoldOut && (
                    <div className="text-center py-4">
                      <p className="text-red-600 font-medium mb-2">Événement complet</p>
                      <p className="text-sm text-gray-600">
                        Cet événement affiche complet. Vous pouvez vous inscrire sur liste d'attente.
                      </p>
                      <Button variant="outline" className="w-full mt-4">
                        Liste d'attente
                      </Button>
                    </div>
                  )}

                  {!isUpcoming && (
                    <div className="text-center py-4">
                      <p className="text-gray-600 font-medium mb-2">Événement terminé</p>
                      <p className="text-sm text-gray-600">
                        Cet événement a déjà eu lieu.
                      </p>
                      {canWatchNow && externalEventUrl && (
                        <a
                          href={externalEventUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block mt-4"
                        >
                          <Button
                            variant="outline"
                            className="w-full border-purple-300 text-purple-700 hover:bg-purple-50"
                          >
                            <Play className="w-4 h-4 mr-2" />
                            {event.isReplay ? 'Voir le replay sur FeetiPlay' : 'Voir sur FeetiPlay'}
                          </Button>
                        </a>
                      )}
                      {canWatchNow && (
                        <Button
                          onClick={() => onStreamWatch(event.id)}
                          variant="outline"
                          className="w-full mt-4 border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <Play className="w-4 h-4 mr-2" />
                          {event.isReplay ? 'Voir le replay' : 'Voir le Live'}
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Organizer Info */}
              <Card className="mt-6 border-gray-200">
                <CardContent className="p-4">
                  <h4 className="font-medium text-gray-900 mb-3">Organisateur</h4>
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-indigo-600 font-semibold text-lg">
                        {event.organizer[0]?.toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{event.organizer}</p>
                      <p className="text-sm text-gray-500">Organisateur vérifié</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
