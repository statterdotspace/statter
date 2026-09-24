import { source } from '@/lib/source';
import { baseOptions } from '@/lib/layout.shared';
import { DocsGlassLayout } from '@/components/docs-layout';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  return (
    <DocsGlassLayout tree={source.getPageTree()} base={baseOptions()}>
      {children}
    </DocsGlassLayout>
  );
}
