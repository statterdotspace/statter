'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { CreateTagDialog, DeleteTagDialog, useDeleteTag } from '@/features/tag';
import { useTags } from '@/entities/tag';
import { Button } from '@statter/ui/components/button';
import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { TagList } from '@/widgets/tags';

const TagsPageClient = () => {
  const tagsQuery = useTags();
  const [createOpen, setCreateOpen] = useState(false);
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
        <TagList
          tags={tagsQuery.data ?? []}
          isLoading={tagsQuery.isLoading}
          onDelete={deleteTag.openForDelete}
        />
      </PageContent>

      <CreateTagDialog open={createOpen} onOpenChange={setCreateOpen} />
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
