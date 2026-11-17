import { IncidentSeverity } from './enums';

export interface SslChainLink {
  subject: string | null;
  issuer: string | null;
  validFrom: string | null;
  validTo: string | null;
  signatureAlgorithm: string | null;
  keyBits: number | null;
  fingerprint256: string | null;
  isRoot: boolean;
}

export interface QuietHours {
  enabled: boolean;
  start: string;
  end: string;
  timezone: string;
  minSeverity: IncidentSeverity;
}

export type ListViewMode = 'cards' | 'rows';

export interface ListDisplayPreferences {
  sortBy: string;
  sortOrder: 'ASC' | 'DESC';
  viewMode: ListViewMode;
  displayProperties: string[];
}

export interface WorkspacePreferences {
  monitorsDisplay?: ListDisplayPreferences;
}

export interface LatencyBudgetConfig {
  enabled: boolean;
  percentile: 50 | 75 | 90 | 95 | 99;
  thresholdMs: number;
  forConsecutiveChecks: number;
}

export interface WorkspaceAlertingSettings {
  requiredRegionConfirmations: number | null;
}
