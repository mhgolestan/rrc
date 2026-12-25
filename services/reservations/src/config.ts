import { loadRootEnv, requireEnv } from '@rrc/db';

export type Config = {
  port: number;
  databaseUrl: string;
  sessionSecret: string;
  notifyApiKey: string;
};

export function loadConfig(): Config {
  loadRootEnv();
  return {
    databaseUrl: requireEnv('DATABASE_URL'),
    sessionSecret: requireEnv('SESSION_SECRET'),
    notifyApiKey: requireEnv('NOTIFY_API_KEY'),
    port: Number(process.env.RESERVATIONS_PORT ?? 4001),
  };
}
