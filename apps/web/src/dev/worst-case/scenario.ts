export const SCENARIOS = ['demo', 'worst', 'empty', 'one', 'huge'] as const;

export type Scenario = (typeof SCENARIOS)[number];

const PARAM = 'data';
const STORAGE_KEY = 'knowledgehub.dev.data-scenario';
const LIVE = 'live';

function isScenario(value: string | null): value is Scenario {
  return SCENARIOS.includes(value as Scenario);
}

export function readScenario(): Scenario | null {
  if (typeof window === 'undefined') return null;

  const fromUrl = new URLSearchParams(window.location.search).get(PARAM);
  if (fromUrl === LIVE) {
    window.sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
  if (isScenario(fromUrl)) {
    window.sessionStorage.setItem(STORAGE_KEY, fromUrl);
    return fromUrl;
  }

  const stored = window.sessionStorage.getItem(STORAGE_KEY);
  return isScenario(stored) ? stored : null;
}

export function switchScenario(next: Scenario | null): void {
  const url = new URL(window.location.href);
  url.searchParams.set(PARAM, next ?? LIVE);
  if (next === null) {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(STORAGE_KEY, next);
  }
  window.location.assign(url.toString());
}
