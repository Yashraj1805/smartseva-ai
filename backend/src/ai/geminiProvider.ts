import { GoogleGenerativeAI } from '@google/generative-ai';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  decisionDraftPrompt,
  documentCheckPrompt,
  inconsistencyPrompt,
  reviewAssistPrompt,
  summaryPrompt,
} from './prompts.js';
import type {
  AIDecisionDraftResult,
  AIDocumentCheckResult,
  AIInconsistencyResult,
  AILanguage,
  AIProvider,
  AIReviewResult,
  AISummaryResult,
  ApplicationSnapshot,
  DocumentSnapshot,
} from './types.js';

const client = env.GEMINI_API_KEY ? new GoogleGenerativeAI(env.GEMINI_API_KEY) : null;

/**
 * An officer is waiting on this call at the counter, so a slow model must not
 * hang the request: after this budget we give up and the caller falls back to
 * the deterministic mock provider.
 */
const GEMINI_TIMEOUT_MS = 12_000;

/** Disclaimer used when the model omits one - the UI must always show it. */
const DEFAULT_DISCLAIMER =
  'AI-generated suggestion. Verify against original documents - the officer makes the final decision.';

const disclaimer = z.string().min(1).catch(DEFAULT_DISCLAIMER);
const stringList = z.array(z.string()).catch([]);

// Model output is untrusted: validate its shape before it reaches the database
// or the UI. A schema failure throws, which triggers the mock fallback.
const summarySchema = z.object({ summary: z.string().min(1), keyFacts: stringList, disclaimer });
const documentCheckSchema = z.object({
  verifiedDocuments: stringList,
  missingDocuments: z.array(z.object({ type: z.string(), reason: z.string() })).catch([]),
  suggestion: z.string().min(1),
  disclaimer,
});
const inconsistencySchema = z.object({
  findings: z.array(
    z.object({ field: z.string(), observation: z.string(), confidence: z.enum(['low', 'medium', 'high']).catch('low') }),
  ),
  // Forced to true regardless of what the model says: findings are never final.
  requiresHumanVerification: z.any().transform((): true => true),
  disclaimer,
});
const reviewSchema = z.object({
  reviewNote: z.string().min(1),
  questionsForOfficer: stringList,
  suggestedPriority: z.enum(['LOW', 'NORMAL', 'HIGH']).nullable().catch(null),
  disclaimer,
});
const decisionDraftSchema = z.object({
  draftNote: z.string().min(1),
  pointsInFavor: stringList,
  pointsOfConcern: stringList,
  disclaimer,
});

/**
 * GEMINI_MODEL may list several models, comma-separated, in order of
 * preference. Hosted models regularly return 503 "high demand" or 429 rate
 * limits for short spells; on those we try the next model instead of
 * dropping the officer straight to the mock provider.
 */
const MODELS = env.GEMINI_MODEL.split(',').map((m) => m.trim()).filter(Boolean);

export function isCapacityError(err: unknown): boolean {
  const status = (err as { status?: number }).status;
  if (status === 429 || status === 503) return true;
  return /\b(429|503)\b|high demand|overloaded|quota/i.test((err as Error)?.message ?? '');
}

async function callGemini<T>(prompt: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>): Promise<T> {
  if (!client) {
    throw new Error('Gemini client not configured');
  }
  let lastError: unknown;
  for (const modelName of MODELS) {
    const model = client.getGenerativeModel(
      { model: modelName, generationConfig: { responseMimeType: 'application/json' } },
      { timeout: GEMINI_TIMEOUT_MS },
    );
    try {
      const result = await model.generateContent(prompt);
      return schema.parse(JSON.parse(result.response.text()));
    } catch (err) {
      lastError = err;
      // Only a capacity problem is worth another model; a bad prompt, bad key
      // or malformed output would fail the same way again.
      if (!isCapacityError(err)) throw err;
      // eslint-disable-next-line no-console
      console.warn(`[ai] ${modelName} at capacity, trying next model`);
    }
  }
  throw lastError;
}

/**
 * Thin wrapper around the Gemini API. Every method throws on any failure
 * (missing key, network error, malformed JSON) so the caller (ai/index.ts)
 * can fall back to the mock provider. This provider never retries silently
 * and never fabricates a result of its own.
 */
export const geminiProvider: AIProvider = {
  name: 'gemini',

  async summarize(application: ApplicationSnapshot, language: AILanguage): Promise<AISummaryResult> {
    return callGemini(summaryPrompt(application, language), summarySchema);
  },

  async checkDocuments(
    application: ApplicationSnapshot,
    documents: DocumentSnapshot[],
    requiredDocumentTypes: string[],
    language: AILanguage,
  ): Promise<AIDocumentCheckResult> {
    return callGemini(documentCheckPrompt(application, documents, requiredDocumentTypes, language), documentCheckSchema);
  },

  async detectInconsistencies(application: ApplicationSnapshot, language: AILanguage): Promise<AIInconsistencyResult> {
    return callGemini(inconsistencyPrompt(application, language), inconsistencySchema);
  },

  async reviewAssist(application: ApplicationSnapshot, documents: DocumentSnapshot[], language: AILanguage): Promise<AIReviewResult> {
    return callGemini(reviewAssistPrompt(application, documents, language), reviewSchema);
  },

  async draftDecision(application: ApplicationSnapshot, reviewNote: string | undefined, language: AILanguage): Promise<AIDecisionDraftResult> {
    return callGemini(decisionDraftPrompt(application, reviewNote, language), decisionDraftSchema);
  },
};

export const isGeminiConfigured = client !== null;
