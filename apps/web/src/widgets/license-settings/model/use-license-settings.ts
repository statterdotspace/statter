'use client';

import { useInstanceConfig } from '@/entities/instance';
import {
  LICENSE_FEATURE_LABELS,
  LICENSE_STATE_DESCRIPTIONS,
  LICENSE_STATE_LABELS,
  LICENSE_WARNING_STATES,
  useLicenseStatus,
} from '@/entities/license';

export const useLicenseSettings = () => {
  const { config } = useInstanceConfig();
  const query = useLicenseStatus();
  const status = query.data;

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    edition: status?.edition ?? config.edition,
    status,
    stateLabel: status ? LICENSE_STATE_LABELS[status.state] : '',
    stateDescription: status ? LICENSE_STATE_DESCRIPTIONS[status.state] : '',
    needsAttention: status ? LICENSE_WARNING_STATES.includes(status.state) : false,
    isLicensed: status?.edition === 'enterprise',
    hasStoredLicense: !!status?.fingerprint,
    features: (status?.features ?? []).map((feature) => ({
      key: feature,
      label: LICENSE_FEATURE_LABELS[feature] ?? feature,
    })),
  };
};
