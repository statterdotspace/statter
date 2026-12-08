'use client';

import { useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT, DEFAULT_PING_PACKETS } from '@statter/utils';
import { createMonitorDefaults } from '@/entities/monitor';
import type { MonitorType } from '@/entities';
import type { MonitorFormValues } from './types';
import {
  monitorCheckPanelTitle,
  monitorPanelFields,
  monitorPanelIds,
  monitorPanelTitle,
  type MonitorPanelId,
} from './monitor-form-panels';

export interface MonitorPanelState {
  id: MonitorPanelId;
  label: string;
  isAvailable: boolean;
  isConfigured: boolean;
  summary: string;
}

type PanelSnapshot = Partial<MonitorFormValues>;

const HEARTBEAT_DEFAULT_GRACE = 60;
const SSL_DEFAULT_PORT = 443;
const SSL_DEFAULT_WARN_DAYS = 30;

const asConfig = (form: UseFormReturn<MonitorFormValues>) =>
  (form.watch('config') ?? {}) as Record<string, unknown>;

/** `a ?? fallback`, but only for values that are actually set. */
const value = <T>(raw: unknown, fallback: T): T =>
  raw === undefined || raw === null ? fallback : (raw as T);

const describeCheckPanel = (
  type: MonitorType,
  config: Record<string, unknown>,
  expectedStatus: number | undefined
): { isConfigured: boolean; summary: string } => {
  switch (type) {
    case 'http':
    case 'https': {
      const keyword = value(config.keyword, '') as string;
      const status = value(expectedStatus, 200);
      const parts = [`Expects ${status}`];
      if (keyword) {
        parts.push(
          `${config.keywordMode === 'not_contains' ? 'must not contain' : 'must contain'} “${keyword}”`
        );
      }
      return { isConfigured: status !== 200 || keyword.length > 0, summary: parts.join(' · ') };
    }
    case 'dns': {
      const expected = value(config.expectedValue, '') as string;
      return {
        isConfigured: expected.length > 0,
        summary: expected ? `Must resolve to ${expected}` : 'Any value accepted',
      };
    }
    case 'ssl': {
      const port = value(config.port, SSL_DEFAULT_PORT) as number;
      const warnDays = value(config.warnDays, SSL_DEFAULT_WARN_DAYS) as number;
      return {
        isConfigured: port !== SSL_DEFAULT_PORT || warnDays !== SSL_DEFAULT_WARN_DAYS,
        summary: `Port ${port} · warn ${warnDays} days before expiry`,
      };
    }
    case 'ping': {
      const packets = value(config.packets, DEFAULT_PING_PACKETS) as number;
      const loss = value(
        config.packetLossThresholdPct,
        DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT
      ) as number;
      return {
        isConfigured:
          packets !== DEFAULT_PING_PACKETS || loss !== DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT,
        summary: `${packets} packets · up to ${loss}% loss`,
      };
    }
    case 'heartbeat': {
      const grace = value(config.gracePeriodSeconds, HEARTBEAT_DEFAULT_GRACE) as number;
      return { isConfigured: grace !== HEARTBEAT_DEFAULT_GRACE, summary: `${grace}s of slack` };
    }
    case 'postgres':
    case 'mysql':
    case 'mongodb':
    case 'redis': {
      const tls = config.tls === true;
      const parts = [
        tls ? (config.tlsSkipVerify === true ? 'TLS, any certificate' : 'TLS') : 'No TLS',
      ];
      if (type === 'mongodb' && config.authSource) parts.push(`auth on ${config.authSource}`);
      if (type === 'redis' && typeof config.db === 'number') parts.push(`db ${config.db}`);
      return {
        isConfigured: tls || Boolean(config.authSource) || typeof config.db === 'number',
        summary: parts.join(' · '),
      };
    }
    default:
      return { isConfigured: false, summary: '' };
  }
};

/**
 * Open/close state for the settings panels, plus the pill read-out for each.
 * A panel snapshots the fields it owns when it opens, so Cancel restores the
 * draft exactly as it was instead of leaving half-edited values behind.
 */
export const useMonitorFormPanels = (form: UseFormReturn<MonitorFormValues>) => {
  const [openPanel, setOpenPanel] = useState<MonitorPanelId | null>(null);
  const snapshotRef = useRef<PanelSnapshot | null>(null);

  const type = form.watch('type');
  const config = asConfig(form);
  const expectedStatus = form.watch('expectedStatus');
  const timeoutMs = form.watch('timeoutMs');
  const failureThreshold = form.watch('failureThreshold');
  const recoveryThreshold = form.watch('recoveryThreshold');
  const sloTargetPct = form.watch('sloTargetPct');
  const latencyBudget = form.watch('latencyBudget');
  const parentId = form.watch('parentId');
  const status = form.watch('status');

  const open = (id: MonitorPanelId) => {
    const values = form.getValues();
    snapshotRef.current = Object.fromEntries(
      monitorPanelFields[id].map((key) => [key, structuredClone(values[key])])
    ) as PanelSnapshot;
    setOpenPanel(id);
  };

  /** Keep the edits and close. */
  const confirm = () => {
    snapshotRef.current = null;
    setOpenPanel(null);
  };

  /** Put every field this panel owns back the way it was, then close. */
  const cancel = () => {
    const snapshot = snapshotRef.current;
    if (snapshot && openPanel) {
      for (const key of monitorPanelFields[openPanel]) {
        form.setValue(key, snapshot[key] as never, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    }
    snapshotRef.current = null;
    setOpenPanel(null);
  };

  const check = describeCheckPanel(type, config, expectedStatus);

  const reliabilityDefaults =
    timeoutMs === createMonitorDefaults.timeoutMs &&
    failureThreshold === createMonitorDefaults.failureThreshold &&
    recoveryThreshold === createMonitorDefaults.recoveryThreshold &&
    sloTargetPct === createMonitorDefaults.sloTargetPct;

  const isHeartbeat = type === 'heartbeat';

  const panelById: Record<MonitorPanelId, MonitorPanelState> = {
    check: {
      id: 'check',
      label: monitorCheckPanelTitle[type] ?? 'Response',
      isAvailable: monitorCheckPanelTitle[type] !== null,
      isConfigured: check.isConfigured,
      summary: check.summary,
    },
    reliability: {
      id: 'reliability',
      label: monitorPanelTitle.reliability,
      isAvailable: true,
      isConfigured: !reliabilityDefaults,
      summary: isHeartbeat
        ? `SLO ${sloTargetPct}%`
        : `${failureThreshold} to open · ${recoveryThreshold} to close · ${timeoutMs}ms timeout`,
    },
    latency: {
      id: 'latency',
      label: monitorPanelTitle.latency,
      isAvailable: !isHeartbeat,
      isConfigured: Boolean(latencyBudget?.enabled),
      summary: latencyBudget?.enabled
        ? `p${latencyBudget.percentile} over ${latencyBudget.thresholdMs}ms for ${latencyBudget.forConsecutiveChecks} checks`
        : 'Off',
    },
    dependency: {
      id: 'dependency',
      label: monitorPanelTitle.dependency,
      isAvailable: true,
      isConfigured: Boolean(parentId) || (status ?? 'active') !== 'active',
      summary: parentId ? 'Suppressed while the parent is down' : 'No upstream dependency',
    },
  };

  return {
    openPanel,
    open,
    confirm,
    cancel,
    panels: monitorPanelIds.map((id) => panelById[id]).filter((panel) => panel.isAvailable),
    panelById,
    /** How many panels carry non-default settings — shown on the overflow pill. */
    configuredCount: monitorPanelIds.filter(
      (id) => panelById[id].isAvailable && panelById[id].isConfigured
    ).length,
  };
};
