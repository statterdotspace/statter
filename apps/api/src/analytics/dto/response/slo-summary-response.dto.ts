export class SloMonitorRow {
  monitorId!: string;
  monitorName!: string;
  projectId!: string;
  sloTargetPct!: number;
  actualUptimePct!: number;
  totalSeconds!: number;
  downSeconds!: number;
  errorBudgetSeconds!: number;
  errorBudgetRemainingSeconds!: number;
  errorBudgetBurnPct!: number;
  isBreaching!: boolean;
}

export class SloSummaryResponseDto {
  period!: string;
  from!: string;
  to!: string;
  averageUptimePct!: number;
  breachingCount!: number;
  monitors!: SloMonitorRow[];
}

export class IncidentKpiTrendPoint {
  bucket!: string;
  incidentCount!: number;
}

export class IncidentKpiResponseDto {
  period!: string;
  from!: string;
  to!: string;
  totalIncidents!: number;
  openIncidents!: number;
  resolvedIncidents!: number;
  mttrSeconds!: number | null;
  mtbfSeconds!: number | null;
  trend!: IncidentKpiTrendPoint[];
  previousPeriodIncidents!: number | null;
  incidentCountChangePct!: number | null;
}
