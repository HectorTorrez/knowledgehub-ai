import { SUMMARIZER } from '../src/summaries/summarizer.js';
import { randomUUID } from 'node:crypto';
import JSZip from 'jszip';
import { Test, type TestingModule } from '@nestjs/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PROCESSING_MAX_ATTEMPTS } from '../src/documents/processing-policy.js';
import {
  EMBEDDING_PROVIDER,
  EmbeddingUnavailableError,
} from '../src/embeddings/embedding-provider.port.js';
import {
  ProcessingJobService,
  type ClaimedProcessingJob,
  type ProcessingOwnership,
} from '../src/processing/processing-job.service.js';
import { ReindexService } from '../src/processing/reindex.service.js';
import { ProcessingWorkerService } from '../src/processing/processing-worker.service.js';
import { OBJECT_STORAGE } from '../src/storage/object-storage.port.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { FakeObjectStorage } from './support/fake-object-storage.js';
import {
  FakeEmbeddingProvider,
  deterministicVector,
} from './support/fake-embedding-provider.js';
import { createMinimalPdf } from './support/minimal-pdf.js';
import { createMinimalDocx, createPlainZip } from './support/minimal-docx.js';
import {
  DOCX_CONTENT_TYPE,
  PPTX_CONTENT_TYPE,
  XLSX_CONTENT_TYPE,
} from '../src/documents/upload-policy.js';

const encoder = new TextEncoder();

interface SeedOptions {
  contentType?: string;
  bytes?: Uint8Array;
  attempt?: number;
  claimed?: boolean;
}

function ownershipOf(job: ClaimedProcessingJob): ProcessingOwnership {
  return {
    jobId: job.id,
    leaseId: job.leaseId,
    organizationId: job.organizationId,
    documentGeneration: job.documentGeneration,
    verifiedStorageKey: job.verifiedStorageKey,
  };
}

describe('document processing worker (e2e)', () => {
  let moduleRef: TestingModule;
  let prisma: PrismaService;
  let jobs: ProcessingJobService;
  let worker: ProcessingWorkerService;
  let storage: FakeObjectStorage;
  let embeddings: FakeEmbeddingProvider;
  const trackedOrganizationIds = new Set<string>();

  const seedJob = async (options: SeedOptions = {}) => {
    const contentType = options.contentType ?? 'text/plain';
    const bytes = options.bytes ?? encoder.encode('Hello worker');

    const organization = await prisma.organization.create({
      data: { name: `Worker ${randomUUID()}` },
    });
    trackedOrganizationIds.add(organization.id);

    const verifiedStorageKey = `organizations/${organization.id}/documents/${randomUUID()}/verified/${randomUUID()}`;

    const document = await prisma.document.create({
      data: {
        organizationId: organization.id,
        title: 'Report',
        status: 'PROCESSING',
        generation: 1,
        storageKey: verifiedStorageKey,
        contentType,
        sizeBytes: bytes.byteLength,
      },
    });

    const claimed = options.claimed ?? false;
    const job = await prisma.documentProcessingJob.create({
      data: {
        documentId: document.id,
        organizationId: organization.id,
        documentGeneration: 1,
        verifiedStorageKey,
        state: claimed ? 'CLAIMED' : 'QUEUED',
        attempt: options.attempt ?? 0,
        maxAttempts: PROCESSING_MAX_ATTEMPTS,
        nextAttemptAt: new Date(Date.now() - 1_000),
        leaseId: claimed ? randomUUID() : null,
        leaseExpiresAt: claimed ? new Date(Date.now() + 60_000) : null,
        claimedBy: claimed ? 'seeded-worker' : null,
      },
    });

    storage.putObject(verifiedStorageKey, bytes, contentType);

    return { organization, document, job, verifiedStorageKey, bytes };
  };

  const loadJob = (jobId: string) =>
    prisma.documentProcessingJob.findUniqueOrThrow({ where: { id: jobId } });

  const loadDocument = (documentId: string) =>
    prisma.document.findUniqueOrThrow({ where: { id: documentId } });

  const loadExtractions = (documentId: string) =>
    prisma.unscoped.documentExtraction.findMany({ where: { documentId } });

  const loadChunks = (documentId: string) =>
    prisma.unscoped.documentChunk.findMany({
      where: { documentId },
      orderBy: { chunkIndex: 'asc' },
    });

  const pagesOf = (extraction: { pages: unknown }) =>
    extraction.pages as { pageNumber: number; content: string }[];

  const resultFor = (content: string) => ({
    pages: [{ pageNumber: 1, content }],
    pageCount: 1,
    characterCount: content.length,
  });

  const expireLease = (jobId: string) =>
    prisma.documentProcessingJob.update({
      where: { id: jobId },
      data: { leaseExpiresAt: new Date(Date.now() - 60_000) },
    });

  const makeDue = (jobId: string) =>
    prisma.documentProcessingJob.update({
      where: { id: jobId },
      data: { nextAttemptAt: new Date(Date.now() - 1_000) },
    });

  beforeAll(async () => {
    storage = new FakeObjectStorage();
    embeddings = new FakeEmbeddingProvider();
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SUMMARIZER)
      .useValue({
        summarize: async () => ({ summary: 'test summary', keyTopics: [] }),
      })
      .overrideProvider(OBJECT_STORAGE)
      .useValue(storage)
      .overrideProvider(EMBEDDING_PROVIDER)
      .useValue(embeddings)
      .compile();

    prisma = moduleRef.get(PrismaService);
    jobs = moduleRef.get(ProcessingJobService);
    worker = moduleRef.get(ProcessingWorkerService);
  });

  afterEach(async () => {
    storage.onInspectObject = null;
    embeddings.embedImpl = async (texts) =>
      texts.map((_, index) => deterministicVector(index + 1));
    if (trackedOrganizationIds.size > 0) {
      await prisma.organization.deleteMany({
        where: { id: { in: [...trackedOrganizationIds] } },
      });
      trackedOrganizationIds.clear();
    }
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('extracts a claimed job, completes it, and readies the document', async () => {
    const { document, job, bytes } = await seedJob();

    await expect(worker.runOnce()).resolves.toBe(true);

    const extractions = await loadExtractions(document.id);
    expect(extractions).toHaveLength(1);
    expect(pagesOf(extractions[0]!)).toEqual([
      { pageNumber: 1, content: 'Hello worker' },
    ]);
    expect(extractions[0]?.pageCount).toBe(1);
    expect(extractions[0]?.characterCount).toBe(bytes.byteLength);
    expect(extractions[0]?.documentGeneration).toBe(1);
    expect(extractions[0]?.verifiedStorageKey).toBe(job.verifiedStorageKey);

    const chunks = await loadChunks(document.id);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.content).toBe('Hello worker');
    expect(chunks[0]?.chunkIndex).toBe(0);
    expect(chunks[0]?.pageNumber).toBe(1);
    expect(chunks[0]?.documentGeneration).toBe(1);
    expect(chunks[0]?.organizationId).toBe(document.organizationId);

    const row = await loadJob(job.id);
    expect(row.state).toBe('SUCCEEDED');
    expect(row.leaseId).toBeNull();
    expect(row.finishedAt).not.toBeNull();

    const updatedDocument = await loadDocument(document.id);
    expect(updatedDocument.status).toBe('READY');
    expect(updatedDocument.failureReason).toBeNull();
    expect(updatedDocument.failureKind).toBeNull();
  });

  it('extracts a Word document into a single Markdown page and readies it', async () => {
    const bytes = await createMinimalDocx({
      heading: 'Renewal terms',
      body: 'The contract renews every twelve months.',
    });
    const { document } = await seedJob({
      contentType: DOCX_CONTENT_TYPE,
      bytes,
    });

    await expect(worker.runOnce()).resolves.toBe(true);

    const [extraction] = await loadExtractions(document.id);
    const pages = pagesOf(extraction!);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.pageNumber).toBe(1);
    expect(pages[0]?.content).toContain('# Renewal terms');
    expect(pages[0]?.content).toContain(
      'The contract renews every twelve months.',
    );

    const chunks = await loadChunks(document.id);
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.map((chunk) => chunk.content).join('\n')).toContain(
      'twelve months',
    );

    const updatedDocument = await loadDocument(document.id);
    expect(updatedDocument.status).toBe('READY');
  });

  it('extracts PowerPoint slides into pages and readies the document', async () => {
    const zip = new JSZip();
    zip.file('ppt/presentation.xml', '<p:presentation/>');
    zip.file(
      'ppt/slides/slide1.xml',
      '<a:p><a:r><a:t>First slide</a:t></a:r></a:p>',
    );
    zip.file(
      'ppt/slides/slide2.xml',
      '<a:p><a:r><a:t>Second slide</a:t></a:r></a:p>',
    );
    const { document } = await seedJob({
      contentType: PPTX_CONTENT_TYPE,
      bytes: await zip.generateAsync({ type: 'uint8array' }),
    });

    await expect(worker.runOnce()).resolves.toBe(true);

    const [extraction] = await loadExtractions(document.id);
    expect(pagesOf(extraction!)).toEqual([
      { pageNumber: 1, content: 'First slide' },
      { pageNumber: 2, content: 'Second slide' },
    ]);
    const chunks = await loadChunks(document.id);
    expect(chunks.map((chunk) => chunk.content).join('\n')).toContain(
      'First slide',
    );
    expect(chunks.map((chunk) => chunk.content).join('\n')).toContain(
      'Second slide',
    );
    expect((await loadDocument(document.id)).status).toBe('READY');
  });

  it('extracts an Excel sheet into a Markdown table and readies the document', async () => {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<Types/>');
    zip.file(
      'xl/workbook.xml',
      '<workbook xmlns:r="urn:rels"><sheets><sheet name="Sales" r:id="r1"/></sheets></workbook>',
    );
    zip.file(
      'xl/_rels/workbook.xml.rels',
      '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>',
    );
    zip.file(
      'xl/worksheets/sheet1.xml',
      '<worksheet><sheetData><row><c r="A1" t="inlineStr"><is><t>Product</t></is></c><c r="B1" t="inlineStr"><is><t>Revenue</t></is></c></row><row><c r="A2" t="inlineStr"><is><t>Books</t></is></c><c r="B2"><v>42</v></c></row></sheetData></worksheet>',
    );
    const { document } = await seedJob({
      contentType: XLSX_CONTENT_TYPE,
      bytes: await zip.generateAsync({ type: 'uint8array' }),
    });

    await expect(worker.runOnce()).resolves.toBe(true);

    const [extraction] = await loadExtractions(document.id);
    const pages = pagesOf(extraction!);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.pageNumber).toBe(1);
    expect(pages[0]?.content).toContain('| Product | Revenue |');
    expect(pages[0]?.content).toContain('| Books | 42 |');
    expect(
      (await loadChunks(document.id)).map((chunk) => chunk.content).join('\n'),
    ).toContain('Books');
    expect((await loadDocument(document.id)).status).toBe('READY');
  });

  it('extracts HTML without script content and readies the document', async () => {
    const { document } = await seedJob({
      contentType: 'text/html',
      bytes: encoder.encode(
        '<html><body><h1>Policy</h1><p>Refunds apply.</p><script>secretScript()</script></body></html>',
      ),
    });

    await expect(worker.runOnce()).resolves.toBe(true);

    const [extraction] = await loadExtractions(document.id);
    const pages = pagesOf(extraction!);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.pageNumber).toBe(1);
    expect(pages[0]?.content).toContain('Policy');
    expect(pages[0]?.content).toContain('Refunds apply.');
    expect(pages[0]?.content).not.toContain('secretScript');
    const chunks = (await loadChunks(document.id))
      .map((chunk) => chunk.content)
      .join('\n');
    expect(chunks).toContain('Refunds apply.');
    expect(chunks).not.toContain('secretScript');
    expect((await loadDocument(document.id)).status).toBe('READY');
  });

  it('fails a ZIP that is not a Word document with a sanitized reason', async () => {
    const { document, job } = await seedJob({
      contentType: DOCX_CONTENT_TYPE,
      bytes: await createPlainZip(),
    });

    await expect(worker.runOnce()).resolves.toBe(true);

    expect((await loadJob(job.id)).state).toBe('FAILED');
    const updatedDocument = await loadDocument(document.id);
    expect(updatedDocument.status).toBe('FAILED');
    expect(updatedDocument.failureKind).toBe('PROCESSING');
    expect(updatedDocument.failureReason).toBe('INVALID_DOCX');
  });

  it('reindexes only the selected organization after a read-only dry run', async () => {
    const first = await seedJob({ bytes: encoder.encode('Alpha\nBeta') });
    const second = await seedJob();
    await worker.runOnce();
    await worker.runOnce();
    await prisma.unscoped.documentExtraction.updateMany({
      where: { documentId: { in: [first.document.id, second.document.id] } },
      data: { chunkingVersion: 1 },
    });
    const reindex = new ReindexService(prisma);
    expect(
      await reindex.run({
        organizationId: first.organization.id,
        dryRun: true,
      }),
    ).toBe(1);
    expect((await loadDocument(first.document.id)).generation).toBe(1);
    expect(await reindex.run({ organizationId: first.organization.id })).toBe(
      1,
    );
    expect(await reindex.run({ organizationId: first.organization.id })).toBe(
      0,
    );
    await worker.runOnce();
    expect(await loadDocument(first.document.id)).toMatchObject({
      generation: 2,
      status: 'READY',
    });
    expect(await loadDocument(second.document.id)).toMatchObject({
      generation: 1,
      status: 'READY',
    });
    expect(
      (await loadExtractions(first.document.id)).find(
        (entry) => entry.documentGeneration === 2,
      )?.chunkingVersion,
    ).toBe(2);
    expect(
      (await loadChunks(first.document.id)).some(
        (entry) =>
          entry.documentGeneration === 2 && entry.content === 'Alpha\nBeta',
      ),
    ).toBe(true);
    const matches = await prisma.$queryRaw<
      { count: bigint }[]
    >`SELECT count(*) FROM "DocumentChunk" WHERE "documentId" = ${first.document.id}::uuid AND "documentGeneration" = 2 AND "searchVector" @@ to_tsquery('simple', 'alpha & beta')`;
    expect(Number(matches[0]?.count)).toBe(1);
  });

  it('never readies a document whose embeddings cannot be produced', async () => {
    const { document, job } = await seedJob();
    embeddings.embedImpl = async () => {
      throw new EmbeddingUnavailableError('provider unavailable');
    };

    await expect(worker.runOnce()).resolves.toBe(true);

    expect(await loadExtractions(document.id)).toHaveLength(0);
    expect(await loadChunks(document.id)).toHaveLength(0);

    const row = await loadJob(job.id);
    expect(row.state).toBe('QUEUED');
    expect(row.attempt).toBe(1);

    const updated = await loadDocument(document.id);
    expect(updated.status).toBe('PROCESSING');
    expect(updated.failureReason).toBeNull();
  });

  it("removes an older generation's chunks when a newer generation is ingested", async () => {
    const { organization, document } = await seedJob();

    await worker.runOnce();
    expect(await loadChunks(document.id)).toHaveLength(1);

    const newerKey = `organizations/${organization.id}/documents/${document.id}/verified/${randomUUID()}`;
    storage.putObject(
      newerKey,
      encoder.encode('Newer generation'),
      'text/plain',
    );
    await prisma.document.update({
      where: { id: document.id },
      data: { generation: 2, status: 'PROCESSING', storageKey: newerKey },
    });
    await prisma.documentProcessingJob.create({
      data: {
        documentId: document.id,
        organizationId: organization.id,
        documentGeneration: 2,
        verifiedStorageKey: newerKey,
        attempt: 0,
        maxAttempts: PROCESSING_MAX_ATTEMPTS,
        nextAttemptAt: new Date(Date.now() - 1_000),
      },
    });

    await expect(worker.runOnce()).resolves.toBe(true);

    const chunks = await loadChunks(document.id);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.documentGeneration).toBe(2);
    expect(chunks[0]?.content).toBe('Newer generation');
  });

  it('never lets a stale execution publish over a newer lease', async () => {
    const { document, job } = await seedJob();

    const first = await jobs.claimNextDueJob('worker-a');
    expect(first?.id).toBe(job.id);

    await expireLease(job.id);
    await jobs.recoverExpiredLeases();

    const second = await jobs.claimNextDueJob('worker-b');
    expect(second?.id).toBe(job.id);
    expect(second?.leaseId).not.toBe(first?.leaseId);

    expect(
      await jobs.publishExtraction(
        ownershipOf(first!),
        resultFor('stale result'),
      ),
    ).toBe(false);

    await worker.processJob(second!);

    const extractions = await loadExtractions(document.id);
    expect(extractions).toHaveLength(1);
    expect(pagesOf(extractions[0]!)).toEqual([
      { pageNumber: 1, content: 'Hello worker' },
    ]);

    expect((await loadJob(job.id)).state).toBe('SUCCEEDED');
    expect((await loadDocument(document.id)).status).toBe('READY');
  });

  it('refuses to publish a result that no longer matches a live lease', async () => {
    const { document, job } = await seedJob();
    const claimed = await jobs.claimNextDueJob('worker-a');

    await expireLease(job.id);

    await worker.processJob(claimed!);

    expect(await loadExtractions(document.id)).toHaveLength(0);
    expect((await loadJob(job.id)).state).toBe('CLAIMED');
    expect((await loadDocument(document.id)).status).toBe('PROCESSING');
  });

  it('rejects a publish whose generation, storage key or tenant does not match', async () => {
    const { document, job } = await seedJob();
    const claimed = await jobs.claimNextDueJob('worker-a');
    const ownership = ownershipOf(claimed!);
    const result = resultFor('result');

    expect(
      await jobs.publishExtraction(
        { ...ownership, documentGeneration: ownership.documentGeneration + 1 },
        result,
      ),
    ).toBe(false);
    expect(
      await jobs.publishExtraction(
        {
          ...ownership,
          verifiedStorageKey: `${ownership.verifiedStorageKey}x`,
        },
        result,
      ),
    ).toBe(false);
    expect(
      await jobs.publishExtraction(
        { ...ownership, organizationId: randomUUID() },
        result,
      ),
    ).toBe(false);

    expect(await loadExtractions(document.id)).toHaveLength(0);
    expect((await loadJob(job.id)).state).toBe('CLAIMED');

    expect(await jobs.publishExtraction(ownership, result)).toBe(true);
    expect(await loadExtractions(document.id)).toHaveLength(1);
    expect((await loadDocument(document.id)).status).toBe('READY');
  });

  it('rolls back the extraction and job when finalization fails at the database', async () => {
    const { document, job } = await seedJob();
    const claimed = await jobs.claimNextDueJob('worker-a');
    const ownership = ownershipOf(claimed!);

    const triggerName = `fail_ready_${randomUUID().replace(/-/g, '')}`;

    await prisma.$executeRawUnsafe(`
      CREATE FUNCTION "${triggerName}"() RETURNS trigger AS $$
      BEGIN
        IF NEW.status = 'READY' THEN
          RAISE EXCEPTION 'forced finalization failure';
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER "${triggerName}" BEFORE UPDATE ON "Document"
      FOR EACH ROW EXECUTE FUNCTION "${triggerName}"();
    `);

    try {
      await expect(
        jobs.publishExtraction(ownership, resultFor('text')),
      ).rejects.toThrow();
    } finally {
      await prisma.$executeRawUnsafe(
        `DROP TRIGGER IF EXISTS "${triggerName}" ON "Document"`,
      );
      await prisma.$executeRawUnsafe(
        `DROP FUNCTION IF EXISTS "${triggerName}"()`,
      );
    }

    expect(await loadExtractions(document.id)).toHaveLength(0);
    const uncompleted = await loadJob(job.id);
    expect(uncompleted.state).toBe('CLAIMED');
    expect((await loadDocument(document.id)).status).toBe('PROCESSING');
  });

  it('renews a live lease and refuses to revive an expired one', async () => {
    const { job } = await seedJob();
    const claimed = await jobs.claimNextDueJob('worker-a');
    const before = await loadJob(job.id);

    await new Promise((resolve) => {
      setTimeout(resolve, 5);
    });

    expect(
      await jobs.renewLease({ jobId: job.id, leaseId: claimed!.leaseId }),
    ).toBe(true);

    const renewed = await loadJob(job.id);
    expect(renewed.leaseExpiresAt!.getTime()).toBeGreaterThan(
      before.leaseExpiresAt!.getTime(),
    );

    expect(
      await jobs.renewLease({ jobId: job.id, leaseId: randomUUID() }),
    ).toBe(false);

    await expireLease(job.id);
    expect(
      await jobs.renewLease({ jobId: job.id, leaseId: claimed!.leaseId }),
    ).toBe(false);
    expect((await loadJob(job.id)).leaseExpiresAt!.getTime()).toBeLessThan(
      Date.now(),
    );
  });

  it('fails permanently with a sanitized reason when the verified object is missing', async () => {
    const { document, job, verifiedStorageKey } = await seedJob();
    const claimed = await jobs.claimNextDueJob('worker-a');
    storage.removeObject(verifiedStorageKey);

    await worker.processJob(claimed!);

    expect(await loadExtractions(document.id)).toHaveLength(0);
    expect((await loadJob(job.id)).state).toBe('FAILED');

    const failed = await loadDocument(document.id);
    expect(failed.status).toBe('FAILED');
    expect(failed.failureKind).toBe('PROCESSING');
    expect(failed.failureReason).toBe('VERIFIED_OBJECT_MISSING');
    expect(failed.failureReason).not.toContain(verifiedStorageKey);
  });

  it('fails permanently without retrying a document whose content type cannot be extracted', async () => {
    const { document, job } = await seedJob({
      contentType: 'application/octet-stream',
      bytes: encoder.encode('binary'),
    });
    const claimed = await jobs.claimNextDueJob('worker-a');

    await worker.processJob(claimed!);

    expect(await loadExtractions(document.id)).toHaveLength(0);

    const failedJob = await loadJob(job.id);
    expect(failedJob.state).toBe('FAILED');
    expect(failedJob.attempt).toBe(1);

    const failed = await loadDocument(document.id);
    expect(failed.status).toBe('FAILED');
    expect(failed.failureKind).toBe('PROCESSING');
    expect(failed.failureReason).toBe('CONTENT_UNSUPPORTED');
  });

  it.each([
    {
      label: 'empty plain text',
      contentType: 'text/plain',
      bytes: encoder.encode(''),
    },
    {
      label: 'whitespace-only plain text',
      contentType: 'text/plain',
      bytes: encoder.encode(' \n\t '),
    },
    {
      label: 'unicode-whitespace plain text',
      contentType: 'text/plain',
      bytes: encoder.encode('\u00a0\u2003'),
    },
    {
      label: 'empty markdown',
      contentType: 'text/markdown',
      bytes: encoder.encode(''),
    },
    {
      label: 'whitespace-only markdown',
      contentType: 'text/markdown',
      bytes: encoder.encode(' \n\t '),
    },
    {
      label: 'a PDF with no text',
      contentType: 'application/pdf',
      bytes: createMinimalPdf(''),
    },
    {
      label: 'a PDF whose only text is whitespace',
      contentType: 'application/pdf',
      bytes: createMinimalPdf('   '),
    },
  ])(
    'fails permanently without embedding when the document is $label',
    async ({ contentType, bytes }) => {
      const { document, job } = await seedJob({ contentType, bytes });
      const claimed = await jobs.claimNextDueJob('worker-a');
      let embedCalls = 0;
      embeddings.embedImpl = async (texts) => {
        embedCalls += 1;
        return texts.map((_, index) => deterministicVector(index + 1));
      };

      await worker.processJob(claimed!);

      expect(embedCalls).toBe(0);
      expect(await loadExtractions(document.id)).toHaveLength(0);
      expect(await loadChunks(document.id)).toHaveLength(0);

      const failedJob = await loadJob(job.id);
      expect(failedJob.state).toBe('FAILED');
      expect(failedJob.attempt).toBe(1);
      expect(failedJob.lastError).toBe(
        'ProcessingFailureError: Processing job ' +
          job.id +
          ' produced no extractable text',
      );
      expect(failedJob.lastError).not.toContain(job.verifiedStorageKey);

      const failed = await loadDocument(document.id);
      expect(failed.status).toBe('FAILED');
      expect(failed.failureKind).toBe('PROCESSING');
      expect(failed.failureReason).toBe('NO_EXTRACTABLE_TEXT');
    },
  );

  it('schedules a retry with backoff on a transient failure and succeeds on the next attempt', async () => {
    const { document, job } = await seedJob();
    const claimed = await jobs.claimNextDueJob('worker-a');

    storage.onInspectObject = () => {
      throw new Error('storage is temporarily unavailable');
    };

    await worker.processJob(claimed!);

    const requeued = await loadJob(job.id);
    expect(requeued.state).toBe('QUEUED');
    expect(requeued.leaseId).toBeNull();
    expect(requeued.attempt).toBe(1);
    expect(requeued.nextAttemptAt.getTime()).toBeGreaterThan(
      Date.now() + 1_000,
    );
    expect(requeued.nextAttemptAt.getTime()).toBeLessThan(Date.now() + 60_000);
    expect((await loadDocument(document.id)).status).toBe('PROCESSING');
    expect(await loadExtractions(document.id)).toHaveLength(0);

    storage.onInspectObject = null;
    await makeDue(job.id);

    const retried = await jobs.claimNextDueJob('worker-b');
    expect(retried?.attempt).toBe(2);

    await worker.processJob(retried!);

    expect((await loadJob(job.id)).state).toBe('SUCCEEDED');
    expect((await loadDocument(document.id)).status).toBe('READY');
    expect(await loadExtractions(document.id)).toHaveLength(1);
  });

  it('recovers an expired claim and fails the document when the retry budget is exhausted', async () => {
    const { document, job } = await seedJob({
      attempt: PROCESSING_MAX_ATTEMPTS,
      claimed: true,
    });
    await expireLease(job.id);

    await expect(jobs.recoverExpiredLeases()).resolves.toEqual({
      recovered: 0,
      failed: 1,
    });

    const failedJob = await loadJob(job.id);
    expect(failedJob.state).toBe('FAILED');
    expect(failedJob.finishedAt).not.toBeNull();

    const failed = await loadDocument(document.id);
    expect(failed.status).toBe('FAILED');
    expect(failed.failureKind).toBe('PROCESSING');
    expect(failed.failureReason).toBe('PROCESSING_FAILED');
  });

  it('never lets a stale job change the status of a newer document generation', async () => {
    const { document } = await seedJob();
    const claimed = await jobs.claimNextDueJob('worker-a');
    const ownership = ownershipOf(claimed!);

    const newerKey = `organizations/${document.organizationId}/documents/${document.id}/verified/${randomUUID()}`;
    await prisma.document.update({
      where: { id: document.id },
      data: { generation: 2, storageKey: newerKey },
    });

    expect(await jobs.publishExtraction(ownership, resultFor('stale'))).toBe(
      false,
    );
    await jobs.recordFailure(ownership, {
      category: 'permanent',
      reason: 'CONTENT_CORRUPT',
      detail: 'DocumentExtractionError',
    });

    const newer = await loadDocument(document.id);
    expect(newer.generation).toBe(2);
    expect(newer.status).toBe('PROCESSING');
    expect(newer.failureReason).toBeNull();
    expect(await loadExtractions(document.id)).toHaveLength(0);
  });

  it('is idempotent when the same terminal outcome is finalized twice', async () => {
    const { document, job } = await seedJob();

    await expect(worker.runOnce()).resolves.toBe(true);

    const succeeded = await loadJob(job.id);
    const ownership: ProcessingOwnership = {
      jobId: succeeded.id,
      leaseId: randomUUID(),
      organizationId: succeeded.organizationId,
      documentGeneration: succeeded.documentGeneration,
      verifiedStorageKey: succeeded.verifiedStorageKey,
    };

    expect(await jobs.publishExtraction(ownership, resultFor('again'))).toBe(
      false,
    );
    expect(
      await jobs.recordFailure(ownership, {
        category: 'permanent',
        reason: 'CONTENT_CORRUPT',
        detail: 'DocumentExtractionError',
      }),
    ).toBe(false);

    expect(await loadExtractions(document.id)).toHaveLength(1);
    expect((await loadDocument(document.id)).status).toBe('READY');
  });
});
