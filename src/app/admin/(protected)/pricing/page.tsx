import { SetupNotice } from '@/components/admin/setup-notice';
import { BookingSettingsEditor } from '@/components/admin/booking-settings-editor';
import { getBookingSettings } from '@/lib/queries/availability';

export const dynamic = 'force-dynamic';

export default async function AdminPricingPage() {
  const settings = await getBookingSettings();

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Pricing &amp; rules</h1>
      <p className="t-body measure mb-10">
        Deposit, premium-date surcharge and how far ahead customers may book. Service prices
        themselves live under Services.
      </p>

      <BookingSettingsEditor settings={settings} />
    </div>
  );
}
