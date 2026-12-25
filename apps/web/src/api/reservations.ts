import type {
  AuthSession,
  CreateReservationBody,
  LoginBody,
  RegisterDinerBody,
  ReservationDetail,
} from '@rrc/shared';
import { apiRequest } from './client.ts';

export function login(body: LoginBody): Promise<AuthSession> {
  return apiRequest('reservations', '/auth/login', { method: 'POST', body });
}

export function register(body: RegisterDinerBody): Promise<AuthSession> {
  return apiRequest('reservations', '/auth/register', { method: 'POST', body });
}

export function createReservation(
  token: string,
  body: CreateReservationBody,
): Promise<ReservationDetail> {
  return apiRequest('reservations', '/reservations', { method: 'POST', body, token });
}

export function getReservation(token: string, reservationId: string): Promise<ReservationDetail> {
  return apiRequest('reservations', `/reservations/${encodeURIComponent(reservationId)}`, {
    token,
  });
}
