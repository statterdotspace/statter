'use client';

import { useStatusPageGeneral } from '@/features/status-page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';
import { Textarea } from '@statter/ui/components/textarea';

interface PageDetailsSectionProps {
  form: ReturnType<typeof useStatusPageGeneral>['form'];
}

const PageDetailsSection = ({ form }: PageDetailsSectionProps) => {
  const { errors } = form.formState;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Page details</CardTitle>
        <CardDescription>How the page introduces itself to visitors.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="general-name">Name</Label>
          <Input id="general-name" {...form.register('name')} />
          {errors.name ? <p className="text-destructive text-xs">{errors.name.message}</p> : null}
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="general-slug">Address</Label>
          <Input id="general-slug" {...form.register('slug')} />
          <p className="text-muted-foreground text-xs">
            Changing this breaks existing links to /status/&lt;address&gt;.
          </p>
          {errors.slug ? <p className="text-destructive text-xs">{errors.slug.message}</p> : null}
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="general-headline">Headline</Label>
          <Input id="general-headline" {...form.register('headline')} />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="general-description">Description</Label>
          <Textarea
            id="general-description"
            className="min-h-20"
            {...form.register('description')}
          />
        </div>
      </CardContent>
    </Card>
  );
};

export { PageDetailsSection };
