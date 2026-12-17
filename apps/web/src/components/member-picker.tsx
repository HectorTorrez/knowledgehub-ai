import type { OrganizationMember } from '@knowledgehub/shared-types';
import { useQuery } from '@tanstack/react-query';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '~/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '~/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover';
import { Spinner } from '~/components/ui/spinner';
import { useDebouncedValue } from '~/hooks/use-debounced-value';
import { organizationsApi } from '~/lib/api/organizations';
import { queryKeys } from '~/lib/api/query-keys';
import { memberDisplayName } from '~/lib/member-name';
import { useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';

export interface MemberOption {
  userId: string;
  name: string;
  email?: string;
}

const SEARCH_LIMIT = 20;
const NONE_VALUE = '__none__';

function toOption(member: OrganizationMember): MemberOption {
  return {
    userId: member.userId,
    name: memberDisplayName(member),
    email: member.email,
  };
}

export function MemberPicker({
  organizationId,
  value,
  onChange,
  noneLabel,
  id,
  disabled = false,
  className,
  trigger,
}: Readonly<{
  organizationId: string;
  value: MemberOption | null;
  onChange: (member: MemberOption | null) => void;
  noneLabel: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  trigger?: ReactNode;
}>) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search.trim(), 250);

  const results = useQuery({
    queryKey: queryKeys.organizations.memberSearch(organizationId, q),
    queryFn: ({ signal }) =>
      organizationsApi.members(
        organizationId,
        { limit: SEARCH_LIMIT, q: q || undefined },
        { signal },
      ),
    enabled: open,
  });
  const options = (results.data?.members ?? []).map(toOption);

  function choose(member: MemberOption | null) {
    onChange(member);
    setOpen(false);
    setSearch('');
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn('w-full justify-between font-normal', className)}
          >
            <span className="truncate" title={value?.name}>
              {value?.name ?? noneLabel}
            </span>
            <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[max(var(--radix-popover-trigger-width),16rem)] p-0"
      >
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={t('memberPicker.search')}
            aria-label={t('memberPicker.search')}
          />
          <CommandList>
            {results.isPending ? (
              <div className="flex justify-center py-6" role="status">
                <Spinner />
              </div>
            ) : (
              <>
                <CommandEmpty>{t('memberPicker.noMatches')}</CommandEmpty>
                <CommandGroup>
                  {q ? null : (
                    <PickerItem
                      value={NONE_VALUE}
                      selected={value === null && trigger === undefined}
                      label={noneLabel}
                      onSelect={() => choose(null)}
                    />
                  )}
                  {options.map((member) => (
                    <PickerItem
                      key={member.userId}
                      value={member.userId}
                      selected={value?.userId === member.userId}
                      label={member.name}
                      detail={member.email}
                      onSelect={() => choose(member)}
                    />
                  ))}
                </CommandGroup>
                {results.data?.nextCursor ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">
                    {t('memberPicker.refine')}
                  </p>
                ) : null}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function PickerItem({
  value,
  selected,
  label,
  detail,
  onSelect,
}: Readonly<{
  value: string;
  selected: boolean;
  label: string;
  detail?: string;
  onSelect: () => void;
}>) {
  return (
    <CommandItem value={value} data-checked={selected} onSelect={onSelect}>
      <CheckIcon
        aria-hidden
        className={cn(
          'size-4 shrink-0',
          selected ? 'opacity-100' : 'opacity-0',
        )}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate" title={label}>
          {label}
        </span>
        {detail && detail !== label ? (
          <span
            className="block truncate text-xs text-muted-foreground"
            title={detail}
          >
            {detail}
          </span>
        ) : null}
      </span>
    </CommandItem>
  );
}
