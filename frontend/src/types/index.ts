export type Role = 'ADMIN' | 'SUPERVISOR' | 'OFFICER';
export type ApplicationStage = 'RECEIVED' | 'DOCUMENT_VERIFICATION' | 'REVIEW' | 'FINAL_DECISION';
export type ApplicationStatus = 'PENDING' | 'RETURNED' | 'APPROVED' | 'REJECTED';
export type Priority = 'LOW' | 'NORMAL' | 'HIGH';
export type ApplicationPurpose =
  | 'SCHOLARSHIP'
  | 'GOVERNMENT_SCHEME'
  | 'EMPLOYMENT'
  | 'COLLEGE_ADMISSION'
  | 'COURT_PROCEEDING'
  | 'OTHER';
export type DocumentType = 'AADHAAR' | 'RESIDENCE_PROOF' | 'INCOME_PROOF' | 'AFFIDAVIT' | 'PHOTO' | 'OTHER';
export type DocumentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'MISSING';
export type AttentionReason = 'OVERDUE' | 'NEAR_DEADLINE' | 'HIGH_PRIORITY' | 'RETURNED' | 'READY_FOR_DECISION';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  jurisdiction: string;
}

export interface OfficerRef {
  id: string;
  name: string;
}

export interface ApplicationListItem {
  id: string;
  applicationNumber: string;
  applicantName: string;
  jurisdiction: string;
  purpose: ApplicationPurpose;
  priority: Priority;
  stage: ApplicationStage;
  status: ApplicationStatus;
  submittedAt: string;
  assignedOfficer: OfficerRef | null;
  _count: { documents: number };
}

export interface DocumentRecord {
  id: string;
  applicationId: string;
  type: DocumentType;
  fileName: string;
  status: DocumentStatus;
  remarks: string | null;
  uploadedAt: string;
  verifiedAt: string | null;
}

export interface DecisionRecord {
  id: string;
  outcome: 'APPROVED' | 'REJECTED';
  reason: string | null;
  createdAt: string;
  decidedBy: OfficerRef;
}

export interface ApplicationDetail {
  id: string;
  applicationNumber: string;
  applicantName: string;
  fatherOrHusbandName: string;
  phone: string;
  address: string;
  jurisdiction: string;
  purpose: ApplicationPurpose;
  occupation: string;
  declaredAnnualIncome: string;
  familyMemberCount: number;
  priority: Priority;
  stage: ApplicationStage;
  status: ApplicationStatus;
  returnReason: string | null;
  rejectReason: string | null;
  submittedAt: string;
  decidedAt: string | null;
  createdBy: OfficerRef & { role: Role };
  assignedOfficer: (OfficerRef & { role: Role }) | null;
  documents: DocumentRecord[];
  decisions: DecisionRecord[];
}

export interface HistoryEntry {
  id: string;
  action: string;
  previousValue: string | null;
  newValue: string | null;
  reason: string | null;
  createdAt: string;
  user: { id: string; name: string; role: Role };
}

export interface AISuggestionRecord<T = unknown> {
  id: string;
  type: 'SUMMARY' | 'DOCUMENT_CHECK' | 'INCONSISTENCY' | 'REVIEW_ASSISTANCE' | 'DECISION_DRAFT';
  content: T;
  isMock: boolean;
  createdAt: string;
  reviewedAt: string | null;
  requestedBy: OfficerRef;
}

export interface DashboardOverview {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  returned: number;
  needsAttention: number;
  slaDays: number;
  byStage: Partial<Record<ApplicationStage, number>>;
  attentionQueue: Array<{
    id: string;
    applicationNumber: string;
    applicantName: string;
    stage: ApplicationStage;
    status: ApplicationStatus;
    priority: Priority;
    submittedAt: string;
    assignedOfficer: OfficerRef | null;
    daysPending: number;
    slaDaysLeft: number;
    score: number;
    reasons: AttentionReason[];
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    createdAt: string;
    entityType: string;
    reason: string | null;
    user: { id: string; name: string };
  }>;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  jurisdiction: string;
  active: boolean;
  createdAt: string;
}

export interface PaginatedResult<T> {
  total: number;
  page: number;
  pageSize: number;
  items: T[];
}
