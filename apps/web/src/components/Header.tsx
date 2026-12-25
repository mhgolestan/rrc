import { Link, NavLink } from 'react-router';
import { useSession } from '../auth/session.tsx';

export function Header() {
  const { session, logOut } = useSession();
  return (
    <header className="site-header">
      <Link to="/" className="wordmark">
        <span className="wordmark-mark">R</span>
        <span>
          RRC <small>Restaurant Reservation Co.</small>
        </span>
      </Link>
      <nav className="site-nav">
        <NavLink to="/" end>
          Restaurants
        </NavLink>
        {session ? (
          <>
            <span className="site-nav-diner">{session.diner.name}</span>
            <button type="button" className="link-button" onClick={logOut}>
              Log out
            </button>
          </>
        ) : (
          <NavLink to="/login">Log in</NavLink>
        )}
      </nav>
    </header>
  );
}
