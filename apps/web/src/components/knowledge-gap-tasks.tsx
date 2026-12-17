import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { KnowledgeGapTask } from '@knowledgehub/shared-types';
import { useState } from 'react';
import { QueryRefreshIndicator } from '~/components/query-refresh-indicator';
import { knowledgeGapsApi } from '~/lib/api/knowledge-gaps';
import { documentsApi } from '~/lib/api/documents';
import { queryKeys } from '~/lib/api/query-keys';
import {
  organizationKnowledgeGapsQuery,
  organizationMembersQuery,
} from '~/lib/api/query-options';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { useT } from '~/lib/i18n/hooks';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Label } from './ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';

const NONE_OPTION = '__none__';

export function CreateKnowledgeGap({
  organizationId,
  answerId,
}: {
  organizationId: string;
  answerId: string;
}) {
  const t = useT();
  const client = useQueryClient();
  const reportError = useReportError();
  const mutation = useMutation({
    mutationFn: () =>
      knowledgeGapsApi.save(organizationId, answerId, {
        status: 'OPEN',
        assigneeId: null,
        documentId: null,
      }),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: queryKeys.organizations.knowledgeGaps(organizationId),
      }),
    onError: reportError,
  });
  const tasks = useQuery(organizationKnowledgeGapsQuery(organizationId));
  const exists = tasks.data?.tasks.some((task) => task.answerId === answerId);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={mutation.isPending || exists || mutation.isSuccess}
      onClick={() => mutation.mutate()}
    >
      {exists || mutation.isSuccess
        ? t('knowledgeGaps.tracked')
        : t('knowledgeGaps.create')}
    </Button>
  );
}

export function KnowledgeGapTasks({
  organizationId,
}: {
  organizationId: string;
}) {
  const t = useT();
  const tasks = useQuery(organizationKnowledgeGapsQuery(organizationId));
  useQueryErrorToast(tasks.error);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{t('knowledgeGaps.title')}</CardTitle>
        <QueryRefreshIndicator
          isFetching={tasks.isFetching}
          isPending={tasks.isPending}
        />
      </CardHeader>
      <CardContent className="space-y-4">
        {tasks.isPending ? <p role="status">{t('common.saving')}</p> : null}
        {tasks.isError ? (
          <Button variant="outline" onClick={() => void tasks.refetch()}>
            {t('common.tryAgain')}
          </Button>
        ) : null}
        {tasks.data?.tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('knowledgeGaps.empty')}
          </p>
        ) : null}
        {tasks.data?.tasks.map((task) => (
          <KnowledgeGapEditor
            key={`${task.id}-${task.updatedAt}`}
            organizationId={organizationId}
            task={task}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function KnowledgeGapEditor({
  organizationId,
  task,
}: {
  organizationId: string;
  task: KnowledgeGapTask;
}) {
  const t = useT();
  const client = useQueryClient();
  const reportError = useReportError();
  const [draft, setDraft] = useState<{
    status?: KnowledgeGapTask['status'];
    assigneeId?: string;
    documentId?: string;
  }>({});
  const status = draft.status ?? task.status;
  const assigneeId = draft.assigneeId ?? task.assigneeId ?? '';
  const documentId = draft.documentId ?? task.documentId ?? '';
  const members = useQuery(organizationMembersQuery(organizationId));
  const documents = useQuery({
    queryKey: queryKeys.organizations.documents.gapOptions(organizationId),
    queryFn: () => documentsApi.list(organizationId, { limit: 100 }),
  });
  useQueryErrorToast(members.error);
  useQueryErrorToast(documents.error);
  const gapsKey = queryKeys.organizations.knowledgeGaps(organizationId);
  const mutation = useMutation({
    mutationFn: () =>
      knowledgeGapsApi.save(organizationId, task.answerId, {
        status,
        assigneeId: assigneeId || null,
        documentId: documentId || null,
      }),
    onMutate: async () => {
      await client.cancelQueries({ queryKey: gapsKey });
      const previous = client.getQueryData<{ tasks: KnowledgeGapTask[] }>(
        gapsKey,
      );
      client.setQueryData<{ tasks: KnowledgeGapTask[] }>(gapsKey, (current) =>
        current
          ? {
              ...current,
              tasks: current.tasks.map((item) =>
                item.id === task.id
                  ? {
                      ...item,
                      status,
                      assigneeId: assigneeId || null,
                      documentId: documentId || null,
                    }
                  : item,
              ),
            }
          : current,
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      client.setQueryData(gapsKey, context?.previous);
      reportError(error);
    },
    onSettled: () => client.invalidateQueries({ queryKey: gapsKey }),
  });
  return (
    <form
      className="space-y-3 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (status === 'RESOLVED' && !documentId) {
          return;
        }
        mutation.mutate();
      }}
    >
      <p className="font-medium break-words">{task.question}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor={`${task.id}-status`}>
            {t('knowledgeGaps.status')}
          </Label>
          <Select
            value={status}
            onValueChange={(value) =>
              setDraft((current) => ({
                ...current,
                status: value as KnowledgeGapTask['status'],
              }))
            }
          >
            <SelectTrigger id={`${task.id}-status`} className="w-full sm:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="OPEN">{t('knowledgeGaps.open')}</SelectItem>
              <SelectItem value="IN_PROGRESS">
                {t('knowledgeGaps.inProgress')}
              </SelectItem>
              <SelectItem value="RESOLVED">
                {t('knowledgeGaps.resolved')}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${task.id}-assignee`}>
            {t('knowledgeGaps.assignee')}
          </Label>
          <Select
            value={assigneeId || NONE_OPTION}
            onValueChange={(value) =>
              setDraft((current) => ({
                ...current,
                assigneeId: value === NONE_OPTION ? '' : value,
              }))
            }
          >
            <SelectTrigger
              id={`${task.id}-assignee`}
              className="w-full sm:h-11"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE_OPTION}>
                {t('knowledgeGaps.unassigned')}
              </SelectItem>
              {members.data?.members.map((member) => (
                <SelectItem key={member.userId} value={member.userId}>
                  {member.firstName} {member.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${task.id}-document`}>
            {t('knowledgeGaps.document')}
          </Label>
          <Select
            value={documentId || NONE_OPTION}
            required={status === 'RESOLVED'}
            onValueChange={(value) =>
              setDraft((current) => ({
                ...current,
                documentId: value === NONE_OPTION ? '' : value,
              }))
            }
          >
            <SelectTrigger
              id={`${task.id}-document`}
              className="w-full sm:h-11"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE_OPTION}>
                {t('knowledgeGaps.noDocument')}
              </SelectItem>
              {documents.data?.documents.map((document) => (
                <SelectItem key={document.id} value={document.id}>
                  {document.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          disabled={
            mutation.isPending ||
            members.isPending ||
            documents.isPending ||
            members.isError ||
            documents.isError
          }
          type="submit"
        >
          {t('common.save')}
        </Button>
        {task.documentId ? (
          <Link
            className="text-sm text-brand underline"
            to="/organizations/$organizationId/documents/$documentId"
            params={{ organizationId, documentId: task.documentId }}
          >
            {t('knowledgeGaps.viewDocument')}
          </Link>
        ) : null}
      </div>
    </form>
  );
}
