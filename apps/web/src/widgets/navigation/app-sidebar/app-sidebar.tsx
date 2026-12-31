'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Building2,
  ChartNoAxesColumn,
  Check,
  ChevronsUpDown,
  CircleAlert,
  CreditCard,
  GlobeCheck,
  KeyRound,
  BadgeCheck,
  Tag as TagIcon,
  LogOut,
  Monitor,
  MonitorDot,
  Moon,
  Palette,
  Plus,
  Settings,
  Server,
  ShieldCheck,
  Siren,
  Sun,
  UserPlus2,
  UserRound,
  Users,
  Wrench,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useMemo, useState } from 'react';
import { CreateWorkspaceForm } from '@/features/workspace';
import { Button } from '@statter/ui/components';
import { Dialog, DialogContent } from '@statter/ui/components/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import { Label } from '@statter/ui/components/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Separator } from '@statter/ui/components/separator';
import { authApi } from '@/shared/api';
import { ROUTES, WORKSPACE_COOKIE_NAME } from '@/shared/config';
import { useEnterpriseSlots, type EnterpriseNavLink } from '@/shared/lib/enterprise-slots';
import NavSection from '../main-navbar/nav-section';
import { useDeploymentMode } from '@/entities/instance';
import type { User, Workspace } from '@/entities';

interface AppSidebarProps {
  workspaces: Workspace[];
  selectedWorkspaceId: string;
  selectedWorkspaceSlug: string;
  currentUser: User | null;
}

const PLAN_LABEL: Record<Workspace['plan'], string> = {
  free: 'Free',
  community: 'Community',
  premium: 'Premium',
  business: 'Business',
  enterprise: 'Enterprise',
};

const toPlanLabel = (plan: Workspace['plan']) => PLAN_LABEL[plan] ?? 'Free';

const STATUS_PAGE_SECTIONS = [
  { name: 'Components', segment: '' },
  { name: 'Incidents', segment: '/incidents' },
  { name: 'Branding', segment: '/branding' },
  { name: 'Domain', segment: '/domain' },
  { name: 'Access', segment: '/access' },
  { name: 'Subscribers', segment: '/subscribers' },
  { name: 'General', segment: '/general' },
];

const buildStatusPageSubLinks = (workspaceSlug: string, statusPageId: string | null) => {
  if (!statusPageId) return;

  const base = `/${workspaceSlug}/status/${statusPageId}`;

  return STATUS_PAGE_SECTIONS.map(({ name, segment }) => ({
    name,
    path: `${base}${segment}`,
    exact: !segment,
  }));
};

/** Inserts each enterprise link right after the core item it names in `after`. */
const withExtraLinks = <T extends { name: string }>(
  links: T[],
  workspaceSlug: string,
  extraLinks: EnterpriseNavLink[]
) =>
  links.flatMap((link) => [
    link,
    ...extraLinks
      .filter((extra) => extra.after === link.name)
      .map((extra) => ({
        name: extra.name,
        path: `/${workspaceSlug}/${extra.segment}`,
        icon: extra.icon,
      })),
  ]);

const buildMainMenu = (
  workspaceSlug: string,
  statusPageId: string | null,
  isCloud: boolean,
  showLicense: boolean,
  extraLinks: EnterpriseNavLink[]
) => [
  {
    title: '',
    links: [
      { name: 'Monitors', path: `/${workspaceSlug}/monitors`, icon: MonitorDot },
      { name: 'Tags', path: `/${workspaceSlug}/tags`, icon: TagIcon },
      { name: 'Incidents', path: `/${workspaceSlug}/incidents`, icon: CircleAlert },
      { name: 'Maintenance', path: `/${workspaceSlug}/maintenance`, icon: Wrench },
    ],
  },
  {
    title: 'Insights',
    links: [
      { name: 'Analytics', path: `/${workspaceSlug}/analytics`, icon: ChartNoAxesColumn },
      { name: 'Certificates', path: `/${workspaceSlug}/ssl`, icon: ShieldCheck },
      {
        name: 'Status pages',
        path: `/${workspaceSlug}/status`,
        icon: GlobeCheck,
        subLinks: buildStatusPageSubLinks(workspaceSlug, statusPageId),
      },
    ],
  },
  {
    title: 'System',
    links: withExtraLinks(
      [
        { name: 'Members', path: `/${workspaceSlug}/members`, icon: Users },
        { name: 'Notifications', path: `/${workspaceSlug}/notifications`, icon: Bell },
        { name: 'Alerting', path: `/${workspaceSlug}/alerting`, icon: Siren },
        { name: 'API keys', path: `/${workspaceSlug}/api-keys`, icon: KeyRound },
        ...(isCloud
          ? [{ name: 'Billing', path: `/${workspaceSlug}/billing`, icon: CreditCard }]
          : []),
        { name: 'Profile', path: `/${workspaceSlug}/profile`, icon: UserRound },
        { name: 'Settings', path: `/${workspaceSlug}/settings`, icon: Settings },
        ...(showLicense
          ? [{ name: 'Instance', path: `/${workspaceSlug}/settings/instance`, icon: Server }]
          : []),
        ...(showLicense
          ? [{ name: 'License', path: `/${workspaceSlug}/settings/license`, icon: BadgeCheck }]
          : []),
      ],
      workspaceSlug,
      extraLinks
    ),
  },
];

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

const buildAccountMenu = (workspaceSlug: string, isCloud: boolean) => [
  {
    links: [
      { name: 'Profile', path: `/${workspaceSlug}/profile`, icon: UserRound },
      { name: 'Notifications', path: `/${workspaceSlug}/notifications`, icon: Bell },
      ...(isCloud
        ? [{ name: 'Billing', path: `/${workspaceSlug}/billing`, icon: CreditCard }]
        : []),
    ],
  },
  {
    links: [
      { name: 'Workspace settings', path: `/${workspaceSlug}/settings`, icon: Settings },
      { name: 'Members', path: `/${workspaceSlug}/members`, icon: Users },
    ],
  },
];

const AppSidebar = ({
  workspaces,
  selectedWorkspaceId,
  selectedWorkspaceSlug,
  currentUser,
}: AppSidebarProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const { isCloud } = useDeploymentMode();
  const { navLinks } = useEnterpriseSlots();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState(selectedWorkspaceId);
  const [isSwitching, setIsSwitching] = useState(false);
  const [isCreateWorkspaceModalOpen, setIsCreateWorkspaceModalOpen] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    setCurrentWorkspaceId(selectedWorkspaceId);
    setIsSwitching(false);
  }, [selectedWorkspaceId]);

  const currentWorkspace = useMemo(
    () => workspaces.find((w) => w.id === currentWorkspaceId) ?? workspaces[0],
    [currentWorkspaceId, workspaces]
  );

  const membersCount = currentWorkspace?.membersCount ?? 1;
  const membersText = `${membersCount} ${membersCount === 1 ? 'Member' : 'Members'}`;

  const persistWorkspaceSelection = (workspaceId: string) => {
    document.cookie = `${WORKSPACE_COOKIE_NAME}=${encodeURIComponent(workspaceId)};path=/;max-age=31536000;samesite=lax`;
  };

  const handleWorkspaceChange = (workspaceId: string) => {
    if (!workspaceId || workspaceId === currentWorkspaceId) return;
    const next = workspaces.find((w) => w.id === workspaceId);
    if (!next) return;
    setCurrentWorkspaceId(next.id);
    persistWorkspaceSelection(next.id);
    setIsSwitching(true);
    router.push(`/${next.slug}/monitors`);
  };

  const statusPageId = useMemo(() => {
    const prefix = `/${selectedWorkspaceSlug}/status/`;
    if (!pathname?.startsWith(prefix)) return null;

    return pathname.slice(prefix.length).split('/')[0] || null;
  }, [pathname, selectedWorkspaceSlug]);

  const showLicense = !isCloud && currentUser?.role === 'ADMIN';
  const mainMenu = buildMainMenu(
    selectedWorkspaceSlug,
    statusPageId,
    isCloud,
    showLicense,
    navLinks
  );
  const accountMenu = buildAccountMenu(selectedWorkspaceSlug, isCloud);

  const handleSignOut = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore — redirect to sign-in regardless
    }
    router.push(ROUTES.SIGN_IN);
    router.refresh();
  };

  const userDisplayName = currentUser
    ? [currentUser.firstName, currentUser.lastName].filter(Boolean).join(' ')
    : null;

  const userInitials = currentUser
    ? (currentUser.firstName?.[0] ?? '') + (currentUser.lastName?.[0] ?? '')
    : '?';

  return (
    <aside className="flex h-full w-56 shrink-0 flex-col overflow-hidden rounded-xl bg-sidebar shadow-xs shadow-foreground/10">
      {/* Workspace switcher */}
      <div className="flex h-12 shrink-0 items-center border-b border-sidebar-border px-2 sm:h-16">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-foreground/5 data-popup-open:bg-foreground/5">
            {currentWorkspace?.logoUrl ? (
              <img
                src={currentWorkspace.logoUrl}
                alt={`${currentWorkspace.name} logo`}
                className="size-5 shrink-0 rounded-sm object-cover"
              />
            ) : (
              <div className="flex size-5 shrink-0 items-center justify-center rounded bg-foreground text-[10px] font-semibold text-background">
                {currentWorkspace?.name?.[0]?.toUpperCase() ?? 'W'}
              </div>
            )}
            <span className="flex-1 truncate text-sm font-medium text-sidebar-foreground">
              {currentWorkspace?.name ?? 'Workspace'}
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="start" sideOffset={8} className="z-40 w-80 p-0">
            <div>
              <div className="flex items-center gap-3 px-4 pt-4">
                {currentWorkspace?.logoUrl ? (
                  <img
                    src={currentWorkspace.logoUrl}
                    alt={`${currentWorkspace.name} logo`}
                    className="size-12 rounded-lg border border-border object-cover"
                  />
                ) : (
                  <div className="flex size-12 items-center justify-center rounded-lg border border-border bg-background">
                    <Building2 className="size-6 text-foreground" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    {currentWorkspace?.name ?? 'Workspace'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {toPlanLabel(currentWorkspace?.plan ?? 'free')} · {membersText}
                  </p>
                </div>
              </div>

              <div className="flex gap-2 px-4 py-4">
                <Link
                  href={`/${currentWorkspace?.slug ?? selectedWorkspaceSlug}/settings`}
                  className="flex-1"
                >
                  <Button variant="outline" size="sm" className="w-full justify-start gap-2">
                    <Settings className="size-4" />
                    Settings
                  </Button>
                </Link>
                <Link
                  href={`/${currentWorkspace?.slug ?? selectedWorkspaceSlug}/members`}
                  className="flex-1"
                >
                  <Button variant="outline" size="sm" className="w-full justify-start gap-2">
                    <UserPlus2 className="size-4" />
                    Invite members
                  </Button>
                </Link>
              </div>

              <Separator />

              <div className="space-y-1.5 bg-muted/50 px-4 py-4">
                <Label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Workspaces
                </Label>

                <Select
                  items={Object.fromEntries(workspaces.map((w) => [w.id, w.name]))}
                  value={currentWorkspaceId}
                  disabled={isSwitching}
                  onValueChange={(id) => {
                    if (id) handleWorkspaceChange(id);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {workspaces.map((workspace) => (
                        <SelectItem key={workspace.id} value={workspace.id} className="px-3 py-2">
                          <div className="flex min-w-0 items-center gap-2">
                            {workspace.logoUrl ? (
                              <img
                                src={workspace.logoUrl}
                                alt={`${workspace.name} logo`}
                                className="size-5 rounded-sm object-cover"
                              />
                            ) : (
                              <Building2 className="size-4 text-muted-foreground" />
                            )}
                            <span className="truncate">{workspace.name}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>

                <Button
                  variant="ghost"
                  className="w-full justify-start gap-2"
                  onClick={() => setIsCreateWorkspaceModalOpen(true)}
                >
                  <Plus className="size-4" />
                  Create workspace
                </Button>
              </div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Navigation */}
      <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-2 py-3">
        <div className="flex flex-col gap-4">
          {mainMenu.map((section) => (
            <NavSection
              key={section.title || 'main'}
              title={section.title}
              links={section.links}
              activePath={pathname || ''}
            />
          ))}
        </div>
      </nav>

      {/* User block */}
      {currentUser && (
        <div className="border-t border-sidebar-border p-2">
          <DropdownMenu>
            <DropdownMenuTrigger className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-foreground/5 data-popup-open:bg-foreground/5">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={userDisplayName ?? 'Avatar'}
                  className="size-6 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground uppercase">
                  {userInitials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm leading-tight font-medium text-sidebar-foreground">
                  {userDisplayName}
                </p>
                <p className="truncate text-xs leading-tight text-muted-foreground">
                  {currentUser.email}
                </p>
              </div>
              <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" side="top" sideOffset={8} className="z-40 w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="flex flex-col gap-0.5">
                  <span className="truncate text-sm font-medium text-foreground">
                    {userDisplayName}
                  </span>
                  <span className="truncate text-xs font-normal text-muted-foreground">
                    {currentUser.email}
                  </span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>

              {accountMenu.map((section, index) => (
                <div key={index}>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    {section.links.map((link) => {
                      const Icon = link.icon;
                      return (
                        <DropdownMenuItem key={link.path} render={<Link href={link.path} />}>
                          <Icon className="size-4 text-muted-foreground" />
                          {link.name}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuGroup>
                </div>
              ))}

              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Palette className="size-4 text-muted-foreground" />
                  Theme
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="min-w-36">
                  {THEME_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    return (
                      <DropdownMenuItem key={option.value} onClick={() => setTheme(option.value)}>
                        <Icon className="size-4 text-muted-foreground" />
                        {option.label}
                        {mounted && theme === option.value && (
                          <Check className="ml-auto size-4 text-muted-foreground" />
                        )}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
                <LogOut className="size-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <Dialog open={isCreateWorkspaceModalOpen} onOpenChange={setIsCreateWorkspaceModalOpen}>
        <DialogContent className="z-5010 max-h-[90vh] overflow-y-auto sm:max-w-md">
          <CreateWorkspaceForm
            variant="modal"
            onSuccess={() => setIsCreateWorkspaceModalOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </aside>
  );
};

export { AppSidebar };
