import { beforeEach, describe, expect, it, vi } from 'vitest';

const geminiMock = vi.hoisted(() => ({
  isGeminiConfigured: true,
  geminiProvider: {
    name: 'gemini' as const,
    summarize: vi.fn(),
  },
}));

vi.mock('../src/ai/geminiProvider.js', () => geminiMock);

const { runAI } = await import('../src/ai/index.js');
const { mockProvider } = await import('../src/ai/mockProvider.js');

beforeEach(() => {
  vi.clearAllMocks();
  geminiMock.isGeminiConfigured = true;
});

describe('runAI fallback behaviour', () => {
  it('uses Gemini when configured and the call succeeds', async () => {
    geminiMock.geminiProvider.summarize.mockResolvedValue({ summary: 'from gemini', keyFacts: [], disclaimer: '' });

    const { data, isMock } = await runAI((provider) => provider.summarize({} as any, 'en'));

    expect(isMock).toBe(false);
    expect((data as any).summary).toBe('from gemini');
  });

  it('falls back to the mock provider when the Gemini call throws', async () => {
    geminiMock.geminiProvider.summarize.mockRejectedValue(new Error('network error'));

    const { data, isMock } = await runAI((provider) => provider.summarize({
      applicationNumber: 'INC-UP-2026-000001',
      applicantName: 'Test Applicant',
      fatherOrHusbandName: 'Test Father',
      address: 'Test Address',
      jurisdiction: 'Lucknow Sadar Tehsil',
      purpose: 'OTHER',
      occupation: 'Farmer',
      declaredAnnualIncome: '50000',
      familyMemberCount: 3,
      priority: 'NORMAL',
      stage: 'REVIEW',
      status: 'PENDING',
    }, 'en'));

    expect(isMock).toBe(true);
    expect((data as any).disclaimer).toContain('DEMO MODE');
  });

  it('goes straight to the mock provider when Gemini is not configured, without calling it', async () => {
    geminiMock.isGeminiConfigured = false;

    const { isMock } = await runAI((provider) => provider.summarize({} as any, 'en'));

    expect(isMock).toBe(true);
    expect(geminiMock.geminiProvider.summarize).not.toHaveBeenCalled();
  });
});

describe('mockProvider output contract', () => {
  const sampleApplication = {
    applicationNumber: 'INC-UP-2026-000002',
    applicantName: 'Another Applicant',
    fatherOrHusbandName: 'Father Name',
    address: 'Address',
    jurisdiction: 'Lucknow Sadar Tehsil',
    purpose: 'OTHER',
    occupation: 'Farmer',
    declaredAnnualIncome: '50000',
    familyMemberCount: 2,
    priority: 'NORMAL',
    stage: 'FINAL_DECISION',
    status: 'PENDING',
  } as const;

  it('never includes a decision outcome and always marks itself as a demo suggestion', async () => {
    const result = await mockProvider.draftDecision(sampleApplication, undefined, 'en');

    expect(result).not.toHaveProperty('outcome');
    expect(result).not.toHaveProperty('status');
    expect(result.disclaimer).toContain('DEMO MODE');
  });

  it('respects language="hi" and returns Devanagari text, not English', async () => {
    const result = await mockProvider.draftDecision(sampleApplication, undefined, 'hi');

    expect(result.draftNote).toMatch(/[ऀ-ॿ]/);
    expect(result.disclaimer).toMatch(/[ऀ-ॿ]/);
    expect(result.draftNote).not.toContain('Draft note for');
  });

  it('defaults to English when language="en"', async () => {
    const result = await mockProvider.summarize(
      {
        ...sampleApplication,
        applicantName: 'Ramesh Kumar',
      },
      'en',
    );

    expect(result.summary).toContain('Ramesh Kumar');
    expect(result.disclaimer).toContain('DEMO MODE');
  });
});
