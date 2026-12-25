import type { AuthSession } from '@rrc/shared';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

// The logged-in diner and their token, kept in localStorage so a refresh keeps you logged in.

const STORAGE_KEY = 'rrc.session';

type SessionContextValue = {
  session: AuthSession | null;
  logIn: (session: AuthSession) => void;
  logOut: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

function readStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(readStoredSession);

  const logIn = useCallback((next: AuthSession) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const logOut = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
  }, []);

  const value = useMemo(() => ({ session, logIn, logOut }), [session, logIn, logOut]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
