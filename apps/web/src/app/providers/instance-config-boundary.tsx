import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import { instanceApi } from '@/shared/api';
import { INSTANCE_CONFIG_QUERY_KEY } from '@/entities/instance';

/**
 * Seeds the instance config for pages that need it on first paint (sign-in, sign-up), so they do
 * not flash cloud defaults. Other pages read it lazily with `useInstanceConfig()`.
 */
const InstanceConfigBoundary = async ({ children }: { children: React.ReactNode }) => {
  const queryClient = new QueryClient();
  queryClient.setQueryData(INSTANCE_CONFIG_QUERY_KEY, await instanceApi.getConfigOnServer());

  return <HydrationBoundary state={dehydrate(queryClient)}>{children}</HydrationBoundary>;
};

export { InstanceConfigBoundary };
