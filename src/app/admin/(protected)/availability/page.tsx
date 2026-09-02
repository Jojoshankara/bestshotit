import { SetupNotice } from '@/components/admin/setup-notice';
import { AvailabilityCalendar } from '@/components/admin/availability-calendar';
import {
  getBookingSettings,
  listAvailabilityBlocks,
  listAvailabilityDays,
  listBookedDates,
} from '@/lib/queries/availability';
import { addDaysIso, todayIso } from '@/lib/calendar';

export const dynamic = 'force-dynamic';

export default async function AdminAvailabilityPage() {
  // A generous window so the admin can page through months without a
  // round trip per month.
  const from = addDaysIso(todayIso(), -60);
  const to = addDaysIso(todayIso(), 400);

  const [settings, days, blocks, booked] = await Promise.all([
    getBookingSettings(),
    listAvailabilityDays(from, to),
    listAvailabilityBlocks(),
    listBookedDates(from, to),
  ]);

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Availability</h1>
      <p className="t-body measure mb-10">
        Dates customers can book. Anything not set here follows the default under Pricing
        &amp; rules. Dates held by a confirmed booking cannot be edited from this page.
      </p>

      <AvailabilityCalendar
        settings={settings}
        days={days}
        blocks={blocks}
        bookedDates={booked}
      />
    </div>
  );
}
