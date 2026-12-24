export const ROUTES = {
  SIGN_IN: '/sign-in',
  SIGN_UP: '/sign-up',
  CREATE_WORKSPACE: '/create-workspace',
  SESSION_EXPIRED: '/session-expired',
} as const;

export const DOCS = {
  ALERTING: '#',
  ANALYTICS: '#',
  STATUS_PAGES: '#',
  WEBHOOKS: '#',
} as const;

export const PUBLISH_INCIDENT_PARAM = 'publish';
export const PUBLISH_MONITOR_PARAM = 'publishMonitor';

interface StatusPagePublishHrefParams {
  workspaceSlug: string;
  statusPageId: string;
  incidentId: string;
  monitorId: string;
}

export const statusPagePublishHref = ({
  workspaceSlug,
  statusPageId,
  incidentId,
  monitorId,
}: StatusPagePublishHrefParams) => {
  const params = new URLSearchParams({
    [PUBLISH_INCIDENT_PARAM]: incidentId,
    [PUBLISH_MONITOR_PARAM]: monitorId,
  });

  return `/${workspaceSlug}/status/${statusPageId}/incidents?${params.toString()}`;
};
