'use server';

import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { requireAdminAction, NotAuthorizedError } from '@/lib/auth';
import { addonSchema, fieldErrors, serviceSchema } from '@/lib/validation';
import { revalidateBooking } from '@/lib/revalidate';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';

/**
 * Server Functions are reachable by direct POST, so each entry point
 * re-checks the admin session rather than trusting the /admin layout gate.
 */
async function guard(): Promise<ActionResult | null> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);
  try {
    await requireAdminAction();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }
  return null;
}

export async function saveService(input: unknown): Promise<ActionResult<{ id: string }>> {
  const denied = await guard();
  if (denied) return denied;

  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { id, price, ...rest } = parsed.data;
  const row = { ...rest, price_minor: price };

  if (id) {
    const { error } = await supabase.from('services').update(row).eq('id', id);
    if (error) return failure(describeDbError(error));
    revalidateBooking();
    return success('Service saved.', { id });
  }

  // New services go to the end of the list.
  const { count } = await supabase
    .from('services')
    .select('id', { count: 'exact', head: true });

  const { data, error } = await supabase
    .from('services')
    .insert({ ...row, sort_order: count ?? 0 })
    .select('id')
    .single<{ id: string }>();

  if (error || !data) return failure(describeDbError(error));
  revalidateBooking();
  return success('Service created.', { id: data.id });
}

export async function deleteService(id: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  // booking_services.service_id is ON DELETE SET NULL and every line item
  // snapshots its name and price, so deleting a service cannot alter or
  // orphan an existing booking's totals.
  const { error } = await supabase.from('services').delete().eq('id', id);
  if (error) return failure(describeDbError(error));

  revalidateBooking();
  return success('Service deleted.');
}

export async function reorderServices(orderedIds: string[]): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  for (const [index, id] of orderedIds.entries()) {
    const { error } = await supabase
      .from('services')
      .update({ sort_order: index })
      .eq('id', id);
    if (error) return failure(describeDbError(error));
  }

  revalidateBooking();
  return success('Order saved.');
}

export async function saveAddon(input: unknown): Promise<ActionResult<{ id: string }>> {
  const denied = await guard();
  if (denied) return denied;

  const parsed = addonSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { id, price, ...rest } = parsed.data;
  const row = { ...rest, price_minor: price };

  if (id) {
    const { error } = await supabase.from('service_addons').update(row).eq('id', id);
    if (error) return failure(describeDbError(error));
    revalidateBooking();
    return success('Add-on saved.', { id });
  }

  const { count } = await supabase
    .from('service_addons')
    .select('id', { count: 'exact', head: true });

  const { data, error } = await supabase
    .from('service_addons')
    .insert({ ...row, sort_order: count ?? 0 })
    .select('id')
    .single<{ id: string }>();

  if (error || !data) return failure(describeDbError(error));
  revalidateBooking();
  return success('Add-on created.', { id: data.id });
}

export async function deleteAddon(id: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase.from('service_addons').delete().eq('id', id);
  if (error) return failure(describeDbError(error));

  revalidateBooking();
  return success('Add-on deleted.');
}
