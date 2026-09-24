/** Canonical @ApiTags values — one per feature area, reused across controllers. */
export const SWAGGER_TAGS = {
  HEALTH: 'Health',
  AUTH: 'Auth',
  USERS: 'Users',
  WORKSPACES: 'Workspaces',
  MEMBERS: 'Members',
  INVITATIONS: 'Invitations',
  MONITORS: 'Monitors',
  CHECKS: 'Checks',
  INCIDENTS: 'Incidents',
  ANALYTICS: 'Analytics',
  MAINTENANCE_WINDOWS: 'Maintenance Windows',
  NOTIFICATIONS: 'Notifications',
  SSL: 'SSL',
  STATUS_PAGES: 'Status Pages',
  BILLING: 'Billing',
  INTERNAL: 'Internal',
} as const;
