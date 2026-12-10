import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-16-chars-long';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.GEMINI_API_KEY = '';

const mocks = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), findMany: vi.fn() },
  application: { findUnique: vi.fn(), count: vi.fn(), create: vi.fn() },
  applicationHistory: { create: vi.fn() },
  auditLog: { create: vi.fn(), count: vi.fn(), findMany: vi.fn() },
}));

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    ...mocks,
    $transaction: async (arg: any) => (Array.isArray(arg) ? Promise.all(arg) : arg(mocks)),
  },
}));

const { buildApp } = await import('../src/app.js');

const supervisorLucknow = {
  id: 'sup-1',
  name: 'Rajeev Mishra',
  email: 'supervisor@smartseva.gov.in',
  role: 'SUPERVISOR',
  jurisdiction: 'Lucknow Sadar Tehsil',
  active: true,
};
const adminUser = {
  id: 'admin-1',
  name: 'Anita Verma',
  email: 'admin@smartseva.gov.in',
  role: 'ADMIN',
  jurisdiction: 'Uttar Pradesh (State)',
  active: true,
};

const validApplicationBody = {
  applicantName: 'Ramesh Chandra Gupta',
  fatherOrHusbandName: 'Shyam Lal Gupta',
  phone: '9876543210',
  address: '1 Civil Lines, Lucknow',
  purpose: 'OTHER',
  occupation: 'Farmer',
  declaredAnnualIncome: 50000,
  familyMemberCount: 2,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('POST /api/applications - jurisdiction boundary', () => {
  it('rejects a Supervisor creating an application outside their own jurisdiction (403)', async () => {
    mocks.user.findUnique.mockResolvedValue(supervisorLucknow);
    const app = await buildApp();
    const token = app.jwt.sign({ sub: supervisorLucknow.id });

    const response = await app.inject({
      method: 'POST',
      url: '/api/applications',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...validApplicationBody, jurisdiction: 'Varanasi Sadar Tehsil' },
    });

    expect(response.statusCode).toBe(403);
    expect(mocks.application.create).not.toHaveBeenCalled();
    await app.close();
  });

  it('allows a Supervisor to create an application within their own jurisdiction', async () => {
    mocks.user.findUnique.mockResolvedValue(supervisorLucknow);
    mocks.application.count.mockResolvedValue(0);
    mocks.application.create.mockResolvedValue({ id: 'app-1', applicationNumber: 'INC-UP-2026-000001' });
    const app = await buildApp();
    const token = app.jwt.sign({ sub: supervisorLucknow.id });

    const response = await app.inject({
      method: 'POST',
      url: '/api/applications',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...validApplicationBody, jurisdiction: 'Lucknow Sadar Tehsil' },
    });

    expect(response.statusCode).toBe(201);
    expect(mocks.application.create).toHaveBeenCalled();
    await app.close();
  });

  it('allows an Admin to create an application in any jurisdiction', async () => {
    mocks.user.findUnique.mockResolvedValue(adminUser);
    mocks.application.count.mockResolvedValue(0);
    mocks.application.create.mockResolvedValue({ id: 'app-2', applicationNumber: 'INC-UP-2026-000002' });
    const app = await buildApp();
    const token = app.jwt.sign({ sub: adminUser.id });

    const response = await app.inject({
      method: 'POST',
      url: '/api/applications',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...validApplicationBody, jurisdiction: 'Varanasi Sadar Tehsil' },
    });

    expect(response.statusCode).toBe(201);
    await app.close();
  });
});

describe('GET /api/users - Supervisor jurisdiction scope', () => {
  it("forces the query to the Supervisor's own jurisdiction, ignoring a client-supplied jurisdiction filter", async () => {
    mocks.user.findUnique.mockResolvedValue(supervisorLucknow);
    mocks.user.findMany.mockResolvedValue([]);
    const app = await buildApp();
    const token = app.jwt.sign({ sub: supervisorLucknow.id });

    const response = await app.inject({
      method: 'GET',
      url: '/api/users?jurisdiction=Varanasi+Sadar+Tehsil',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(mocks.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ jurisdiction: 'Lucknow Sadar Tehsil' }) }),
    );
    await app.close();
  });

  it("does not restrict an Admin's query by jurisdiction", async () => {
    mocks.user.findUnique.mockResolvedValue(adminUser);
    mocks.user.findMany.mockResolvedValue([]);
    const app = await buildApp();
    const token = app.jwt.sign({ sub: adminUser.id });

    const response = await app.inject({
      method: 'GET',
      url: '/api/users',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(mocks.user.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {} }));
    await app.close();
  });
});
