import { SiteFooter } from '@/components/site/Footer';
import { SiteHeader } from '@/components/site/Header';

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
    </>
  );
}
