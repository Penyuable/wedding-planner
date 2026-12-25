import type { Activity, ScheduleItem, ScheduleResult } from '@wedding/api-contracts';
import { generateSchedule, validateSchedule, type ScheduleInput } from './engine';

export interface ScheduleChange {
  activity_id: string;
  title: string;
  previous_start: string | null;
  proposed_start: string;
  shift_minutes: number | null;
}
export interface ReschedulePreview extends ScheduleResult { changes: ScheduleChange[] }

/** Preserve completed/ongoing activities and fixed times; return a preview only. */
export function previewReschedule(input: ScheduleInput, notBefore: string): ReschedulePreview {
  const boundary = Date.parse(notBefore);
  if (!Number.isFinite(boundary)) throw new Error('Waktu penyesuaian tidak valid.');
  const locked: ScheduleItem[] = [];
  const remaining: Activity[] = [];
  for (const activity of input.activities) {
    if (['completed', 'ongoing'].includes(activity.status) && activity.starts_at && activity.ends_at) {
      locked.push({ activity_id: activity.id, starts_at: activity.starts_at, ends_at: activity.ends_at });
      remaining.push({ ...activity, fixed_start: activity.starts_at });
    } else {
      remaining.push(activity);
    }
  }
  const lockedIds = new Set(locked.map(item => item.activity_id));
  const latestActual = Math.max(boundary, ...input.activities.flatMap(activity =>
    activity.actual_end ? [Date.parse(activity.actual_end)] :
    activity.status === 'ongoing' && activity.actual_start ? [Date.parse(activity.actual_start) + activity.duration_minutes * 60_000] : []));
  const result = generateSchedule({ ...input, activities: remaining, not_before: new Date(latestActual).toISOString(),preserve_existing:true });
  for (const activity of remaining) {
    if (!lockedIds.has(activity.id) && activity.fixed_start && Date.parse(activity.fixed_start) < latestActual) {
      result.conflicts.push(`${activity.title}: waktu tetap telah terlewati. Tinjau secara manual.`);
      result.valid = false;
    }
  }
  const conflicts = validateSchedule(input, result.items);
  const changes = result.items.flatMap(item => {
    const original = input.activities.find(activity => activity.id === item.activity_id);
    if (!original || (original.starts_at && Date.parse(original.starts_at) === Date.parse(item.starts_at))) return [];
    return [{ activity_id: item.activity_id, title:original.title, previous_start: original.starts_at,
      proposed_start: item.starts_at,
      shift_minutes: original.starts_at ? (Date.parse(item.starts_at) - Date.parse(original.starts_at)) / 60_000 : null }];
  });
  return { ...result, conflicts: [...new Set([...result.conflicts, ...conflicts])],
    valid: result.valid && conflicts.length === 0, changes };
}
