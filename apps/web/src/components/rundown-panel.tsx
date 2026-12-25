'use client';
import { useEffect, useId, useState, type FormEvent } from 'react';
import type { Activity, Page } from '@wedding/api-contracts';
import { ArrowDown, ArrowUp, CheckCircle2, Copy, GripVertical, Pencil, Play, Printer, RotateCcw, SkipForward, Trash2 } from 'lucide-react';
import { api, message } from '../lib/client-api';
import { useApi } from '../lib/use-api';
import { dateTime, durationLabel, localDate, statusLabels, timeOnly } from '../lib/format';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Notice } from './ui/notice';

function delayMinutes(activity: Activity): number {
  if (activity.actual_start && activity.starts_at) {
    const late = Math.round((Date.parse(activity.actual_start) - Date.parse(activity.starts_at)) / 60_000);
    if (late > 0) return late;
  }
  if (activity.status === 'ongoing' && activity.ends_at) {
    const late = Math.floor((Date.now() - Date.parse(activity.ends_at)) / 60_000);
    if (late > 0) return late;
  }
  if (activity.status === 'completed' && activity.actual_end && activity.ends_at) {
    const late = Math.round((Date.parse(activity.actual_end) - Date.parse(activity.ends_at)) / 60_000);
    if (late > 0) return late;
  }
  return 0;
}

function ActivityForm({ eventId, activity, activities, nextOrder, onSaved, onCancel }: {
  eventId: string; activity: Activity | null; activities: Activity[]; nextOrder: number; onSaved: () => void; onCancel: () => void;
}) {
  const prefix = useId();
  const {data:team}=useApi<{user_id:string;display_name:string}[]>(`events/${eventId}/members?limit=100`);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    const fixedValue = String(form.get('fixed_start') ?? '');
    const fixedStart = fixedValue ? new Date(fixedValue).toISOString() : null;
    const body = {
      title: String(form.get('title') ?? '').trim(),
      duration_minutes: Number(form.get('duration_minutes')),
      priority: Number(form.get('priority') || 50),
      required: form.has('required'),
      fixed_start: fixedStart,
      buffer_minutes: Number(form.get('buffer_minutes') || 0),
      transition_minutes: Number(form.get('transition_minutes') || 0),
      pic: String(form.get('pic') ?? '').trim(),
      vendor: String(form.get('vendor') ?? '').trim(),
      location: String(form.get('location') ?? '').trim(),
      notes: String(form.get('notes') ?? '').trim(),
      resources: String(form.get('resources') ?? '').split(',').map(item => item.trim()).filter(Boolean),
      dependencies: form.getAll('dependencies').map(String),
      pic_user_id:form.get('pic_user_id')||null,
      vendor_user_id:form.get('vendor_user_id')||null,
      client_visible:form.has('client_visible'),
      ...(activity ? {} : { sort_order: nextOrder }),
      ...(fixedStart ? { starts_at: fixedStart } : {}),
    };
    try {
      await api(activity ? `rundowns/${activity.id}` : `events/${eventId}/rundowns`, { method: activity ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      onSaved();
    } catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  return <form key={activity?.id ?? 'new'} onSubmit={submit} className="grid gap-4 rounded-md border border-border bg-surface p-5 sm:grid-cols-2">
    {error && <div className="sm:col-span-2"><Notice title={error} tone="error"/></div>}
    <Input id={`${prefix}-title`} name="title" label="Nama Kegiatan" required maxLength={150} defaultValue={activity?.title ?? ''}/>
    <Input id={`${prefix}-duration`} name="duration_minutes" label="Durasi (menit)" type="number" required min={1} max={1440} defaultValue={activity?.duration_minutes ?? 30}/>
    <Input id={`${prefix}-priority`} name="priority" label="Prioritas (0–100)" type="number" min={0} max={100} defaultValue={activity?.priority ?? 50}/>
    <Input id={`${prefix}-fixed`} name="fixed_start" label="Waktu Tetap (opsional)" type="datetime-local" defaultValue={localDate(activity?.fixed_start)}/>
    <Input id={`${prefix}-buffer`} name="buffer_minutes" label="Buffer Setelah Kegiatan (menit)" type="number" min={0} max={240} defaultValue={activity?.buffer_minutes ?? 0}/>
    <Input id={`${prefix}-transition`} name="transition_minutes" label="Waktu Perpindahan (menit)" type="number" min={0} max={240} defaultValue={activity?.transition_minutes ?? 0}/>
    <Input id={`${prefix}-pic`} name="pic" label="PIC" maxLength={100} defaultValue={activity?.pic ?? ''} placeholder="Penanggung jawab"/>
    <Input id={`${prefix}-vendor`} name="vendor" label="Vendor" maxLength={100} defaultValue={activity?.vendor ?? ''}/>
    {(['pic_user_id','vendor_user_id'] as const).map(name=><label key={name} className="space-y-1.5 text-sm"><span>{name==='pic_user_id'?'Akun Penanggung Jawab':'Akun Vendor'}</span><select name={name} defaultValue={activity?.[name]??''} className="w-full rounded-md border border-border bg-surface px-3 py-2.5"><option value="">Belum ditentukan</option>{team?.map(member=><option key={member.user_id} value={member.user_id}>{member.display_name||member.user_id}</option>)}</select></label>)}
    <Input id={`${prefix}-location`} name="location" label="Lokasi" maxLength={250} defaultValue={activity?.location ?? ''}/>
    <Input id={`${prefix}-resources`} name="resources" label="Resource (pisahkan dengan koma)" maxLength={500} defaultValue={activity?.resources.join(', ') ?? ''} placeholder="sound_system, panggung"/>
    <label className="flex items-center gap-2 text-sm sm:col-span-2"><input name="required" type="checkbox" defaultChecked={activity ? activity.required : true} className="size-4"/>Kegiatan wajib (tidak boleh dihapus otomatis oleh penjadwalan)</label>
    <label className="flex items-center gap-2 text-sm sm:col-span-2"><input name="client_visible" type="checkbox" defaultChecked={activity?.client_visible??false} className="size-4"/>Bagikan kegiatan ini kepada Client</label>
    <fieldset className="space-y-2 sm:col-span-2"><legend className="text-sm font-medium">Dependency (kegiatan yang harus selesai sebelumnya)</legend>
      {activities.filter(other => other.id !== activity?.id).length === 0 ? <p className="text-sm text-muted">Belum ada kegiatan lain yang dapat dijadikan prasyarat.</p>
        : <div className="grid max-h-36 gap-2 overflow-y-auto rounded-md border border-border p-3 sm:grid-cols-2">{activities.filter(other => other.id !== activity?.id).map(other =>
          <label key={other.id} className="flex items-center gap-2 text-sm"><input name="dependencies" type="checkbox" value={other.id} defaultChecked={activity?.dependencies.includes(other.id)} className="size-4"/><span>{other.title}</span></label>)}</div>}
    </fieldset>
    <label className="space-y-1.5 text-sm sm:col-span-2"><span>Catatan</span><textarea name="notes" defaultValue={activity?.notes ?? ''} maxLength={2000} className="min-h-20 w-full rounded-md border border-border px-3 py-2"/></label>
    <div className="flex items-center gap-3 sm:col-span-2"><Button disabled={busy}>{busy ? 'Menyimpan…' : activity ? 'Simpan Perubahan' : 'Tambah Kegiatan'}</Button><button type="button" onClick={onCancel} className="text-sm underline">Batalkan</button></div>
  </form>;
}

export function RundownPanel({ eventId, eventName, eventDate, timezone, canWrite }: { eventId: string; eventName: string; eventDate: string; timezone: string; canWrite: boolean }) {
  const { data, error: loadError, reload } = useApi<Page<Activity>>(`events/${eventId}/rundowns?limit=100`);
  useEffect(()=>{const interval=setInterval(reload,15_000);return()=>clearInterval(interval);},[reload]);
  const [formOpen, setFormOpen] = useState(false), [edit, setEdit] = useState<Activity | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState(''), [dragId, setDragId] = useState<string | null>(null);
  const activities = data?.items ?? [];
  const nextOrder = activities.reduce((max, activity) => Math.max(max, activity.sort_order), -1) + 1;
  const titleOf = (id: string) => activities.find(activity => activity.id === id)?.title ?? 'Kegiatan tidak dikenal';

  function notify(messageText: string) { setError(''); setSuccess(messageText); }
  function closeForm() { setFormOpen(false); setEdit(null); }
  function handleSaved() { closeForm(); notify('Kegiatan berhasil disimpan.'); reload(); }

  async function remove(activity: Activity) {
    if (!window.confirm(`Hapus kegiatan "${activity.title}"? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusy(true); setError(''); setSuccess('');
    try { await api(`rundowns/${activity.id}`, { method: 'DELETE' }); notify('Kegiatan berhasil dihapus.'); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function duplicate(activity: Activity) {
    setBusy(true); setError(''); setSuccess('');
    try {
      await api(`events/${eventId}/rundowns`, { method: 'POST', body: JSON.stringify({
        title: `${activity.title} (Salinan)`.slice(0, 150), duration_minutes: activity.duration_minutes, priority: activity.priority,
        required: activity.required, buffer_minutes: activity.buffer_minutes, transition_minutes: activity.transition_minutes,
        resources: activity.resources, pic: activity.pic, vendor: activity.vendor, location: activity.location, notes: activity.notes, sort_order: nextOrder,
      }) });
      notify('Kegiatan berhasil diduplikasi. Atur jadwalnya melalui penjadwalan atau ubah kegiatan.'); reload();
    } catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function reorder(next: Activity[]) {
    setBusy(true); setError(''); setSuccess('');
    try { await api(`events/${eventId}/rundowns/reorder`, { method: 'PATCH', body: JSON.stringify({ ids: next.map(activity => activity.id) }) }); notify('Urutan kegiatan diperbarui.'); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function live(activity: Activity, status: string) {
    setBusy(true); setError(''); setSuccess('');
    try { await api(`rundowns/${activity.id}/live`, { method: 'PATCH', body: JSON.stringify({ status }) }); notify(`Status "${activity.title}" diperbarui.`); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  function move(index: number, delta: number) {
    const target = index + delta; if (target < 0 || target >= activities.length) return;
    const next = [...activities]; [next[index], next[target]] = [next[target], next[index]]; void reorder(next);
  }
  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) { setDragId(null); return; }
    const from = activities.findIndex(activity => activity.id === dragId), to = activities.findIndex(activity => activity.id === targetId);
    setDragId(null); if (from < 0 || to < 0) return;
    const next = [...activities]; const [moved] = next.splice(from, 1); next.splice(to, 0, moved); void reorder(next);
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div><h2 className="text-lg font-semibold">Rundown</h2><p className="mt-1 text-sm text-muted">{activities.length} kegiatan · {activities.filter(activity => activity.starts_at).length} sudah memiliki jadwal.</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-sm hover:bg-background"><Printer size={15} aria-hidden="true"/>Cetak / PDF</button>
        {canWrite && <Button onClick={() => { setEdit(null); setFormOpen(!formOpen); }}>Tambah Kegiatan</Button>}
      </div>
    </div>
    <div className="hidden print:block"><h1 className="text-xl font-semibold">{eventName} — Rundown</h1><p className="text-sm">{dateTime(eventDate, timezone)} · {timezone}</p></div>
    {(error || loadError) && <Notice title={error || loadError} tone="error"/>}{success && <Notice title={success} tone="success"/>}
    {!canWrite && <Notice title="Mode lihat saja.">Anda dapat melihat rundown, tetapi perubahan memerlukan izin koordinasi acara.</Notice>}
    {formOpen && canWrite && <ActivityForm key={edit?.id ?? 'new'} eventId={eventId} activity={edit} activities={activities} nextOrder={nextOrder} onSaved={handleSaved} onCancel={closeForm}/>}
    {!data && !loadError ? <Notice title="Memuat rundown…"/>
      : data && !activities.length ? <Notice title="Rundown belum dibuat.">Susun jadwal secara manual atau gunakan penjadwalan otomatis.</Notice>
      : <ol className="space-y-2">{activities.map((activity, index) =>
        <li key={activity.id} draggable={canWrite && !busy} onDragStart={() => setDragId(activity.id)} onDragOver={event => event.preventDefault()} onDrop={() => dropOn(activity.id)} onDragEnd={() => setDragId(null)}
          className={`rounded-md border border-border bg-surface p-4 ${dragId === activity.id ? 'opacity-60' : ''}`}>
          <div className="flex items-start gap-3">
            {canWrite && <span className="mt-0.5 cursor-grab text-muted print:hidden" title="Seret untuk mengubah urutan"><GripVertical size={16} aria-hidden="true"/></span>}
            <div className="w-24 shrink-0 text-sm">
              <p className="font-medium">{activity.starts_at ? `${timeOnly(activity.starts_at, timezone)}–${timeOnly(activity.ends_at, timezone)}` : 'Belum dijadwalkan'}</p>
              <p className="mt-0.5 text-xs text-muted">{activity.starts_at ? dateTime(activity.starts_at, timezone) : durationLabel(activity.duration_minutes)}</p>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-medium">{activity.title}</h3>
                <span className="rounded-md border border-border px-2 py-0.5 text-xs">{statusLabels[activity.status] ?? activity.status}</span>
                {!activity.required && <span className="rounded-md border border-border px-2 py-0.5 text-xs text-muted">Opsional</span>}
                {activity.fixed_start && <span className="rounded-md border border-border px-2 py-0.5 text-xs">Waktu Tetap</span>}
                {delayMinutes(activity) > 0 && <span className="text-xs font-medium text-warning">Terlambat {delayMinutes(activity)} menit</span>}
              </div>
              <p className="text-sm text-muted">{durationLabel(activity.duration_minutes)} · {activity.pic || 'PIC belum ditentukan'} · {activity.location || 'Lokasi belum ditentukan'}</p>
              {(activity.vendor || activity.dependencies.length > 0 || activity.resources.length > 0) && <p className="flex flex-wrap gap-3 text-xs text-muted">
                {activity.vendor && <span>Vendor: {activity.vendor}</span>}
                {activity.dependencies.length > 0 && <span>Setelah: {activity.dependencies.map(titleOf).join(', ')}</span>}
                {activity.resources.length > 0 && <span>Resource: {activity.resources.join(', ')}</span>}
              </p>}
              {activity.notes && <p className="whitespace-pre-line text-sm text-muted">{activity.notes}</p>}
              {activity.actual_start && <p className="text-xs text-muted">Realisasi: mulai {timeOnly(activity.actual_start, timezone)}{activity.actual_end ? ` · selesai ${timeOnly(activity.actual_end, timezone)}` : ''}</p>}
            </div>
            <div className="flex flex-wrap justify-end gap-2 print:hidden">
              {canWrite && activity.status === 'pending' && <button disabled={busy} onClick={() => void live(activity, 'ongoing')} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-background" title="Mulai kegiatan"><Play size={13} aria-hidden="true"/>Mulai</button>}
              {canWrite && activity.status === 'ongoing' && <button disabled={busy} onClick={() => void live(activity, 'completed')} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-background" title="Tandai selesai"><CheckCircle2 size={13} aria-hidden="true"/>Selesaikan</button>}
              {canWrite && (activity.status === 'pending' || activity.status === 'ongoing') && <button disabled={busy} onClick={() => void live(activity, 'skipped')} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-background" title="Lewati kegiatan"><SkipForward size={13} aria-hidden="true"/>Lewati</button>}
              {canWrite && (activity.status === 'completed' || activity.status === 'skipped') && <button disabled={busy} onClick={() => void live(activity, 'pending')} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-background" title="Kembalikan ke status menunggu"><RotateCcw size={13} aria-hidden="true"/>Aktifkan</button>}
              {canWrite && <>
                <button disabled={busy || index === 0} onClick={() => move(index, -1)} className="rounded-md border border-border p-1.5 hover:bg-background disabled:opacity-40" aria-label={`Naikkan urutan ${activity.title}`} title="Naikkan urutan"><ArrowUp size={14} aria-hidden="true"/></button>
                <button disabled={busy || index === activities.length - 1} onClick={() => move(index, 1)} className="rounded-md border border-border p-1.5 hover:bg-background disabled:opacity-40" aria-label={`Turunkan urutan ${activity.title}`} title="Turunkan urutan"><ArrowDown size={14} aria-hidden="true"/></button>
                <button disabled={busy} onClick={() => { setEdit(activity); setFormOpen(true); }} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-background" title="Ubah kegiatan"><Pencil size={13} aria-hidden="true"/>Ubah</button>
                <button disabled={busy} onClick={() => void duplicate(activity)} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-background" title="Duplikasi kegiatan"><Copy size={13} aria-hidden="true"/>Salin</button>
                <button disabled={busy} onClick={() => void remove(activity)} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-danger hover:bg-background" title="Hapus kegiatan"><Trash2 size={13} aria-hidden="true"/>Hapus</button>
              </>}
            </div>
          </div>
        </li>)}</ol>}
  </div>;
}
