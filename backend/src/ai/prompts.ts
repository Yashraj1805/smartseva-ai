import type { AILanguage, ApplicationSnapshot, DocumentSnapshot } from './types.js';

/**
 * Prompt templates for Gemini. Kept separate from provider/business logic so
 * wording can change without touching request handling or validation.
 * Every prompt instructs the model to: respond with JSON only, mark
 * suggestions as suggestions, never fabricate document verification, and
 * never produce a decision outcome.
 */

const COMMON_RULES = `You are an assistant to a government revenue officer in Uttar Pradesh, India, processing an income certificate application.
Rules you must always follow:
- Respond with JSON only, matching the exact shape requested. No markdown, no prose outside the JSON.
- You never approve, reject, or decide the application. You never claim to have verified a physical document - you only reason over the metadata given to you.
- Clearly mark anything you are not certain about as a suggestion, not a fact.
- If information is insufficient, say so instead of inventing details.`;

function languageRule(language: AILanguage): string {
  return language === 'hi'
    ? '- Write every natural-language string value (summary text, notes, observations, questions, suggestions) in Hindi using the Devanagari script. Keep JSON keys exactly as specified in English.'
    : '- Write every natural-language string value in English.';
}

export function summaryPrompt(application: ApplicationSnapshot, language: AILanguage): string {
  return `${COMMON_RULES}
${languageRule(language)}

Application data:
${JSON.stringify(application, null, 2)}

Task: Produce a concise factual summary of this application for a busy officer.
Respond with JSON of shape:
{"summary": string, "keyFacts": string[], "disclaimer": string}`;
}

export function documentCheckPrompt(
  application: ApplicationSnapshot,
  documents: DocumentSnapshot[],
  requiredDocumentTypes: string[],
  language: AILanguage,
): string {
  return `${COMMON_RULES}
${languageRule(language)}

Application data:
${JSON.stringify(application, null, 2)}

Uploaded document metadata (you cannot see the actual files, only this metadata):
${JSON.stringify(documents, null, 2)}

Configured required document checklist for this stage:
${JSON.stringify(requiredDocumentTypes, null, 2)}

Task: Compare the uploaded document metadata against the checklist and identify which checklist items appear to have no matching uploaded document.
Respond with JSON of shape:
{"verifiedDocuments": string[], "missingDocuments": [{"type": string, "reason": string}], "suggestion": string, "disclaimer": string}`;
}

export function inconsistencyPrompt(application: ApplicationSnapshot, language: AILanguage): string {
  return `${COMMON_RULES}
${languageRule(language)}

Application data:
${JSON.stringify(application, null, 2)}

Task: Identify any internally conflicting or implausible information in this application (e.g. occupation vs declared income, family size vs income, jurisdiction mismatches). These are suggestions for a human to verify, not findings of fraud.
Respond with JSON of shape:
{"findings": [{"field": string, "observation": string, "confidence": "low"|"medium"|"high"}], "requiresHumanVerification": true, "disclaimer": string}`;
}

export function reviewAssistPrompt(application: ApplicationSnapshot, documents: DocumentSnapshot[], language: AILanguage): string {
  return `${COMMON_RULES}
${languageRule(language)}

Application data:
${JSON.stringify(application, null, 2)}

Document metadata:
${JSON.stringify(documents, null, 2)}

Task: Write a structured review note for the officer and a list of questions they should investigate before making a decision. Optionally suggest a priority level if the facts suggest urgency, otherwise return null.
Respond with JSON of shape:
{"reviewNote": string, "questionsForOfficer": string[], "suggestedPriority": "LOW"|"NORMAL"|"HIGH"|null, "disclaimer": string}`;
}

export function decisionDraftPrompt(application: ApplicationSnapshot, reviewNote: string | undefined, language: AILanguage): string {
  return `${COMMON_RULES}
${languageRule(language)}

Application data:
${JSON.stringify(application, null, 2)}

Review stage note (if any): ${reviewNote ?? 'none provided'}

Task: Draft a neutral note the officer can use as a starting point for their own decision. List points in favor and points of concern. Do NOT state or imply an approval or rejection decision - that is for the officer alone.
Respond with JSON of shape:
{"draftNote": string, "pointsInFavor": string[], "pointsOfConcern": string[], "disclaimer": string}`;
}
