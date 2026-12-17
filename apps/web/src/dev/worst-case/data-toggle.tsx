import { useEffect, useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { readScenario, switchScenario, type Scenario } from './scenario';

const LIVE = 'live';

const OPTIONS: Array<{ value: Scenario | typeof LIVE; label: string }> = [
  { value: LIVE, label: 'Live API' },
  { value: 'demo', label: 'Demo' },
  { value: 'worst', label: 'Worst case' },
  { value: 'empty', label: 'Empty' },
  { value: 'one', label: 'One' },
  { value: 'huge', label: '1,284 rows' },
];

export function DataScenarioToggle() {
  const [current, setCurrent] = useState<string>(LIVE);

  useEffect(() => {
    setCurrent(readScenario() ?? LIVE);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[2147483000] flex justify-center">
      <ToggleGroup
        type="single"
        size="sm"
        value={current}
        onValueChange={(next) => {
          if (!next || next === current) return;
          setCurrent(next);
          switchScenario(next === LIVE ? null : (next as Scenario));
        }}
        aria-label="Fixture data"
        className="pointer-events-auto max-w-[calc(100vw-1rem)] gap-0.5 overflow-x-auto rounded-full bg-neutral-200 p-0.5 font-sans text-xs text-neutral-700 shadow-sm"
      >
        {OPTIONS.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className="h-7 rounded-full px-3 text-xs data-[state=on]:bg-white data-[state=on]:text-neutral-900 sm:h-7"
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
