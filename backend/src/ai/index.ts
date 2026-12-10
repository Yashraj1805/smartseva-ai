import { geminiProvider, isGeminiConfigured } from './geminiProvider.js';
import { mockProvider } from './mockProvider.js';
import type { AIProvider } from './types.js';

export * from './types.js';

/**
 * Runs the preferred provider and transparently falls back to the mock
 * provider on any error (missing key, network failure, malformed JSON from
 * the model). Returns the data plus which provider actually produced it, so
 * callers can store `isMock` on the AISuggestion record and the UI can show
 * a "demo suggestion" badge.
 */
export async function runAI<T>(fn: (provider: AIProvider) => Promise<T>): Promise<{ data: T; isMock: boolean }> {
  if (isGeminiConfigured) {
    try {
      const data = await fn(geminiProvider);
      return { data, isMock: false };
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[ai] Gemini call failed, falling back to mock provider:', (err as Error).message);
    }
  }
  const data = await fn(mockProvider);
  return { data, isMock: true };
}
