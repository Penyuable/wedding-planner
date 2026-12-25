import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Activity } from '@wedding/api-contracts';
import { generateSchedule, validateSchedule } from '../src/scheduling/engine';

const start = '2027-02-12T01:00:00.000Z';
const end = '2027-02-12T10:00:00.000Z';
const at = (minutes: number) => new Date(Date.parse(start) + minutes * 60_000).toISOString();

function activity(id: string, title: string, duration_minutes: number, overrides: Partial<Activity> = {}): Activity {
  return {
    id, event_id: 'event', title, duration_minutes, priority: 50, required: true, fixed_start: null, starts_at: null, ends_at: null,
    buffer_minutes: 0, transition_minutes: 0, dependencies: [], resources: [], pic: '', vendor: '', location: '', notes: '',
    sort_order: 0, status: 'pending', actual_start: null, actual_end: null, ...overrides,
  };
}
const itemFor = (result: ReturnType<typeof generateSchedule>, id: string) => result.items.find(item => item.activity_id === id);

test('scheduling places all normal activities sequentially with preserved duration', () => {
  const activities = [activity('a', 'Persiapan', 60, { sort_order: 0 }), activity('b', 'Akad', 90, { sort_order: 1 })];
  const result = generateSchedule({ starts_at: start, ends_at: end, activities });
  assert.equal(result.valid, true);
  assert.deepEqual(result.conflicts, []);
  assert.equal(result.items.length, 2);
  assert.equal(itemFor(result, 'a')?.starts_at, at(0));
  assert.equal(itemFor(result, 'a')?.ends_at, at(60));
  assert.equal(itemFor(result, 'b')?.starts_at, at(60));
  assert.equal(itemFor(result, 'b')?.ends_at, at(150));
  assert.equal(result.total_minutes, 150);
});

test('fixed-time activities stay at their assigned time', () => {
  const activities = [activity('a', 'Akad', 60, { fixed_start: at(120), sort_order: 1 }), activity('b', 'Registrasi', 30, { sort_order: 0 })];
  const result = generateSchedule({ starts_at: start, ends_at: end, activities });
  assert.equal(result.valid, true);
  assert.equal(itemFor(result, 'a')?.starts_at, at(120));
  assert.equal(itemFor(result, 'a')?.ends_at, at(180));
  assert.equal(itemFor(result, 'b')?.starts_at, at(0));
});

test('dependencies are respected and buffer from the prerequisite is applied', () => {
  const activities = [
    activity('a', 'Akad', 60, { sort_order: 1, buffer_minutes: 10 }),
    activity('b', 'Resepsi', 30, { sort_order: 0, dependencies: ['a'] }),
  ];
  const result = generateSchedule({ starts_at: start, ends_at: end, activities });
  assert.equal(result.valid, true);
  assert.equal(itemFor(result, 'a')?.starts_at, at(0));
  assert.equal(itemFor(result, 'b')?.starts_at, at(70));
});

test('buffer and transition time separate consecutive activities', () => {
  const activities = [
    activity('a', 'Sesi Foto', 30, { sort_order: 0, buffer_minutes: 10, transition_minutes: 5 }),
    activity('b', 'Makan Malam', 45, { sort_order: 1 }),
  ];
  const result = generateSchedule({ starts_at: start, ends_at: end, activities });
  assert.equal(result.valid, true);
  assert.equal(itemFor(result, 'b')?.starts_at, at(45));
});

test('insufficient event duration reports mandatory activities instead of dropping them', () => {
  const activities = [
    activity('a', 'Upacara', 45, { sort_order: 0 }),
    activity('b', 'Resepsi', 45, { sort_order: 1 }),
  ];
  const result = generateSchedule({ starts_at: start, ends_at: at(60), activities });
  assert.equal(result.valid, false);
  assert.equal(result.items.length, 1);
  assert.deepEqual(result.unscheduled.map(entry => ({ activity_id: entry.activity_id, required: entry.required })), [{ activity_id: 'b', required: true }]);
  assert.ok(result.conflicts.some(conflict => conflict.includes('kegiatan wajib belum terjadwal')));
});

test('optional activities that do not fit become warnings while mandatory ones stay valid', () => {
  const activities = [
    activity('a', 'Prosesi', 60, { sort_order: 0 }),
    activity('b', 'Sesi Tambahan', 30, { sort_order: 1, required: false }),
  ];
  const result = generateSchedule({ starts_at: start, ends_at: at(60), activities });
  assert.equal(result.valid, true);
  assert.deepEqual(result.unscheduled.map(entry => entry.activity_id), ['b']);
  assert.equal(result.warnings.length, 1);
});

test('PIC, vendor, and resource overlap conflicts are detected', () => {
  const picResult = generateSchedule({ starts_at: start, ends_at: end, activities: [
    activity('a', 'Akad', 60, { fixed_start: at(60), pic: 'Andi' }),
    activity('b', 'Foto', 60, { fixed_start: at(90), pic: 'andi' }),
  ] });
  assert.equal(picResult.valid, false);
  assert.ok(picResult.conflicts.some(conflict => conflict.includes('bertabrakan')));

  const resourceResult = generateSchedule({ starts_at: start, ends_at: end, activities: [
    activity('a', 'Opening', 60, { fixed_start: at(60), vendor: 'Sound 88' }),
    activity('b', 'Penutupan', 60, { fixed_start: at(90), vendor: 'sound 88' }),
  ] });
  assert.equal(resourceResult.valid, false);
  assert.ok(resourceResult.conflicts.some(conflict => conflict.includes('bertabrakan')));

  const shared = generateSchedule({ starts_at: start, ends_at: end, activities: [
    activity('a', 'Opening', 60, { fixed_start: at(60), resources: ['panggung'] }),
    activity('b', 'Penutupan', 60, { fixed_start: at(90), resources: ['panggung'] }),
  ] });
  assert.equal(shared.valid, false);
});

test('fixed activities outside event boundaries are rejected with a reason', () => {
  const activities = [activity('a', 'Akad', 60, { fixed_start: at(-30) })];
  const result = generateSchedule({ starts_at: start, ends_at: end, activities });
  assert.equal(result.valid, false);
  assert.equal(result.items.length, 0);
  assert.deepEqual(result.unscheduled.map(entry => entry.reason), ['Waktu tetap berada di luar batas acara.']);
  const conflicts = validateSchedule({ starts_at: start, ends_at: end, activities }, [{ activity_id: 'a', starts_at: at(-30), ends_at: at(30) }]);
  assert.ok(conflicts.some(conflict => conflict.includes('di luar batas acara')));
});

test('cyclic dependencies are reported and empty activity lists return a valid empty schedule', () => {
  const cyclic = generateSchedule({ starts_at: start, ends_at: end, activities: [
    activity('a', 'A', 30, { dependencies: ['b'] }),
    activity('b', 'B', 30, { dependencies: ['a'] }),
  ] });
  assert.equal(cyclic.valid, false);
  assert.equal(cyclic.items.length, 0);
  assert.ok(cyclic.unscheduled.every(entry => entry.reason === 'Dependency membentuk siklus.'));

  const empty = generateSchedule({ starts_at: start, ends_at: end, activities: [] });
  assert.deepEqual(empty, { algorithm_version: 'deterministic-v2', items: [], conflicts: [], warnings: [], unscheduled: [], valid: true, total_minutes: 0 });
});
