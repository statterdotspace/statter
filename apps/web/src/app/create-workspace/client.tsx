import { CreateWorkspaceForm } from '@/features/workspace';

const CreateWorkspacePageClient = () => {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-12">
      <section className="w-full max-w-lg overflow-hidden rounded-lg border border-border bg-background p-4">
        <CreateWorkspaceForm variant="page" />
      </section>
    </main>
  );
};

export { CreateWorkspacePageClient };
