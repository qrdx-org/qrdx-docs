import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findNeighbour } from 'fumadocs-core/page-tree';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { DocsBody, DocsPage, MarkdownCopyButton, ViewOptionsPopover } from 'fumadocs-ui/layouts/notebook/page';
import { RememberPage } from '@/components/search';
import { getMDXComponents } from '@/components/mdx';
import { PageHead, PageNav } from '@/components/site/PageParts';
import { getPageImageUrl, getPageMarkdownUrl, gitConfig } from '@/lib/shared';
import { source } from '@/lib/source';

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const MDX = page.data.body;
  const markdownUrl = getPageMarkdownUrl(page).url;
  const words = (await page.data.getText('processed')).split(/\s+/).length;
  const { previous, next } = findNeighbour(source.getPageTree(), page.url);
  const card = (item: typeof next) => (item ? { url: item.url, name: String(item.name), description: source.getPages().find((p) => p.url === item.url)?.data.description } : undefined);

  return (
    <DocsPage toc={page.data.toc} full={page.data.full} breadcrumb={{ enabled: false }} footer={{ enabled: false }} tableOfContent={{ style: 'clerk' }}>
      <RememberPage title={page.data.title} />
      <PageHead title={page.data.title} description={page.data.description} minutes={Math.max(1, Math.round(words / 220))} open={page.data.open && page.data.openUrl ? { label: page.data.open, href: page.data.openUrl } : undefined}>
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover markdownUrl={markdownUrl} githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/content/docs/${page.path}`} />
      </PageHead>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
      <PageNav previous={card(previous)} next={card(next)} />
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  return {
    title: page.data.title,
    description: page.data.description,
    openGraph: {
      images: getPageImageUrl(page).url,
    },
  };
}
