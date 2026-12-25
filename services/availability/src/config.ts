import { loadRootEnv, requireEnv } from '@rrc/db';

export type Config = {
  port: number;
  databaseUrl: string;
};

export function loadConfig(): Config {
  loadRootEnv();
  return {
    databaseUrl: requireEnv('DATABASE_URL'),
    port: Number(process.env.AVAILABILITY_PORT ?? 4002),
  };
}
