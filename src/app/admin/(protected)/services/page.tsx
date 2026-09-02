import { SetupNotice } from '@/components/admin/setup-notice';
import { ServicesEditor } from '@/components/admin/services-editor';
import { listAddons, listServices } from '@/lib/queries/services';
import { getBookingSettings } from '@/lib/queries/availability';

export const dynamic = 'force-dynamic';

export default async function AdminServicesPage() {
  const [services, addons, settings] = await Promise.all([
    listServices(),
    listAddons(),
    getBookingSettings(),
  ]);

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Services</h1>
      <p className="t-body measure mb-10">
        What customers can book, and the optional extras they can add. Prices here are what
        the booking form charges — nothing is hardcoded.
      </p>

      <ServicesEditor services={services} addons={addons} currency={settings.currency} />
    </div>
  );
}
