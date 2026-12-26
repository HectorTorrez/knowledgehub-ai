import { expect, test } from '@playwright/test';
import { mockApi } from './mock-api';

test('track, assign, and resolve an unanswered question', async ({ page }) => {
  await mockApi(page, { authenticated: true });
  let tasks: Array<Record<string, unknown>> = [];
  await page.route('**/organizations/org-1/insights?*', (route) =>
    route.fulfill({
      json: {
        totals: {
          questionsAsked: 1,
          answered: 0,
          insufficientEvidence: 1,
          helpfulFeedback: 0,
          unhelpfulFeedback: 0,
        },
        unansweredQuestions: [
          {
            answerId: 'answer-1',
            question: 'Who owns releases?',
            askedAt: '2026-11-10T00:00:00.000Z',
            conversationId: null,
          },
        ],
        negativeFeedback: [],
      },
    }),
  );
  await page.route('**/organizations/org-1/knowledge-gaps**', async (route) => {
    if (route.request().method() === 'PUT') {
      tasks = [
        {
          id: 'gap-1',
          answerId: 'answer-1',
          question: 'Who owns releases?',
          ...route.request().postDataJSON(),
          updatedAt: new Date().toISOString(),
        },
      ];
      await route.fulfill({ status: 204 });
    } else await route.fulfill({ json: { tasks } });
  });
  await page.goto('/organizations/org-1/insights');
  await page.getByRole('button', { name: 'Create follow-up task' }).click();
  await expect(
    page.getByRole('button', { name: 'Task created' }),
  ).toBeDisabled();
  await page.getByLabel('Status', { exact: true }).click();
  await page.getByRole('option', { name: 'Resolved' }).click();
  await page.getByLabel('Owner', { exact: true }).click();
  await page.getByRole('option', { name: 'Ada Lovelace' }).click();
  await page.getByLabel('Document with the answer', { exact: true }).click();
  await page.getByRole('option', { name: 'Handbook' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('link', { name: 'View document' })).toBeVisible();
  await expect
    .poll(() => tasks[0])
    .toMatchObject({
      status: 'RESOLVED',
      assigneeId: 'user-1',
      documentId: 'doc-1',
    });
});
