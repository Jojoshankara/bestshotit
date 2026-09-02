import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { SITE_URL } from '@/lib/env';
import type { Booking } from '@/lib/database.types';

export type AccountOutcome =
  | { ok: true; userId: string; setupUrl: string | null; created: boolean }
  | { ok: false; reason: 'not_configured' | 'error'; error?: string };

/**
 * Makes sure the customer behind a booking has an account, and returns a
 * one-time link for them to set a password.
 *
 * §22 forbids emailing a password, so nothing here ever generates or handles
 * one. Supabase's own recovery link is used instead: cryptographically random,
 * single-use, expiring, and never stored in plaintext by us — reusing the
 * auth architecture already in the project rather than inventing a token table
 * that would have to be secured all over again.
 *
 * Degrades honestly: with no service-role key this reports `not_configured`
 * and the booking proceeds without an account, rather than pretending.
 */
export async function ensureCustomerAccount(booking: Booking): Promise<AccountOutcome> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, reason: 'not_configured' };

  const email = booking.customer_email.trim().toLowerCase();

  try {
    // An existing profile means the person already has an account — a repeat
    // customer, or the studio owner booking themselves.
    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('email', email)
      .maybeSingle<{ id: string; role: string }>();

    let userId = existingProfile?.id ?? null;
    let created = false;

    if (!userId) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        // No password is ever set here; the customer chooses one via the link.
        email_confirm: true,
        user_metadata: { full_name: booking.customer_name },
      });
      if (error || !data.user) {
        return {
          ok: false,
          reason: 'error',
          error: error?.message ?? 'Could not create account.',
        };
      }
      userId = data.user.id;
      created = true;
    }

    // Promote to customer only from the default role. An admin who books a
    // shoot must never be demoted out of their own dashboard.
    if (!existingProfile || existingProfile.role === 'viewer') {
      await admin
        .from('profiles')
        .update({
          role: 'customer',
          full_name: booking.customer_name,
          phone: booking.customer_phone,
        })
        .eq('id', userId);
    }

    // Link the booking and its job to the account.
    await admin.from('bookings').update({ customer_id: userId }).eq('id', booking.id);
    await admin.from('jobs').update({ customer_id: userId }).eq('booking_id', booking.id);

    // Only a brand-new account needs a setup link; an existing customer signs
    // in with the password they already have.
    let setupUrl: string | null = null;
    if (created) {
      const { data: link } = await admin.auth.admin.generateLink({
        type: 'recovery',
        email,
        options: { redirectTo: `${SITE_URL}/account/set-password` },
      });
      setupUrl = link?.properties?.action_link ?? null;
    }

    return { ok: true, userId, setupUrl, created };
  } catch (error) {
    return {
      ok: false,
      reason: 'error',
      error: error instanceof Error ? error.message : 'Account setup failed.',
    };
  }
}
