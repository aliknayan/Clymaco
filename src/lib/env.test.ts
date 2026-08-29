import { afterEach, describe, expect, it, vi } from 'vitest';

const base = { DATABASE_URL: 'postgresql://user:pw@localhost:5432/clymaco' };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function loadEnv(vars: Record<string, string>) {
  vi.resetModules();
  vi.stubEnv('DATABASE_URL', '');
  for (const [key, value] of Object.entries(vars)) vi.stubEnv(key, value);
  return import('./env');
}

describe('serverEnv', () => {
  it('accepts a minimal valid environment and defaults APP_ENV', async () => {
    const { serverEnv } = await loadEnv(base);
    const env = serverEnv();
    expect(env.DATABASE_URL).toBe(base.DATABASE_URL);
    expect(env.APP_ENV).toBe('development');
  });

  it('throws with a named variable when DATABASE_URL is missing', async () => {
    const { serverEnv } = await loadEnv({ DATABASE_URL: '' });
    expect(() => serverEnv()).toThrowError(/DATABASE_URL/);
  });

  it('rejects an unknown APP_ENV', async () => {
    const { serverEnv } = await loadEnv({ ...base, APP_ENV: 'staging' });
    expect(() => serverEnv()).toThrowError(/APP_ENV/);
  });
});
