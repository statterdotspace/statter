'use client';

import { useEffect, useState } from 'react';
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
import { ListFooterBar } from '@/shared/ui/list-footer-bar';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { TagList } from '@/widgets/tags';

const PER_PAGE = 25;

const TagsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const tagsQuery = useTags();
  const [createOpen, setCreateOpen] = useState(false);
  const editTag = useEditTag();
  const deleteTag = useDeleteTag();
  const [page, setPage] = useState(1);

  const tags = tagsQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(tags.length / PER_PAGE));
  const pageTags = tags.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  return (
    <PageContainer>
      <PageHeader>
        <div className="flex min-w-0 items-baseline gap-2">
          <PageTitle>Tags</PageTitle>
          {tagsQuery.data ? (
            <span className="text-sm text-muted-foreground tabular-nums">{tags.length}</span>
          ) : null}
        </div>
        <Button size="lg" className="gap-2" onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" />
          Create tag
        </Button>
      </PageHeader>
      <PageContent className="flex flex-col gap-3">
        <PageDescription className="text-xs text-muted-foreground">
          Labels that group monitors across the workspace — filter by a tag anywhere a monitor list
          appears.
        </PageDescription>

        <TagList
          tags={pageTags}
          isLoading={tagsQuery.isLoading}
          workspaceSlug={params.workspaceSlug}
          onEdit={editTag.openForEdit}
          onDelete={deleteTag.openForDelete}
        />

        {tags.length > 0 ? (
          <ListFooterBar
            selectedCount={0}
            itemLabel="tags"
            page={page}
            perPage={PER_PAGE}
            total={tags.length}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        ) : null}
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
