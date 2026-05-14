export type DnsRecordType = 'A' | 'AAAA' | 'CNAME' | 'MX' | 'TXT' | 'NS';

export type KeywordMode = 'contains' | 'not_contains';

export interface HttpConfig {
  keyword?: string;
  keywordMode?: KeywordMode;
  [key: string]: unknown;
}

export const KEYWORD_MODES: readonly KeywordMode[] = ['contains', 'not_contains'];
export const MAX_KEYWORD_SCAN_BYTES = 1024 * 1024;

export interface TcpConfig {
  host: string;
  port: number;
  [key: string]: unknown;
}

export interface DnsConfig {
  hostname: string;
  recordType: DnsRecordType;
  expectedValue?: string;
  [key: string]: unknown;
}

export interface SslConfig {
  host: string;
  port: number;
  warnDays: number;
  [key: string]: unknown;
}

export type MonitorConfig = HttpConfig | TcpConfig | DnsConfig | SslConfig;

export const DEFAULT_SSL_PORT = 443;
export const DEFAULT_SSL_WARN_DAYS = 30;
export const DNS_RECORD_TYPES: readonly DnsRecordType[] = [
  'A',
  'AAAA',
  'CNAME',
  'MX',
  'TXT',
  'NS',
];
