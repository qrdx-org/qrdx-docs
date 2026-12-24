import { source } from '@/lib/source';
import { DocsShell } from '@/components/site/DocsShell';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  return <DocsShell tree={source.getPageTree()}>{children}</DocsShell>;
}
