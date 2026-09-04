import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SetupNotice } from '@/components/admin/setup-notice';
import { BookingDetail } from '@/components/admin/booking-detail';
import { getAdminBooking } from '@/lib/queries/jobs';

export const dynamic = 'force-dynamic';

export default async function AdminBookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getAdminBooking(id);
  if (!detail) notFound();

  return (
    <div>
      <SetupNotice />

      <Link href="/admin/bookings" className="link-underline t-small">
        ← All bookings
      </Link>

      <h1 className="t-h1 mt-6 mb-2">{detail.booking.customer_name}</h1>
      <p className="t-body measure mb-8" style={{ color: 'var(--text-muted)' }}>
        Everything submitted with this booking, and how to move it forward.
      </p>

      <BookingDetail detail={detail} />
    </div>
  );
}
