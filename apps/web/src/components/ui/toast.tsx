import {
  CircleCheck,
  Info,
  TriangleAlert,
  XIcon,
  type LucideIcon,
} from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '~/components/ui/button';
import { useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  action?: ToastAction;
  duration?: number;
  secondaryAction?: ToastAction;
}

interface ToastRecord {
  id: number;
  title: string;
  description?: string;
  variant: ToastVariant;
  action?: ToastAction;
  duration?: number;
  secondaryAction?: ToastAction;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const AUTO_DISMISS_MS: Record<ToastVariant, number> = {
  success: 5000,
  info: 6000,
  error: 9000,
};

const VARIANT_STYLES: Record<
  ToastVariant,
  { icon: LucideIcon; iconClassName: string }
> = {
  success: {
    icon: CircleCheck,
    iconClassName: 'text-success',
  },
  error: { icon: TriangleAlert, iconClassName: 'text-destructive' },
  info: { icon: Info, iconClassName: 'text-info' },
};

export function ToastProvider({ children }: Readonly<{ children: ReactNode }>) {
  const t = useT();

  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback((options: ToastOptions) => {
    nextId.current += 1;
    setToasts((current) => {
      const variant = options.variant ?? 'info';

      if (
        variant === 'error' &&
        current.some(
          (record) =>
            record.variant === 'error' &&
            record.title === options.title &&
            record.description === options.description,
        )
      ) {
        return current;
      }

      return [
        ...current.slice(-3),
        {
          id: nextId.current,
          title: options.title,
          description: options.description,
          variant,
          action: options.action,
          secondaryAction: options.secondaryAction,
          duration: options.duration,
        },
      ];
    });
  }, []);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ol
        aria-label={t('toast.region')}
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-[60] flex flex-col items-center gap-2 p-4 sm:bottom-0 sm:items-end"
      >
        {toasts.map((record) => (
          <ToastItem key={record.id} record={record} onDismiss={dismiss} />
        ))}
      </ol>
    </ToastContext.Provider>
  );
}

function ToastItem({
  record,
  onDismiss,
}: Readonly<{ record: ToastRecord; onDismiss: (id: number) => void }>) {
  const t = useT();
  const config = VARIANT_STYLES[record.variant];
  const Icon = config.icon;
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (record.duration === 0 || paused) {
      return;
    }

    let timer = 0;
    const duration = record.duration ?? AUTO_DISMISS_MS[record.variant];

    function start() {
      window.clearTimeout(timer);
      if (!document.hidden) {
        timer = window.setTimeout(() => onDismiss(record.id), duration);
      }
    }

    start();
    document.addEventListener('visibilitychange', start);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', start);
    };
  }, [paused, record.duration, record.id, record.variant, onDismiss]);

  return (
    <li
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="toast-enter pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border bg-popover p-4 text-popover-foreground shadow-lg"
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', config.iconClassName)} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-medium">{record.title}</p>
        {record.description ? (
          <p className="text-sm whitespace-pre-line text-muted-foreground">
            {record.description}
          </p>
        ) : null}
        {record.secondaryAction ? (
          <Button
            variant="outline"
            size="sm"
            className="mt-2 mr-2"
            onClick={() => {
              record.secondaryAction?.onClick();
              onDismiss(record.id);
            }}
          >
            {record.secondaryAction.label}
          </Button>
        ) : null}
        {record.action ? (
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => {
              record.action?.onClick();
              onDismiss(record.id);
            }}
          >
            {record.action.label}
          </Button>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(record.id)}
        aria-label={t('toast.dismiss')}
        className="-m-2 rounded-sm p-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:-m-1 sm:p-1"
      >
        <XIcon className="size-4" />
      </button>
    </li>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);

  if (context === null) {
    throw new Error('useToast must be used within a ToastProvider.');
  }

  return context;
}
