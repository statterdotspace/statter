export const alertingRowId = (kind: 'rule' | 'policy' | 'rotation', id: string) =>
  `alerting-${kind}-${id}`;

export const ALERTING_ROW_FOCUS_CLASS =
  'scroll-mt-6 data-focused:border-ring data-focused:ring-2 data-focused:ring-ring/40';
