'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { EventRecord, Permissions } from '@wedding/api-contracts';
import { api, message } from '../lib/client-api';
import { useApi } from '../lib/use-api';
import { dateTime, statusLabels } from '../lib/format';
import { Notice } from './ui/notice';
import { EventForm } from './event-form';
import { RundownPanel } from './rundown-panel';
import { SchedulePanel } from './schedule-panel';
import { AutomationPanel } from './automation-panel';
import { ActivityLogsPanel, BudgetPanel, GuestsPanel, SessionsPanel, TasksPanel, TeamPanel, VendorsPanel } from './operations-panels';

type Tab = 'overview' | 'rundown' | 'schedule' | 'automation' | 'tasks' | 'budget' | 'vendors' | 'guests' | 'team' | 'activity';
const tabs: [Tab, string][] = [
  ['overview', 'Ringkasan'], ['rundown', 'Rundown'], ['schedule', 'Penjadwalan'], ['automation', 'Automation'], ['tasks', 'Tugas'], ['budget', 'Anggaran'],
  ['vendors', 'Vendor'], ['guests', 'Tamu'], ['team', 'Tim'], ['activity', 'Aktivitas'],
];

export function EventWorkspace() {
  const params = useParams(), router = useRouter();
  const id = String(params.id ?? '');
  const { data, error: loadError, reload } = useApi<{ event: EventRecord; permissions: Permissions }>(`events/${id}`);
  const [tab, setTab] = useState<Tab>('overview'), [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState('');

  async function duplicate() {
    setBusy(true); setError(''); setSuccess('');
    try { const copy = await api<EventRecord>(`events/${id}/duplicate`, { method: 'POST' }); router.push(`/app/events/${copy.id}`); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function archive() {
    if (!window.confirm('Arsipkan acara ini? Acara tidak akan muncul di daftar aktif, tetapi datanya tetap tersimpan.')) return;
    setBusy(true); setError(''); setSuccess('');
    try { await api(`events/${id}`, { method: 'DELETE' }); setEditing(false); setSuccess('Acara berhasil diarsipkan.'); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }

  if (loadError) return <div className="space-y-4"><Link href="/app" className="text-sm underline">Kembali ke Dashboard</Link><Notice title={loadError} tone="error"/></div>;
  if (!data) return <Notice title="Memuat acara…"/>;
  const { event, permissions } = data;

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <Link href="/app" className="text-sm underline print:hidden">Kembali ke Dashboard</Link>
        <h1 className="text-2xl font-semibold">{event.name}</h1>
        <p className="text-sm text-muted">{dateTime(event.starts_at, event.timezone)} – {dateTime(event.ends_at, event.timezone)} · {event.venue || 'Venue belum ditentukan'}</p>
        <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-md border border-border px-2 py-0.5">{event.category}</span><span className="rounded-md border border-border px-2 py-0.5">{statusLabels[event.status] ?? event.status}</span></div>
      </div>
      {permissions.manage && <div className="flex flex-wrap gap-2 print:hidden">
        <button type="button" disabled={busy} onClick={() => setEditing(!editing)} className="rounded-md border border-border bg-surface px-3 py-2 text-sm hover:bg-background">{editing ? 'Tutup Form' : 'Ubah Acara'}</button>
        <button type="button" disabled={busy} onClick={() => void duplicate()} className="rounded-md border border-border bg-surface px-3 py-2 text-sm hover:bg-background">{busy ? 'Memproses…' : 'Duplikasi Acara'}</button>
        {event.status !== 'archived' && <button type="button" disabled={busy} onClick={() => void archive()} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-danger hover:bg-background">Arsipkan</button>}
      </div>}
    </div>
    {error && <Notice title={error} tone="error"/>}{success && <Notice title={success} tone="success"/>}
    {editing && permissions.manage && <EventForm event={event} onSaved={() => { setEditing(false); setSuccess('Perubahan acara berhasil disimpan.'); reload(); }}/>}
    <nav aria-label="Bagian acara" className="flex flex-wrap gap-1 border-b border-border print:hidden">
      {tabs.map(([value, label]) => <button key={value} type="button" onClick={() => setTab(value)} aria-current={tab === value ? 'page' : undefined}
        className={`rounded-t-md px-3 py-2 text-sm ${tab === value ? 'border-b-2 border-primary font-medium text-ink' : 'text-muted hover:text-ink'}`}>{label}</button>)}
    </nav>
    <section>
      {tab === 'overview' && <div className="space-y-7">
        <dl className="grid gap-x-8 gap-y-4 border-y border-border py-5 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted">Jenis Acara</dt><dd className="mt-1">{event.category}</dd></div>
          <div><dt className="text-xs text-muted">Status</dt><dd className="mt-1">{statusLabels[event.status] ?? event.status}</dd></div>
          <div><dt className="text-xs text-muted">Zona Waktu</dt><dd className="mt-1">{event.timezone}</dd></div>
          <div><dt className="text-xs text-muted">Venue</dt><dd className="mt-1">{event.venue || 'Belum ditentukan'}</dd></div>
          <div className="sm:col-span-2"><dt className="text-xs text-muted">Alamat</dt><dd className="mt-1 whitespace-pre-line">{event.address || 'Belum ditentukan'}</dd></div>
          <div className="sm:col-span-2"><dt className="text-xs text-muted">Deskripsi</dt><dd className="mt-1 whitespace-pre-line">{event.description || 'Belum ada deskripsi acara.'}</dd></div>
        </dl>
        <SessionsPanel eventId={id} canWrite={permissions.write}/>
      </div>}
      {tab === 'rundown' && <RundownPanel eventId={id} eventName={event.name} eventDate={event.starts_at} timezone={event.timezone} canWrite={permissions.write}/>}
      {tab === 'schedule' && <SchedulePanel eventId={id} eventStart={event.starts_at} eventEnd={event.ends_at} timezone={event.timezone} canWrite={permissions.write} canManage={permissions.manage}/>}
      {tab === 'automation' && <AutomationPanel eventId={id} canWrite={permissions.write} canManage={permissions.manage} onChange={reload}/>}
      {tab === 'tasks' && <TasksPanel eventId={id} canWrite={permissions.write}/>}
      {tab === 'budget' && <BudgetPanel eventId={id} allowed={permissions.finance}/>}
      {tab === 'vendors' && <VendorsPanel eventId={id} allowed={permissions.contacts}/>}
      {tab === 'guests' && <GuestsPanel eventId={id} allowed={permissions.contacts}/>}
      {tab === 'team' && <TeamPanel eventId={id} organizationId={event.organization_id} canManage={permissions.manage}/>}
      {tab === 'activity' && <ActivityLogsPanel eventId={id} allowed={permissions.manage}/>}
    </section>
  </div>;
}
