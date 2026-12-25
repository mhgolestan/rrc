import { useEffect, useState } from 'react';
import { toApiRequestError, type ApiRequestError } from '../api/client.ts';

type ApiState<T> =
  | { loading: true; data?: undefined; error?: undefined }
  | { loading: false; data: T; error?: undefined }
  | { loading: false; data?: undefined; error: ApiRequestError };

/**
 * Load data for a screen. `key` must change whenever `load` would fetch something
 * different (an id, a date, a party size); the hook reloads when it does.
 */
export function useApi<T>(load: () => Promise<T>, key: string): ApiState<T> {
  const [result, setResult] = useState<{
    key: string;
    data?: T;
    error?: ApiRequestError;
  } | null>(null);

  useEffect(() => {
    let current = true;
    load().then(
      (data) => current && setResult({ key, data }),
      (error: unknown) => current && setResult({ key, error: toApiRequestError(error) }),
    );
    return () => {
      current = false;
    };
    // `key` stands in for everything `load` depends on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!result || result.key !== key) return { loading: true };
  if (result.error) return { loading: false, error: result.error };
  return { loading: false, data: result.data as T };
}
