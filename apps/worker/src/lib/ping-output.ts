/**
 * Parsing and scoring for the system `ping` binary.
 *
 * Node has no ICMP of its own and raw sockets need privileges, so a ping check
 * is a `ping(8)` process whose output we read. Two dialects matter: iputils
 * (Linux, what the worker image ships) and BSD (macOS, the dev machines). They
 * disagree on wording and on the RTT line's label, so everything here is
 * written against both and covered by tests for both.
 */
import { isIP } from 'net';

/** The statistics block every ping dialect prints before exiting. */
export interface PingStatistics {
  transmitted: number;
  received: number;
  /** As reported by ping itself, not recomputed — dialects round differently. */
  packetLossPct: number;
  rttMinMs: number | null;
  rttAvgMs: number | null;
  rttMaxMs: number | null;
}

export type PingFailureKind = 'resolve' | 'permission' | 'other';

/** A diagnostic line ping printed instead of (or alongside) statistics. */
export interface PingFailure {
  kind: PingFailureKind;
  message: string;
}

/**
 * ```
 * iputils: 4 packets transmitted, 3 received, +1 errors, 25% packet loss, time 3004ms
 * BSD:     4 packets transmitted, 3 packets received, 25.0% packet loss
 * ```
 */
const SUMMARY_PATTERN = /(\d+)\s+packets\s+transmitted,\s*(\d+)\s+(?:packets\s+)?received/i;

const LOSS_PATTERN = /([\d.]+)\s*%\s+packet\s+loss/i;

/**
 * ```
 * iputils: rtt min/avg/max/mdev = 26.619/27.388/27.975/0.568 ms
 * BSD:     round-trip min/avg/max/stddev = 23.148/23.890/24.702/0.636 ms
 * busybox: round-trip min/avg/max = 1.2/1.3/1.4 ms
 * ```
 */
const RTT_PATTERN =
  /(?:rtt|round-trip)\s+min\/avg\/max(?:\/(?:mdev|stddev))?\s*=\s*([\d.]+)\/([\d.]+)\/([\d.]+)/i;

const toNumber = (raw: string): number | null => {
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
};

export const parsePingStatistics = (output: string): PingStatistics | null => {
  const summary = SUMMARY_PATTERN.exec(output);
  if (!summary) return null;

  const transmitted = toNumber(summary[1]);
  const received = toNumber(summary[2]);
  if (transmitted === null || received === null) return null;

  const lossMatch = LOSS_PATTERN.exec(output);
  const reportedLoss = lossMatch ? toNumber(lossMatch[1]) : null;
  // Older/odd dialects may omit the percentage; derive it rather than lie.
  const packetLossPct =
    reportedLoss ??
    (transmitted === 0 ? 100 : Math.max(0, ((transmitted - received) / transmitted) * 100));

  const rtt = RTT_PATTERN.exec(output);

  return {
    transmitted,
    received,
    packetLossPct,
    rttMinMs: rtt ? toNumber(rtt[1]) : null,
    rttAvgMs: rtt ? toNumber(rtt[2]) : null,
    rttMaxMs: rtt ? toNumber(rtt[3]) : null,
  };
};

const RESOLVE_PATTERNS = [
  /unknown host/i,
  /name or service not known/i,
  /cannot resolve/i,
  /temporary failure in name resolution/i,
  /no address associated with hostname/i,
];

const PERMISSION_PATTERNS = [
  /operation not permitted/i,
  /permission denied/i,
  /lacking privilege/i,
  /socket: address family not supported/i,
];

export const detectPingFailure = (output: string): PingFailure | null => {
  const line = output
    .split('\n')
    .map((item) => item.trim())
    .find((item) => /^ping6?:/i.test(item) || RESOLVE_PATTERNS.some((rx) => rx.test(item)));

  if (!line) return null;

  const message = line.replace(/^ping6?:\s*/i, '').trim();
  if (message.length === 0) return null;

  if (RESOLVE_PATTERNS.some((rx) => rx.test(message))) return { kind: 'resolve', message };
  if (PERMISSION_PATTERNS.some((rx) => rx.test(message))) return { kind: 'permission', message };
  return { kind: 'other', message };
};

export interface PingEvaluation {
  status: 'up' | 'down' | 'degraded';
  latencyMs: number | null;
  errorMessage: string | null;
}

export interface PingEvaluationInput {
  stats: PingStatistics;
  lossThresholdPct: number;
  slowThresholdMs: number | null;
}

export const evaluatePingStatistics = ({
  stats,
  lossThresholdPct,
  slowThresholdMs,
}: PingEvaluationInput): PingEvaluation => {
  if (stats.received === 0) {
    return {
      status: 'down',
      latencyMs: null,
      errorMessage: `No reply to ${stats.transmitted} ICMP echo request(s) (100% packet loss)`,
    };
  }

  const reasons: string[] = [];

  if (stats.packetLossPct > lossThresholdPct) {
    reasons.push(
      `Packet loss ${formatPct(stats.packetLossPct)}% (${stats.received}/${stats.transmitted} replied, tolerance: ${lossThresholdPct}%)`
    );
  }

  const latencyMs = stats.rttAvgMs;
  if (
    typeof slowThresholdMs === 'number' &&
    slowThresholdMs > 0 &&
    latencyMs !== null &&
    latencyMs > slowThresholdMs
  ) {
    reasons.push(`Ping too slow: ${Math.round(latencyMs)}ms (threshold: ${slowThresholdMs}ms)`);
  }

  return {
    status: reasons.length > 0 ? 'degraded' : 'up',
    latencyMs,
    errorMessage: reasons.length > 0 ? reasons.join('; ') : null,
  };
};

const formatPct = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

export const isValidPingHost = (host: string): boolean => {
  if (host.length === 0 || host.length > 253) return false;
  if (isIP(host) !== 0) return true;
  return /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/.test(host);
};
