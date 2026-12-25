import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { migrate, openDatabase, REPO_ROOT } from '@rrc/db';
import { seed } from '@rrc/db/seed';
import type { TestProject } from 'vitest/node';

// Starts both services as real Node processes against a throwaway SQLite file,
// the same way `npm run dev` starts them, and stops them when the suite is done.

declare module 'vitest' {
  export interface ProvidedContext {
    reservationsUrl: string;
    availabilityUrl: string;
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' && address ? address.port : 0));
    });
  });
}

async function waitForHealth(url: string, child: ChildProcess, output: string[]): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Service exited with code ${child.exitCode}:\n${output.join('')}`);
    }
    try {
      const response = await fetch(`${url}/health`);
      if (response.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${url}/health:\n${output.join('')}`);
}

export default async function setup(project: TestProject) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rrc-e2e-'));
  const databaseUrl = `file:${path.join(dir, 'rrc.db')}`;

  const db = openDatabase(databaseUrl);
  migrate(db);
  seed(db);
  db.close();

  const [reservationsPort, availabilityPort] = await Promise.all([freePort(), freePort()]);
  const env = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    RESERVATIONS_PORT: String(reservationsPort),
    AVAILABILITY_PORT: String(availabilityPort),
    SESSION_SECRET: 'e2e-session-secret',
    NOTIFY_API_KEY: 'ntf_e2e_not_real',
  };

  const children: ChildProcess[] = [];
  const start = async (service: string, port: number) => {
    const output: string[] = [];
    const child = spawn(
      process.execPath,
      [path.join(REPO_ROOT, 'services', service, 'src/index.ts')],
      {
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    child.stdout?.on('data', (chunk) => output.push(String(chunk)));
    child.stderr?.on('data', (chunk) => output.push(String(chunk)));
    children.push(child);
    const url = `http://localhost:${port}`;
    await waitForHealth(url, child, output);
    return url;
  };

  const [reservationsUrl, availabilityUrl] = await Promise.all([
    start('reservations', reservationsPort),
    start('availability', availabilityPort),
  ]);
  project.provide('reservationsUrl', reservationsUrl);
  project.provide('availabilityUrl', availabilityUrl);

  return () => {
    for (const child of children) child.kill();
    rmSync(dir, { recursive: true, force: true });
  };
}
