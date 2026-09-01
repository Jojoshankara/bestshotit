import { Tabs } from '@/components/admin/tabs';
import { SetupNotice } from '@/components/admin/setup-notice';
import { PageEditor } from '@/components/admin/page-editor';
import { getPage } from '@/lib/queries/pages';

export const dynamic = 'force-dynamic';

export default async function AdminPagesPage() {
  const [home, about, contact] = await Promise.all([
    getPage('home'),
    getPage('about'),
    getPage('contact'),
  ]);

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Pages</h1>
      <p className="t-body measure mb-10">
        Edit the copy, order and visibility of each section. Changes appear on the public
        site as soon as they are saved.
      </p>

      <Tabs
        tabs={[
          {
            id: 'home',
            label: 'Home',
            panel: <PageEditor slug="home" sections={home.sections} />,
          },
          {
            id: 'about',
            label: 'About',
            panel: <PageEditor slug="about" sections={about.sections} />,
          },
          {
            id: 'contact',
            label: 'Contact',
            panel: <PageEditor slug="contact" sections={contact.sections} />,
          },
        ]}
      />
    </div>
  );
}
