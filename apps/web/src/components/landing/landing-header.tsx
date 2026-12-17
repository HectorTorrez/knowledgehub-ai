import { Link } from '@tanstack/react-router';
import { Menu } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Brand } from '~/components/brand';
import { LanguageSwitcher } from '~/components/language-switcher';
import { primaryAction } from '~/components/landing/frame';
import { ThemeToggle } from '~/components/theme-toggle';
import { Button } from '~/components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/drawer';
import { useT } from '~/lib/i18n/hooks';
import { cn } from '~/lib/utils';

const sectionLinks = [
  { href: '/#features', id: 'features', index: '01', key: 'features' },
  {
    href: '/#how-it-works',
    id: 'how-it-works',
    index: '02',
    key: 'howItWorks',
  },
  { href: '/#security', id: 'security', index: '03', key: 'security' },
  { href: '/#pricing', id: 'pricing', index: '04', key: 'pricing' },
  { href: '/#faq', id: 'faq', index: '05', key: 'faq' },
] as const;

function useLandingScrollState() {
  const progressRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState<string>('');

  useEffect(() => {
    let frameId = 0;

    function update() {
      frameId = 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const nextProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${nextProgress})`;
      }

      let current = '';
      for (const { id } of sectionLinks) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= 180) {
          current = id;
        }
      }
      setActiveSection(current);
    }

    function onScroll() {
      if (!frameId) {
        frameId = requestAnimationFrame(update);
      }
    }

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, []);

  return { progressRef, activeSection };
}

export function LandingHeader() {
  const t = useT();
  const { progressRef, activeSection } = useLandingScrollState();
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-md">
      <nav
        aria-label={t('common.mainNavigation')}
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 border-x px-5 sm:px-8 lg:px-10"
      >
        <Link to="/" className="focus-visible:ring-2 focus-visible:ring-ring">
          <Brand compact className="whitespace-nowrap" />
        </Link>
        <div className="hidden items-center gap-6 text-sm lg:flex">
          {sectionLinks.map(({ href, id, index, key }) => {
            const active = activeSection === id;
            return (
              <a
                key={key}
                href={href}
                aria-current={active ? 'location' : undefined}
                className={cn(
                  'relative flex items-center gap-1.5 py-2 transition-colors hover:text-foreground',
                  active ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                <span
                  aria-hidden="true"
                  className="font-geist-mono text-[0.68rem] font-medium text-brand"
                >
                  {index}
                </span>
                <span>{t(`landing.nav.${key}`)}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-x-0 -bottom-px h-0.5 origin-left bg-brand transition-transform duration-200 ease-[var(--ease-out)]',
                    active ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </a>
            );
          })}
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link to="/login">{t('landing.nav.logIn')}</Link>
          </Button>
          <Button
            asChild
            className={cn('hidden sm:inline-flex', primaryAction)}
          >
            <Link to="/register">{t('landing.nav.getStarted')}</Link>
          </Button>
          <MobileMenu />
        </div>
      </nav>
      <div
        ref={progressRef}
        aria-hidden="true"
        className="pointer-events-none absolute right-0 -bottom-px left-0 h-0.5 origin-left bg-brand"
        style={{ transform: 'scaleX(0)' }}
      />
    </header>
  );
}

const DESKTOP_NAV_QUERY = '(min-width: 64rem)';

function useCloseOnDesktopNav(setOpen: (open: boolean) => void) {
  useEffect(() => {
    const desktopNav = window.matchMedia(DESKTOP_NAV_QUERY);
    const closeWhenDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    desktopNav.addEventListener('change', closeWhenDesktop);
    return () => desktopNav.removeEventListener('change', closeWhenDesktop);
  }, [setOpen]);
}

function MobileMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  useCloseOnDesktopNav(setOpen);
  return (
    <Drawer direction="right" open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label={t('landing.nav.openMenu')}
        >
          <Menu />
        </Button>
      </DrawerTrigger>
      <DrawerContent className="marketing gap-0">
        <DrawerHeader>
          <DrawerTitle>
            <Brand />
          </DrawerTitle>
          <DrawerDescription className="sr-only">
            {t('landing.nav.menu')}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col border-t px-4">
          {sectionLinks.map(({ href, key }) => (
            <DrawerClose asChild key={key}>
              <a
                href={href}
                className="border-b px-3 py-3.5 text-lg font-medium tracking-tight hover:text-brand focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t(`landing.nav.${key}`)}
              </a>
            </DrawerClose>
          ))}
        </div>
        <DrawerFooter className="border-t">
          <Button asChild variant="outline">
            <Link to="/login">{t('landing.nav.logIn')}</Link>
          </Button>
          <Button asChild className={primaryAction}>
            <Link to="/register">{t('landing.nav.getStarted')}</Link>
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
