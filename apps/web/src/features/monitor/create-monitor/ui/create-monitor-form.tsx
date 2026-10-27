'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@statter/ui/components/button';
import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { MonitorFormFields } from '../../shared/ui/monitor-form-fields';
import { useUnsavedGuard } from '../../shared/model/use-unsaved-guard';
import { useCreateMonitor } from '../model/use-create-monitor';

const CreateMonitorForm = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const createMonitor = useCreateMonitor();

  useUnsavedGuard({ isDirty: createMonitor.isDirty });

  return (
    <PageContainer>
      <PageHeader>
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/${params.workspaceSlug}/monitors`} />}
          >
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <PageTitle>Create Monitor</PageTitle>
        </div>
      </PageHeader>

      <PageContent>
        <form id="create-monitor-form" onSubmit={createMonitor.handleSubmit}>
          <MonitorFormFields form={createMonitor.form} idPrefix="create-monitor" />

          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={createMonitor.handleCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMonitor.isSubmitting}>
              {createMonitor.isSubmitting ? 'Adding...' : 'Add monitor'}
            </Button>
          </div>
        </form>
      </PageContent>
    </PageContainer>
  );
};

export { CreateMonitorForm };
