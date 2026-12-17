import type {
  AnswerCitation,
  AnswerDetail,
  AuthSessionSummary,
  Collection,
  ContractTotalsResponse,
  ConversationSummary,
  DocumentSummary,
  DocumentVersionSummary,
  KnowledgeGapTask,
  KnowledgeInsightsResponse,
  OrganizationActivityAction,
  OrganizationActivityItem,
  OrganizationApiKeySummary,
  OrganizationCapability,
  OrganizationInvitationSummary,
  OrganizationMember,
  OrganizationSummary,
  OrganizationUsageResponse,
  PublicUser,
  SearchResult,
  UserApiKeySummary,
} from '@knowledgehub/shared-types';
import type { Scenario } from './scenario';

export interface Dataset {
  user: PublicUser;
  organizations: OrganizationSummary[];
  members: OrganizationMember[];
  invitations: OrganizationInvitationSummary[];
  documents: DocumentSummary[];
  versions: DocumentVersionSummary[];
  documentText: string;
  collections: Collection[];
  conversations: ConversationSummary[];
  answers: AnswerDetail[];
  suggestions: string[];
  activity: OrganizationActivityItem[];
  apiKeys: OrganizationApiKeySummary[];
  userApiKeys: UserApiKeySummary[];
  sessions: AuthSessionSummary[];
  gaps: KnowledgeGapTask[];
  insights: KnowledgeInsightsResponse;
  usage: OrganizationUsageResponse;
  totals: ContractTotalsResponse;
  search: SearchResult[];
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const ALL_CAPABILITIES: OrganizationCapability[] = [
  'documents.view',
  'documents.write',
  'documents.delete',
  'answers.ask',
  'search',
  'conversations.viewOwn',
  'members.manage',
  'owners.manage',
  'organization.manage',
  'organization.delete',
  'insights.view',
];

function id(namespace: number, index: number): string {
  const tail = (namespace * 100_000 + index).toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${tail}`;
}

function ago(ms: number): string {
  return new Date(Date.now() - ms).toISOString();
}

function ahead(ms: number): string {
  return new Date(Date.now() + ms).toISOString();
}

function cycle<T>(values: readonly T[], index: number): T {
  return values[index % values.length] as T;
}

interface Person {
  firstName: string;
  lastName: string;
  email: string;
}

const DEMO_PEOPLE: Person[] = [
  { firstName: 'Jane', lastName: 'Doe', email: 'jane@acme.example.com' },
  { firstName: 'Mark', lastName: 'Lee', email: 'mark@acme.example.com' },
  { firstName: 'Ana', lastName: 'Ruiz', email: 'ana@acme.example.com' },
  { firstName: 'Tom', lastName: 'Fox', email: 'tom@acme.example.com' },
];

const WORST_PEOPLE: Person[] = [
  {
    firstName: 'Aleksandra',
    lastName: 'Wiśniewska-Kowalczyk',
    email:
      'aleksandra.wisniewska-kowalczyk@northwind-industries-holdings.example.com',
  },
  {
    firstName: 'Bartholomew',
    lastName: 'Fitzgerald',
    email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com',
  },
  { firstName: 'Jo', lastName: '', email: 'a@b.test' },
  {
    firstName: 'Christopher Alexander',
    lastName: 'Montgomery III',
    email: 'first.last+billing-notifications@example.com',
  },
  { firstName: '王秀英', lastName: '', email: 'xiuying.wang@example.cn' },
  { firstName: 'Đặng Thị', lastName: 'Ngọc Hân', email: 'han.dang@example.vn' },
  {
    firstName: 'نور الهدى',
    lastName: 'عبد الرحمن',
    email: 'noor@sub.department.region.example.test',
  },
  { firstName: '🦊 Fox', lastName: '', email: 'fox@example.com' },
  {
    firstName: '\u{1F469}\u{1F3FD}\u200D\u{1F4BB} Priya',
    lastName: 'Raghunathan',
    email: 'priya@example.com',
  },
  { firstName: '', lastName: '', email: 'no-name-yet@example.org' },
  { firstName: 'dana', lastName: 'ólafsson', email: 'dana@example.com' },
  {
    firstName: "Seán O'Brien-Ó",
    lastName: 'Súilleabháin',
    email: 'sean.obrien-osuilleabhain@example.ie',
  },
];

const DEMO_TITLES = [
  'Employee handbook',
  'Security policy',
  'Q3 roadmap',
  'Vendor contract',
];

const WORST_TITLES = [
  'Q3 Board Deck — FINAL (revised) v12 [approved by legal] — Northwind Industries Holdings consolidated quarterly results and forward-looking statements for the 2026 fiscal year',
  'IMG_20250914_183022_HDR_portrait_edited_edited.HEIC',
  'Benachrichtigungseinstellungen',
  'A',
  '王秀英的季度财务报告与审计说明文件第三版',
  'تقرير المراجعة السنوية للعقود',
  '<script>alert(1)</script> & **bold** &amp;',
  'Paramètres de confidentialité et de sécurité — Politique interne',
  'https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved',
  '   ',
  'Line one\nLine two',
  '🦊 Fox onboarding checklist',
];

const WORST_FILE_NAMES = [
  'Q3 Board Deck — FINAL (revised) v12 [approved by legal].pdf',
  'IMG_20250914_183022_HDR_portrait_edited_edited.HEIC.pdf',
  'benachrichtigungseinstellungen_und_datenschutzrichtlinien_v2_entwurf_final.txt',
];

const LONG_PARAGRAPH =
  'The consolidated statement covers every subsidiary of Northwind Industries Holdings, including entities acquired after the reporting date, and reconciles intercompany balances that were previously reported separately. bartholomew.fitzgerald@northwind-industries-holdings.example.com approved the final figures. See https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved for the full audit trail. ';

function document(
  index: number,
  overrides: Partial<DocumentSummary> & { title: string },
): DocumentSummary {
  return {
    id: id(1, index),
    isSample: false,
    status: 'READY',
    processingStage: 'READY',
    retry: null,
    sourceUrl: null,
    originalFileName: `${overrides.title}.pdf`,
    contentType: 'application/pdf',
    sizeBytes: 482_113,
    failureReason: null,
    failureKind: null,
    collections: [],
    generation: 1,
    review: {
      owner: null,
      dueDate: null,
      lastReviewedAt: null,
      overdue: false,
    },
    createdAt: ago((index + 1) * 3 * HOUR),
    updatedAt: ago((index + 1) * HOUR),
    ...overrides,
  };
}

function member(person: Person, index: number): OrganizationMember {
  return {
    userId: id(2, index),
    email: person.email,
    firstName: person.firstName,
    lastName: person.lastName,
    role: cycle(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'] as const, index),
    createdAt: ago(cycle([0, 12 * DAY, 330 * DAY, 3 * 365 * DAY], index)),
  };
}

function citation(
  marker: number,
  documentIndex: number,
  title: string,
  excerpt: string,
): AnswerCitation {
  return {
    marker,
    documentId: id(1, documentIndex),
    documentTitle: title,
    pageNumber: marker * 7,
    chunkIndex: marker,
    excerpt,
    documentGeneration: 1,
  };
}

function demoDataset(): Dataset {
  const user: PublicUser = {
    id: id(2, 0),
    email: 'jane@acme.example.com',
    firstName: 'Jane',
    lastName: 'Doe',
    emailVerified: true,
    isDemoAccount: false,
    createdAt: ago(200 * DAY),
    updatedAt: ago(2 * DAY),
  };
  const collections: Collection[] = [
    { id: id(3, 0), name: 'Policies', color: 'blue', documentCount: 2 },
    { id: id(3, 1), name: 'Finance', color: 'green', documentCount: 1 },
  ];
  const documents = DEMO_TITLES.map((title, index) =>
    document(index, {
      title,
      collections: index < 2 ? [collections[0]!] : [],
    }),
  );
  const conversations: ConversationSummary[] = [
    {
      id: id(4, 0),
      title: 'Vacation policy',
      createdAt: ago(2 * HOUR),
      visibility: 'PRIVATE',
      createdBy: { id: user.id, firstName: 'Jane', lastName: 'Doe' },
      canEdit: true,
      canShare: true,
    },
    {
      id: id(4, 1),
      title: 'Security review',
      createdAt: ago(3 * DAY),
      visibility: 'ORGANIZATION',
      createdBy: { id: id(2, 1), firstName: 'Mark', lastName: 'Lee' },
      canEdit: false,
      canShare: false,
    },
  ];
  const answers: AnswerDetail[] = [
    {
      id: id(5, 0),
      question: 'How many vacation days do we get?',
      status: 'answered',
      answer: 'Full-time employees get 25 vacation days per year [1].',
      citations: [
        citation(
          1,
          0,
          'Employee handbook',
          'Employees accrue 25 days per year.',
        ),
      ],
      conversationId: conversations[0]!.id,
      createdAt: ago(2 * HOUR),
      feedback: null,
    },
  ];

  return {
    user,
    organizations: [
      {
        id: id(6, 0),
        name: 'Acme',
        role: 'OWNER',
        capabilities: ALL_CAPABILITIES,
        createdAt: ago(200 * DAY),
        updatedAt: ago(2 * DAY),
      },
    ],
    members: DEMO_PEOPLE.map(member),
    invitations: [
      {
        id: id(7, 0),
        email: 'sam@acme.example.com',
        role: 'MEMBER',
        expiresAt: ahead(6 * DAY),
        createdAt: ago(DAY),
      },
    ],
    documents,
    versions: [
      {
        generation: 1,
        originalFileName: 'handbook.pdf',
        contentType: 'application/pdf',
        sizeBytes: 482_113,
        createdAt: ago(10 * DAY),
      },
    ],
    documentText: 'Employees accrue 25 days per year.',
    collections,
    conversations,
    answers,
    suggestions: [
      'How many vacation days do we get?',
      'Who approves expenses?',
    ],
    activity: [
      {
        id: id(8, 0),
        action: 'DOCUMENT_UPLOADED',
        actor: {
          id: user.id,
          firstName: 'Jane',
          lastName: 'Doe',
          email: user.email,
        },
        targetType: 'DOCUMENT',
        targetId: documents[0]!.id,
        metadata: { title: 'Employee handbook' },
        createdAt: ago(3 * HOUR),
      },
    ],
    apiKeys: [
      {
        id: id(9, 0),
        name: 'Zapier',
        keyPrefix: 'kh_live_ab12',
        createdBy: {
          id: user.id,
          firstName: 'Jane',
          lastName: 'Doe',
          email: user.email,
        },
        lastUsedAt: ago(HOUR),
        expiresAt: ahead(90 * DAY),
        revokedAt: null,
        createdAt: ago(30 * DAY),
      },
    ],
    userApiKeys: [
      {
        id: id(10, 0),
        name: 'Claude Desktop',
        keyPrefix: 'kh_user_cd34',
        lastUsedAt: ago(HOUR),
        expiresAt: null,
        revokedAt: null,
        createdAt: ago(10 * DAY),
      },
    ],
    sessions: [
      {
        id: id(11, 0),
        createdAt: ago(DAY),
        lastUsedAt: ago(MINUTE),
        expiresAt: ahead(29 * DAY),
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
        ipAddress: '203.0.113.4',
        current: true,
      },
    ],
    gaps: [
      {
        id: id(12, 0),
        answerId: id(5, 0),
        question: 'What is the parental leave policy?',
        status: 'OPEN',
        assigneeId: null,
        assignee: null,
        documentId: null,
        updatedAt: ago(DAY),
      },
    ],
    insights: {
      totals: {
        questionsAsked: 42,
        answered: 38,
        insufficientEvidence: 4,
        helpfulFeedback: 12,
        unhelpfulFeedback: 2,
      },
      unansweredQuestions: [
        {
          answerId: id(5, 0),
          question: 'What is the parental leave policy?',
          askedAt: ago(DAY),
          conversationId: null,
        },
      ],
      negativeFeedback: [
        {
          answerId: id(5, 0),
          question: 'Who approves expenses?',
          comment: 'Outdated.',
          createdAt: ago(2 * DAY),
        },
      ],
    },
    usage: {
      usage: {
        answers: {
          used: 42,
          limit: 500,
          periodStart: ago(10 * DAY),
          resetsAt: ahead(20 * DAY),
        },
        documents: { used: 4, limit: 100 },
        storageBytes: { used: 2_400_000, limit: 1_073_741_824 },
        members: { used: 4, limit: 10 },
      },
    },
    totals: {
      status: 'complete',
      coverage: { documents: 1, extracted: 1, failed: 0, pending: 0 },
      collapsedDuplicates: 0,
      totalFacts: 1,
      totals: [
        { currency: 'USD', scale: 2, totalMinor: '1200000', contractCount: 1 },
      ],
      sources: [],
      breakdown: [
        {
          contractId: id(13, 0),
          label: 'Annual license',
          amountMinor: '1200000',
          currency: 'USD',
          scale: 2,
          documentId: documents[3]!.id,
          documentTitle: 'Vendor contract',
          pageNumber: 2,
          chunkIndex: 1,
          excerpt: 'Annual license fee of $12,000.',
        },
      ],
    },
    search: [
      {
        documentId: documents[0]!.id,
        documentTitle: 'Employee handbook',
        score: 0.82,
        matchCount: 1,
        matches: [
          {
            pageNumber: 4,
            chunkIndex: 2,
            excerpt: 'Employees accrue 25 days per year.',
            highlights: [{ start: 0, end: 9 }],
          },
        ],
      },
    ],
  };
}

const ACTIONS: OrganizationActivityAction[] = [
  'MEMBER_ADDED',
  'MEMBER_REMOVED',
  'MEMBER_ROLE_CHANGED',
  'MEMBER_LEFT',
  'INVITATION_CREATED',
  'INVITATION_REVOKED',
  'INVITATION_ACCEPTED',
  'ORGANIZATION_RENAMED',
  'DOCUMENT_UPLOADED',
  'DOCUMENT_RENAMED',
  'DOCUMENT_DELETED',
  'DOCUMENT_REPROCESSED',
  'DOCUMENT_REVIEW_UPDATED',
  'CONVERSATION_SHARED',
  'CONVERSATION_UNSHARED',
  'COLLECTION_CREATED',
  'COLLECTION_RENAMED',
  'COLLECTION_DELETED',
  'API_KEY_CREATED',
  'API_KEY_REVOKED',
];

function worstDocuments(collections: Collection[]): DocumentSummary[] {
  const owner = WORST_PEOPLE[0]!;
  const statuses: Array<Partial<DocumentSummary>> = [
    {},
    {
      status: 'FAILED',
      processingStage: 'FAILED',
      failureKind: 'PROCESSING',
      failureReason:
        'The document could not be processed because it contains no extractable text.',
    },
    {
      status: 'PROCESSING',
      processingStage: 'PROCESSING',
      retry: { attempt: 4, maxAttempts: 5, nextRetryAt: ahead(12 * MINUTE) },
    },
    {
      status: 'PENDING',
      processingStage: 'UPLOADING',
      originalFileName: null,
      contentType: null,
      sizeBytes: null,
    },
    { status: 'PENDING', processingStage: 'QUEUED' },
    {
      status: 'FAILED',
      processingStage: 'FAILED',
      failureKind: 'VERIFICATION',
      failureReason: 'File type not allowed.',
    },
  ];

  return WORST_TITLES.map((title, index) =>
    document(index, {
      title,
      ...cycle(statuses, index),
      originalFileName: index === 3 ? null : cycle(WORST_FILE_NAMES, index),
      contentType:
        index % 3 === 2 ? 'text/plain' : index === 3 ? null : 'application/pdf',
      sizeBytes: cycle([0, 1, 10_485_759, 1_284, 999_999_999], index),
      sourceUrl:
        index === 8
          ? 'https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved'
          : null,
      sourceCheckedAt: index === 8 ? ago(3 * 365 * DAY) : null,
      generation: index === 0 ? 1_284 : 1,
      collections:
        index === 0
          ? collections.slice(0, 12)
          : index === 1
            ? [collections[1]!]
            : [],
      review: {
        owner:
          index % 2 === 0
            ? {
                userId: id(2, 0),
                firstName: owner.firstName,
                lastName: owner.lastName,
              }
            : null,
        dueDate: index % 2 === 0 ? ago(12 * DAY) : null,
        lastReviewedAt: index === 0 ? ago(3 * 365 * DAY) : null,
        overdue: index % 2 === 0,
      },
      createdAt: cycle(
        [
          ago(0),
          ago(12 * DAY),
          ago(330 * DAY),
          ago(3 * 365 * DAY),
          new Date(0).toISOString(),
          ahead(3 * DAY),
        ],
        index,
      ),
    }),
  );
}

function worstDataset(): Dataset {
  const base = demoDataset();
  const self = WORST_PEOPLE[0]!;
  const user: PublicUser = {
    ...base.user,
    email: self.email,
    firstName: self.firstName,
    lastName: self.lastName,
    emailVerified: false,
    isDemoAccount: false,
  };
  const collections: Collection[] = [
    {
      id: id(3, 0),
      name: 'customer-feedback-from-enterprise-onboarding',
      color: 'blue',
      documentCount: 1_284,
    },
    {
      id: id(3, 1),
      name: 'Benachrichtigungseinstellungen',
      color: 'green',
      documentCount: 1,
    },
    { id: id(3, 2), name: 'q3', color: 'amber', documentCount: 0 },
    ...[
      'design',
      'frontend',
      'urgent',
      'needs-review',
      'legal',
      'finance',
      'hr',
      'платежи',
      '合同',
      '🦊',
    ].map((name, index) => ({
      id: id(3, index + 3),
      name,
      color: 'purple',
      documentCount: index,
    })),
  ];
  const documents = worstDocuments(collections);
  const longQuestion =
    'Can you compare the termination clauses across every vendor contract signed by Northwind Industries Holdings since 2019, including the ones Aleksandra Wiśniewska-Kowalczyk renegotiated, and tell me which of them still allow termination for convenience with less than thirty days of notice?';
  const conversations: ConversationSummary[] = [
    {
      id: id(4, 0),
      title: longQuestion,
      createdAt: ago(0),
      visibility: 'ORGANIZATION',
      createdBy: {
        id: user.id,
        firstName: self.firstName,
        lastName: self.lastName,
      },
      canEdit: true,
      canShare: true,
    },
    {
      id: id(4, 1),
      title: null,
      createdAt: ago(12 * DAY),
      visibility: 'PRIVATE',
      createdBy: null,
      canEdit: true,
      canShare: true,
    },
    {
      id: id(4, 2),
      title: 'Benachrichtigungseinstellungenzusammenfassungsübersicht',
      createdAt: ago(3 * 365 * DAY),
      visibility: 'ORGANIZATION',
      createdBy: { id: id(2, 2), firstName: 'Jo', lastName: '' },
      canEdit: false,
      canShare: false,
    },
    {
      id: id(4, 3),
      title: '🦊',
      createdAt: ahead(3 * DAY),
      visibility: 'PRIVATE',
      createdBy: {
        id: id(2, 6),
        firstName: 'نور الهدى',
        lastName: 'عبد الرحمن',
      },
      canEdit: true,
      canShare: false,
    },
  ];
  const citations = Array.from({ length: 12 }, (_, index) =>
    citation(
      index + 1,
      index,
      cycle(WORST_TITLES, index),
      index === 0
        ? LONG_PARAGRAPH.repeat(4)
        : cycle(['A', LONG_PARAGRAPH, '王秀英的季度财务报告'], index),
    ),
  );
  const answers: AnswerDetail[] = [
    {
      id: id(5, 0),
      question: longQuestion,
      status: 'partial',
      answer: `${LONG_PARAGRAPH}[1][2][3][4][5][6][7][8][9][10][11][12]\n\n| Vendor | Notice | Clause |\n| --- | --- | --- |\n| Northwind Industries Holdings International Logistics GmbH | 29 days | §14.3(b)(ii) |\n| 王秀英 | 1 day | — |\n\n${LONG_PARAGRAPH}`,
      citations,
      missing: [
        'Contracts signed before 2019 are not in the knowledge base, so termination terms for Benachrichtigungseinstellungen GmbH and every subsidiary acquired after the reporting date could not be verified.',
        'Notice period for 王秀英',
        'x',
        'Amendment 3 of the Northwind master services agreement',
        'Whether the 2024 renegotiation by Aleksandra Wiśniewska-Kowalczyk superseded clause 14.3',
      ],
      conversationId: conversations[0]!.id,
      createdAt: ago(0),
      feedback: { value: 'DOWN', comment: 'x'.repeat(1000) },
    },
    {
      id: id(5, 1),
      question: '?',
      status: 'insufficient_evidence',
      answer: null,
      citations: [],
      conversationId: conversations[0]!.id,
      createdAt: ago(0),
      feedback: null,
    },
    {
      id: id(5, 2),
      question:
        'https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved',
      status: 'answered',
      answer: `${'bartholomew.fitzgerald@northwind-industries-holdings.example.com '}[1]`,
      citations: [citations[0]!],
      conversationId: conversations[0]!.id,
      createdAt: ago(0),
      feedback: { value: 'UP', comment: null },
    },
  ];
  const people = WORST_PEOPLE.map(member);

  return {
    user,
    organizations: [
      {
        id: id(6, 0),
        name: 'Northwind Industries Holdings International Logistics & Supply Chain Division EMEA',
        role: 'OWNER',
        capabilities: ALL_CAPABILITIES,
        createdAt: ago(3 * 365 * DAY),
        updatedAt: ago(0),
      },
      {
        id: id(6, 1),
        name: 'Jo',
        role: 'VIEWER',
        capabilities: ['documents.view', 'search', 'conversations.viewOwn'],
        createdAt: ago(12 * DAY),
        updatedAt: ago(12 * DAY),
      },
      {
        id: id(6, 2),
        name: 'Benachrichtigungseinstellungenverwaltungsgesellschaft',
        role: 'ADMIN',
        capabilities: ALL_CAPABILITIES.filter(
          (capability) =>
            capability !== 'organization.delete' &&
            capability !== 'owners.manage',
        ),
        createdAt: ago(330 * DAY),
        updatedAt: ago(330 * DAY),
      },
      {
        id: id(6, 3),
        name: 'شركة المستقبل للتقنية',
        role: 'MEMBER',
        capabilities: [
          'documents.view',
          'answers.ask',
          'search',
          'conversations.viewOwn',
        ],
        createdAt: ago(DAY),
        updatedAt: ago(DAY),
      },
    ],
    members: [{ ...people[0]!, userId: user.id }, ...people.slice(1)],
    invitations: [
      {
        id: id(7, 0),
        email:
          'bartholomew.fitzgerald@northwind-industries-holdings.example.com',
        role: 'ADMIN',
        expiresAt: ago(12 * DAY),
        createdAt: ago(19 * DAY),
      },
      {
        id: id(7, 1),
        email: 'a@b.test',
        role: 'VIEWER',
        expiresAt: ahead(MINUTE),
        createdAt: ago(7 * DAY),
      },
      {
        id: id(7, 2),
        email: 'first.last+billing-notifications@example.com',
        role: 'OWNER',
        expiresAt: ahead(365 * DAY),
        createdAt: ago(0),
      },
    ],
    documents,
    versions: [
      {
        generation: 1_284,
        originalFileName: WORST_FILE_NAMES[0]!,
        contentType: 'application/pdf',
        sizeBytes: 10_485_759,
        createdAt: ago(0),
      },
      {
        generation: 2,
        originalFileName: null,
        contentType: null,
        sizeBytes: null,
        createdAt: new Date(0).toISOString(),
      },
      {
        generation: 1,
        originalFileName: WORST_FILE_NAMES[1]!,
        contentType: 'application/pdf',
        sizeBytes: 0,
        createdAt: ago(3 * 365 * DAY),
      },
    ],
    documentText: `${LONG_PARAGRAPH.repeat(20)}\n${'Benachrichtigungseinstellungenzusammenfassungsübersicht'.repeat(6)}\n王秀英的季度财务报告与审计说明文件第三版\nنور الهدى عبد الرحمن\n<script>alert(1)</script>`,
    collections,
    conversations,
    answers,
    suggestions: [
      longQuestion,
      '?',
      'Benachrichtigungseinstellungenzusammenfassungsübersicht',
      '王秀英的季度财务报告是什么？',
      'ما هي سياسة الإجازات؟',
      'Who is bartholomew.fitzgerald@northwind-industries-holdings.example.com?',
    ],
    activity: ACTIONS.map((action, index) => {
      const actor = cycle(WORST_PEOPLE, index);
      return {
        id: id(8, index),
        action,
        actor:
          index % 7 === 6
            ? null
            : {
                id: id(2, index),
                firstName: actor.firstName,
                lastName: actor.lastName,
                email: actor.email,
              },
        targetType: 'DOCUMENT',
        targetId: id(1, index),
        metadata: {
          email: cycle(WORST_PEOPLE, index + 1).email,
          title: cycle(WORST_TITLES, index),
          name: cycle(WORST_TITLES, index + 2),
          from: index % 2 === 0 ? 'MEMBER' : cycle(WORST_TITLES, index),
          to: index % 2 === 0 ? 'OWNER' : cycle(WORST_TITLES, index + 1),
        },
        createdAt: cycle(
          [ago(0), ago(12 * DAY), ago(330 * DAY), ago(3 * 365 * DAY)],
          index,
        ),
      };
    }),
    apiKeys: [
      {
        id: id(9, 0),
        name: 'Northwind production ingestion pipeline for EMEA logistics (do not revoke)',
        keyPrefix: 'kh_live_9f8e7d6c',
        createdBy: { id: id(2, 1), ...WORST_PEOPLE[1]! },
        lastUsedAt: ago(0),
        expiresAt: ahead(MINUTE),
        revokedAt: null,
        createdAt: ago(3 * 365 * DAY),
      },
      {
        id: id(9, 1),
        name: 'J',
        keyPrefix: 'kh_live_0000',
        createdBy: null,
        lastUsedAt: null,
        expiresAt: ago(12 * DAY),
        revokedAt: null,
        createdAt: ago(330 * DAY),
      },
      {
        id: id(9, 2),
        name: '王秀英',
        keyPrefix: 'kh_live_abcd',
        createdBy: { id: id(2, 4), ...WORST_PEOPLE[4]! },
        lastUsedAt: ago(12 * DAY),
        expiresAt: null,
        revokedAt: ago(DAY),
        createdAt: ago(12 * DAY),
      },
    ],
    userApiKeys: [
      {
        id: id(10, 0),
        name: 'Benachrichtigungseinstellungen Claude Desktop auf dem Firmenlaptop',
        keyPrefix: 'kh_user_9f8e7d6c',
        lastUsedAt: null,
        expiresAt: ago(DAY),
        revokedAt: null,
        createdAt: new Date(0).toISOString(),
      },
      {
        id: id(10, 1),
        name: 'x',
        keyPrefix: 'kh_user_0001',
        lastUsedAt: ago(0),
        expiresAt: ahead(365 * DAY),
        revokedAt: null,
        createdAt: ago(0),
      },
    ],
    sessions: [
      { ...base.sessions[0]! },
      {
        id: id(11, 1),
        createdAt: ago(330 * DAY),
        lastUsedAt: null,
        expiresAt: ahead(MINUTE),
        userAgent: null,
        ipAddress: null,
        current: false,
      },
      {
        id: id(11, 2),
        createdAt: ago(12 * DAY),
        lastUsedAt: ago(12 * DAY),
        expiresAt: ahead(18 * DAY),
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; SM-S928B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.6367.82 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/460.0.0.48.109;]',
        ipAddress: '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
        current: false,
      },
    ],
    gaps: [
      {
        ...base.gaps[0]!,
        question: longQuestion,
        assigneeId: id(2, 1),
        assignee: {
          id: id(2, 1),
          firstName: WORST_PEOPLE[1]!.firstName,
          lastName: WORST_PEOPLE[1]!.lastName,
        },
        documentId: documents[0]!.id,
        status: 'IN_PROGRESS',
      },
      {
        ...base.gaps[0]!,
        id: id(12, 1),
        question: '?',
        status: 'RESOLVED',
        assigneeId: id(2, 999),
        assignee: {
          id: id(2, 999),
          firstName: 'Christopher Alexander',
          lastName: 'Montgomery III',
        },
        documentId: id(1, 999),
      },
      {
        ...base.gaps[0]!,
        id: id(12, 2),
        question: 'Benachrichtigungseinstellungenzusammenfassungsübersicht',
        updatedAt: new Date(0).toISOString(),
      },
    ],
    insights: {
      totals: {
        questionsAsked: 1_284_391,
        answered: 1,
        insufficientEvidence: 1_284_390,
        helpfulFeedback: 0,
        unhelpfulFeedback: 99_999,
      },
      unansweredQuestions: [
        {
          answerId: id(5, 0),
          question: longQuestion,
          askedAt: ago(0),
          conversationId: conversations[0]!.id,
        },
        {
          answerId: id(5, 1),
          question: '?',
          askedAt: new Date(0).toISOString(),
          conversationId: null,
        },
        {
          answerId: id(5, 2),
          question: 'Benachrichtigungseinstellungenzusammenfassungsübersicht',
          askedAt: ahead(3 * DAY),
          conversationId: null,
        },
      ],
      negativeFeedback: [
        {
          answerId: id(5, 0),
          question: longQuestion,
          comment: `${LONG_PARAGRAPH.repeat(5)}`.slice(0, 1000),
          createdAt: ago(0),
        },
        {
          answerId: id(5, 1),
          question: '?',
          comment: null,
          createdAt: ago(12 * DAY),
        },
      ],
    },
    usage: {
      usage: {
        answers: {
          used: 512,
          limit: 500,
          periodStart: ago(31 * DAY),
          resetsAt: ago(MINUTE),
        },
        documents: { used: 1_284, limit: 100 },
        storageBytes: { used: 1_099_511_627_776, limit: 1_073_741_824 },
        members: { used: 12, limit: null },
      },
    },
    totals: {
      status: 'partial',
      coverage: { documents: 1_284, extracted: 1, failed: 1_283, pending: 0 },
      collapsedDuplicates: 99_999,
      totalFacts: 1_284,
      totals: [
        {
          currency: 'USD',
          scale: 2,
          totalMinor: '9223372036854775807',
          contractCount: 1_284,
        },
        { currency: 'JPY', scale: 0, totalMinor: '0', contractCount: 1 },
        { currency: 'EUR', scale: 2, totalMinor: '-4250', contractCount: 2 },
        {
          currency: 'BHD',
          scale: 3,
          totalMinor: '1234567890123',
          contractCount: 3,
        },
      ],
      sources: documents.slice(0, 3).map((item, index) => ({
        documentId: item.id,
        documentTitle: item.title,
        currency: 'USD',
        scale: 2,
        subtotalMinor: cycle(['9223372036854775807', '0', '-4250'], index),
        contractCount: index,
        pageNumber: 9_999,
        chunkIndex: null,
        excerpt: LONG_PARAGRAPH,
      })),
      breakdown: documents.slice(0, 4).map((item, index) => ({
        contractId: id(13, index),
        label: cycle(
          [
            'Termination for convenience penalty payable by Northwind Industries Holdings International Logistics GmbH under amendment 3',
            'A',
            '合同金额',
            'رسوم الترخيص السنوية',
          ],
          index,
        ),
        amountMinor: cycle(['9223372036854775807', '0', '-4250', '1'], index),
        currency: cycle(['USD', 'JPY', 'EUR', 'BHD'], index),
        scale: cycle([2, 0, 2, 3], index),
        documentId: item.id,
        documentTitle: item.title,
        pageNumber: 9_999,
        chunkIndex: index === 0 ? null : index,
        excerpt: LONG_PARAGRAPH,
      })),
    },
    search: documents.slice(0, 4).map((item, index) => ({
      documentId: item.id,
      documentTitle: item.title,
      score: cycle([1, 0.000001, 0.5, 0], index),
      matchCount: cycle([1_284, 1, 0, 99], index),
      matches: [
        {
          pageNumber: cycle([1, 9_999], index),
          chunkIndex: index,
          excerpt:
            index === 1 ? 'A' : LONG_PARAGRAPH.repeat(index === 0 ? 3 : 1),
          highlights:
            index === 2
              ? []
              : [
                  { start: 0, end: 1 },
                  { start: 4, end: 200 },
                ],
        },
      ],
    })),
  };
}

function emptyDataset(): Dataset {
  const base = worstDataset();
  return {
    ...base,
    organizations: base.organizations.slice(0, 1),
    members: base.members.slice(0, 1),
    invitations: [],
    documents: [],
    versions: [],
    documentText: '',
    collections: [],
    conversations: [],
    answers: [],
    suggestions: [],
    activity: [],
    apiKeys: [],
    userApiKeys: [],
    sessions: base.sessions.slice(0, 1),
    gaps: [],
    insights: {
      totals: {
        questionsAsked: 0,
        answered: 0,
        insufficientEvidence: 0,
        helpfulFeedback: 0,
        unhelpfulFeedback: 0,
      },
      unansweredQuestions: [],
      negativeFeedback: [],
    },
    usage: {
      usage: {
        answers: {
          used: 0,
          limit: 0,
          periodStart: ago(0),
          resetsAt: ahead(30 * DAY),
        },
        documents: { used: 0, limit: 0 },
        storageBytes: { used: 0, limit: 0 },
        members: { used: 1, limit: 1 },
      },
    },
    totals: {
      status: 'complete',
      coverage: { documents: 0, extracted: 0, failed: 0, pending: 0 },
      collapsedDuplicates: 0,
      totalFacts: 0,
      totals: [],
      sources: [],
      breakdown: [],
    },
    search: [],
  };
}

function oneDataset(): Dataset {
  const base = demoDataset();
  const only = <T>(items: T[]) => items.slice(0, 1);
  return {
    ...base,
    members: only(base.members),
    invitations: only(base.invitations),
    documents: only(base.documents).map((item) => ({
      ...item,
      sizeBytes: 1,
      generation: 1,
    })),
    collections: only(base.collections).map((item) => ({
      ...item,
      documentCount: 1,
    })),
    conversations: only(base.conversations),
    answers: only(base.answers),
    suggestions: only(base.suggestions),
    activity: only(base.activity),
    apiKeys: only(base.apiKeys),
    userApiKeys: only(base.userApiKeys),
    gaps: only(base.gaps),
    insights: {
      totals: {
        questionsAsked: 1,
        answered: 1,
        insufficientEvidence: 1,
        helpfulFeedback: 1,
        unhelpfulFeedback: 1,
      },
      unansweredQuestions: only(base.insights.unansweredQuestions),
      negativeFeedback: only(base.insights.negativeFeedback),
    },
    usage: {
      usage: {
        answers: {
          used: 1,
          limit: 1,
          periodStart: ago(DAY),
          resetsAt: ahead(DAY),
        },
        documents: { used: 1, limit: 1 },
        storageBytes: { used: 1, limit: 1 },
        members: { used: 1, limit: 1 },
      },
    },
    totals: {
      ...base.totals,
      coverage: { documents: 1, extracted: 1, failed: 1, pending: 1 },
      collapsedDuplicates: 1,
      totalFacts: 1,
      totals: [
        { currency: 'USD', scale: 2, totalMinor: '100', contractCount: 1 },
      ],
    },
    search: base.search.map((item) => ({ ...item, matchCount: 1 })),
  };
}

const HUGE_COUNT = 1_284;

function hugeDataset(): Dataset {
  const base = demoDataset();
  const many = <T>(make: (index: number) => T) =>
    Array.from({ length: HUGE_COUNT }, (_, index) => make(index));
  return {
    ...base,
    organizations: many((index) => ({
      ...base.organizations[0]!,
      id: id(6, index),
      name: `Acme ${index + 1}`,
    })),
    members: many((index) =>
      member(
        {
          firstName: cycle(['Jane', 'Mark', 'Ana', 'Tom'], index),
          lastName: `Doe ${index + 1}`,
          email: `person${index + 1}@acme.example.com`,
        },
        index,
      ),
    ),
    invitations: many((index) => ({
      ...base.invitations[0]!,
      id: id(7, index),
      email: `invitee${index + 1}@acme.example.com`,
    })),
    documents: many((index) =>
      document(index, { title: `${cycle(DEMO_TITLES, index)} ${index + 1}` }),
    ),
    collections: many((index) => ({
      id: id(3, index),
      name: `Collection ${index + 1}`,
      color: 'blue',
      documentCount: index,
    })),
    conversations: many((index) => ({
      ...base.conversations[0]!,
      id: id(4, index),
      title: `Conversation ${index + 1}`,
    })),
    answers: many((index) => ({
      ...base.answers[0]!,
      id: id(5, index),
      question: `Question ${index + 1}?`,
      conversationId: base.conversations[0]!.id,
    })),
    activity: many((index) => ({
      ...base.activity[0]!,
      id: id(8, index),
      action: cycle(ACTIONS, index),
    })),
    apiKeys: many((index) => ({
      ...base.apiKeys[0]!,
      id: id(9, index),
      name: `Key ${index + 1}`,
    })),
    userApiKeys: many((index) => ({
      ...base.userApiKeys[0]!,
      id: id(10, index),
      name: `Key ${index + 1}`,
    })),
    sessions: many((index) => ({
      ...base.sessions[0]!,
      id: id(11, index),
      current: index === 0,
    })),
    gaps: many((index) => ({
      ...base.gaps[0]!,
      id: id(12, index),
      question: `Gap ${index + 1}?`,
    })),
    insights: {
      ...base.insights,
      totals: {
        ...base.insights.totals,
        questionsAsked: 1_284_391,
        answered: 1_200_000,
      },
      unansweredQuestions: many((index) => ({
        ...base.insights.unansweredQuestions[0]!,
        question: `Unanswered ${index + 1}?`,
      })),
      negativeFeedback: many((index) => ({
        ...base.insights.negativeFeedback[0]!,
        question: `Downvoted ${index + 1}?`,
      })),
    },
    usage: {
      usage: {
        ...base.usage.usage,
        documents: { used: HUGE_COUNT, limit: null },
        members: { used: HUGE_COUNT, limit: null },
      },
    },
    search: many((index) => ({
      ...base.search[0]!,
      documentId: id(1, index),
      documentTitle: `Result ${index + 1}`,
    })),
  };
}

const BUILDERS: Record<Scenario, () => Dataset> = {
  demo: demoDataset,
  worst: worstDataset,
  empty: emptyDataset,
  one: oneDataset,
  huge: hugeDataset,
};

const cache = new Map<Scenario, Dataset>();

export function datasetFor(scenario: Scenario): Dataset {
  let dataset = cache.get(scenario);
  if (!dataset) {
    dataset = BUILDERS[scenario]();
    cache.set(scenario, dataset);
  }
  return dataset;
}
