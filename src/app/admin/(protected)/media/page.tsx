import { SetupNotice } from '@/components/admin/setup-notice';
import { MediaLibrary } from '@/components/admin/media-library';
import { listMedia } from '@/lib/queries/media';

export const dynamic = 'force-dynamic';

export default async function AdminMediaPage() {
  const { assets } = await listMedia({ pageSize: 24 });

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Media Library</h1>
      <p className="t-body measure mb-10">
        Every uploaded image, animation and video. Select an asset to edit its alt text or
        remove it.
      </p>

      <MediaLibrary initialAssets={assets} />
    </div>
  );
}
