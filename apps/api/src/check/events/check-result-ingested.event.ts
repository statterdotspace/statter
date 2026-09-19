import { CheckOrm, MonitorOrm } from '@statter/database';
import type { SslSnapshotPayload } from '@statter/utils';

export const CHECK_RESULT_INGESTED_EVENT = 'check.result.ingested';

export interface CheckRealtimeMonitorSnapshot {
  id: string;
  lastCheckAt: Date;
  lastStatus: string | null;
  lastLatencyMs: number | null;
}

export interface CheckRealtimeEvent {
  workspaceId: string;
  monitorId: string;
  check: CheckOrm;
  monitor: CheckRealtimeMonitorSnapshot;
}

export interface CheckResultIngestedEvent extends CheckRealtimeEvent {
  monitorEntity: MonitorOrm;
  /**
   * Full TLS inspection, present only on results from the ssl checker. Not
   * persisted on the check row — it belongs to the host, not to one probe.
   */
  sslSnapshot?: SslSnapshotPayload | null;
}
