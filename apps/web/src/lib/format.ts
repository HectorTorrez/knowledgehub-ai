import type { OrganizationRole } from '@knowledgehub/shared-types';
import type { Locale } from '~/lib/i18n/locale';
import type { Translator } from '~/lib/i18n/translate';

export function formatCount(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(value);
}

const BYTE_UNITS = ['KB', 'MB', 'GB', 'TB'] as const;

export function formatBytes(bytes: number, locale: Locale): string {
  const number = (value: number, digits: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);

  if (bytes < 1024) {
    return `${number(bytes, 0)} B`;
  }

  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }

  return `${number(value, 1)} ${BYTE_UNITS[unit]}`;
}

export function formatDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(locale, { dateStyle: 'medium' });
}

export function formatRole(role: OrganizationRole, t: Translator): string {
  return t(`roles.${role}`);
}

export function formatMinorAmount(
  amountMinor: string,
  currency: string,
  scale: number,
  locale: Locale,
): string {
  const minor = BigInt(amountMinor);
  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const divisor = 10n ** BigInt(scale);
  const whole = absolute / divisor;
  const fraction = (absolute % divisor).toString().padStart(scale, '0');

  try {
    const formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: scale,
      maximumFractionDigits: scale,
    });
    const stand = whole === 0n ? 1n : whole;

    return formatter
      .formatToParts(negative ? -stand : stand)
      .map((part) => {
        if (part.type === 'fraction') return fraction;
        if (part.type === 'integer' && whole === 0n) return '0';
        return part.value;
      })
      .join('');
  } catch {
    const sign = negative ? '-' : '';
    const decimals = scale > 0 ? `.${fraction}` : '';
    return `${sign}${whole}${decimals} ${currency}`;
  }
}
