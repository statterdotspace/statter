'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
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
import { Textarea } from '@statter/ui/components/textarea';
import { useCreateStatusPage } from '../model/use-create-status-page';

interface CreateStatusPageDialogProps {
  workspaceSlug: string;
  disabled?: boolean;
  disabledReason?: string;
}

const CreateStatusPageDialog = ({
  workspaceSlug,
  disabled,
  disabledReason,
}: CreateStatusPageDialogProps) => {
  const router = useRouter();
  const create = useCreateStatusPage((statusPage) => {
    router.push(`/${workspaceSlug}/status/${statusPage.id}`);
  });

  const { errors } = create.form.formState;

  return (
    <Dialog open={create.isOpen} onOpenChange={create.handleOpenChange}>
      <DialogTrigger
        render={<Button size="lg" variant="outline" disabled={disabled} title={disabledReason} />}
      >
        <Plus className="size-4" />
        New status page
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create a status page</DialogTitle>
        </DialogHeader>

        <form
          id="create-status-page-form"
          className="space-y-3 px-6 py-5"
          onSubmit={create.handleSubmit}
        >
          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="create-sp-name"
              hint="An internal name for this status page, used to identify it in the dashboard."
            >
              Name
            </FieldLabel>
            <Input
              id="create-sp-name"
              placeholder="Acme Platform"
              {...create.form.register('name')}
            />
            {errors.name ? <p className="text-destructive text-xs">{errors.name.message}</p> : null}
          </div>

          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="create-sp-slug"
              hint="The public address for the page, used as /status/<address>. Leave empty to generate one from the name."
            >
              Address
            </FieldLabel>
            <Input
              id="create-sp-slug"
              placeholder="acme-platform"
              {...create.form.register('slug')}
            />
            <p className="text-muted-foreground text-xs">
              Leave empty to generate one from the name. Used as /status/&lt;address&gt;.
            </p>
            {errors.slug ? <p className="text-destructive text-xs">{errors.slug.message}</p> : null}
          </div>

          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="create-sp-headline"
              hint="The title shown at the top of the public status page."
            >
              Headline
            </FieldLabel>
            <Input
              id="create-sp-headline"
              placeholder="Acme Platform status"
              {...create.form.register('headline')}
            />
          </div>

          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="create-sp-description"
              hint="A short intro shown under the headline to tell visitors what this page covers."
            >
              Description
            </FieldLabel>
            <Textarea
              id="create-sp-description"
              className="min-h-20"
              placeholder="What this page covers"
              {...create.form.register('description')}
            />
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => create.handleOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-status-page-form" disabled={create.isSubmitting}>
            {create.isSubmitting ? 'Creating...' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { CreateStatusPageDialog };
