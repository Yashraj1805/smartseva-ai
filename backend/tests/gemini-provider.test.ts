import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.GEMINI_API_KEY = 'test-key';
process.env.GEMINI_MODEL = 'primary-model,backup-model';
process.env.DATABASE_URL ??= 'postgresql://test';
process.env.JWT_SECRET ??= 'test-secret-at-least-16-chars';

const generateContent = vi.hoisted(() => vi.fn());
const getGenerativeModel = vi.hoisted(() => vi.fn(() => ({ generateContent })));

vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: vi.fn(() => ({ getGenerativeModel })),
}));

const { geminiProvider, isCapacityError } = await import('../src/ai/geminiProvider.js');

const reply = (obj: unknown) => ({ response: { text: () => JSON.stringify(obj) } });
const app = {} as any;

beforeEach(() => vi.clearAllMocks());

describe('geminiProvider', () => {
  it('moves to the backup model when the primary is at capacity', async () => {
    generateContent
      .mockRejectedValueOnce(Object.assign(new Error('[503] high demand'), { status: 503 }))
      .mockResolvedValueOnce(reply({ summary: 'ok', keyFacts: ['a'], disclaimer: 'd' }));

    const result = await geminiProvider.summarize(app, 'hi');

    expect(result.summary).toBe('ok');
    expect(getGenerativeModel.mock.calls.map((c: any[]) => c[0].model)).toEqual(['primary-model', 'backup-model']);
  });

  it('does not retry on a non-capacity error', async () => {
    generateContent.mockRejectedValueOnce(new Error('API key not valid'));
    await expect(geminiProvider.summarize(app, 'en')).rejects.toThrow('API key not valid');
    expect(getGenerativeModel).toHaveBeenCalledTimes(1);
  });

  it('rejects model output with the wrong shape so the caller falls back', async () => {
    generateContent.mockResolvedValueOnce(reply({ text: 'no summary field' }));
    await expect(geminiProvider.summarize(app, 'en')).rejects.toThrow();
  });

  it('fills a missing disclaimer and forces human verification on findings', async () => {
    generateContent.mockResolvedValueOnce(
      reply({ findings: [{ field: 'income', observation: 'x', confidence: 'certain' }], requiresHumanVerification: false }),
    );
    const result = await geminiProvider.detectInconsistencies(app, 'en');
    expect(result.requiresHumanVerification).toBe(true);
    expect(result.findings[0].confidence).toBe('low');
    expect(result.disclaimer.length).toBeGreaterThan(0);
  });
});

describe('isCapacityError', () => {
  it('recognises 429/503 by status or message', () => {
    expect(isCapacityError({ status: 429 })).toBe(true);
    expect(isCapacityError(new Error('This model is currently experiencing high demand'))).toBe(true);
    expect(isCapacityError(new Error('invalid argument'))).toBe(false);
  });
});
