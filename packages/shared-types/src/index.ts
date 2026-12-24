/** Response body of `GET /health` on the API. */
export interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
}

/**
 * Generic error shape returned by the API for failed requests.
 *
 * `message` is a single string for most failures. It is an array of field-level
 * messages when request validation fails, because Nest's `BadRequestException`
 * is thrown with the list of Zod issues. `error` is the HTTP status text, and is
 * present for the built-in Nest exceptions.
 */
export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}

/**
 * Public view of a user account. Deliberately excludes credentials and other
 * server-only fields; this is the only user shape the API may return.
 */
export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  emailVerified: boolean;
  /**
   * True for the shared public demo account. The API rejects account
   * management and organization creation for it with `403`.
   */
  isDemoAccount: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Language of the transactional emails the API sends on a request's behalf. */
export type EmailLocale = 'en' | 'es';

/**
 * Request body of `POST /auth/register`. The account fields are the only
 * accepted input: the server owns ids, timestamps, and the initial session.
 */
export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  locale?: EmailLocale;
}

/** Request body of `POST /auth/verify-email`. */
export interface VerifyEmailRequest {
  token: string;
}

/** Request body of `POST /auth/verify-email/resend`. */
export interface ResendVerificationRequest {
  locale?: EmailLocale;
}

/**
 * Request body of `POST /auth/password-reset/request`. The endpoint answers
 * 204 whether or not an account exists for `email`.
 */
export interface RequestPasswordResetRequest {
  email: string;
  locale?: EmailLocale;
}

/**
 * Request body of `POST /auth/password-reset/confirm`. On success every
 * session of the account is signed out.
 */
export interface ResetPasswordRequest {
  token: string;
  password: string;
}

/**
 * Response body of `POST /auth/register`.
 *
 * Access and refresh tokens are delivered as HttpOnly cookies, never in the
 * body, so they are intentionally absent here.
 */
export interface RegisterResponse {
  user: PublicUser;
}

/**
 * Request body of `POST /auth/login`. Credentials are the only accepted input.
 */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Response body of `POST /auth/login`. Same public contract as registration:
 * credentials travel only as cookies, so the body carries just the profile.
 */
export interface LoginResponse {
  user: PublicUser;
}

/**
 * Response body of `POST /auth/refresh`. Rotating the refresh token issues new
 * cookies, so as with the other auth flows the body carries only the profile.
 */
export interface RefreshResponse {
  user: PublicUser;
}

/**
 * Response body of `GET /auth/session`. A read-only check of the current
 * cookie-backed session: it returns the profile for a live session and never
 * rotates tokens or issues cookies.
 */
export interface SessionResponse {
  user: PublicUser;
}

/** Request body of `PATCH /auth/profile`. */
export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
}

/** Response body of `PATCH /auth/profile`. */
export interface UpdateProfileResponse {
  user: PublicUser;
}

/** Request body of `POST /auth/change-password`. */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** One device session for the signed-in user. */
export interface AuthSessionSummary {
  id: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  userAgent: string | null;
  ipAddress: string | null;
  current: boolean;
}

/** Response body of `GET /auth/sessions`. */
export interface AuthSessionListResponse {
  sessions: AuthSessionSummary[];
}

/** A user's role within an organization. */
export type OrganizationRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
export type OrganizationCapability =
  | 'documents.view'
  | 'documents.write'
  | 'documents.delete'
  | 'answers.ask'
  | 'search'
  | 'conversations.viewOwn'
  | 'members.manage'
  | 'owners.manage'
  | 'organization.manage'
  | 'organization.delete'
  | 'insights.view';

/**
 * Public view of an organization from the perspective of the requesting user,
 * carrying the requesting user's role in it. This is the only organization
 * shape the API may return; it never exposes persistence-only fields.
 */
export interface OrganizationSummary {
  id: string;
  name: string;
  role: OrganizationRole;
  capabilities: OrganizationCapability[];
  createdAt: string;
  updatedAt: string;
}

/** Response body of `GET /organizations`: the organizations the user belongs to. */
export interface OrganizationListResponse {
  organizations: OrganizationSummary[];
}

/** Response body of `POST /organizations` and `GET /organizations/:id`. */
export interface OrganizationDetailResponse {
  organization: OrganizationSummary;
}

/** Request body of `PATCH /organizations/:organizationId`. */
export interface UpdateOrganizationRequest {
  name: string;
}

/** How much of a quota is used in the current period. */
export interface UsageCounter {
  used: number;
  limit: number;
  periodStart: string;
  resetsAt: string;
}

/** Response body of `GET /organizations/:organizationId/usage`. */
export interface OrganizationUsageResponse {
  usage: {
    answers: UsageCounter;
    documents: { used: number; limit: number | null };
    storageBytes: { used: number; limit: number | null };
    members: { used: number; limit: number | null };
  };
}

/**
 * A member of an organization. Exposes only the profile fields a client needs
 * to render a member list alongside the member's role; `createdAt` is when the
 * membership was created (the join date).
 */
export interface OrganizationMember {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: OrganizationRole;
  createdAt: string;
}

/**
 * Query of the paginated list endpoints: members, invitations, organization
 * API keys and personal API keys. `limit` defaults to 25 and is at most 100;
 * `cursor` is the previous page's `nextCursor`.
 */
export interface ListPageQuery {
  limit?: number;
  cursor?: string;
}

/**
 * Query of `GET /organizations/:organizationId/members`. `q` matches the
 * member's email, first name or last name, case-insensitively.
 */
export interface ListMembersQuery extends ListPageQuery {
  q?: string;
}

/**
 * Response body of `GET /organizations/:organizationId/members`, oldest
 * membership first. `nextCursor` is an opaque keyset cursor, `null` on the
 * last page.
 */
export interface MemberListResponse {
  members: OrganizationMember[];
  nextCursor: string | null;
}

/** Request body of `POST /organizations`. */
export interface CreateOrganizationRequest {
  name: string;
}

/**
 * Request body of `POST /organizations/:organizationId/members`.
 *
 * Only the invitee's email is accepted. The organization comes from the route
 * and the caller's identity from the session; the new member's role is always
 * `MEMBER`, so no role, user id or organization id is part of this contract.
 */
export interface AddMemberRequest {
  email: string;
}

/**
 * Response body of `POST /organizations/:organizationId/members`: the newly
 * created membership in the same public shape used by the member list.
 */
export interface AddMemberResponse {
  member: OrganizationMember;
}

/** Request body of `PATCH /organizations/:organizationId/members/:userId`. */
export interface UpdateMemberRoleRequest {
  role: OrganizationRole;
}

/**
 * Response body of `PATCH /organizations/:organizationId/members/:userId`: the
 * updated membership in the same public shape used by the member list.
 */
export interface UpdateMemberRoleResponse {
  member: OrganizationMember;
}

/**
 * A pending invitation to join an organization, returned when an owner invites
 * an email address that has no account yet. `token` is the one-time plaintext
 * token handed to the invitee; it is returned only here and never stored.
 */
export interface OrganizationInvitationDetail {
  id: string;
  email: string;
  role: OrganizationRole;
  token: string;
  expiresAt: string;
  createdAt: string;
}

/** Public view of a pending invitation, without the token. */
export interface OrganizationInvitationSummary {
  id: string;
  email: string;
  role: OrganizationRole;
  expiresAt: string;
  createdAt: string;
}

/** Request body of `POST /organizations/:organizationId/invitations`. */
export interface CreateInvitationRequest {
  role?: OrganizationRole;
  email: string;
  locale?: EmailLocale;
}

/**
 * Response body of `POST /organizations/:organizationId/invitations`.
 * `emailDelivered` is false when the invitation email could not be sent; the
 * invitation still exists and its link can be shared by hand.
 */
export interface CreateInvitationResponse {
  invitation: OrganizationInvitationDetail;
  emailDelivered: boolean;
}

/**
 * Response body of `GET /organizations/:organizationId/invitations`, oldest
 * first, paginated like the member list.
 */
export interface InvitationListResponse {
  invitations: OrganizationInvitationSummary[];
  nextCursor: string | null;
}

/**
 * Request body of `POST /invitations/accept`. Accounts whose email is not
 * verified are refused with 403.
 */
export interface AcceptInvitationRequest {
  token: string;
}

/** Response body of `POST /invitations/accept`. */
export interface AcceptInvitationResponse {
  organizationId: string;
}

/**
 * Request body of `POST /invitations/preview`. Public: the token itself is the
 * credential. Unknown, expired or used tokens are refused with 404.
 */
export interface InvitationPreviewRequest {
  token: string;
}

/**
 * Response body of `POST /invitations/preview`. `accountExists` tells the
 * invitee whether to sign in or let the invitation create their account.
 */
export interface InvitationPreviewResponse {
  email: string;
  role: OrganizationRole;
  organizationName: string;
  accountExists: boolean;
}

/**
 * Request body of `POST /invitations/accept-new-account`. Creates an account
 * for the invited email, already verified because the token proves inbox
 * ownership, joins the organization and signs the browser in. Refused with 409
 * when the email already has an account and with 404 for an invalid token.
 */
export interface AcceptInvitationWithNewAccountRequest {
  token: string;
  firstName: string;
  lastName: string;
  password: string;
}

/** Response body of `POST /invitations/accept-new-account`. */
export interface AcceptInvitationWithNewAccountResponse {
  user: PublicUser;
  organizationId: string;
}

/**
 * Processing lifecycle of a document. `PENDING` means registered but not yet
 * verified; `PROCESSING` means the uploaded bytes are verified and promoted to
 * server-controlled storage and a durable processing job exists; `READY` means
 * the processing pipeline completed; `FAILED` means it failed (see
 * `DocumentFailureKind`).
 */
export type DocumentStatus = 'PENDING' | 'PROCESSING' | 'READY' | 'FAILED';

/**
 * Which stage a `FAILED` document failed in: `VERIFICATION` for an upload that
 * failed the storage verification boundary, `PROCESSING` for a verified document
 * whose processing failed. Null unless `status` is `FAILED`.
 */
export type DocumentFailureKind = 'VERIFICATION' | 'PROCESSING';

/**
 * Public view of a document. Carries metadata only: file coordinates
 * (`originalFileName`, `contentType`, `sizeBytes`) are null until an upload is
 * verified, and persistence-only fields (`storageKey`, `uploadStorageKey`,
 * `uploadedById`) are deliberately absent — this is the only document shape
 * the API may return. `failureReason` is a sanitized, fixed-vocabulary string
 * populated only when a document fails; `failureKind` says whether it was an
 * upload-verification failure or a processing failure. Neither carries internal
 * diagnostics.
 */
export type DocumentProcessingStage =
  | 'UPLOADING'
  | 'QUEUED'
  | 'PROCESSING'
  | 'READY'
  | 'FAILED';

export interface CollectionSummary {
  id: string;
  name: string;
  color: string;
}

export interface Collection extends CollectionSummary {
  documentCount: number;
}

export interface DocumentSummary {
  review?: DocumentReview;
  sourceCheckedAt?: string | null;
  generation?: number;
  collections: CollectionSummary[];
  id: string;
  /**
   * A built-in example document of the shared demo organization. The demo
   * account cannot rename, replace, reprocess, or delete it.
   */
  isSample: boolean;
  title: string;
  status: DocumentStatus;
  processingStage: DocumentProcessingStage;
  retry: { attempt: number; maxAttempts: number; nextRetryAt: string } | null;
  sourceUrl: string | null;
  originalFileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  failureReason: string | null;
  failureKind: DocumentFailureKind | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Response body of `GET /organizations/:organizationId/documents`.
 *
 * `nextCursor` is an opaque, server-issued keyset cursor. Pass it back as
 * `cursor` on the next request to fetch the following page; it is `null` when
 * there are no further documents.
 */
export interface DocumentListResponse {
  documents: DocumentSummary[];
  nextCursor: string | null;
}

/** Response body of `POST` and `GET /organizations/:organizationId/documents[/:documentId]`. */
export interface DocumentDetailResponse {
  document: DocumentSummary;
}

/**
 * Request body of `POST /organizations/:organizationId/documents`.
 *
 * Only the title is accepted. The organization comes from the route, the
 * uploader from the session, and the status starts at `PENDING`, so no
 * organization id, uploader id, status, or file metadata is part of this
 * contract.
 */
export interface CreateDocumentRequest {
  title: string;
}

/**
 * Request body of `PATCH /organizations/:organizationId/documents/:documentId`.
 *
 * Only the title may change. Status, generation, file coordinates, and storage
 * keys are server-derived and absent from this contract.
 */
export interface UpdateDocumentRequest {
  title: string;
}

export interface DocumentUploadUrlRequest {
  contentType: string;
  sizeBytes?: number;
}

export interface DocumentUploadUrlResponse {
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresAt: string;
  maxSizeBytes: number;
}

/**
 * Response body of
 * `GET /organizations/:organizationId/documents/:documentId/download`.
 *
 * The URL is a short-lived presigned object read. It is issued only for a
 * document whose verified original file still exists. There is no separate
 * storage-key field: this URL is the only way to read the file.
 */
export interface DocumentDownloadUrlResponse {
  url: string;
  expiresAt: string;
}

/**
 * Request body of
 * `POST /organizations/:organizationId/documents/:documentId/upload-complete`.
 *
 * The client reports that it finished uploading and may declare a display name.
 * `originalFileName` is the only acceptable field and is treated as unverified
 * declared metadata: verified `contentType`, `sizeBytes`, `status`, and the
 * storage keys are all server-derived and absent from this contract.
 */
export interface DocumentUploadCompleteRequest {
  originalFileName?: string;
}

/**
 * Request body of `POST /organizations/:organizationId/answers`.
 *
 * The organization comes from the route and the caller's identity from the
 * session. `documentId`, when present, narrows retrieval to a single document;
 * it must belong to the same organization and be `READY`, and the server
 * rejects any other selection. Retrieval options stay server-owned, so no
 * organization id, document list, or retrieval option is part of this contract.
 */
export interface AnswerRequest {
  question: string;
  documentId?: string;
  conversationId?: string;
  stream?: boolean;
}

/**
 * One retrieved source an answer cites. `marker` is the number used inside the
 * answer text, so a client can render the marker without renumbering. `excerpt`
 * is derived from the cited chunk on the server, never from model output.
 */
export interface AnswerCitation {
  documentGeneration?: number;
  marker: number;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  chunkIndex: number;
  excerpt: string;
}

/**
 * Response body of `POST /organizations/:organizationId/answers`.
 *
 * `answered` carries a grounded answer whose citation markers all resolve to
 * returned citations. `partial` carries grounded prose and citations plus up to
 * five missing parts, each at most 200 characters. `insufficient_evidence` is a successful outcome for a
 * question the retrieved sources cannot answer; it carries no answer prose and
 * no citations.
 */
export type AnswerResponse =
  | {
      status: 'answered';
      answer: string;
      citations: AnswerCitation[];
    }
  | {
      status: 'partial';
      answer: string;
      citations: AnswerCitation[];
      missing: string[];
    }
  | {
      status: 'insufficient_evidence';
      answer: null;
      citations: AnswerCitation[];
    };

/**
 * One event in the streamed answer response (`application/x-ndjson`). A stream
 * emits a `status` event, zero or more `delta` chunks of validated answer prose,
 * and `citations` events as sources resolve. An `error` event may terminate a
 * stream after it has started; it carries no provider details and the partial
 * prose before it is not persisted.
 */
export type AnswerStreamEvent =
  | { type: 'status'; status: AnswerResponse['status'] }
  | { type: 'missing'; missing: string[] }
  | { type: 'delta'; text: string }
  | { type: 'citations'; citations: AnswerCitation[] }
  | { type: 'error'; message: string };

/**
 * Row in the persisted answer history. Carries the question and outcome without
 * the answer prose, so the list stays cheap; fetch a detail for the full text.
 */
export interface AnswerSummary {
  id: string;
  question: string;
  status: AnswerResponse['status'];
  conversationId: string | null;
  createdAt: string;
  detail?: AnswerDetail;
}

export type AnswerFeedbackValue = 'UP' | 'DOWN';

/** The signed-in user's rating of an answer, if they left one. */
export interface AnswerFeedbackSummary {
  value: AnswerFeedbackValue;
  comment: string | null;
}

/** Request body of `PUT /organizations/:organizationId/answers/:answerId/feedback`. */
export interface SetAnswerFeedbackRequest {
  value: AnswerFeedbackValue;
  comment?: string;
}

/**
 * Response body of `GET /organizations/:organizationId/question-suggestions`
 * and `GET /organizations/:organizationId/answers/:answerId/follow-ups`.
 * Suggestions are best effort: an empty list means none are available, never
 * an error.
 */
export interface QuestionSuggestionsResponse {
  questions: string[];
}

/** Response body of the feedback endpoints. `null` after a rating is removed. */
export interface AnswerFeedbackResponse {
  feedback: AnswerFeedbackSummary | null;
}

/** Full persisted answer, including prose and citations when `answered`. */
export interface AnswerDetail {
  missing?: string[];
  id: string;
  question: string;
  status: AnswerResponse['status'];
  answer: string | null;
  citations: AnswerCitation[];
  conversationId: string | null;
  createdAt: string;
  feedback: AnswerFeedbackSummary | null;
}

/**
 * Response body of `GET /organizations/:organizationId/answers`. Keyset
 * paginated like the document list: `nextCursor` is an opaque cursor, `null` on
 * the last page.
 */
export interface AnswerListResponse {
  answers: AnswerSummary[];
  nextCursor: string | null;
}

/** Response body of `GET /organizations/:organizationId/answers/:answerId`. */
export interface AnswerDetailResponse {
  answer: AnswerDetail;
}

/**
 * Who can open a conversation: only its creator (`PRIVATE`) or every member of
 * the organization (`ORGANIZATION`).
 */
export type ConversationVisibility = 'PRIVATE' | 'ORGANIZATION';

/**
 * A conversation groups a sequence of answers so a follow-up can reference
 * prior turns. The answers themselves are listed through the answers endpoint
 * filtered by `conversationId`. `createdBy` is null for conversations started
 * before ownership was recorded. `canEdit` says whether the caller may keep
 * asking in it; `canShare` whether the caller may change its visibility.
 */
export interface ConversationSummary {
  id: string;
  title: string | null;
  createdAt: string;
  visibility: ConversationVisibility;
  createdBy: { id: string; firstName: string; lastName: string } | null;
  canEdit: boolean;
  canShare: boolean;
}

/** Body of `PATCH /organizations/:organizationId/conversations/:conversationId`. */
export interface UpdateConversationRequest {
  visibility: ConversationVisibility;
}

/** `scope` query of `GET /organizations/:organizationId/conversations`. */
export type ConversationListScope = 'all' | 'mine' | 'shared';

/** Response body of `GET /organizations/:organizationId/conversations`. */
export interface ConversationListResponse {
  conversations: ConversationSummary[];
  nextCursor: string | null;
}

/** Response body of `POST` and `GET /organizations/:organizationId/conversations/:conversationId`. */
export interface ConversationDetailResponse {
  conversation: ConversationSummary;
}

/** A matching passage and highlight offsets in its original excerpt (UTF-16). */
export interface SearchMatch {
  pageNumber: number;
  chunkIndex: number;
  excerpt: string;
  highlights: Array<{ start: number; end: number }>;
}

/** A document ranked by its best matching chunk; matchCount counts candidate hits. */
export interface SearchResult {
  documentId: string;
  documentTitle: string;
  score: number;
  matchCount: number;
  matches: SearchMatch[];
}

/** Response body of `GET /organizations/:organizationId/search`. */
export interface SearchResponse {
  results: SearchResult[];
}

/**
 * Coverage of a totals query. `complete` requires every document in scope to
 * have READY facts; any FAILED or PENDING document forces `partial`, so a total
 * is never silently short.
 */
export interface AggregateCoverage {
  documents: number;
  extracted: number;
  failed: number;
  pending: number;
}

/**
 * Total for one currency. `totalMinor` is the integer amount in minor units as a
 * string, because JSON cannot represent a 64-bit integer safely.
 */
export interface AggregateCurrencyTotal {
  currency: string;
  scale: number;
  totalMinor: string;
  contractCount: number;
}

/** One deduplicated contract fact behind a total, with its citation coordinates. */
export interface AggregateFact {
  contractId: string;
  label: string;
  amountMinor: string;
  currency: string;
  scale: number;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  chunkIndex: number | null;
  excerpt: string;
}

/**
 * Per-document provenance of a total. One entry per document and currency, so a
 * deterministic answer can cite every document that contributed.
 */
export interface AggregateSource {
  documentGeneration?: number;
  documentId: string;
  documentTitle: string;
  currency: string;
  scale: number;
  subtotalMinor: string;
  contractCount: number;
  pageNumber: number;
  chunkIndex: number | null;
  excerpt: string;
}

/**
 * Response body of `GET /organizations/:organizationId/aggregates/contract-totals`.
 * Totals are per currency and never converted; `breakdown` is a page of the
 * deduplicated facts, while the totals cover the whole scope.
 */
export interface ContractTotalsResponse {
  status: 'complete' | 'partial';
  coverage: AggregateCoverage;
  collapsedDuplicates: number;
  totalFacts: number;
  totals: AggregateCurrencyTotal[];
  sources: AggregateSource[];
  breakdown: AggregateFact[];
}

export interface KnowledgeInsightsResponse {
  totals: {
    questionsAsked: number;
    answered: number;
    insufficientEvidence: number;
    helpfulFeedback: number;
    unhelpfulFeedback: number;
  };
  unansweredQuestions: Array<{
    answerId: string;
    question: string;
    askedAt: string;
    conversationId: string | null;
  }>;
  negativeFeedback: Array<{
    answerId: string;
    question: string;
    comment: string | null;
    createdAt: string;
  }>;
}

export type OrganizationActivityAction =
  | 'MEMBER_ADDED'
  | 'MEMBER_REMOVED'
  | 'MEMBER_ROLE_CHANGED'
  | 'MEMBER_LEFT'
  | 'INVITATION_CREATED'
  | 'INVITATION_REVOKED'
  | 'INVITATION_ACCEPTED'
  | 'ORGANIZATION_RENAMED'
  | 'DOCUMENT_UPLOADED'
  | 'DOCUMENT_RENAMED'
  | 'DOCUMENT_DELETED'
  | 'DOCUMENT_REPROCESSED'
  | 'DOCUMENT_REVIEW_UPDATED'
  | 'CONVERSATION_SHARED'
  | 'CONVERSATION_UNSHARED'
  | 'COLLECTION_CREATED'
  | 'COLLECTION_RENAMED'
  | 'COLLECTION_DELETED'
  | 'API_KEY_CREATED'
  | 'API_KEY_REVOKED';

export interface OrganizationActivityItem {
  id: string;
  action: OrganizationActivityAction;
  actor: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, string>;
  createdAt: string;
}

export interface OrganizationActivityListResponse {
  activities: OrganizationActivityItem[];
  nextCursor: string | null;
}

export interface DocumentVersionSummary {
  generation: number;
  originalFileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  createdAt: string;
}
export interface DocumentVersionsResponse {
  versions: DocumentVersionSummary[];
}

export interface KnowledgeGapTask {
  id: string;
  answerId: string;
  question: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  assigneeId: string | null;
  /** Display name of the assignee, so a client need not load the member list. */
  assignee: { id: string; firstName: string; lastName: string } | null;
  documentId: string | null;
  updatedAt: string;
}

export interface UpdateKnowledgeGapRequest {
  status: KnowledgeGapTask['status'];
  assigneeId: string | null;
  documentId: string | null;
}

export interface RefreshDocumentResponse extends DocumentDetailResponse {
  changed: boolean;
}

export interface DocumentReview {
  owner: { userId: string; firstName: string; lastName: string } | null;
  dueDate: string | null;
  lastReviewedAt: string | null;
  overdue: boolean;
}
export interface UpdateDocumentReviewRequest {
  ownerId: string | null;
  dueDate: string | null;
  markReviewed?: boolean;
}

export interface OrganizationApiKeySummary {
  id: string;
  name: string;
  keyPrefix: string;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

/** Newest first, paginated like the member list. */
export interface OrganizationApiKeyListResponse {
  apiKeys: OrganizationApiKeySummary[];
  nextCursor: string | null;
}

export interface CreateOrganizationApiKeyRequest {
  name: string;
  expiresInDays?: number | null;
}

export interface CreateOrganizationApiKeyResponse {
  apiKey: OrganizationApiKeySummary;
  plaintextKey: string;
}

/** A personal MCP key; it reaches every organization its owner belongs to. */
export interface UserApiKeySummary {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

/** Newest first, paginated like the member list. */
export interface UserApiKeyListResponse {
  apiKeys: UserApiKeySummary[];
  nextCursor: string | null;
}

export type CreateUserApiKeyRequest = CreateOrganizationApiKeyRequest;

export interface CreateUserApiKeyResponse {
  apiKey: UserApiKeySummary;
  plaintextKey: string;
}
