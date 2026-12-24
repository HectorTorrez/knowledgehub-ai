import { describe, expect, it, vi } from 'vitest';
import type {
  ObjectMetadata,
  ObjectStorage,
} from '../storage/object-storage.port.js';
import {
  EmbeddingRejectedError,
  EmbeddingUnavailableError,
} from '../embeddings/embedding-provider.port.js';
import {
  DocumentTextExtractor,
  UnsupportedDocumentTypeError,
} from './document-text-extractor.js';
import { ProcessingConfig } from './processing.config.js';
import {
  ProcessingJobService,
  type ClaimedProcessingJob,
} from './processing-job.service.js';
import { DocumentChunkStore } from './document-chunk.store.js';
import { SummariesService } from '../summaries/summaries.service.js';
import { FactsService } from '../facts/facts.service.js';
import { ProcessingWorkerService } from './processing-worker.service.js';

const JOB: ClaimedProcessingJob = {
  id: 'job-1',
  documentId: 'doc-1',
  organizationId: 'org-1',
  documentGeneration: 1,
  verifiedStorageKey: 'organizations/org-1/documents/doc-1/verified/token',
  contentType: 'text/plain',
  attempt: 1,
  maxAttempts: 5,
  leaseId: 'lease-1',
  leaseExpiresAt: new Date(Date.now() + 60_000),
};

const BYTES = new TextEncoder().encode('Hello world');

function createWorker(overrides?: {
  renewalIntervalMs?: number;
  recoveryIntervalMs?: number;
}) {
  const jobs = {
    recoverExpiredLeases: vi.fn(async () => ({ recovered: 0, failed: 0 })),
    claimNextDueJob: vi.fn(async () => null as ClaimedProcessingJob | null),
    renewLease: vi.fn(async () => true),
    publishExtraction: vi.fn(async () => true),
    recordFailure: vi.fn(async () => true),
  };
  const extractor = {
    extract: vi.fn(async () => ({
      pages: [{ pageNumber: 1, content: 'Hello world' }],
      pageCount: 1,
      characterCount: 11,
    })),
  };
  const chunks = {
    replaceForGeneration: vi.fn(async () => true),
  };
  const config = {
    workerEnabled: false,
    ocrEnabled: false,
    ocrMaxPages: 20,
    pollIntervalMs: 1_000,
    renewalIntervalMs: overrides?.renewalIntervalMs ?? 1_000_000,
    recoveryIntervalMs: overrides?.recoveryIntervalMs ?? 0,
  };
  const storage = {
    inspectObject: vi.fn(async (): Promise<ObjectMetadata | null> => ({
      key: JOB.verifiedStorageKey,
      sizeBytes: BYTES.byteLength,
      contentType: 'text/plain',
      version: 'version-1',
    })),
    readObject: vi.fn(async () => BYTES.slice()),
  };

  const summaries = { summarize: vi.fn(async () => undefined) };
  const renderer = {
    render: vi.fn(async () => [{ pageNumber: 1, image: Buffer.from('png') }]),
  };
  const ocr = {
    recognize: vi.fn(async () => [{ pageNumber: 1, text: 'Recognized text' }]),
  };
  const worker = new ProcessingWorkerService(
    jobs as unknown as ProcessingJobService,
    extractor as unknown as DocumentTextExtractor,
    chunks as unknown as DocumentChunkStore,
    config as unknown as ProcessingConfig,
    { enabled: false } as unknown as FactsService,
    summaries as unknown as SummariesService,
    storage as unknown as ObjectStorage,
    renderer,
    ocr,
  );

  return {
    worker,
    jobs,
    extractor,
    chunks,
    config,
    storage,
    summaries,
    renderer,
    ocr,
  };
}

const OWNED_CHUNKS = [
  { pageNumber: 1, chunkIndex: 0, content: 'Hello world', characterCount: 11 },
];

const OWNERSHIP = {
  jobId: JOB.id,
  leaseId: JOB.leaseId,
  organizationId: JOB.organizationId,
  documentGeneration: JOB.documentGeneration,
  verifiedStorageKey: JOB.verifiedStorageKey,
};

describe('ProcessingWorkerService', () => {
  it.each(['disabled', 'empty', 'recognized'])(
    'handles OCR %s',
    async (mode) => {
      const { worker, extractor, config, renderer, ocr, chunks, jobs } =
        createWorker();
      config.ocrEnabled = mode !== 'disabled';
      extractor.extract.mockResolvedValue({
        pages: [{ pageNumber: 1, content: '' }],
        pageCount: 1,
        characterCount: 0,
      });
      if (mode === 'empty')
        ocr.recognize.mockResolvedValue([{ pageNumber: 1, text: '' }]);
      await worker.processJob({ ...JOB, contentType: 'application/pdf' });
      expect(renderer.render).toHaveBeenCalledTimes(
        mode === 'disabled' ? 0 : 1,
      );
      expect(ocr.recognize).toHaveBeenCalledTimes(mode === 'disabled' ? 0 : 1);
      if (mode === 'recognized')
        expect(chunks.replaceForGeneration).toHaveBeenCalled();
      else
        expect(jobs.recordFailure).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ reason: 'NO_EXTRACTABLE_TEXT' }),
        );
    },
  );

  describe('runOnce', () => {
    it('recovers expired leases and reports an idle queue', async () => {
      const { worker, jobs } = createWorker({ recoveryIntervalMs: 0 });

      await expect(worker.runOnce()).resolves.toBe(false);
      expect(jobs.recoverExpiredLeases).toHaveBeenCalledTimes(1);
      expect(jobs.claimNextDueJob).toHaveBeenCalledTimes(1);
    });

    it('processes one claimed job', async () => {
      const { worker, jobs, extractor } = createWorker();
      jobs.claimNextDueJob.mockResolvedValueOnce(JOB);

      await expect(worker.runOnce()).resolves.toBe(true);
      expect(extractor.extract).toHaveBeenCalledTimes(1);
    });
  });

  describe('processJob', () => {
    it('chunks, embeds, and only then marks the document ready', async () => {
      const { worker, jobs, extractor, chunks, storage } = createWorker();

      await worker.processJob(JOB);

      expect(storage.inspectObject).toHaveBeenCalledWith(
        JOB.verifiedStorageKey,
      );
      expect(storage.readObject).toHaveBeenCalledWith({
        key: JOB.verifiedStorageKey,
        version: 'version-1',
      });
      expect(extractor.extract).toHaveBeenCalledWith({
        contentType: 'text/plain',
        bytes: BYTES,
      });
      expect(chunks.replaceForGeneration).toHaveBeenCalledWith(
        OWNERSHIP,
        OWNED_CHUNKS,
      );
      expect(jobs.publishExtraction).toHaveBeenCalledWith(OWNERSHIP, {
        pages: [{ pageNumber: 1, content: 'Hello world' }],
        pageCount: 1,
        characterCount: 11,
      });
      expect(
        chunks.replaceForGeneration.mock.invocationCallOrder[0],
      ).toBeLessThan(jobs.publishExtraction.mock.invocationCallOrder[0]!);
      expect(jobs.recordFailure).not.toHaveBeenCalled();
    });

    it('triggers the summary after publishing and tolerates failure', async () => {
      const { worker, jobs, summaries } = createWorker();
      summaries.summarize.mockRejectedValueOnce(new Error('unavailable'));
      await worker.processJob(JOB);
      expect(summaries.summarize).toHaveBeenCalledWith(
        {
          organizationId: JOB.organizationId,
          documentId: JOB.documentId,
          documentGeneration: JOB.documentGeneration,
        },
        OWNED_CHUNKS,
      );
      expect(jobs.publishExtraction.mock.invocationCallOrder[0]).toBeLessThan(
        summaries.summarize.mock.invocationCallOrder[0]!,
      );
      expect(jobs.recordFailure).not.toHaveBeenCalled();
    });

    it('fails permanently when the extracted pages yield no chunks', async () => {
      const { worker, jobs, extractor, chunks } = createWorker();
      extractor.extract.mockResolvedValueOnce({
        pages: [
          { pageNumber: 1, content: ' \n\t ' },
          { pageNumber: 2, content: '' },
        ],
        pageCount: 2,
        characterCount: 4,
      });

      await worker.processJob(JOB);

      expect(chunks.replaceForGeneration).not.toHaveBeenCalled();
      expect(jobs.publishExtraction).not.toHaveBeenCalled();
      expect(jobs.recordFailure).toHaveBeenCalledWith(OWNERSHIP, {
        category: 'permanent',
        reason: 'NO_EXTRACTABLE_TEXT',
        detail:
          'ProcessingFailureError: Processing job job-1 produced no extractable text',
      });
    });

    it('fails a PDF containing only incidental text', async () => {
      const { worker, jobs, extractor, chunks } = createWorker();
      extractor.extract.mockResolvedValueOnce({
        pages: [{ pageNumber: 1, content: '1' }],
        pageCount: 1,
        characterCount: 1,
      });

      await worker.processJob({ ...JOB, contentType: 'application/pdf' });

      expect(chunks.replaceForGeneration).not.toHaveBeenCalled();
      expect(jobs.recordFailure).toHaveBeenCalledWith(
        OWNERSHIP,
        expect.objectContaining({
          category: 'permanent',
          reason: 'NO_EXTRACTABLE_TEXT',
        }),
      );
    });

    it('still embeds a document when only some pages are blank', async () => {
      const { worker, jobs, extractor, chunks } = createWorker();
      extractor.extract.mockResolvedValueOnce({
        pages: [
          { pageNumber: 1, content: '   ' },
          { pageNumber: 2, content: 'Visible' },
        ],
        pageCount: 2,
        characterCount: 10,
      });

      await worker.processJob(JOB);

      expect(chunks.replaceForGeneration).toHaveBeenCalledWith(OWNERSHIP, [
        {
          pageNumber: 2,
          chunkIndex: 0,
          content: 'Visible',
          characterCount: 7,
        },
      ]);
      expect(jobs.publishExtraction).toHaveBeenCalled();
      expect(jobs.recordFailure).not.toHaveBeenCalled();
    });

    it('never readies the document when the generation is no longer owned', async () => {
      const { worker, jobs, chunks } = createWorker();
      chunks.replaceForGeneration.mockResolvedValueOnce(false);

      await worker.processJob(JOB);

      expect(jobs.publishExtraction).not.toHaveBeenCalled();
      expect(jobs.recordFailure).not.toHaveBeenCalled();
    });

    it('records a retryable failure when the embedding provider is unavailable', async () => {
      const { worker, jobs, chunks } = createWorker();
      chunks.replaceForGeneration.mockRejectedValueOnce(
        new EmbeddingUnavailableError('unavailable'),
      );

      await expect(worker.processJob(JOB)).resolves.toBeUndefined();

      expect(jobs.publishExtraction).not.toHaveBeenCalled();
      expect(jobs.recordFailure).toHaveBeenCalledWith(OWNERSHIP, {
        category: 'transient',
        reason: 'PROCESSING_FAILED',
        detail: 'EmbeddingUnavailableError',
      });
    });

    it('records a permanent failure when a chunk is rejected for embedding', async () => {
      const { worker, jobs, chunks } = createWorker();
      chunks.replaceForGeneration.mockRejectedValueOnce(
        new EmbeddingRejectedError('rejected'),
      );

      await worker.processJob(JOB);

      expect(jobs.publishExtraction).not.toHaveBeenCalled();
      expect(jobs.recordFailure).toHaveBeenCalledWith(OWNERSHIP, {
        category: 'permanent',
        reason: 'PROCESSING_FAILED',
        detail: 'EmbeddingRejectedError: rejected',
      });
    });

    it('does not publish after losing its lease during extraction', async () => {
      const { worker, jobs, extractor, chunks } = createWorker({
        renewalIntervalMs: 1,
      });
      jobs.renewLease.mockResolvedValue(false);
      extractor.extract.mockImplementation(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 20);
        });
        return {
          pages: [{ pageNumber: 1, content: 'Hello world' }],
          pageCount: 1,
          characterCount: 11,
        };
      });

      await worker.processJob(JOB);

      expect(jobs.renewLease).toHaveBeenCalled();
      expect(chunks.replaceForGeneration).not.toHaveBeenCalled();
      expect(jobs.publishExtraction).not.toHaveBeenCalled();
      expect(jobs.recordFailure).not.toHaveBeenCalled();
    });

    it('records a permanent failure when the verified object is missing', async () => {
      const { worker, jobs, storage } = createWorker();
      storage.inspectObject.mockResolvedValueOnce(null);

      await expect(worker.processJob(JOB)).resolves.toBeUndefined();
      expect(jobs.publishExtraction).not.toHaveBeenCalled();
      expect(jobs.recordFailure).toHaveBeenCalledWith(OWNERSHIP, {
        category: 'permanent',
        reason: 'VERIFIED_OBJECT_MISSING',
        detail: expect.any(String),
      });
    });

    it('records a permanent failure for an unsupported document type', async () => {
      const { worker, jobs, extractor } = createWorker();
      extractor.extract.mockRejectedValueOnce(
        new UnsupportedDocumentTypeError('application/octet-stream'),
      );

      await worker.processJob(JOB);

      expect(jobs.publishExtraction).not.toHaveBeenCalled();
      expect(jobs.recordFailure).toHaveBeenCalledWith(OWNERSHIP, {
        category: 'permanent',
        reason: 'CONTENT_UNSUPPORTED',
        detail: expect.any(String),
      });
    });

    it('records a retryable failure for an unclassified extraction error', async () => {
      const { worker, jobs, extractor } = createWorker();
      extractor.extract.mockRejectedValueOnce(new Error('parse failed'));

      await expect(worker.processJob(JOB)).resolves.toBeUndefined();
      expect(jobs.publishExtraction).not.toHaveBeenCalled();
      expect(jobs.recordFailure).toHaveBeenCalledWith(OWNERSHIP, {
        category: 'transient',
        reason: 'PROCESSING_FAILED',
        detail: 'Error',
      });
    });

    it('discards the result when the fenced publish rejects it', async () => {
      const { worker, jobs } = createWorker();
      jobs.publishExtraction.mockResolvedValueOnce(false);

      await expect(worker.processJob(JOB)).resolves.toBeUndefined();
      expect(jobs.publishExtraction).toHaveBeenCalledTimes(1);
      expect(jobs.recordFailure).not.toHaveBeenCalled();
    });

    it('refuses to extract an object above the size limit without reading it', async () => {
      const { worker, jobs, storage } = createWorker();
      storage.inspectObject.mockResolvedValueOnce({
        key: JOB.verifiedStorageKey,
        sizeBytes: 10 * 1024 * 1024 + 1,
        contentType: 'text/plain',
        version: 'version-1',
      });

      await worker.processJob(JOB);

      expect(storage.readObject).not.toHaveBeenCalled();
      expect(jobs.recordFailure).toHaveBeenCalledWith(OWNERSHIP, {
        category: 'permanent',
        reason: 'CONTENT_TOO_LARGE',
        detail: expect.any(String),
      });
    });
  });
});
