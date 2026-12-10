import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-16-chars-long';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.GEMINI_API_KEY = '';

const mocks = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  auditLog: { count: vi.fn(), findMany: vi.fn() },
}));

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    ...mocks,
    $transaction: async (arg: any) => (Array.isArray(arg) ? Promise.all(arg) : arg(mocks)),
  },
}));

const { buildApp } = await import('../src/app.js');

const adminUser = {
  id: 'admin-1',
  name: 'Anita Verma',
  email: 'admin@smartseva.gov.in',
  role: 'ADMIN',
  jurisdiction: 'Uttar Pradesh (State)',
  active: true,
};
const officerUser = {
  id: 'officer-1',
  name: 'Priya Singh',
  email: 'priya.singh@smartseva.gov.in',
  role: 'OFFICER',
  jurisdiction: 'Lucknow Sadar Tehsil',
  active: true,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('authentication', () => {
  it('rejects a protected route with no Authorization header', async () => {
    const app = await buildApp();
    const response = await app.inject({ method: 'GET', url: '/api/dashboard/overview' });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it('rejects a token for a user that no longer exists or is inactive', async () => {
    mocks.user.findUnique.mockResolvedValue(null);
    const app = await buildApp();
    const token = app.jwt.sign({ sub: 'ghost-user' });
    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it('accepts a valid token for an active user and returns their profile', async () => {
    mocks.user.findUnique.mockResolvedValue(adminUser);
    const app = await buildApp();
    const token = app.jwt.sign({ sub: adminUser.id });
    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().user.role).toBe('ADMIN');
    await app.close();
  });
});

describe('role permission enforcement', () => {
  it('blocks an Officer from reaching the Admin-only audit log endpoint, even with a valid token', async () => {
    mocks.user.findUnique.mockResolvedValue(officerUser);
    const app = await buildApp();
    const token = app.jwt.sign({ sub: officerUser.id });
    const response = await app.inject({
      method: 'GET',
      url: '/api/audit-logs',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(403);
    await app.close();
  });

  it('allows an Admin to reach the audit log endpoint', async () => {
    mocks.user.findUnique.mockResolvedValue(adminUser);
    mocks.auditLog.count.mockResolvedValue(0);
    mocks.auditLog.findMany.mockResolvedValue([]);
    const app = await buildApp();
    const token = app.jwt.sign({ sub: adminUser.id });
    const response = await app.inject({
      method: 'GET',
      url: '/api/audit-logs',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    await app.close();
  });
});
