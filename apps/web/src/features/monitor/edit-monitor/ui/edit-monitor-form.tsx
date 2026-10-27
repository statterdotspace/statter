'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@statter/ui/components/button';
import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { MonitorFormFields } from '../../shared/ui/monitor-form-fields';
import { useUnsavedGuard } from '../../shared/model/use-unsaved-guard';
import { useEditMonitor } from '../model/use-edit-monitor';

interface EditMonitorFormProps {
  monitorId: string;
}

const EditMonitorForm = ({ monitorId }: EditMonitorFormProps) => {
  const params = useParams<{ workspaceSlug: string }>();
  const editMonitor = useEditMonitor({ monitorId });

  useUnsavedGuard({ isDirty: editMonitor.isDirty });

  const backHref = `/${params.workspaceSlug}/monitors`;

  return (
    <PageContainer>
      <PageHeader>
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="outline" nativeButton={false} render={<Link href={backHref} />}>
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <PageTitle>Edit Monitor</PageTitle>
        </div>
      </PageHeader>

      <PageContent>
        {editMonitor.isLoading ? (
          <p className="text-muted-foreground text-sm">Loading monitor...</p>
        ) : editMonitor.isNotFound || !editMonitor.monitor ? (
          <p className="text-muted-foreground text-sm">Monitor not found.</p>
        ) : (
          <form id="edit-monitor-form" onSubmit={editMonitor.handleSubmit}>
            <MonitorFormFields
              form={editMonitor.form}
              idPrefix="edit-monitor"
              excludeMonitorId={monitorId}
            />

            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={editMonitor.handleCancel}>
                Cancel
              </Button>
              <Button type="submit" disabled={editMonitor.isSubmitting}>
                {editMonitor.isSubmitting ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </form>
        )}
      </PageContent>
    </PageContainer>
  );
};

export { EditMonitorForm };
