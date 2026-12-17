import { HttpException } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MAX_ANSWER_QUESTION_CHARS } from '../answers/answer-policy.js';
import type { AnswersService } from '../answers/answers.service.js';
import type { CollectionsService } from '../collections/collections.service.js';
import type { DocumentsService } from '../documents/documents.service.js';
import type { SearchService } from '../search/search.service.js';
import type { McpOrganizationAccess } from './mcp-organization-access.js';

export interface McpToolDependencies {
  collections: Pick<CollectionsService, 'list'>;
  documents: Pick<DocumentsService, 'list'>;
  search: Pick<SearchService, 'search'>;
  answers: Pick<AnswersService, 'answer'>;
  enforceAnswerRateLimit?: (organizationId: string) => Promise<void>;
}

const ORGANIZATION_ID_INPUT = {
  organizationId: z
    .string()
    .uuid()
    .optional()
    .describe(
      'Organization to query, from list_organizations. Optional when you belong to a single organization.',
    ),
};

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

function jsonToolResult<T extends Record<string, unknown>>(payload: T) {
  return {
    content: [
      { type: 'text' as const, text: JSON.stringify(payload, null, 2) },
    ],
    structuredContent: payload,
  };
}

function errorToolResult(error: unknown) {
  const message =
    error instanceof HttpException
      ? extractHttpMessage(error)
      : 'The tool request failed';

  return {
    isError: true,
    content: [{ type: 'text' as const, text: message }],
  };
}

function extractHttpMessage(error: HttpException): string {
  const response = error.getResponse();
  if (typeof response === 'string') {
    return response;
  }
  if (
    typeof response === 'object' &&
    response !== null &&
    'message' in response
  ) {
    const { message } = response as { message?: unknown };
    if (typeof message === 'string') {
      return message;
    }
    if (Array.isArray(message)) {
      return message
        .filter((item): item is string => typeof item === 'string')
        .join('; ');
    }
  }
  return error.message;
}

function readOrganizationId(input: object): string | undefined {
  return 'organizationId' in input && typeof input.organizationId === 'string'
    ? input.organizationId
    : undefined;
}

export function createKnowledgeHubMcpServer(
  access: McpOrganizationAccess,
  deps: McpToolDependencies,
): McpServer {
  const server = new McpServer({
    name: 'knowledgehub-ai',
    version: '1.0.0',
  });
  const organizationInput = access.acceptsOrganizationId
    ? ORGANIZATION_ID_INPUT
    : {};

  server.registerTool(
    'list_organizations',
    {
      title: 'List Organizations',
      description:
        'List the KnowledgeHub AI organizations this API key can access, with their ids and your role.',
      inputSchema: {},
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async () => {
      try {
        const organizations = await access.listOrganizations();
        return jsonToolResult({ organizations });
      } catch (error) {
        return errorToolResult(error);
      }
    },
  );

  server.registerTool(
    'list_collections',
    {
      title: 'List Collections',
      description:
        'List all document collections in a KnowledgeHub AI organization.',
      inputSchema: { ...organizationInput },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (input) => {
      try {
        const organizationId = await access.resolve(
          readOrganizationId(input),
          'documents.view',
        );
        const collections = await deps.collections.list(organizationId);
        return jsonToolResult({ collections });
      } catch (error) {
        return errorToolResult(error);
      }
    },
  );

  server.registerTool(
    'list_documents',
    {
      title: 'List Documents',
      description:
        'List documents in a KnowledgeHub AI organization, optionally filtered by query, status, or collection.',
      inputSchema: {
        ...organizationInput,
        q: z.string().trim().min(1).max(200).optional(),
        status: z.enum(['PENDING', 'PROCESSING', 'READY', 'FAILED']).optional(),
        collectionId: z.string().uuid().optional(),
        limit: z.number().int().min(1).max(50).default(20),
        cursor: z.string().min(1).optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (input) => {
      const { q, status, collectionId, limit, cursor } = input;
      try {
        const organizationId = await access.resolve(
          readOrganizationId(input),
          'documents.view',
        );
        const result = await deps.documents.list(organizationId, {
          limit,
          order: 'createdAt_desc',
          ...(q ? { q } : {}),
          ...(status ? { status } : {}),
          ...(collectionId ? { collectionId } : {}),
          ...(cursor ? { cursor } : {}),
        });
        return jsonToolResult(result as unknown as Record<string, unknown>);
      } catch (error) {
        return errorToolResult(error);
      }
    },
  );

  server.registerTool(
    'search_knowledge',
    {
      title: 'Search Knowledge',
      description:
        'Run hybrid semantic and keyword search across documents in a KnowledgeHub AI organization and return matching passages with document and page metadata.',
      inputSchema: {
        ...organizationInput,
        query: z.string().trim().min(1).max(500),
        limit: z.number().int().min(1).max(20).default(8),
        documentId: z.string().uuid().optional(),
        collectionIds: z.array(z.string().uuid()).min(1).max(20).optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (input) => {
      const { query, limit, documentId, collectionIds } = input;
      try {
        const organizationId = await access.resolve(
          readOrganizationId(input),
          'search',
        );
        const result = await deps.search.search(organizationId, {
          q: query,
          limit,
          ...(documentId ? { documentId } : {}),
          ...(collectionIds ? { collectionIds } : {}),
        });
        return jsonToolResult(result as unknown as Record<string, unknown>);
      } catch (error) {
        return errorToolResult(error);
      }
    },
  );

  server.registerTool(
    'ask_knowledge',
    {
      title: 'Ask Knowledge',
      description:
        'Ask a natural-language question against a KnowledgeHub AI organization. Returns a cited answer grounded in organization documents or an insufficient_evidence status when evidence is lacking.',
      inputSchema: {
        ...organizationInput,
        question: z.string().trim().min(1).max(MAX_ANSWER_QUESTION_CHARS),
        documentId: z.string().uuid().optional(),
        collectionIds: z.array(z.string().uuid()).min(1).max(20).optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (input) => {
      const { question, documentId, collectionIds } = input;
      try {
        const organizationId = await access.resolve(
          readOrganizationId(input),
          'answers.ask',
        );
        if (deps.enforceAnswerRateLimit) {
          await deps.enforceAnswerRateLimit(organizationId);
        }
        const result = await deps.answers.answer(
          organizationId,
          null,
          question,
          undefined,
          documentId,
          collectionIds,
        );
        return jsonToolResult(result as unknown as Record<string, unknown>);
      } catch (error) {
        return errorToolResult(error);
      }
    },
  );

  return server;
}
