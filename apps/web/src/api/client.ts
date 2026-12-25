import type { ApiError, ApiResponse } from '@rrc/shared';

// Every RRC API answers with { data, error }. apiRequest returns data or throws
// an ApiRequestError carrying the error's code, so screens can switch on the code.

const SERVICE_BASES = {
  availability: '/api/availability',
  reservations: '/api/reservations',
} as const;

export type Service = keyof typeof SERVICE_BASES;

export class ApiRequestError extends Error {
  readonly code: ApiError['code'];
  readonly status: number;
  readonly details?: unknown;

  constructor(error: ApiError, status: number) {
    super(error.message);
    this.code = error.code;
    this.status = status;
    this.details = error.details;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
};

export async function apiRequest<T>(
  service: Service,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const response = await fetch(`${SERVICE_BASES[service]}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const envelope = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!envelope) {
    throw new ApiRequestError(
      { code: 'INTERNAL', message: `The ${service} service didn't answer. Is it running?` },
      response.status,
    );
  }
  if (envelope.error) throw new ApiRequestError(envelope.error, response.status);
  return envelope.data;
}

export function toApiRequestError(error: unknown): ApiRequestError {
  if (error instanceof ApiRequestError) return error;
  return new ApiRequestError(
    { code: 'INTERNAL', message: error instanceof Error ? error.message : String(error) },
    0,
  );
}
