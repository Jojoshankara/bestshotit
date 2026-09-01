import { isSupabaseConfigured } from '@/lib/env';

/**
 * Shown across the admin when no Supabase project is attached. The editors stay
 * visible so the interface can be reviewed, but nothing pretends to save.
 */
export function SetupNotice() {
  if (isSupabaseConfigured()) return null;

  return (
    <div
      role="status"
      className="mb-10 border-l-2 px-4 py-3"
      style={{ borderColor: '#a8332a', background: 'var(--surface-sunken)' }}
    >
      <p className="t-small font-medium">Supabase is not connected.</p>
      <p className="t-small mt-1" style={{ color: 'var(--text-muted)' }}>
        The public site is rendering its built-in defaults and nothing here can be saved
        yet. Copy <code>.env.example</code> to <code>.env.local</code>, fill in the project
        URL and anon key, then run the three files in <code>supabase/migrations/</code>.
        Full steps are in the README.
      </p>
    </div>
  );
}
