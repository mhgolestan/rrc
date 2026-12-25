import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="empty-state">
      <h1>Nothing on the menu here</h1>
      <p>
        <Link to="/">Back to restaurants</Link>
      </p>
    </section>
  );
}
