import { createClient } from '@/lib/supabase/server';
import type { Service, ServiceAddon } from '@/lib/database.types';

/**
 * The RLS policy already hides inactive rows from anonymous callers, so the
 * public booking form and the admin list can share these functions — an admin
 * session simply sees more.
 */
export async function listServices(): Promise<Service[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('services')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error || !data) return [];
  return data as Service[];
}

export async function getService(id: string): Promise<Service | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from('services')
    .select('*')
    .eq('id', id)
    .maybeSingle<Service>();
  return data ?? null;
}

export async function listAddons(): Promise<ServiceAddon[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('service_addons')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error || !data) return [];
  return data as ServiceAddon[];
}

/** Distinct categories already in use, for the admin's category suggestions. */
export async function listServiceCategories(): Promise<string[]> {
  const services = await listServices();
  return [...new Set(services.map((s) => s.category))].sort();
}

/**
 * Whether anything is actually bookable yet.
 *
 * The public booking entry points key off this, so publishing the first
 * service in /admin/services is what opens bookings on the site — and hiding
 * the last one closes them again. No separate switch to forget.
 */
export async function hasBookableServices(): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) return false;

  const { count } = await supabase
    .from('services')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true);

  return (count ?? 0) > 0;
}
