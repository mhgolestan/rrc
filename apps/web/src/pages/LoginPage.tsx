import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toApiRequestError, type ApiRequestError } from '../api/client.ts';
import { login, register } from '../api/reservations.ts';
import { useSession } from '../auth/session.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';

type Mode = 'login' | 'register';

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('login');
  const [error, setError] = useState<ApiRequestError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { logIn } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next')?.startsWith('/') ? params.get('next')! : '/';

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    setSubmitting(true);
    setError(null);
    try {
      const session =
        mode === 'login'
          ? await login({ email, password })
          : await register({
              email,
              password,
              name: String(form.get('name') ?? ''),
              phone: String(form.get('phone') ?? '') || undefined,
            });
      logIn(session);
      navigate(next);
    } catch (caught) {
      setError(toApiRequestError(caught));
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card">
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          onClick={() => setMode('login')}
        >
          Log in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          onClick={() => setMode('register')}
        >
          Create account
        </button>
      </div>

      <form onSubmit={onSubmit} className="stack">
        {mode === 'register' && (
          <>
            <label>
              Name
              <input name="name" autoComplete="name" required />
            </label>
            <label>
              <span>
                Phone <span className="muted">(optional)</span>
              </span>
              <input name="phone" type="tel" autoComplete="tel" />
            </label>
          </>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={mode === 'register' ? 10 : undefined}
            required
          />
        </label>
        <ErrorBanner error={error} />
        <button type="submit" className="primary" disabled={submitting}>
          {mode === 'login' ? 'Log in' : 'Create account'}
        </button>
      </form>

      {mode === 'login' && (
        <p className="muted small">
          Demo account: <code>demo@rrc.example</code> / <code>reservations-demo</code>
        </p>
      )}
    </section>
  );
}
