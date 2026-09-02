import { SetupNotice } from '@/components/admin/setup-notice';
import { EnquiriesList } from '@/components/admin/enquiries-list';
import { getEnquiryCounts, listContactSubmissions } from '@/lib/queries/contact';

export const dynamic = 'force-dynamic';

export default async function AdminEnquiriesPage() {
  const [{ submissions }, counts] = await Promise.all([
    listContactSubmissions(),
    getEnquiryCounts(),
  ]);

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Enquiries</h1>
      <p className="t-body measure mb-10">
        Messages sent through the contact form. Opening one marks it as read.
      </p>

      <EnquiriesList submissions={submissions} unread={counts.unread} />
    </div>
  );
}
