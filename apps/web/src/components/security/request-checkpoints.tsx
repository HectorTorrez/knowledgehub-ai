import { useT } from '~/lib/i18n/hooks';

const CHECKPOINTS = ['session', 'membership', 'role', 'scope'] as const;

export function RequestCheckpoints() {
  const t = useT();
  return (
    <ol
      aria-label={t('security.checkpoints.label')}
      className="divide-y rounded-lg border bg-card px-5"
    >
      {CHECKPOINTS.map((key, index) => (
        <li key={key} className="flex gap-4 py-4">
          <span className="text-muted-foreground tabular-nums">
            {index + 1}
          </span>
          <span className="min-w-0">
            <span className="block font-medium">
              {t(`security.checkpoints.${key}.title`)}
            </span>
            <span className="block text-sm text-pretty text-muted-foreground">
              {t(`security.checkpoints.${key}.detail`)}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
