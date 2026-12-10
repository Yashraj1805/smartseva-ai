/**
 * Shared shapes for every AI feature. Every result explicitly separates
 * verified facts (pulled straight from stored data) from AI-generated
 * suggestions, and every suggestion carries a confidence/uncertainty note.
 * None of these types ever include a decision outcome - only a human
 * officer can approve, reject or change application status.
 */

export type AILanguage = 'en' | 'hi';

export interface ApplicationSnapshot {
  applicationNumber: string;
  applicantName: string;
  fatherOrHusbandName: string;
  address: string;
  jurisdiction: string;
  purpose: string;
  occupation: string;
  declaredAnnualIncome: string;
  familyMemberCount: number;
  priority: string;
  stage: string;
  status: string;
}

export interface DocumentSnapshot {
  type: string;
  fileName: string;
  status: string;
}

export interface AISummaryResult {
  summary: string;
  keyFacts: string[];
  disclaimer: string;
}

export interface MissingDocument {
  type: string;
  reason: string;
}

export interface AIDocumentCheckResult {
  verifiedDocuments: string[];
  missingDocuments: MissingDocument[];
  suggestion: string;
  disclaimer: string;
}

export interface InconsistencyFinding {
  field: string;
  observation: string;
  confidence: 'low' | 'medium' | 'high';
}

export interface AIInconsistencyResult {
  findings: InconsistencyFinding[];
  requiresHumanVerification: true;
  disclaimer: string;
}

export interface AIReviewResult {
  reviewNote: string;
  questionsForOfficer: string[];
  suggestedPriority: 'LOW' | 'NORMAL' | 'HIGH' | null;
  disclaimer: string;
}

export interface AIDecisionDraftResult {
  draftNote: string;
  pointsInFavor: string[];
  pointsOfConcern: string[];
  disclaimer: string;
}

export interface AIProvider {
  readonly name: 'gemini' | 'mock';
  summarize(application: ApplicationSnapshot, language: AILanguage): Promise<AISummaryResult>;
  checkDocuments(
    application: ApplicationSnapshot,
    documents: DocumentSnapshot[],
    requiredDocumentTypes: string[],
    language: AILanguage,
  ): Promise<AIDocumentCheckResult>;
  detectInconsistencies(application: ApplicationSnapshot, language: AILanguage): Promise<AIInconsistencyResult>;
  reviewAssist(application: ApplicationSnapshot, documents: DocumentSnapshot[], language: AILanguage): Promise<AIReviewResult>;
  draftDecision(application: ApplicationSnapshot, reviewNote: string | undefined, language: AILanguage): Promise<AIDecisionDraftResult>;
}
