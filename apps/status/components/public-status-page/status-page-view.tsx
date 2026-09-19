'use client';

import { useMemo, useState } from 'react';
import { Moon, Rss, Sun } from 'lucide-react';
import { cn } from '@statter/ui/lib/utils';
import type {
  ComponentStatus,
  PublicComponent,
  PublicGroup,
  StatusPageSnapshot,
} from '@/lib/status-page';
import { COMPONENT_STATUS_DOT, COMPONENT_STATUS_LABEL } from '@/lib/status-page';
import { IncidentTimeline } from './incident-timeline';
import { MaintenanceList } from './maintenance-list';
import { SubscribeDialog } from './subscribe-dialog';
import { UptimeBar } from './uptime-bar';

interface StatusPageViewProps {
  snapshot: StatusPageSnapshot;
  slug: string;
}

/** Fallbacks used when the page has no custom colours (or the plan hides them). */
const DEFAULT_BRAND = '#2563eb';
const DEFAULT_ACCENT = '#10b981';

const StatusPageView = ({ snapshot, slug }: StatusPageViewProps) => {
  const { page } = snapshot;

  // The toggle only exists when the operator enabled it; otherwise the page is
  // locked to the theme they chose.
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    page.defaultTheme === 'dark' ? 'dark' : 'light'
  );

  const isDark = page.themeToggleEnabled
    ? theme === 'dark'
    : page.defaultTheme === 'dark';

  const componentsByGroup = useMemo(() => {
    const grouped = new Map<string | null, PublicComponent[]>();

    for (const component of [...snapshot.components].sort((a, b) => a.position - b.position)) {
      const key = component.groupId;
      const existing = grouped.get(key);
      if (existing) existing.push(component);
      else grouped.set(key, [component]);
    }

    return grouped;
  }, [snapshot.components]);

  const ungrouped = componentsByGroup.get(null) ?? [];
  const groups = [...snapshot.groups].sort((a, b) => a.position - b.position);

  return (
    <div
      className={cn('min-h-screen', isDark ? 'dark bg-neutral-950 text-neutral-100' : 'bg-neutral-50 text-neutral-900')}
      style={
        {
          '--sp-brand': page.brandColor || DEFAULT_BRAND,
          '--sp-accent': page.accentColor || DEFAULT_ACCENT,
        } as React.CSSProperties
      }
    >
      {/* Operator-authored CSS is sanitised server-side before it is stored. */}
      {page.customCss ? <style dangerouslySetInnerHTML={{ __html: page.customCss }} /> : null}

      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <header className="status-header flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {page.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={page.logoUrl} alt={page.name} className="h-8 w-auto object-contain" />
            ) : null}
            <div>
              <h1 className="text-xl font-semibold">{page.headline || page.name}</h1>
              {page.description ? (
                <p className={cn('text-sm', isDark ? 'text-neutral-400' : 'text-neutral-600')}>
                  {page.description}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Plan gating comes from the API (rssUrl is null when disabled),
                but the link itself is same-origin: this app serves the feed, so
                it must point at its own host — not the absolute URL the API
                builds from its own config. */}
            {page.rssUrl ? (
              <a
                href={`/status/${slug}/feed.rss`}
                className={cn(
                  'rounded-lg border p-2 transition-colors',
                  isDark ? 'border-neutral-800 hover:bg-neutral-900' : 'hover:bg-neutral-100'
                )}
                aria-label="RSS feed"
              >
                <Rss className="size-4" />
              </a>
            ) : null}

            {page.themeToggleEnabled ? (
              <button
                type="button"
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                className={cn(
                  'rounded-lg border p-2 transition-colors',
                  isDark ? 'border-neutral-800 hover:bg-neutral-900' : 'hover:bg-neutral-100'
                )}
              >
                {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
            ) : null}

            {page.subscriptionsEnabled ? (
              <SubscribeDialog
                slug={slug}
                channels={page.subscriberChannels}
                components={snapshot.components}
              />
            ) : null}
          </div>
        </header>

        <OverallBanner
          status={snapshot.overallStatus}
          label={snapshot.overallLabel}
          isDark={isDark}
        />

        {snapshot.activeIncidents.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold">Active incidents</h2>
            {snapshot.activeIncidents.map((incident) => (
              <IncidentTimeline
                key={incident.id}
                incident={incident}
                timezone={page.timezone}
                isDark={isDark}
              />
            ))}
          </section>
        ) : null}

        {snapshot.maintenance.length > 0 ? (
          <MaintenanceList
            windows={snapshot.maintenance}
            timezone={page.timezone}
            isDark={isDark}
          />
        ) : null}

        <section className="flex flex-col gap-3">
          {groups.map((group) => (
            <GroupSection
              key={group.id}
              group={group}
              components={componentsByGroup.get(group.id) ?? []}
              layout={page.layout}
              historyDays={page.historyDays}
              isDark={isDark}
            />
          ))}

          {ungrouped.length > 0 ? (
            <div
              className={cn(
                'overflow-hidden rounded-xl border',
                isDark ? 'border-neutral-800 bg-neutral-900' : 'border-neutral-200 bg-white'
              )}
            >
              {ungrouped.map((component, index) => (
                <ComponentRow
                  key={component.id}
                  component={component}
                  layout={page.layout}
                  historyDays={page.historyDays}
                  isDark={isDark}
                  isFirst={index === 0}
                />
              ))}
            </div>
          ) : null}
        </section>

        {snapshot.incidentHistory.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold">
              Past incidents · last {page.historyDays} days
            </h2>
            {snapshot.incidentHistory.map((incident) => (
              <IncidentTimeline
                key={incident.id}
                incident={incident}
                timezone={page.timezone}
                isDark={isDark}
              />
            ))}
          </section>
        ) : null}

        <footer
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs',
            isDark ? 'border-neutral-800 text-neutral-500' : 'border-neutral-200 text-neutral-500'
          )}
        >
          <div className="flex gap-3">
            {page.supportUrl ? (
              <a href={page.supportUrl} className="hover:underline">
                Support
              </a>
            ) : null}
            {page.contactEmail ? (
              <a href={`mailto:${page.contactEmail}`} className="hover:underline">
                Contact
              </a>
            ) : null}
          </div>
          {page.hideBranding ? null : <span>Powered by Statter</span>}
        </footer>
      </div>
    </div>
  );
};

const OverallBanner = ({
  status,
  label,
  isDark,
}: {
  status: ComponentStatus;
  label: string;
  isDark: boolean;
}) => (
  <div
    className={cn(
      'flex items-center gap-3 rounded-xl border p-4',
      isDark ? 'border-neutral-800 bg-neutral-900' : 'border-neutral-200 bg-white'
    )}
    style={
      status === 'operational'
        ? { borderColor: 'var(--sp-accent)', backgroundColor: 'color-mix(in srgb, var(--sp-accent) 8%, transparent)' }
        : undefined
    }
  >
    <span
      className={cn('size-3 shrink-0 rounded-full', COMPONENT_STATUS_DOT[status])}
      style={status === 'operational' ? { backgroundColor: 'var(--sp-accent)' } : undefined}
    />
    <p className="text-base font-medium">{label}</p>
  </div>
);

interface GroupSectionProps {
  group: PublicGroup;
  components: PublicComponent[];
  layout: string;
  historyDays: number;
  isDark: boolean;
}

const GroupSection = ({ group, components, layout, historyDays, isDark }: GroupSectionProps) => {
  const [isOpen, setIsOpen] = useState(!group.collapsedByDefault);

  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border',
        isDark ? 'border-neutral-800 bg-neutral-900' : 'border-neutral-200 bg-white'
      )}
    >
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className={cn(
          'flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors',
          isDark ? 'hover:bg-neutral-800/50' : 'hover:bg-neutral-50'
        )}
      >
        <span className="flex items-center gap-2">
          <span className={cn('size-2.5 rounded-full', COMPONENT_STATUS_DOT[group.status])} />
          <span className="text-sm font-medium">{group.name}</span>
        </span>
        <span className={cn('text-xs', isDark ? 'text-neutral-400' : 'text-neutral-500')}>
          {COMPONENT_STATUS_LABEL[group.status]}
        </span>
      </button>

      {isOpen
        ? components.map((component, index) => (
            <ComponentRow
              key={component.id}
              component={component}
              layout={layout}
              historyDays={historyDays}
              isDark={isDark}
              isFirst={index === 0}
            />
          ))
        : null}
    </div>
  );
};

interface ComponentRowProps {
  component: PublicComponent;
  layout: string;
  historyDays: number;
  isDark: boolean;
  isFirst: boolean;
}

const ComponentRow = ({ component, layout, historyDays, isDark, isFirst }: ComponentRowProps) => (
  <div
    className={cn(
      'px-4',
      layout === 'compact' ? 'py-2' : 'py-3',
      isFirst ? '' : isDark ? 'border-t border-neutral-800' : 'border-t border-neutral-100'
    )}
  >
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{component.name}</p>
        {component.description && layout !== 'compact' ? (
          <p className={cn('truncate text-xs', isDark ? 'text-neutral-400' : 'text-neutral-500')}>
            {component.description}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {component.uptimePct !== null ? (
          <span className={cn('text-xs', isDark ? 'text-neutral-400' : 'text-neutral-500')}>
            {component.uptimePct.toFixed(2)}%
          </span>
        ) : null}
        <span className={cn('size-2.5 rounded-full', COMPONENT_STATUS_DOT[component.status])} />
        <span className={cn('text-xs', isDark ? 'text-neutral-400' : 'text-neutral-500')}>
          {COMPONENT_STATUS_LABEL[component.status]}
        </span>
      </div>
    </div>

    {component.showUptime && component.dailyUptime.length > 0 && layout !== 'compact' ? (
      <UptimeBar
        history={component.dailyUptime}
        historyDays={historyDays}
        isDark={isDark}
      />
    ) : null}
  </div>
);

export { StatusPageView };
