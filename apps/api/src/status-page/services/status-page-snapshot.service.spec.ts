import { StatusPageOrm, StatusPageVisibility } from '@statter/database';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { StatusPageSnapshotService } from './status-page-snapshot.service';

const page = {
  id: 'p1',
  workspaceId: 'ws-1',
  slug: 'acme',
  name: 'Acme',
  visibility: StatusPageVisibility.PASSWORD,
  customCss: 'body { color: red }',
  hideBranding: true,
  logoUrl: 'https://cdn/logo.png',
  brandColor: '#fff',
  layout: 'simple',
  themeToggleEnabled: true,
  historyDays: 90,
  showUptimePct: true,
} as unknown as StatusPageOrm;

describe('StatusPageSnapshotService clamp on read', () => {
  const mode = useDeploymentMode();
  afterEach(mode.restore);

  const build = () => {
    const service = new StatusPageSnapshotService(
      { findGroupsByPageId: jest.fn().mockResolvedValue([]), findComponentsByPageId: jest.fn().mockResolvedValue([]) } as never,
      { findUnresolvedByPageId: jest.fn().mockResolvedValue([]), findByPageIdSince: jest.fn().mockResolvedValue([]) } as never,
      { getDailyUptimeForMonitors: jest.fn().mockResolvedValue([]) } as never,
      { findPublishedForStatusPage: jest.fn().mockResolvedValue([]) } as never,
      { findById: jest.fn().mockResolvedValue({ subscription: null }) } as never,
      { get: jest.fn() } as never
    );
    return service.build(page);
  };

  it('self-hosted community: drops custom CSS and white-label, keeps what Community includes', async () => {
    mode.set('self-hosted');
    const { page: descriptor } = await build();
    expect(descriptor.customCss).toBeNull();
    expect(descriptor.hideBranding).toBe(false);
    expect(descriptor.logoUrl).toBe('https://cdn/logo.png');
    expect(descriptor.historyDays).toBe(30);
  });

  it('does not write anything: the stored page stays as configured', async () => {
    mode.set('self-hosted');
    await build();
    expect(page.customCss).toBe('body { color: red }');
    expect(page.hideBranding).toBe(true);
    expect(page.visibility).toBe(StatusPageVisibility.PASSWORD);
  });
});
