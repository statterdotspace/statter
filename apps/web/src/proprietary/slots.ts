// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Plug, ScrollText } from 'lucide-react';
import {
  integrationProviderMeta,
  useAllIntegrationTargets,
} from '@/proprietary/entities/integration';
import type { EnterpriseSlots } from '@/shared/lib/enterprise-slots';

/** Wired into the core UI by `app/enterprise-slots-provider.tsx`. */
export const enterpriseSlots: EnterpriseSlots = {
  navLinks: [
    { name: 'Integrations', segment: 'integrations', icon: Plug, after: 'Alerting' },
    { name: 'Audit log', segment: 'audit-log', icon: ScrollText, after: 'API keys' },
  ],
  useIssueTrackerTargetOptions: () => {
    const { data } = useAllIntegrationTargets();

    return {
      options: (data ?? []).map((target) => ({
        id: target.id,
        label: target.provider
          ? `${target.name} · ${integrationProviderMeta[target.provider].name}`
          : target.name,
      })),
    };
  },
};
