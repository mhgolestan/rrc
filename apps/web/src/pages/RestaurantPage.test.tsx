import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { SessionProvider } from '../auth/session.tsx';
import { stubFetch } from '../test/setup.ts';
import { RestaurantPage } from './RestaurantPage.tsx';

const restaurant = {
  id: 'restaurant-6',
  name: 'Restaurant 6',
  cuisine: 'French',
  neighborhood: 'Le Marais',
  city: 'Paris',
  timeZone: 'Europe/Paris',
  phone: '+33 1 99 00 41 77',
  hours: [],
};

const availability = (partySize: number, maxPartySize: number) => ({
  restaurantId: restaurant.id,
  date: '2026-12-04',
  timeZone: restaurant.timeZone,
  partySize,
  maxPartySize,
  closed: false,
  slots: [],
});

function renderPage() {
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={[`/restaurants/${restaurant.id}`]}>
        <Routes>
          <Route path="/restaurants/:restaurantId" element={<RestaurantPage />} />
        </Routes>
      </MemoryRouter>
    </SessionProvider>,
  );
}

describe('RestaurantPage party size', () => {
  it('offers parties from 1 to 20', async () => {
    stubFetch({ data: restaurant, error: null }, { data: availability(2, 8), error: null });
    renderPage();
    const select = await screen.findByLabelText('Party size');
    const options = screen.getAllByRole('option') as HTMLOptionElement[];
    expect(options.map((o) => o.value)).toEqual(
      Array.from({ length: 20 }, (_, i) => String(i + 1)),
    );
    expect(select).toHaveValue('2');
  });

  it('tells the diner to call when the party is above the largest table', async () => {
    stubFetch(
      { data: restaurant, error: null },
      { data: availability(2, 8), error: null },
      { data: availability(20, 8), error: null },
    );
    renderPage();
    await userEvent.selectOptions(await screen.findByLabelText('Party size'), '20');
    const message = await screen.findByText(/can't seat a party of 20 online/);
    expect(message).toHaveTextContent('call the restaurant');
    expect(message).toHaveTextContent('up to 8');
    expect(screen.queryByText(/No open tables left/)).not.toBeInTheDocument();
  });

  it('says closed, not call us, for a large party on a closed day', async () => {
    stubFetch(
      { data: restaurant, error: null },
      { data: availability(2, 8), error: null },
      { data: { ...availability(20, 8), closed: true }, error: null },
    );
    renderPage();
    await userEvent.selectOptions(await screen.findByLabelText('Party size'), '20');
    expect(await screen.findByText(/is closed on/)).toBeInTheDocument();
    expect(screen.queryByText(/can't seat a party/)).not.toBeInTheDocument();
  });

  it('shows the ordinary no-open-tables message when the restaurant has no tables', async () => {
    stubFetch({ data: restaurant, error: null }, { data: availability(2, 0), error: null });
    renderPage();
    expect(await screen.findByText(/No open tables left on this day/)).toBeInTheDocument();
    expect(screen.queryByText(/up to 0/)).not.toBeInTheDocument();
  });

  it('keeps the no-open-tables message for a party that fits', async () => {
    stubFetch({ data: restaurant, error: null }, { data: availability(2, 8), error: null });
    renderPage();
    expect(await screen.findByText(/No open tables left on this day/)).toBeInTheDocument();
  });
});
