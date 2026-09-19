import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Statter Status',
  description: 'Public status pages hosted by Statter.',
};

/**
 * The shared status host has no page at the root — a real page always lives at
 * `/status/<slug>` (or on its own custom domain, rewritten there by the
 * middleware). This is just a neutral placeholder for anyone hitting the apex.
 */
export default function RootPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 text-center">
      <div>
        <h1 className="text-lg font-semibold text-neutral-900">Statter Status</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Open a status page using its address, e.g. <code>/status/your-page</code>.
        </p>
      </div>
    </main>
  );
}
