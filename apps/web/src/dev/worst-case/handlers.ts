import type { AnswerStreamEvent } from '@knowledgehub/shared-types';
import { datasetFor, type Dataset } from './datasets';
import { readScenario } from './scenario';

interface FixtureRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  params: string[];
  body: unknown;
}

type Handler = (data: Dataset, request: FixtureRequest) => unknown;

interface Route {
  method: string;
  pattern: RegExp;
  handle: Handler;
}

const SEGMENT = '([^/]+)';
const ORG = `/organizations/${SEGMENT}`;

function route(method: string, path: string, handle: Handler): Route {
  return { method, pattern: new RegExp(`^${path}$`), handle };
}

function paginate<T>(items: T[], query: URLSearchParams, key: string) {
  const limit = Number(query.get('limit') ?? 25);
  const offset = Number(query.get('cursor') ?? 0);
  const page = items.slice(offset, offset + limit);
  const next = offset + limit < items.length ? String(offset + limit) : null;
  return { [key]: page, nextCursor: next };
}

function findById<T extends { id: string }>(items: T[], wanted: string): T {
  return items.find((item) => item.id === wanted) ?? (items[0] as T);
}

function filterDocuments(data: Dataset, query: URLSearchParams) {
  const status = query.get('status');
  const q = query.get('q')?.toLowerCase();
  const collectionId = query.get('collectionId');
  return data.documents.filter(
    (item) =>
      (!status || item.status === status) &&
      (!q || item.title.toLowerCase().includes(q)) &&
      (!collectionId ||
        item.collections.some((collection) => collection.id === collectionId)),
  );
}

function filterAnswers(data: Dataset, query: URLSearchParams) {
  const conversationId = query.get('conversationId');
  return data.answers
    .filter((item) => !conversationId || item.conversationId === conversationId)
    .map(
      ({
        feedback: _feedback,
        answer: _answer,
        citations: _citations,
        ...summary
      }) => summary,
    );
}

function filterMembers(data: Dataset, query: URLSearchParams) {
  const terms = (query.get('q') ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  return data.members.filter((item) => {
    const haystack =
      `${item.firstName} ${item.lastName} ${item.email}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

function textUrl(text: string): string {
  return URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
}

const ROUTES: Route[] = [
  route('GET', '/auth/session', (data) => ({ user: data.user })),
  route('GET', '/auth/me', (data) => ({ user: data.user })),
  route('GET', '/auth/sessions', (data) => ({ sessions: data.sessions })),
  route('GET', '/auth/api-keys', (data, request) =>
    paginate(data.userApiKeys, request.query, 'apiKeys'),
  ),
  route('GET', '/organizations', (data) => ({
    organizations: data.organizations,
  })),
  route('GET', ORG, (data, request) => ({
    organization: findById(data.organizations, request.params[0]!),
  })),
  route('GET', `${ORG}/usage`, (data) => data.usage),
  route('GET', `${ORG}/members`, (data, request) =>
    paginate(filterMembers(data, request.query), request.query, 'members'),
  ),
  route('GET', `${ORG}/invitations`, (data, request) =>
    paginate(data.invitations, request.query, 'invitations'),
  ),
  route('GET', `${ORG}/collections`, (data) => data.collections),
  route('GET', `${ORG}/api-keys`, (data, request) =>
    paginate(data.apiKeys, request.query, 'apiKeys'),
  ),
  route('GET', `${ORG}/knowledge-gaps`, (data) => ({ tasks: data.gaps })),
  route('GET', `${ORG}/insights`, (data) => data.insights),
  route('GET', `${ORG}/aggregates/contract-totals`, (data) => data.totals),
  route('GET', `${ORG}/question-suggestions`, (data) => ({
    questions: data.suggestions,
  })),
  route('GET', `${ORG}/search`, (data, request) => ({
    results: data.search.slice(0, Number(request.query.get('limit') ?? 10)),
  })),
  route('GET', `${ORG}/activity`, (data, request) =>
    paginate(data.activity, request.query, 'activities'),
  ),
  route('GET', `${ORG}/documents`, (data, request) =>
    paginate(filterDocuments(data, request.query), request.query, 'documents'),
  ),
  route('GET', `${ORG}/documents/${SEGMENT}`, (data, request) => ({
    document: findById(data.documents, request.params[1]!),
  })),
  route('GET', `${ORG}/documents/${SEGMENT}/versions`, (data) => ({
    versions: data.versions,
  })),
  route('GET', `${ORG}/documents/${SEGMENT}/download`, (data) => ({
    url: textUrl(data.documentText),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  })),
  route('GET', `${ORG}/conversations`, (data, request) =>
    paginate(data.conversations, request.query, 'conversations'),
  ),
  route('GET', `${ORG}/conversations/${SEGMENT}`, (data, request) => ({
    conversation: findById(data.conversations, request.params[1]!),
  })),
  route('GET', `${ORG}/answers`, (data, request) =>
    paginate(filterAnswers(data, request.query), request.query, 'answers'),
  ),
  route('GET', `${ORG}/answers/${SEGMENT}`, (data, request) => ({
    answer: findById(data.answers, request.params[1]!),
  })),
  route('GET', `${ORG}/answers/${SEGMENT}/follow-ups`, (data) => ({
    questions: data.suggestions,
  })),
  route('POST', '/invitations/preview', (data) => ({
    email: data.user.email,
    role: 'ADMIN',
    organizationName: data.organizations[0]?.name ?? '',
    accountExists: false,
  })),
  route('POST', `${ORG}/conversations`, (data) => ({
    conversation: data.conversations[0],
  })),
];

function matchRoute(method: string, path: string) {
  for (const candidate of ROUTES) {
    if (candidate.method !== method) continue;
    const match = candidate.pattern.exec(path);
    if (match) return { route: candidate, params: match.slice(1) };
  }
  return null;
}

function toRequest(
  method: string,
  rawPath: string,
  body: unknown,
  params: string[],
) {
  const url = new URL(rawPath, 'http://fixture.test');
  return { method, path: url.pathname, query: url.searchParams, params, body };
}

export function resolveFixture(
  method: string,
  rawPath: string,
  body: unknown,
): { value: unknown } | null {
  const scenario = readScenario();
  if (!scenario) return null;

  const path = new URL(rawPath, 'http://fixture.test').pathname;
  const matched = matchRoute(method, path);
  if (!matched) {
    return method === 'GET' ? { value: {} } : { value: undefined };
  }

  const data = datasetFor(scenario);
  return {
    value: matched.route.handle(
      data,
      toRequest(method, rawPath, body, matched.params),
    ),
  };
}

function answerEvents(data: Dataset): AnswerStreamEvent[] {
  const answer = data.answers[0];
  if (!answer) {
    return [{ type: 'status', status: 'insufficient_evidence' }];
  }
  const prose = answer.answer ?? '';
  const chunks = prose.match(/[\s\S]{1,40}/g) ?? [];
  return [
    { type: 'status', status: answer.status },
    ...(answer.missing
      ? [{ type: 'missing' as const, missing: answer.missing }]
      : []),
    ...chunks.map((text) => ({ type: 'delta' as const, text })),
    { type: 'citations', citations: answer.citations },
  ];
}

export function resolveStreamFixture(
  method: string,
  rawPath: string,
): Response | null {
  const scenario = readScenario();
  if (!scenario) return null;

  const path = new URL(rawPath, 'http://fixture.test').pathname;
  const data = datasetFor(scenario);

  if (method === 'POST' && /^\/organizations\/[^/]+\/answers$/.test(path)) {
    const body = answerEvents(data)
      .map((event) => JSON.stringify(event))
      .join('\n');
    return new Response(`${body}\n`, {
      headers: { 'Content-Type': 'application/x-ndjson' },
    });
  }

  return new Response(data.documentText, {
    headers: { 'Content-Type': 'text/markdown' },
  });
}
