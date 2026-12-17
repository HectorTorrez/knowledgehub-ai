import { CommandPalette } from '~/components/command-palette';
import { KeyboardShortcuts } from '~/components/keyboard-shortcuts';
import { MobileBottomNav } from '~/components/mobile-bottom-nav';
import { DemoAccountBanner } from '~/components/demo-account-banner';
import { EmailVerificationBanner } from '~/components/email-verification-banner';
import { LanguageMenuItems } from '~/components/language-switcher';
import { useQuery } from '@tanstack/react-query';
import {
  Link,
  useNavigate,
  useParams,
  useRouterState,
} from '@tanstack/react-router';
import {
  BarChart3,
  Building2,
  ChevronsUpDown,
  FileText,
  History,
  Keyboard,
  LayoutGrid,
  LogOut,
  MessageSquareText,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '~/components/ui/sidebar';
import { useToast } from '~/components/ui/toast';
import { useIsDemoAccount, useLogout, useSession } from '~/hooks/use-auth';
import { useQueryErrorToast, useReportError } from '~/hooks/use-error-toast';
import { useTheme } from '~/hooks/use-theme';
import { useWebMcpTools } from '~/hooks/use-webmcp-tools';
import { organizationsApi } from '~/lib/api/organizations';
import { queryKeys } from '~/lib/api/query-keys';
import { useT } from '~/lib/i18n/hooks';
import { firstGrapheme } from '~/lib/initials';
import { cn } from '~/lib/utils';

const sections = [
  {
    labelKey: 'nav.overview',
    to: '/organizations/$organizationId',
    icon: LayoutGrid,
    exact: true,
  },
  {
    labelKey: 'nav.documents',
    to: '/organizations/$organizationId/documents',
    icon: FileText,
  },
  {
    labelKey: 'nav.ask',
    to: '/organizations/$organizationId/ask',
    icon: MessageSquareText,
  },
  {
    labelKey: 'nav.search',
    to: '/organizations/$organizationId/search',
    icon: Search,
  },
  {
    labelKey: 'nav.insights',
    to: '/organizations/$organizationId/insights',
    icon: BarChart3,
    capability: 'insights.view',
  },
  {
    labelKey: 'nav.auditLog',
    to: '/organizations/$organizationId/audit-log',
    icon: History,
    capability: 'members.manage',
  },
  {
    labelKey: 'nav.settings',
    to: '/organizations/$organizationId/settings',
    icon: Settings,
  },
] as const;

type Section = (typeof sections)[number];

function findCurrentSection(
  pathname: string,
  organizationId?: string,
): Section | undefined {
  return sections.find(
    (section) =>
      pathname ===
        `/organizations/${organizationId}${section.to.split('$organizationId')[1]}` ||
      (section.to !== '/organizations/$organizationId' &&
        pathname.startsWith(
          `/organizations/${organizationId}${section.to.split('$organizationId')[1]}/`,
        )),
  );
}

export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <SidebarProvider>
      <ShellContent>{children}</ShellContent>
    </SidebarProvider>
  );
}

function ShellContent({ children }: Readonly<{ children: ReactNode }>) {
  const t = useT();
  const session = useSession();
  const signOut = useLogout();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const { organizationId } = useParams({ strict: false });
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const { setOpenMobile } = useSidebar();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const reportError = useReportError();
  const { toast } = useToast();
  const organizations = useQuery({
    queryKey: queryKeys.organizations.list(),
    queryFn: () => organizationsApi.list(),
    staleTime: 30_000,
  });
  const organization = useQuery({
    queryKey: queryKeys.organizations.detail(organizationId ?? ''),
    queryFn: () => organizationsApi.detail(organizationId!),
    enabled: !!organizationId,
  });
  useQueryErrorToast(organizations.error, () => void organizations.refetch());
  useWebMcpTools();

  const user =
    session.data?.status === 'authenticated' ? session.data.user : undefined;
  const orgList = organizations.data?.organizations ?? [];
  const active = orgList.find((org) => org.id === organizationId);
  const currentSection = findCurrentSection(pathname, organizationId);
  const capabilities = new Set<string>(
    organization.data?.organization.capabilities ?? [],
  );
  const canViewInsights = capabilities.has('insights.view');

  useEffect(() => {
    if (session.data?.status === 'unauthenticated')
      void navigate({ to: session.data.redirectTo ?? '/login' });
  }, [session.data, navigate]);

  async function handleSignOut() {
    try {
      await signOut.mutateAsync();
    } catch (error) {
      reportError(error);
      return;
    }
    toast({ variant: 'success', title: t('auth.signedOut') });
    await navigate({ to: '/login' });
  }

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-background focus:p-4"
      >
        {t('nav.skipToContent')}
      </a>
      <Sidebar collapsible="icon">
        <OrganizationSwitcher
          activeName={active?.name}
          organizations={orgList}
          onCloseMobile={() => setOpenMobile(false)}
          onSelectOrganization={(id) => {
            setOpenMobile(false);
            void navigate({
              to: '/organizations/$organizationId',
              params: { organizationId: id },
            });
          }}
        />
        <WorkspaceNav
          organizationId={organizationId}
          capabilities={capabilities}
          currentSection={currentSection}
          onCloseMobile={() => setOpenMobile(false)}
        />
        <SidebarFooter>
          {user ? (
            <UserMenu
              user={user}
              theme={theme}
              isSigningOut={signOut.isPending}
              onCloseMobile={() => setOpenMobile(false)}
              onToggleTheme={toggle}
              onOpenShortcuts={() => {
                setOpenMobile(false);
                setShortcutsOpen(true);
              }}
              onSignOut={() => void handleSignOut()}
            />
          ) : null}
        </SidebarFooter>
      </Sidebar>
      <div className="min-w-0 flex-1">
        <ShellHeader
          activeName={active?.name}
          currentSection={currentSection}
          organizationId={organizationId}
          organizations={orgList}
          canViewInsights={canViewInsights}
          shortcutsOpen={shortcutsOpen}
          onShortcutsOpenChange={setShortcutsOpen}
          onToggleTheme={toggle}
          onSignOut={() => void handleSignOut()}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'mx-auto max-w-6xl px-4 py-6 focus-visible:outline-2 focus-visible:outline-ring sm:px-6 sm:py-8',
            organizationId &&
              'pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8',
          )}
        >
          {user !== undefined && !user.emailVerified ? (
            <EmailVerificationBanner user={user} />
          ) : null}
          {user?.isDemoAccount ? <DemoAccountBanner /> : null}
          {children}
        </main>
        {organizationId ? (
          <MobileBottomNav organizationId={organizationId} />
        ) : null}
      </div>
    </>
  );
}

function OrganizationSwitcher({
  activeName,
  organizations,
  onCloseMobile,
  onSelectOrganization,
}: Readonly<{
  activeName?: string;
  organizations: Array<{ id: string; name: string }>;
  onCloseMobile: () => void;
  onSelectOrganization: (id: string) => void;
}>) {
  const t = useT();
  const canCreateOrganization = !useIsDemoAccount();

  return (
    <SidebarHeader>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="group-data-[collapsible=icon]:p-2!"
                tooltip={activeName ?? t('nav.organizations')}
              >
                <Building2 />
                <span
                  className="flex-1 truncate font-semibold"
                  title={activeName ?? 'KnowledgeHub AI'}
                >
                  {activeName ?? 'KnowledgeHub AI'}
                </span>
                <ChevronsUpDown />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel>{t('nav.organizations')}</DropdownMenuLabel>
              {organizations.map((org) => (
                <DropdownMenuItem
                  key={org.id}
                  onSelect={() => onSelectOrganization(org.id)}
                >
                  <span className="truncate" title={org.name}>
                    {org.name}
                  </span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/organizations" onClick={onCloseMobile}>
                  {t('nav.allOrganizations')}
                </Link>
              </DropdownMenuItem>
              {canCreateOrganization ? (
                <DropdownMenuItem asChild>
                  <Link
                    to="/organizations"
                    hash="create"
                    onClick={onCloseMobile}
                  >
                    {t('nav.createOrganization')}
                  </Link>
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>
  );
}

function WorkspaceNav({
  organizationId,
  capabilities,
  currentSection,
  onCloseMobile,
}: Readonly<{
  organizationId?: string;
  capabilities: ReadonlySet<string>;
  currentSection?: Section;
  onCloseMobile: () => void;
}>) {
  const t = useT();
  const visibleSections = organizationId
    ? sections.filter(
        (section) =>
          !('capability' in section) || capabilities.has(section.capability),
      )
    : [];

  return (
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupLabel>
          {organizationId ? t('nav.workspace') : t('nav.navigation')}
        </SidebarGroupLabel>
        <SidebarMenu>
          {organizationId ? (
            visibleSections.map(({ icon: Icon, ...section }) => (
              <SidebarMenuItem key={section.to}>
                <SidebarMenuButton
                  className="min-h-11 md:min-h-8"
                  asChild
                  tooltip={t(section.labelKey)}
                  isActive={currentSection?.to === section.to}
                >
                  <Link
                    to={section.to}
                    params={{ organizationId }}
                    activeOptions={{ exact: 'exact' in section }}
                    onClick={onCloseMobile}
                  >
                    <Icon />
                    <span>{t(section.labelKey)}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))
          ) : (
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip={t('nav.organizations')}>
                <Link to="/organizations" onClick={onCloseMobile}>
                  <Building2 />
                  <span>{t('nav.organizations')}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  );
}

function UserMenu({
  user,
  theme,
  isSigningOut,
  onCloseMobile,
  onToggleTheme,
  onOpenShortcuts,
  onSignOut,
}: Readonly<{
  user: { firstName: string; lastName: string; email: string };
  theme: 'light' | 'dark';
  isSigningOut: boolean;
  onCloseMobile: () => void;
  onToggleTheme: () => void;
  onOpenShortcuts: () => void;
  onSignOut: () => void;
}>) {
  const t = useT();
  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;
  const initial = (
    firstGrapheme(user.firstName) || firstGrapheme(user.email)
  ).toUpperCase();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" tooltip={user.email}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted font-semibold">
                {initial}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="block truncate font-medium"
                  title={displayName}
                >
                  {displayName}
                </span>
                <span
                  className="block truncate text-xs text-muted-foreground"
                  title={user.email}
                >
                  {user.email}
                </span>
              </span>
              <ChevronsUpDown />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-60">
            <DropdownMenuLabel className="truncate" title={user.email}>
              {user.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings" onClick={onCloseMobile}>
                <Settings />
                {t('nav.accountSettings')}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onToggleTheme}>
              {theme === 'dark' ? <Sun /> : <Moon />}
              {theme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}
            </DropdownMenuItem>
            <LanguageMenuItems />
            <DropdownMenuItem onSelect={onOpenShortcuts}>
              <Keyboard />
              {t('shortcuts.menuItem')}
              <DropdownMenuShortcut>?</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onSignOut} disabled={isSigningOut}>
              <LogOut />
              {t('nav.signOut')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function ShellHeader({
  activeName,
  currentSection,
  organizationId,
  organizations,
  canViewInsights,
  shortcutsOpen,
  onShortcutsOpenChange,
  onToggleTheme,
  onSignOut,
}: Readonly<{
  activeName?: string;
  currentSection?: Section;
  organizationId?: string;
  organizations: Array<{ id: string; name: string }>;
  canViewInsights: boolean;
  shortcutsOpen: boolean;
  onShortcutsOpenChange: (open: boolean) => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}>) {
  const t = useT();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur sm:px-6">
      <SidebarTrigger />
      <span
        className="min-w-0 truncate text-sm text-muted-foreground"
        title={activeName ?? 'KnowledgeHub AI'}
      >
        {activeName ?? 'KnowledgeHub AI'}
      </span>
      {currentSection ? (
        <>
          <span className="shrink-0 text-muted-foreground">/</span>
          <span className="truncate text-sm font-medium">
            {t(currentSection.labelKey)}
          </span>
        </>
      ) : null}
      <KeyboardShortcuts
        organizationId={organizationId}
        canViewInsights={canViewInsights}
        open={shortcutsOpen}
        onOpenChange={onShortcutsOpenChange}
      />
      <CommandPalette
        organizationId={organizationId}
        organizations={organizations}
        canViewInsights={canViewInsights}
        toggleTheme={onToggleTheme}
        logout={onSignOut}
      />
    </header>
  );
}
