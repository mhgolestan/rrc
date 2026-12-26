import { Link, Navigate, useParams } from 'react-router';
import { getReservation } from '../api/reservations.ts';
import { useSession } from '../auth/session.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { formatReservationDate, formatReservationTime, partyLabel } from '../lib/format.ts';
import { useApi } from '../lib/use-api.ts';

const STATUS_LABELS = {
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed',
  no_show: 'No-show',
} as const;

export function ConfirmationPage() {
  const { session } = useSession();
  const { reservationId = '' } = useParams();
  if (!session) {
    return <Navigate to={`/login?next=${encodeURIComponent(`/reservations/${reservationId}`)}`} />;
  }
  return <Confirmation token={session.token} reservationId={reservationId} />;
}

function Confirmation({ token, reservationId }: { token: string; reservationId: string }) {
  const reservation = useApi(() => getReservation(token, reservationId), reservationId);

  if (reservation.loading) return <p className="muted">Loading your reservation...</p>;
  if (reservation.error) return <ErrorBanner error={reservation.error} />;

  const { restaurant, startsAt, partySize, tableLabel, status, id, specialRequests } =
    reservation.data;
  return (
    <article className="confirmation">
      <p className={`status status-${status}`}>{STATUS_LABELS[status]}</p>
      <h1>{status === 'confirmed' ? "You're booked" : 'Your reservation'}</h1>
      <p className="confirmation-restaurant">
        <Link to={`/restaurants/${restaurant.id}`}>{restaurant.name}</Link>
        <span className="muted">
          {restaurant.neighborhood} &middot; {restaurant.city}
        </span>
      </p>

      <dl className="confirmation-details">
        <div>
          <dt>Date</dt>
          <dd>{formatReservationDate(startsAt, restaurant.timeZone)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd data-testid="reservation-time">
            {formatReservationTime(startsAt, restaurant.timeZone)}
          </dd>
        </div>
        <div>
          <dt>Party</dt>
          <dd>{partyLabel(partySize)}</dd>
        </div>
        <div>
          <dt>Table</dt>
          <dd>{tableLabel}</dd>
        </div>
        {specialRequests && (
          <div>
            <dt>Special requests</dt>
            <dd data-testid="special-requests">{specialRequests}</dd>
          </div>
        )}
      </dl>

      <p className="muted small">
        Need to change something? Call {restaurant.name} at {restaurant.phone}. Confirmation{' '}
        <code>{id}</code>
      </p>
    </article>
  );
}
