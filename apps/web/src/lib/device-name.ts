const BROWSERS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\bOPR\//, 'Opera'],
  [/\b(?:Firefox|FxiOS)\//, 'Firefox'],
  [/\b(?:Chrome|CriOS)\//, 'Chrome'],
  [/\bVersion\/[\d.]+.*\bSafari\//, 'Safari'],
];

const SYSTEMS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\biPhone\b/, 'iPhone'],
  [/\biPad\b/, 'iPad'],
  [/\bAndroid\b/, 'Android'],
  [/\bWindows\b/, 'Windows'],
  [/\bMac OS X\b/, 'macOS'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bLinux\b/, 'Linux'],
];

function firstMatch(
  value: string,
  candidates: ReadonlyArray<readonly [RegExp, string]>,
): string | undefined {
  return candidates.find(([pattern]) => pattern.test(value))?.[1];
}

export function deviceName(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const names = [
    firstMatch(userAgent, BROWSERS),
    firstMatch(userAgent, SYSTEMS),
  ].filter((name) => name !== undefined);
  return names.length > 0 ? names.join(', ') : null;
}
