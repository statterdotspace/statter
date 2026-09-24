/** One layer of the request, aggregated over the selected window. */
export class WaterfallPhase {
  /** `dns` | `tcp` | `tls` | `ttfb` | `transfer` */
  phase!: string;
  avgMs!: number | null;
  p50Ms!: number | null;
  p95Ms!: number | null;
  p99Ms!: number | null;
  /** Share of the average total request time, 0–100. */
  sharePct!: number;
}

/**
 * The phase breakdown for a monitor. One number tells you something is wrong;
 * five tell you what to go and fix.
 */
export class RequestWaterfallResponse {
  from!: string;
  to!: string;
  /** Checks that carried phase timings — non-HTTP checks are excluded. */
  sampledChecks!: number;
  avgTotalMs!: number | null;
  phases!: WaterfallPhase[];
}
