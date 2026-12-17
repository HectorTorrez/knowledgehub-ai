import type { FormEvent } from 'react';
import type { DocumentSummary } from '@knowledgehub/shared-types';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import { buttonVariants } from '~/components/ui/button-variants';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { useT } from '~/lib/i18n/hooks';

export function DocumentsRenameDialog({
  open,
  title,
  saving,
  inputId = 'rename-title',
  onTitleChange,
  onClose,
  onSubmit,
}: Readonly<{
  open: boolean;
  title: string;
  saving: boolean;
  inputId?: string;
  onTitleChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  const t = useT();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('documents.renameTitle')}</DialogTitle>
          <DialogDescription>
            {t('documents.renameDescription')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor={inputId}>{t('documents.titleLabel')}</Label>
            <Input
              id={inputId}
              autoFocus
              value={title}
              onChange={(event) => onTitleChange(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DocumentsDeleteDialog({
  target,
  deleting,
  onClose,
  onConfirm,
}: Readonly<{
  target: DocumentSummary | null;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}>) {
  const t = useT();

  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{t('documents.deleteTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('documents.deleteDescription', { title: target?.title ?? '' })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: 'destructive' })}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
            disabled={deleting}
          >
            {deleting ? t('documents.deleting') : t('documents.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
