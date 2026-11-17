'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import {
  CreateTagDialog,
  DeleteTagDialog,
  EditTagDialog,
  useDeleteTag,
  useEditTag,
} from '@/features/tag';
import { useTags } from '@/entities/tag';
import { Button } from '@statter/ui/components/button';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { TagList } from '@/widgets/tags';

const TagsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const tagsQuery = useTags();
  const [createOpen, setCreateOpen] = useState(false);
  const editTag = useEditTag();
  const deleteTag = useDeleteTag();

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Tags</PageTitle>
        <Button size="lg" className="gap-2" onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" />
          Create tag
        </Button>
      </PageHeader>
      <PageContent className="flex flex-col gap-4">
        <PageDescription>
          Labels that group monitors across the workspace — filter by a tag anywhere a monitor list
          appears.
        </PageDescription>

        <TagList
          tags={tagsQuery.data ?? []}
          isLoading={tagsQuery.isLoading}
          workspaceSlug={params.workspaceSlug}
          onEdit={editTag.openForEdit}
          onDelete={deleteTag.openForDelete}
        />
      </PageContent>

      <CreateTagDialog open={createOpen} onOpenChange={setCreateOpen} />
      <EditTagDialog
        open={editTag.isOpen}
        onOpenChange={editTag.handleOpenChange}
        form={editTag.form}
        onSubmit={editTag.submit}
        isSubmitting={editTag.isSubmitting}
      />
      <DeleteTagDialog
        isOpen={deleteTag.isOpen}
        tag={deleteTag.tag}
        onOpenChange={deleteTag.handleOpenChange}
        onConfirm={deleteTag.handleConfirm}
        isSubmitting={deleteTag.isSubmitting}
      />
    </PageContainer>
  );
};

export { TagsPageClient };
