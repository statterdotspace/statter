import { EditMonitorForm } from '@/features/monitor';

interface EditMonitorPageProps {
  params: Promise<{ workspaceSlug: string; monitorId: string }>;
}

export default async function EditMonitorPage({ params }: EditMonitorPageProps) {
  const { monitorId } = await params;

  return <EditMonitorForm monitorId={monitorId} />;
}
