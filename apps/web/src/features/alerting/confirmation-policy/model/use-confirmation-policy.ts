'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getDefaultRegionConfirmations, resolveRequiredRegionConfirmations } from '@statter/utils';
import { getErrorMessage, monitorApi, workspaceApi } from '@/shared/api';

/** `auto` is the default rule; the numbered options pin it. */
export type ConfirmationPolicyValue = 'auto' | '1' | '2' | '3' | '4';

export interface ConfirmationPolicyOption {
  value: ConfirmationPolicyValue;
  label: string;
}

/**
 * The workspace's multi-region confirmation rule: how many regions must
 * independently see a monitor down before an incident opens.
 *
 * The rule is always clamped to how many regions a monitor actually has, so a
 * single-region monitor keeps behaving exactly as it did — which is what the
 * explanation under the control says.
 */
export const useConfirmationPolicy = () => {
  const queryClient = useQueryClient();

  const workspaceQuery = useQuery({
    queryKey: ['workspace-current'],
    queryFn: () => workspaceApi.getCurrent(),
  });

  const capabilitiesQuery = useQuery({
    queryKey: ['monitors', 'region-capabilities'],
    queryFn: () => monitorApi.regionCapabilities(),
    staleTime: 5 * 60 * 1000,
  });

  const configured = workspaceQuery.data?.alertingSettings?.requiredRegionConfirmations ?? null;
  const maxRegions = Math.max(1, capabilitiesQuery.data?.maxRegions ?? 1);

  const updateMutation = useMutation({
    mutationFn: (value: ConfirmationPolicyValue) =>
      workspaceApi.updateCurrent({
        alertingSettings: {
          requiredRegionConfirmations: value === 'auto' ? null : Number(value),
        },
      }),
    onSuccess: async () => {
      toast.success('Confirmation policy updated');
      await queryClient.invalidateQueries({ queryKey: ['workspace-current'] });
      await queryClient.invalidateQueries({ queryKey: ['monitors', 'region-capabilities'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const options: ConfirmationPolicyOption[] = [
    { value: 'auto', label: 'Automatic (recommended)' },
    ...Array.from({ length: maxRegions }, (_, index) => {
      const count = index + 1;
      return {
        value: String(count) as ConfirmationPolicyValue,
        label: `${count} region${count === 1 ? '' : 's'}`,
      };
    }),
  ];

  const description =
    configured === null
      ? `Automatic: a monitor watched from one region opens an incident on its own (${getDefaultRegionConfirmations(1)} confirmation), and a monitor watched from two or more regions needs ${getDefaultRegionConfirmations(2)} of them to agree.`
      : `Every monitor needs ${configured} region${configured === 1 ? '' : 's'} to confirm a failure — never more than it is actually checked from, so a monitor with fewer regions falls back to all of them.`;

  return {
    value: (configured === null ? 'auto' : String(configured)) as ConfirmationPolicyValue,
    options,
    description,
    /** A worked example on the widest monitor the plan allows. */
    example: {
      regions: maxRegions,
      needed: resolveRequiredRegionConfirmations(configured, maxRegions),
    },
    /** True while the workspace uses the built-in rule instead of a pinned number. */
    isAutomatic: configured === null,
    /** True when the plan only allows one region — the policy changes nothing. */
    isSingleRegionPlan: maxRegions <= 1,
    isLoading: workspaceQuery.isLoading || capabilitiesQuery.isLoading,
    isSaving: updateMutation.isPending,
    save: (value: ConfirmationPolicyValue) => updateMutation.mutate(value),
  };
};
