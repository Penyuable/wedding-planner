import type { Activity, ScheduleItem, ScheduleResult } from '@wedding/api-contracts';

export interface Availability { resource: string; starts_at: string; ends_at: string }
export interface ScheduleInput { starts_at: string; ends_at: string; activities: Activity[]; availability?: Availability[]; not_before?: string; preserve_existing?: boolean }
const minute = 60_000;
const timestamp = (value: string) => Date.parse(value);
const key = (value: string) => value.trim().toLocaleLowerCase('en-US');
export function activityResources(activity: Activity): string[] {
  return [...activity.resources.map(key), ...(activity.pic ? [`pic:${key(activity.pic)}`] : []), ...(activity.vendor ? [`vendor:${key(activity.vendor)}`] : []),
    ...[activity.pic_user_id,activity.vendor_user_id].filter((id):id is string=>!!id).map(id=>`user:${id}`)];
}
const compare = (a: Activity, b: Activity) => Number(b.required) - Number(a.required) || b.priority - a.priority || a.sort_order - b.sort_order || a.id.localeCompare(b.id);

export function validateSchedule(input: ScheduleInput, items: ScheduleItem[]): string[] {
  const conflicts: string[] = [];
  const activities = new Map(input.activities.map((activity) => [activity.id, activity]));
  const placed = new Map(items.map((item) => [item.activity_id, item]));
  if (placed.size !== items.length) conflicts.push('Kegiatan terjadwal lebih dari sekali.');
  for (const item of items) {
    const activity = activities.get(item.activity_id);
    if (!activity) { conflicts.push('Kegiatan tidak dikenal.'); continue; }
    const start = timestamp(item.starts_at), end = timestamp(item.ends_at);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < timestamp(input.starts_at) || end > timestamp(input.ends_at)) conflicts.push(`${activity.title}: di luar batas acara.`);
    if (end - start !== activity.duration_minutes * minute) conflicts.push(`${activity.title}: durasi berubah.`);
    if (activity.fixed_start && start !== timestamp(activity.fixed_start)) conflicts.push(`${activity.title}: waktu tetap berubah.`);
    for (const dependencyId of activity.dependencies) {
      const dependency = placed.get(dependencyId), source = activities.get(dependencyId);
      if (!dependency || !source || start < timestamp(dependency.ends_at) + (source.buffer_minutes + source.transition_minutes) * minute) conflicts.push(`${activity.title}: dependency atau jeda belum terpenuhi.`);
    }
    for (const resource of activityResources(activity)) {
      const windows = (input.availability ?? []).filter((window) => key(window.resource) === resource);
      if (windows.length && !windows.some((window) => start >= timestamp(window.starts_at) && end <= timestamp(window.ends_at))) conflicts.push(`${activity.title}: ${resource} tidak tersedia.`);
    }
  }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j], aa = activities.get(a.activity_id), bb = activities.get(b.activity_id);
    if (!aa || !bb) continue;
    const overlap = timestamp(a.starts_at) < timestamp(b.ends_at) + (bb.buffer_minutes + bb.transition_minutes) * minute &&
      timestamp(b.starts_at) < timestamp(a.ends_at) + (aa.buffer_minutes + aa.transition_minutes) * minute;
    if (overlap && activityResources(aa).some((resource) => activityResources(bb).includes(resource))) conflicts.push(`${aa.title} dan ${bb.title}: PIC, vendor, atau resource bertabrakan.`);
  }
  for (const activity of input.activities) if (activity.required && !placed.has(activity.id)) conflicts.push(`${activity.title}: kegiatan wajib belum terjadwal.`);
  return [...new Set(conflicts)];
}

export function generateSchedule(input: ScheduleInput): ScheduleResult {
  input={...input,activities:input.activities.map(activity=>
    ['ongoing','completed'].includes(activity.status)&&activity.starts_at ? {...activity,fixed_start:activity.starts_at} : activity)};
  const result: ScheduleResult = { algorithm_version: 'deterministic-v2', items: [], conflicts: [], warnings: [], unscheduled: [], valid: false, total_minutes: 0 };
  const start = timestamp(input.starts_at), end = timestamp(input.ends_at);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) { result.conflicts.push('Batas waktu acara tidak valid.'); return result; }
  const notBefore = input.not_before ? timestamp(input.not_before) : start;
  if (!Number.isFinite(notBefore)) { result.conflicts.push('Batas waktu penyesuaian tidak valid.'); return result; }
  if ((input.availability ?? []).some(window => !Number.isFinite(timestamp(window.starts_at)) || !Number.isFinite(timestamp(window.ends_at)) || timestamp(window.ends_at) <= timestamp(window.starts_at))) {
    result.conflicts.push('Rentang ketersediaan resource tidak valid.'); return result;
  }
  const byId = new Map(input.activities.map((activity) => [activity.id, activity]));
  if (byId.size !== input.activities.length) { result.conflicts.push('ID kegiatan harus unik.'); return result; }
  const pending = new Map(byId), sorted: Activity[] = [];
  while (pending.size) {
    const available = [...pending.values()].filter((activity) => activity.dependencies.every((id) => !pending.has(id))).sort(compare);
    if (!available.length) break;
    for (const activity of available) { sorted.push(activity); pending.delete(activity.id); }
  }
  const fail = (activity: Activity, reason: string) => result.unscheduled.push({ activity_id: activity.id, title: activity.title, required: activity.required, reason });
  for (const activity of pending.values()) fail(activity, 'Dependency membentuk siklus.');
  const invalid = new Set<string>();
  for (const activity of sorted) {
    let reason = '';
    if (!Number.isInteger(activity.duration_minutes) || activity.duration_minutes <= 0 || activity.buffer_minutes < 0 || activity.transition_minutes < 0) reason = 'Durasi atau jeda tidak valid.';
    else if (activity.dependencies.some((id) => !byId.has(id))) reason = 'Dependency tidak ditemukan.';
    if (reason) { fail(activity, reason); invalid.add(activity.id); }
  }
  for (const activity of sorted.filter((activity) => activity.fixed_start && !invalid.has(activity.id))) {
    const fixed = timestamp(activity.fixed_start!);
    if (!Number.isFinite(fixed) || fixed < start || fixed + activity.duration_minutes * minute > end) {
      fail(activity, 'Waktu tetap berada di luar batas acara.'); invalid.add(activity.id);
    } else result.items.push({ activity_id: activity.id, starts_at: new Date(fixed).toISOString(), ends_at: new Date(fixed + activity.duration_minutes * minute).toISOString() });
  }
  for (const activity of sorted.filter((activity) => !activity.fixed_start && !invalid.has(activity.id))) {
    const dependencies = activity.dependencies.map((id) => result.items.find((item) => item.activity_id === id));
    if (dependencies.some((dependency) => !dependency)) { fail(activity, 'Kegiatan prasyarat belum terjadwal.'); continue; }
    let cursor = Math.max(start, notBefore, input.preserve_existing&&activity.starts_at?timestamp(activity.starts_at):start,
      ...dependencies.map((dependency) => timestamp(dependency!.ends_at) + (byId.get(dependency!.activity_id)!.buffer_minutes + byId.get(dependency!.activity_id)!.transition_minutes) * minute));
    const duration = activity.duration_minutes * minute;
    const resources = activityResources(activity);
    let placed = false;
    // Every iteration advances to the end of a blocked interval/window or terminates.
    const maximumSteps = (result.items.length + (input.availability?.length ?? 0) + 1) * (resources.length + 2) + 10;
    for (let step = 0; step < maximumSteps && cursor + duration <= end; step++) {
      let next = cursor;
      for (const resource of resources) {
        const windows = (input.availability ?? []).filter((window) => key(window.resource) === resource).sort((a, b) => timestamp(a.starts_at) - timestamp(b.starts_at));
        if (windows.length) {
          const window = windows.find((window) => Math.max(cursor, timestamp(window.starts_at)) + duration <= timestamp(window.ends_at));
          if (!window) { next = end + 1; break; }
          next = Math.max(next, timestamp(window.starts_at));
        }
      }
      for (const existing of result.items) {
        const source = byId.get(existing.activity_id)!;
        const blockedEnd = timestamp(existing.ends_at) + (source.buffer_minutes + source.transition_minutes) * minute;
        if (cursor < blockedEnd && cursor + duration + (activity.buffer_minutes + activity.transition_minutes) * minute > timestamp(existing.starts_at)) next = Math.max(next, blockedEnd);
      }
      if (next === cursor) {
        result.items.push({ activity_id: activity.id, starts_at: new Date(cursor).toISOString(), ends_at: new Date(cursor + duration).toISOString() }); placed = true; break;
      }
      cursor = next;
    }
    if (!placed) fail(activity, 'Waktu atau ketersediaan resource tidak mencukupi.');
  }
  result.items.sort((a,b) => timestamp(a.starts_at) - timestamp(b.starts_at) || a.activity_id.localeCompare(b.activity_id));
  result.conflicts = validateSchedule(input, result.items);
  result.warnings = result.unscheduled.filter((activity) => !activity.required).map((activity) => `${activity.title}: ${activity.reason}`);
  result.valid = result.conflicts.length === 0 && result.unscheduled.every((activity) => !activity.required);
  result.total_minutes = result.items.reduce((total, item) => total + (timestamp(item.ends_at) - timestamp(item.starts_at)) / minute, 0);
  return result;
}
