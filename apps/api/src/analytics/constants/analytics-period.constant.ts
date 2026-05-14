export const ANALYTICS_PERIOD = {
  ONE_DAY: '1d',
  SEVEN_DAYS: '7d',
  THIRTY_DAYS: '30d',
  NINETY_DAYS: '90d',
} as const

export type AnalyticsPeriod = typeof ANALYTICS_PERIOD[keyof typeof ANALYTICS_PERIOD]