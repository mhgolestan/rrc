import type { ApiRequestError } from '../api/client.ts';

export function ErrorBanner({ error }: { error: ApiRequestError | null | undefined }) {
  if (!error) return null;
  return (
    <p className="error-banner" role="alert">
      {error.message}
    </p>
  );
}
