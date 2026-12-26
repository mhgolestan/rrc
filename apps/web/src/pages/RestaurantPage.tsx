import {
  addDays,
  restaurantToday,
  weekdayOf,
  type RestaurantWithHours,
  type TimeSlot,
} from '@rrc/shared';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { getAvailability, getRestaurant } from '../api/availability.ts';
import { toApiRequestError, type ApiRequestError } from '../api/client.ts';
import { createReservation } from '../api/reservations.ts';
import { useSession } from '../auth/session.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { SlotPicker } from '../components/SlotPicker.tsx';
import { formatCalendarDate, formatClock, partyLabel, WEEKDAY_NAMES } from '../lib/format.ts';
import { useApi } from '../lib/use-api.ts';

const PARTY_SIZES = Array.from({ length: 20 }, (_, i) => i + 1);

export function RestaurantPage() {
  const { restaurantId = '' } = useParams();
  const restaurant = useApi(() => getRestaurant(restaurantId), restaurantId);

  if (restaurant.loading) return <p className="muted">Loading...</p>;
  if (restaurant.error) return <ErrorBanner error={restaurant.error} />;
  return <Booking restaurant={restaurant.data} />;
}

function Booking({ restaurant }: { restaurant: RestaurantWithHours }) {
  const today = restaurantToday(restaurant.timeZone);
  const [date, setDate] = useState(today);
  const [partySize, setPartySize] = useState(2);
  const [specialRequests, setSpecialRequests] = useState('');

  return (
    <div className="restaurant-layout">
      <section>
        <p className="restaurant-cuisine">{restaurant.cuisine}</p>
        <h1>{restaurant.name}</h1>
        <p className="muted">
          {restaurant.neighborhood} &middot; {restaurant.city} &middot; {restaurant.phone}
        </p>

        <form className="booking-form" onSubmit={(event) => event.preventDefault()}>
          <label>
            Date
            <input
              type="date"
              value={date}
              min={today}
              max={addDays(today, 60)}
              onChange={(event) => setDate(event.target.value || today)}
            />
          </label>
          <label>
            Party size
            <select
              value={partySize}
              onChange={(event) => setPartySize(Number(event.target.value))}
            >
              {PARTY_SIZES.map((size) => (
                <option key={size} value={size}>
                  {partyLabel(size)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Special requests (optional)
            <textarea
              value={specialRequests}
              maxLength={500}
              placeholder="High chair, food allergy, ..."
              onChange={(event) => setSpecialRequests(event.target.value)}
            />
          </label>
        </form>

        <Slots
          restaurant={restaurant}
          date={date}
          partySize={partySize}
          specialRequests={specialRequests}
        />
      </section>

      <aside className="hours-card">
        <h2>Hours</h2>
        <p className="muted small">Local time in {restaurant.city}</p>
        <dl>
          {WEEKDAY_NAMES.map((name, weekday) => {
            const hours = restaurant.hours.find((h) => h.weekday === weekday);
            return (
              <div key={name} className="hours-row">
                <dt>{name}</dt>
                <dd>
                  {hours ? `${formatClock(hours.opens)} - ${formatClock(hours.closes)}` : 'Closed'}
                </dd>
              </div>
            );
          })}
        </dl>
      </aside>
    </div>
  );
}

function Slots({
  restaurant,
  date,
  partySize,
  specialRequests,
}: {
  restaurant: RestaurantWithHours;
  date: string;
  partySize: number;
  specialRequests: string;
}) {
  const navigate = useNavigate();
  const { session } = useSession();
  const [pending, setPending] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<ApiRequestError | null>(null);

  const availability = useApi(
    () => getAvailability(restaurant.id, date, partySize),
    `${restaurant.id}|${date}|${partySize}`,
  );

  async function book(slot: TimeSlot) {
    if (!session) {
      navigate(`/login?next=${encodeURIComponent(`/restaurants/${restaurant.id}`)}`);
      return;
    }
    setPending(slot.startsAt);
    setBookingError(null);
    try {
      const reservation = await createReservation(session.token, {
        restaurantId: restaurant.id,
        startsAt: slot.startsAt,
        partySize,
        specialRequests: specialRequests || null,
      });
      navigate(`/reservations/${reservation.id}`);
    } catch (error) {
      setBookingError(toApiRequestError(error));
      setPending(null);
    }
  }

  if (availability.loading) return <p className="muted">Checking tables...</p>;
  if (availability.error) return <ErrorBanner error={availability.error} />;

  const { closed, slots, maxPartySize } = availability.data;
  return (
    <div className="slots">
      <h2>
        {formatCalendarDate(date)} &middot; {partyLabel(partySize)}
      </h2>
      <ErrorBanner error={bookingError} />
      {closed ? (
        <p className="empty-state">
          {restaurant.name} is closed on {WEEKDAY_NAMES[weekdayOf(date)]}s. Try another day.
        </p>
      ) : maxPartySize > 0 && partySize > maxPartySize ? (
        <p className="empty-state">
          We can't seat a party of {partySize} online. Please call the restaurant on{' '}
          {restaurant.phone}. {restaurant.name} seats parties of up to {maxPartySize} online.
        </p>
      ) : slots.length === 0 ? (
        <p className="empty-state">No open tables left on this day. Try another day.</p>
      ) : (
        <SlotPicker slots={slots} timeZone={restaurant.timeZone} pending={pending} onPick={book} />
      )}
    </div>
  );
}
