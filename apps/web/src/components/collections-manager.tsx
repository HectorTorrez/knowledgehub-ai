import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Collection } from '@knowledgehub/shared-types';
import { collectionsApi } from '~/lib/api/collections';
import { queryKeys } from '~/lib/api/query-keys';
import { useReportError } from '~/hooks/use-error-toast';
import { useT } from '~/lib/i18n/hooks';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { ShowMoreButton } from '~/components/show-more-button';
import { useShowMore } from '~/hooks/use-show-more';

const COLORS = [
  { value: '#ef4444', labelKey: 'collections.colors.red' },
  { value: '#f97316', labelKey: 'collections.colors.orange' },
  { value: '#eab308', labelKey: 'collections.colors.yellow' },
  { value: '#22c55e', labelKey: 'collections.colors.green' },
  { value: '#06b6d4', labelKey: 'collections.colors.cyan' },
  { value: '#3b82f6', labelKey: 'collections.colors.blue' },
  { value: '#8b5cf6', labelKey: 'collections.colors.violet' },
  { value: '#ec4899', labelKey: 'collections.colors.pink' },
] as const;

export function CollectionBadges({
  collections,
}: Readonly<{
  collections: Collection[] | { id: string; name: string; color: string }[];
}>) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {collections.map((collection) => (
        <span
          key={collection.id}
          className="inline-flex items-center gap-1 text-xs"
        >
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: collection.color }}
          />
          {collection.name}
        </span>
      ))}
    </span>
  );
}

export function CollectionsManager({
  organizationId,
  collections,
}: Readonly<{ organizationId: string; collections: Collection[] }>) {
  const t = useT();
  const client = useQueryClient();
  const reportError = useReportError();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(COLORS[0].value);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const page = useShowMore(collections);
  const mutation = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onError: reportError,
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: queryKeys.organizations.collections(organizationId),
        }),
        client.invalidateQueries({
          queryKey: queryKeys.organizations.documents.all(organizationId),
        }),
      ]);
    },
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending || !name.trim() || !color) return;
    try {
      await mutation.mutateAsync(() =>
        editing
          ? collectionsApi.update(organizationId, editing, {
              name: name.trim(),
              color,
            })
          : collectionsApi.create(organizationId, { name: name.trim(), color }),
      );
      setName('');
      setEditing(null);
    } catch {
      return;
    }
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">{t('collections.manage')}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('collections.manage')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('collections.manageDescription')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input
            aria-label={t('collections.name')}
            placeholder={t('collections.name')}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={255}
          />
          <div className="space-y-1.5">
            <Label htmlFor="collection-color">{t('collections.color')}</Label>
            <Select value={color} onValueChange={setColor}>
              <SelectTrigger id="collection-color" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COLORS.map(({ value, labelKey }) => (
                  <SelectItem key={value} value={value}>
                    <span className="flex items-center gap-2">
                      <span
                        className="size-3 rounded-full"
                        style={{ backgroundColor: value }}
                      />
                      {t(labelKey)}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>
              {editing ? t('collections.save') : t('collections.create')}
            </Button>
            {editing ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditing(null);
                  setName('');
                }}
              >
                {t('common.cancel')}
              </Button>
            ) : null}
          </div>
        </form>
        <ul className="space-y-2">
          {page.visible.map((collection) => (
            <li
              key={collection.id}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="min-w-0 flex-1 text-sm">
                {confirmingDelete === collection.id ? (
                  t('collections.confirmDelete', { name: collection.name })
                ) : (
                  <CollectionBadges collections={[collection]} />
                )}
              </span>
              {confirmingDelete === collection.id ? (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmingDelete(null)}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      setConfirmingDelete(null);
                      mutation.mutate(() =>
                        collectionsApi.remove(organizationId, collection.id),
                      );
                    }}
                  >
                    {t('collections.delete')}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('collections.editNamed', {
                      name: collection.name,
                    })}
                    onClick={() => {
                      setEditing(collection.id);
                      setName(collection.name);
                      setColor(collection.color);
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('collections.deleteNamed', {
                      name: collection.name,
                    })}
                    onClick={() => setConfirmingDelete(collection.id)}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
        <ShowMoreButton remaining={page.remaining} onShowMore={page.showMore} />
      </DialogContent>
    </Dialog>
  );
}
