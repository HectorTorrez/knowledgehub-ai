import { HttpException } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MAX_ANSWER_QUESTION_CHARS } from '../answers/answer-policy.js';
import type { AnswersService } from '../answers/answers.service.js';
import type { ApiKeyAuthContext } from '../api-keys/api-keys.service.js';
import type { CollectionsService } from '../collections/collections.service.js';
import type { DocumentsService } from '../documents/documents.service.js';
import type { SearchService } from '../search/search.service.js';

export interface McpToolDependencies {
  collections: Pick<CollectionsService, 'list'>;
  documents: Pick<DocumentsService, 'list'>;
  search: Pick<SearchService, 'search'>;
  answers: Pick<AnswersService, 'answer'>;
  enforceAnswerRateLimit?: (organizationId: string) => Promise<void>;
}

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

export function createKnowledgeHubMcpServer(
  authContext: ApiKeyAuthContext,
  deps: McpToolDependencies,
): McpServer {
  const server = new McpServer({
    name: 'knowledgehub-ai',
    version: '1.0.0',
  });

  server.registerTool(
    'list_collections',
    {
      title: 'List Collections',
      description:
        'List all document collections in the authenticated KnowledgeHub AI organization.',
      inputSchema: {},
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async () => {
      try {
        const collections = await deps.collections.list(
          authContext.organizationId,
        );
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
        'List documents in the authenticated KnowledgeHub AI organization, optionally filtered by query, status, or collection.',
      inputSchema: {
        q: z.string().trim().min(1).max(200).optional(),
        status: z.enum(['PENDING', 'PROCESSING', 'READY', 'FAILED']).optional(),
        collectionId: z.string().uuid().optional(),
        limit: z.number().int().min(1).max(50).default(20),
        cursor: z.string().min(1).optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ q, status, collectionId, limit, cursor }) => {
      try {
        const result = await deps.documents.list(authContext.organizationId, {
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
        'Run hybrid semantic and keyword search across documents in the authenticated KnowledgeHub AI organization and return matching passages with document and page metadata.',
      inputSchema: {
        query: z.string().trim().min(1).max(500),
        limit: z.number().int().min(1).max(20).default(8),
        documentId: z.string().uuid().optional(),
        collectionIds: z.array(z.string().uuid()).min(1).max(20).optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ query, limit, documentId, collectionIds }) => {
      try {
        const result = await deps.search.search(authContext.organizationId, {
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
        'Ask a natural-language question against the authenticated KnowledgeHub AI organization. Returns a cited answer grounded in organization documents or an insufficient_evidence status when evidence is lacking.',
      inputSchema: {
        question: z.string().trim().min(1).max(MAX_ANSWER_QUESTION_CHARS),
        documentId: z.string().uuid().optional(),
        collectionIds: z.array(z.string().uuid()).min(1).max(20).optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ question, documentId, collectionIds }) => {
      try {
        if (deps.enforceAnswerRateLimit) {
          await deps.enforceAnswerRateLimit(authContext.organizationId);
        }
        const result = await deps.answers.answer(
          authContext.organizationId,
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
