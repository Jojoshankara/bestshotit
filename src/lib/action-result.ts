export type ActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export const NOT_CONFIGURED_MESSAGE =
  'Supabase is not connected, so there is nothing to save to. Add the environment variables from .env.example and run the migrations — see the README.';

export function failure(
  message: string,
  fieldErrors?: Record<string, string>,
): ActionResult<never> {
  return { ok: false, message, fieldErrors };
}

export function success<T>(message: string, data?: T): ActionResult<T> {
  return { ok: true, message, data };
}

/** Surfaces something useful without leaking Postgres internals. */
export function describeDbError(error: { message?: string; code?: string } | null): string {
  if (!error) return 'Something went wrong. Please try again.';
  if (error.code === '23505') return 'That value is already taken.';
  if (error.code === '23503') return 'That record is still referenced by something else.';
  if (error.code === '42501') return 'Your account is not allowed to make this change.';
  return 'The change could not be saved. Please try again.';
}
