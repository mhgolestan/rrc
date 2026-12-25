import { Link } from 'react-router';
import { listRestaurants } from '../api/availability.ts';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { useApi } from '../lib/use-api.ts';

export function HomePage() {
  const restaurants = useApi(listRestaurants, 'all');

  return (
    <section>
      <div className="hero">
        <h1>Find a table tonight</h1>
        <p>Six kitchens, five time zones, one place to book.</p>
      </div>
      <ErrorBanner error={restaurants.error} />
      {restaurants.loading && <p className="muted">Loading restaurants...</p>}
      <ul className="restaurant-grid">
        {restaurants.data?.map((restaurant) => (
          <li key={restaurant.id}>
            <Link to={`/restaurants/${restaurant.id}`} className="restaurant-card">
              <span className="restaurant-cuisine">{restaurant.cuisine}</span>
              <span className="restaurant-name">{restaurant.name}</span>
              <span className="restaurant-place">
                {restaurant.neighborhood} &middot; {restaurant.city}
              </span>
              <span className="restaurant-cta">Book a table &rarr;</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
