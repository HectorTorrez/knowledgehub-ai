import { afterEach, describe, expect, it, vi } from 'vitest';
import { syncThemeDocument } from './theme';

function createDocumentStub() {
  const classes = new Set<string>();
  const style: { colorScheme: string } = { colorScheme: '' };
  const themeColorMetas = [{ content: '#ffffff' }, { content: '#171717' }].map(
    (entry) => ({
      get content() {
        return entry.content;
      },
      setAttribute(name: string, value: string) {
        if (name === 'content') {
          entry.content = value;
        }
      },
    }),
  );

  const stub = {
    documentElement: {
      classList: {
        toggle(token: string, force?: boolean) {
          if (force) {
            classes.add(token);
            return true;
          }
          classes.delete(token);
          return false;
        },
      },
      style,
    },
    querySelectorAll(selector: string) {
      return selector === 'meta[name="theme-color"]' ? themeColorMetas : [];
    },
  };

  return { stub, classes, style, themeColorMetas };
}

describe('syncThemeDocument', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('syncs dark class, colorScheme, and every theme-color meta tag for light mode', () => {
    const { stub, classes, style, themeColorMetas } = createDocumentStub();
    classes.add('dark');
    vi.stubGlobal('document', stub);

    syncThemeDocument('light');

    expect(classes.has('dark')).toBe(false);
    expect(style.colorScheme).toBe('light');
    expect(themeColorMetas.map((meta) => meta.content)).toEqual([
      '#ffffff',
      '#ffffff',
    ]);
  });

  it('syncs dark class, colorScheme, and every theme-color meta tag for dark mode', () => {
    const { stub, classes, style, themeColorMetas } = createDocumentStub();
    vi.stubGlobal('document', stub);

    syncThemeDocument('dark');

    expect(classes.has('dark')).toBe(true);
    expect(style.colorScheme).toBe('dark');
    expect(themeColorMetas.map((meta) => meta.content)).toEqual([
      '#171717',
      '#171717',
    ]);
  });
});
