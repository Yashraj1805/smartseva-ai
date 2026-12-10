import { GoogleGenerativeAI } from '@google/generative-ai';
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

async function callGemini(prompt: string): Promise<unknown> {
  if (!client) {
    throw new Error('Gemini client not configured');
  }
  const model = client.getGenerativeModel({
    model: env.GEMINI_MODEL,
    generationConfig: { responseMimeType: 'application/json' },
  });
  const result = await model.generateContent(prompt);
  const text = result.response.text();
  return JSON.parse(text);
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
    return callGemini(summaryPrompt(application, language)) as Promise<AISummaryResult>;
  },

  async checkDocuments(
    application: ApplicationSnapshot,
    documents: DocumentSnapshot[],
    requiredDocumentTypes: string[],
    language: AILanguage,
  ): Promise<AIDocumentCheckResult> {
    return callGemini(documentCheckPrompt(application, documents, requiredDocumentTypes, language)) as Promise<AIDocumentCheckResult>;
  },

  async detectInconsistencies(application: ApplicationSnapshot, language: AILanguage): Promise<AIInconsistencyResult> {
    return callGemini(inconsistencyPrompt(application, language)) as Promise<AIInconsistencyResult>;
  },

  async reviewAssist(application: ApplicationSnapshot, documents: DocumentSnapshot[], language: AILanguage): Promise<AIReviewResult> {
    return callGemini(reviewAssistPrompt(application, documents, language)) as Promise<AIReviewResult>;
  },

  async draftDecision(application: ApplicationSnapshot, reviewNote: string | undefined, language: AILanguage): Promise<AIDecisionDraftResult> {
    return callGemini(decisionDraftPrompt(application, reviewNote, language)) as Promise<AIDecisionDraftResult>;
  },
};

export const isGeminiConfigured = client !== null;
