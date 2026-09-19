import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Textarea } from '@statter/ui/components/textarea';
import type { ProjectFormValues } from '../model/types';

interface ProjectFormFieldsProps {
  form: UseFormReturn<ProjectFormValues>;
  idPrefix: string;
}

const ProjectFormFields = ({ form, idPrefix }: ProjectFormFieldsProps) => {
  return (
    <>
      <div className="flex flex-col gap-1">
        <FieldLabel
          htmlFor={`${idPrefix}-name`}
          hint="A short name for the project. Monitors and dashboards are grouped under it across the app."
        >
          Project name
        </FieldLabel>
        <Input id={`${idPrefix}-name`} placeholder="Project name" {...form.register('name')} />
      </div>

      <div className="flex flex-col gap-1">
        <FieldLabel
          htmlFor={`${idPrefix}-description`}
          hint="Optional context about what this project covers. Only visible to your team."
        >
          Description
        </FieldLabel>
        <Textarea
          id={`${idPrefix}-description`}
          className="min-h-20"
          placeholder="Description"
          {...form.register('description')}
        />
      </div>
    </>
  );
};

export { ProjectFormFields };
