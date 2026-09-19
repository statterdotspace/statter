import type { RequestPhase } from '../model/types';

/** Rendered left to right, in the order a request actually spends its time. */
export const requestPhaseOrder: RequestPhase[] = ['dns', 'tcp', 'tls', 'ttfb', 'transfer'];

export const requestPhaseLabel: Record<RequestPhase, string> = {
  dns: 'DNS',
  tcp: 'TCP',
  tls: 'TLS',
  ttfb: 'First byte',
  transfer: 'Transfer',
};

/** What each layer actually is, for the tooltip beside the bar. */
export const requestPhaseHint: Record<RequestPhase, string> = {
  dns: 'Resolving the hostname.',
  tcp: 'Opening the TCP connection.',
  tls: 'The TLS handshake on top of the socket.',
  ttfb: 'Waiting for the server to start answering — usually your application.',
  transfer: 'Downloading the response body.',
};

/** Distinct colours so a stacked bar stays readable at small sizes. */
export const requestPhaseColor: Record<RequestPhase, string> = {
  dns: 'var(--chart-1)',
  tcp: 'var(--chart-2)',
  tls: 'var(--chart-3)',
  ttfb: 'var(--chart-4)',
  transfer: 'var(--chart-5)',
};

export const isRequestPhase = (value: string): value is RequestPhase =>
  (requestPhaseOrder as string[]).includes(value);
