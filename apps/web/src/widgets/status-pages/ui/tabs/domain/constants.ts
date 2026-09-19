import type { StatusPageDomainStatus } from '@/entities/status-page';

const STATUS_COPY: Record<StatusPageDomainStatus, { label: string; hint: string }> = {
  none: { label: 'Not configured', hint: 'Your page is served from the shared address.' },
  pending: {
    label: 'Awaiting DNS',
    hint: 'Add both records below. We re-check every 10 minutes.',
  },
  verifying: {
    label: 'Verifying',
    hint: 'Some records are visible. DNS changes can take a few hours to propagate.',
  },
  active: {
    label: 'Active',
    hint: 'The domain is verified and a TLS certificate is managed for it automatically.',
  },
  failed: { label: 'Failed', hint: 'We could not verify the records. Check them and retry.' },
};

export { STATUS_COPY };
