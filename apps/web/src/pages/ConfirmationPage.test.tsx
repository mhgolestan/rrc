import type { ReservationDetail } from '@rrc/shared';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { SessionProvider } from '../auth/session.tsx';
import { stubFetch } from '../test/setup.ts';
import { ConfirmationPage } from './ConfirmationPage.tsx';

const reservation: ReservationDetail = {
  id: 'rsv_7KQ2M9XAD1',
  restaurantId: 'restaurant-6',
  tableId: 'restaurant-t3',
  dinerId: 'din_DEMO000001',
  partySize: 2,
  startsAt: '2026-12-04T18:00:00.000Z',
  endsAt: '2026-12-04T19:30:00.000Z',
  status: 'confirmed',
  specialRequests: null,
  createdAt: '2026-11-18T15:00:00.000Z',
  canceledAt: null,
  cancellationReason: null,
  tableLabel: 'T3',
  restaurant: {
    id: 'restaurant-6',
    name: 'Restaurant 6',
    neighborhood: 'Le Marais',
    city: 'Paris',
    timeZone: 'Europe/Paris',
    phone: '+33 1 99 00 41 77',
  },
};

function renderPage() {
  localStorage.setItem(
    'rrc.session',
    JSON.stringify({ token: 'test-token', diner: { id: 'din_DEMO000001', name: 'Sam' } }),
  );
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={[`/reservations/${reservation.id}`]}>
        <Routes>
          <Route path="/reservations/:reservationId" element={<ConfirmationPage />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </MemoryRouter>
    </SessionProvider>,
  );
}

describe('ConfirmationPage', () => {
  it("shows the booking in the restaurant's local time", async () => {
    stubFetch({ data: reservation, error: null });
    renderPage();
    expect(await screen.findByText("You're booked")).toBeInTheDocument();
    expect(screen.getByText('Friday, December 4')).toBeInTheDocument();
    expect(screen.getByTestId('reservation-time')).toHaveTextContent(/^7:00 PM/);
    expect(screen.getByText('2 guests')).toBeInTheDocument();
  });

  it('shows special requests only when present', async () => {
    stubFetch({ data: { ...reservation, specialRequests: 'High chair' }, error: null });
    renderPage();
    expect(await screen.findByTestId('special-requests')).toHaveTextContent('High chair');
  });

  it('sends the token and asks for the right reservation', async () => {
    const fetchMock = stubFetch({ data: reservation, error: null });
    renderPage();
    await screen.findByText("You're booked");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/reservations/reservations/rsv_7KQ2M9XAD1');
    expect(init.headers.Authorization).toBe('Bearer test-token');
  });

  it('shows the API error message when the reservation is missing', async () => {
    stubFetch({
      data: null,
      error: { code: 'RESERVATION_NOT_FOUND', message: 'No reservation with id rsv_7KQ2M9XAD1.' },
    });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('No reservation with id');
  });
});
