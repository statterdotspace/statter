'use client';

import { Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import type { Project } from '@/entities';
import { projectApi } from '@/shared/api';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { MonitorFormFields } from '../../shared/ui/monitor-form-fields';
import { useCreateMonitor } from '../model/use-create-monitor';

interface CreateMonitorDialogProps {
  projectId?: string;
  projectName?: string;
}

const CreateMonitorDialog = ({ projectId, projectName }: CreateMonitorDialogProps) => {
  const createMonitor = useCreateMonitor({ projectId });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'for-monitor-select'],
    queryFn: () => projectApi.list({ page: 1, perPage: 100 }),
    enabled: !projectId,
  });

  const projects: Project[] = projectsQuery.data?.data ?? [];

  const NO_PROJECT_VALUE = '__none__';

  const projectField = (
    <div className="flex flex-col gap-1.5">
      <FieldLabel
        htmlFor="create-monitor-project"
        hint="Optional. Group this monitor under a project to organise it and to scope member access. You can add it to a project later."
      >
        Project (optional)
      </FieldLabel>
      {projectId ? (
        <Input id="create-monitor-project" value={projectName ?? 'Current project'} disabled />
      ) : (
        <Select
          items={{
            [NO_PROJECT_VALUE]: 'No project',
            ...Object.fromEntries(projects.map((m) => [m.id, m.name])),
          }}
          value={createMonitor.form.watch('projectId') || NO_PROJECT_VALUE}
          onValueChange={(value) => {
            createMonitor.form.setValue('projectId', value === NO_PROJECT_VALUE ? '' : value, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }}
        >
          <SelectTrigger id="create-monitor-project" className="w-full">
            <SelectValue placeholder="No project" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={NO_PROJECT_VALUE}>No project</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
    </div>
  );

  return (
    <Dialog open={createMonitor.isOpen} onOpenChange={createMonitor.handleOpenChange}>
      <DialogTrigger render={<Button size="lg" className="gap-2" />}>
        <Plus className="size-4" />
        Add monitor
      </DialogTrigger>

      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Create Monitor</DialogTitle>
        </DialogHeader>

        <form id="create-monitor-form" className="px-6 py-5" onSubmit={createMonitor.handleSubmit}>
          <MonitorFormFields
            form={createMonitor.form}
            idPrefix="create-monitor"
            projectSlot={projectField}
          />
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => createMonitor.handleOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-monitor-form" disabled={createMonitor.isSubmitting}>
            {createMonitor.isSubmitting ? 'Adding...' : 'Add monitor'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { CreateMonitorDialog };
