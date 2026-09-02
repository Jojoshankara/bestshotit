import type { JobStatus } from '@/lib/database.types';

/**
 * The customer-facing progress timeline.
 *
 * Pure and dependency-free so it is directly testable. Not every internal
 * status is a milestone a customer should see — `revisions` and `finalizing`
 * are real work but they collapse into the stage around them, because a
 * timeline that jumps backwards reads as something going wrong.
 */

export const TIMELINE_STAGES = [
  { key: 'consultation', label: 'Consultation' },
  { key: 'booking_confirmed', label: 'Booking confirmed' },
  { key: 'payment_completed', label: 'Payment completed' },
  { key: 'shoot_completed', label: 'Shoot completed' },
  { key: 'editing', label: 'Editing' },
  { key: 'review', label: 'Review' },
  { key: 'delivered', label: 'Final delivery' },
] as const;

export type TimelineKey = (typeof TIMELINE_STAGES)[number]['key'];
export type StageState = 'done' | 'current' | 'upcoming';

/** Where each internal status sits on the visible timeline. */
const POSITION: Record<JobStatus, number> = {
  consultation: 0,
  booking_pending: 0,
  booking_confirmed: 1,
  payment_pending: 1,
  payment_completed: 2,
  scheduled: 2,
  shoot_completed: 3,
  editing: 4,
  review: 5,
  revisions: 5,
  finalizing: 5,
  completed: 6,
  delivered: 6,
  cancelled: -1,
};

export function timelineFor(
  status: JobStatus,
): { key: TimelineKey; label: string; state: StageState }[] {
  const at = POSITION[status];

  return TIMELINE_STAGES.map((stage, index) => ({
    key: stage.key,
    label: stage.label,
    state:
      at < 0 ? 'upcoming' : index < at ? 'done' : index === at ? 'current' : 'upcoming',
  }));
}

export function isCancelled(status: JobStatus): boolean {
  return status === 'cancelled';
}

/** Short sentence for the top of the customer's project page. */
export function statusHeadline(status: JobStatus): string {
  switch (status) {
    case 'cancelled':
      return 'This project has been cancelled.';
    case 'delivered':
    case 'completed':
      return 'Your finished work is ready.';
    case 'review':
    case 'revisions':
      return 'Your previews are ready to review.';
    case 'editing':
    case 'finalizing':
      return 'Your photos are being edited.';
    case 'shoot_completed':
      return 'The shoot is done. Editing comes next.';
    case 'scheduled':
    case 'payment_completed':
      return 'You are booked in. We will see you on the day.';
    default:
      return 'Your booking is being confirmed.';
  }
}
