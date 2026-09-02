import type { Metadata } from 'next';
import { BookingForm } from '@/components/public/booking-form';
import { getBookingPageData } from '@/lib/queries/booking';

export const metadata: Metadata = {
  title: 'Book a shoot',
  description: 'Choose your services and a date, and tell us about your project.',
};

// Availability changes with every booking, so this must never be cached.
export const dynamic = 'force-dynamic';

export default async function BookPage() {
  const data = await getBookingPageData();

  return (
    <div className="page section">
      <h1 className="t-h1 mb-3">Book a shoot</h1>
      <p className="t-body measure mb-12">
        Choose what you need, pick a date, and tell us about the project. We will confirm
        availability and send a payment link to secure it.
      </p>

      <BookingForm data={data} />
    </div>
  );
}
