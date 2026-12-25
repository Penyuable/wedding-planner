'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { CalendarData } from '@wedding/api-contracts';
import { useApi } from '../../../lib/use-api';
import { dateTime, rupiah, statusLabels, timeOnly } from '../../../lib/format';
import { Notice } from '../../../components/ui/notice';

type Entry = { kind: 'event' | 'task' | 'expense'; id: string; eventId: string; label: string };
const pad = (value: number) => String(value).padStart(2, '0');
const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const kindLabel: Record<Entry['kind'], string> = { event: 'Acara', task: 'Tugas', expense: 'Tagihan' };
const kindTone: Record<Entry['kind'], string> = { event: 'border-information text-information', task: 'border-warning text-warning', expense: 'border-danger text-danger' };
const kindAccent: Record<Entry['kind'], string> = { event: 'border-l-information', task: 'border-l-warning', expense: 'border-l-danger' };

function buildEntries(data: CalendarData | undefined): Map<string, Entry[]> {
  const map = new Map<string, Entry[]>();
  const add = (key: string, entry: Entry) => map.set(key, [...(map.get(key) ?? []), entry]);
  if (!data) return map;
  for (const event of data.events) {
    const start = startOfDay(new Date(event.starts_at)), end = startOfDay(new Date(event.ends_at));
    let cursor = start;
    for (let guard = 0; cursor <= end && guard < 62; guard++) {
      add(dateKey(cursor), { kind: 'event', id: event.id, eventId: event.id, label: event.name });
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    }
  }
  for (const task of data.tasks) add(dateKey(new Date(task.due_at)), { kind: 'task', id: task.id, eventId: task.event_id, label: task.title });
  for (const expense of data.expenses) add(dateKey(new Date(expense.due_at)), { kind: 'expense', id: expense.id, eventId: expense.event_id, label: expense.title });
  return map;
}

export default function CalendarPage() {
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const from = new Date(month.getFullYear(), month.getMonth(), 1).toISOString();
  const to = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59, 999).toISOString();
  const { data, error, reload } = useApi<CalendarData>(`calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  const entries = buildEntries(data);
  const firstWeekday = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array.from({ length: firstWeekday }, () => null), ...Array.from({ length: dayCount }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1))];
  while (cells.length % 7) cells.push(null);
  const selectedDate = new Date(`${selected}T00:00:00`);
  const selectedEntries = entries.get(selected) ?? [];
  const todayKey = dateKey(new Date());

  function changeMonth(delta: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1);
    setMonth(next);
    const now = new Date();
    setSelected(now.getFullYear() === next.getFullYear() && now.getMonth() === next.getMonth() ? dateKey(now) : dateKey(next));
  }
  function goToday() {
    const now = new Date(); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelected(dateKey(now));
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-semibold">Kalender</h1><p className="mt-2 text-sm text-muted">Pantau jadwal acara, tenggat tugas, dan jatuh tempo pembayaran.</p></div>
      <div className="flex items-center gap-2">
        <button onClick={() => changeMonth(-1)} className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm hover:bg-background" aria-label="Bulan sebelumnya">Sebelumnya</button>
        <button onClick={goToday} className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm hover:bg-background">Hari Ini</button>
        <button onClick={() => changeMonth(1)} className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm hover:bg-background" aria-label="Bulan berikutnya">Berikutnya</button>
      </div>
    </div>
    {error && <Notice title={error} tone="error"><button onClick={reload} className="underline">Coba Lagi</button></Notice>}
    {!data && !error && <Notice title="Memuat kalender…"/>}
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <section aria-label={`Kalender ${month.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`} className="overflow-x-auto">
        <h2 className="mb-3 text-lg font-semibold capitalize">{month.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</h2>
        <div className="min-w-[640px] rounded-md border border-border bg-surface">
          <div className="grid grid-cols-7 border-b border-border text-center text-xs font-medium text-muted">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(day => <div key={day} className="px-2 py-2">{day}</div>)}</div>
          <div className="grid grid-cols-7">
            {cells.map((date, index) => {
              if (!date) return <div key={`empty-${index}`} className="min-h-28 border-b border-r border-border bg-background/40 last:border-r-0"/>;
              const key = dateKey(date), dayEntries = entries.get(key) ?? [], isSelected = key === selected;
              return <button key={key} type="button" onClick={() => setSelected(key)} aria-pressed={isSelected} className={`min-h-28 space-y-1 border-b border-r border-border p-2 text-left align-top hover:bg-background ${isSelected ? 'bg-background ring-1 ring-inset ring-primary' : ''}`}>
                <span className={`inline-flex size-6 items-center justify-center rounded-full text-xs ${key === todayKey ? 'bg-primary-hover font-semibold text-white' : ''}`}>{date.getDate()}</span>
                {dayEntries.slice(0, 3).map(entry => <span key={`${entry.kind}-${entry.id}`} className={`block truncate border-l-2 pl-1 text-[11px] leading-4 ${kindTone[entry.kind]}`}>{entry.label}</span>)}
                {dayEntries.length > 3 && <span className="block text-[11px] text-muted">+{dayEntries.length - 3} lainnya</span>}
              </button>;
            })}
          </div>
        </div>
      </section>
      <aside className="space-y-3">
        <h2 className="text-lg font-semibold">{selectedDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
        {!selectedEntries.length && <Notice title="Tidak ada jadwal pada tanggal ini.">Pilih tanggal lain untuk melihat acara, tugas, atau tagihan.</Notice>}
        {selectedEntries.map(entry => <Link key={`${entry.kind}-${entry.id}`} href={`/app/events/${entry.eventId}`} className={`block rounded-md border border-border border-l-4 bg-surface p-3 hover:bg-background ${kindAccent[entry.kind]}`}>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{kindLabel[entry.kind]}</p>
          <p className="mt-1 text-sm font-medium">{entry.label}</p>
        </Link>)}
        {data && <p className="text-xs text-muted">Total bulan ini: {data.events.length} acara, {data.tasks.length} tenggat tugas, {data.expenses.length} tagihan.</p>}
      </aside>
    </div>
    {data && <details className="text-sm"><summary className="cursor-pointer font-medium">Daftar lengkap bulan ini</summary>
      <div className="mt-3 space-y-2">
        {data.events.map(event => <p key={event.id}><Link href={`/app/events/${event.id}`} className="underline">{event.name}</Link> · {dateTime(event.starts_at)} – {timeOnly(event.ends_at)} · {statusLabels[event.status] ?? event.status}</p>)}
        {data.tasks.map(task => <p key={task.id}>Tugas: {task.title} · {dateTime(task.due_at)} · {statusLabels[task.status] ?? task.status}</p>)}
        {data.expenses.map(expense => <p key={expense.id}>Tagihan: {expense.title} · {rupiah(expense.amount)} · jatuh tempo {dateTime(expense.due_at)}</p>)}
        {!data.events.length && !data.tasks.length && !data.expenses.length && <p className="text-muted">Belum ada data pada bulan ini.</p>}
      </div>
    </details>}
  </div>;
}
