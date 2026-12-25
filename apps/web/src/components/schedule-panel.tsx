'use client';
import { useState } from 'react';
import type { Activity, Page, ScheduleGeneration } from '@wedding/api-contracts';
import { api, message } from '../lib/client-api';
import { useApi } from '../lib/use-api';
import { dateTime, durationLabel, timeOnly } from '../lib/format';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Notice } from './ui/notice';

interface WindowRow { resource: string; starts_at: string; ends_at: string }

export function SchedulePanel({ eventId, eventStart, eventEnd, timezone, canWrite, canManage }: {
  eventId: string; eventStart: string; eventEnd: string; timezone: string; canWrite: boolean; canManage: boolean;
}) {
  const { data: activitiesData } = useApi<Page<Activity>>(`events/${eventId}/rundowns?limit=100`);
  const { data: generations, error: historyError, reload: reloadHistory } = useApi<ScheduleGeneration[]>(`events/${eventId}/schedule/generations?limit=20`);
  const [windows, setWindows] = useState<WindowRow[]>([]);
  const [selected, setSelected] = useState<ScheduleGeneration | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState('');
  const [validation, setValidation] = useState<{ valid: boolean; conflicts: string[] } | null>(null);
  const activities = activitiesData?.items ?? [];
  const generation = selected ?? generations?.[0] ?? null;
  const result = generation?.result;
  const activityTitle = (id: string) => activities.find(activity => activity.id === id)?.title ?? 'Kegiatan';

  function updateWindow(index: number, field: keyof WindowRow, value: string) {
    setWindows(current => current.map((row, position) => position === index ? { ...row, [field]: value } : row));
  }
  function addWindow() { setWindows(current => [...current, { resource: '', starts_at: '', ends_at: '' }]); }
  function removeWindow(index: number) { setWindows(current => current.filter((_, position) => position !== index)); }

  async function generate() {
    setError(''); setSuccess(''); setValidation(null);
    if (!activities.length) { setError('Belum ada kegiatan. Tambahkan kegiatan pada tab Rundown sebelum menyusun jadwal.'); return; }
    const availability: { resource: string; starts_at: string; ends_at: string }[] = [];
    for (const row of windows) {
      if (!row.resource.trim() && !row.starts_at && !row.ends_at) continue;
      if (!row.resource.trim() || !row.starts_at || !row.ends_at) { setError('Lengkapi resource, waktu mulai, dan waktu selesai pada setiap ketersediaan.'); return; }
      const starts = new Date(row.starts_at), ends = new Date(row.ends_at);
      if (ends <= starts) { setError('Waktu selesai ketersediaan harus setelah waktu mulai.'); return; }
      availability.push({ resource: row.resource.trim(), starts_at: starts.toISOString(), ends_at: ends.toISOString() });
    }
    setBusy(true);
    try {
      const created = await api<ScheduleGeneration>(`events/${eventId}/schedule/generate`, { method: 'POST', body: JSON.stringify(availability.length ? { availability } : {}) });
      setSelected(created);
      setSuccess(created.result.valid ? 'Jadwal awal berhasil disusun. Tinjau hasil sebelum menerapkannya.' : 'Jadwal tersusun sebagian. Tinjau konflik dan kegiatan yang belum terjadwal.');
      reloadHistory();
    } catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function apply(target: ScheduleGeneration) {
    if (!window.confirm('Terapkan jadwal ini ke rundown? Jadwal kegiatan yang ada akan diperbarui.')) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      await api(`schedule/generations/${target.id}/apply`, { method: 'POST' });
      setSelected({ ...target, applied_at: new Date().toISOString() });
      setSuccess('Jadwal berhasil diterapkan ke rundown.');
      reloadHistory();
    } catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function validateSaved() {
    setBusy(true); setError(''); setSuccess('');
    try { setValidation(await api<{ valid: boolean; conflicts: string[] }>(`events/${eventId}/schedule/validate`, { method: 'POST' })); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }

  return <div className="space-y-6">
    <div>
      <h2 className="text-lg font-semibold">Susun Rundown Secara Otomatis</h2>
      <p className="mt-2 max-w-3xl text-sm text-muted">Masukkan waktu acara, pilih kegiatan, dan tentukan durasinya. Sistem akan membantu menyusun urutan jadwal berdasarkan aturan yang Anda tetapkan. Hasil penyusunan tidak langsung diterapkan ke rundown.</p>
      <dl className="mt-4 grid gap-3 border-y border-border py-4 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-muted">Mulai Acara</dt><dd className="mt-1 font-medium">{dateTime(eventStart, timezone)}</dd></div>
        <div><dt className="text-xs text-muted">Selesai Acara</dt><dd className="mt-1 font-medium">{dateTime(eventEnd, timezone)}</dd></div>
        <div><dt className="text-xs text-muted">Kegiatan Terdaftar</dt><dd className="mt-1 font-medium">{activities.length} kegiatan</dd></div>
      </dl>
    </div>
    {error && <Notice title={error} tone="error"/>}{success && <Notice title={success} tone="success"/>}
    {!canWrite ? <Notice title="Mode lihat saja.">Penyusunan jadwal memerlukan izin koordinasi acara.</Notice> : <>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-base font-semibold">Ketersediaan Resource (opsional)</h3><p className="mt-1 text-sm text-muted">Batasi waktu saat PIC, vendor, atau resource tersedia. Gunakan awalan <code>pic:</code> atau <code>vendor:</code>, misalnya <code>pic:Andi</code>, <code>vendor:Katering</code>, atau <code>sound_system</code>.</p></div>
          <button type="button" onClick={addWindow} className="rounded-md border border-border bg-surface px-3 py-2 text-sm hover:bg-background">Tambah Ketersediaan</button></div>
        {windows.map((row, index) => <div key={index} className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <Input id={`availability-resource-${index}`} label="Resource" value={row.resource} onChange={event => updateWindow(index, 'resource', event.target.value)} placeholder="pic:Andi" maxLength={100}/>
          <Input id={`availability-start-${index}`} label="Tersedia Mulai" type="datetime-local" value={row.starts_at} onChange={event => updateWindow(index, 'starts_at', event.target.value)}/>
          <Input id={`availability-end-${index}`} label="Tersedia Sampai" type="datetime-local" value={row.ends_at} onChange={event => updateWindow(index, 'ends_at', event.target.value)}/>
          <button type="button" onClick={() => removeWindow(index)} className="pb-2.5 text-sm text-danger underline">Hapus</button>
        </div>)}
      </section>
      <div className="flex flex-wrap gap-3"><button type="button" disabled={busy} onClick={() => { setWindows([]); setError(''); }} className="rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium hover:bg-background disabled:opacity-50">Kosongkan Ketersediaan</button><Button disabled={busy} onClick={() => void generate()}>{busy ? 'Menyusun…' : 'Susun Rundown'}</Button></div>
    </>}
    <div className="flex items-center gap-3 border-t border-border pt-5"><button type="button" disabled={busy} onClick={() => void validateSaved()} className="text-sm underline">Periksa Jadwal Tersimpan</button><span className="text-xs text-muted">Memeriksa batas acara, durasi, dependency, waktu tetap, dan bentrok resource.</span></div>
    {validation && <Notice title={validation.valid ? 'Jadwal tersimpan valid.' : 'Jadwal tersimpan memiliki konflik.'} tone={validation.valid ? 'success' : 'warning'}>
      {validation.conflicts.length > 0 && <ul className="list-disc space-y-1 pl-5">{validation.conflicts.map(conflict => <li key={conflict}>{conflict}</li>)}</ul>}
    </Notice>}
    {result && generation && <section className="space-y-4 border-t border-border pt-5" aria-label="Pratinjau hasil penjadwalan">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="text-base font-semibold">Pratinjau Jadwal</h3><p className="mt-1 text-xs text-muted">Dibuat {dateTime(generation.created_at)} · {result.algorithm_version}</p></div>
        {generation.applied_at ? <span className="rounded-md border border-success px-3 py-1 text-xs text-success">Sudah diterapkan</span>
          : canManage && result.valid ? <Button disabled={busy} onClick={() => void apply(generation)}>{busy ? 'Menerapkan…' : 'Terapkan Jadwal'}</Button>
          : <span className="max-w-xs text-xs text-muted">{!result.valid ? 'Selesaikan konflik sebelum menerapkan.' : 'Penerapan jadwal memerlukan izin Event Manager atau pemilik organisasi.'}</span>}
      </div>
      <Notice title={result.valid ? 'Rundown Berhasil Disusun' : result.conflicts.length ? 'Ditemukan Jadwal yang Bertabrakan' : 'Sebagian Kegiatan Belum Terjadwal'} tone={result.valid ? 'success' : 'warning'}>
        {result.valid ? 'Jadwal awal telah dibuat. Periksa kembali waktu dan penanggung jawab sebelum menyimpan.' : 'Tinjau konflik, kegiatan yang belum mendapatkan jadwal, dan alasan di bawah ini.'}
      </Notice>
      <dl className="grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-5">
        {[['Total Kegiatan', String(result.items.length + result.unscheduled.length)], ['Terjadwal', String(result.items.length)], ['Belum Terjadwal', String(result.unscheduled.length)], ['Konflik', String(result.conflicts.length)], ['Total Durasi', durationLabel(result.total_minutes)]].map(([label, value]) =>
          <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1.5 text-lg font-semibold">{value}</dd></div>)}
      </dl>
      {result.conflicts.length > 0 && <div><h4 className="text-sm font-semibold text-danger">Konflik</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{result.conflicts.map(conflict => <li key={conflict}>{conflict}</li>)}</ul></div>}
      {result.unscheduled.length > 0 && <div><h4 className="text-sm font-semibold text-warning">Belum Terjadwal</h4><ul className="mt-2 divide-y divide-border rounded-md border border-border bg-surface">{result.unscheduled.map(item => <li key={item.activity_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"><span>{item.title} {item.required ? <span className="text-xs text-danger">(wajib)</span> : <span className="text-xs text-muted">(opsional)</span>}</span><span className="text-xs text-muted">{item.reason}</span></li>)}</ul></div>}
      {result.warnings.length > 0 && <div><h4 className="text-sm font-semibold">Peringatan</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">{result.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></div>}
      {result.items.length > 0 && <div className="overflow-x-auto rounded-md border border-border bg-surface"><table className="w-full text-left text-sm"><thead className="border-b border-border text-muted"><tr><th className="px-4 py-2.5 font-medium">Waktu</th><th className="px-4 py-2.5 font-medium">Kegiatan</th><th className="px-4 py-2.5 font-medium">Durasi</th></tr></thead><tbody>
        {result.items.map(item => {
          const activity = activities.find(entry => entry.id === item.activity_id);
          return <tr key={item.activity_id} className="border-b border-border last:border-0"><td className="whitespace-nowrap px-4 py-2.5">{timeOnly(item.starts_at, timezone)}–{timeOnly(item.ends_at, timezone)}</td><td className="px-4 py-2.5">{activityTitle(item.activity_id)}</td><td className="px-4 py-2.5">{activity ? durationLabel(activity.duration_minutes) : '—'}</td></tr>;
        })}</tbody></table></div>}
    </section>}
    <section className="space-y-3 border-t border-border pt-5">
      <h3 className="text-base font-semibold">Riwayat Penyusunan</h3>
      {historyError && <Notice title={historyError} tone="error"/>}
      {!generations && !historyError ? <Notice title="Memuat riwayat…"/>
        : generations && !generations.length ? <Notice title="Belum ada riwayat penyusunan.">Hasil setiap penyusunan jadwal akan tercatat di sini untuk ditinjau ulang.</Notice>
        : <ul className="divide-y divide-border rounded-md border border-border bg-surface">{generations?.slice(0, 10).map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
          <div><p className="font-medium">{item.result.valid ? 'Jadwal valid' : 'Perlu ditinjau'} · {item.result.items.length} kegiatan terjadwal</p><p className="mt-0.5 text-xs text-muted">{dateTime(item.created_at)}{item.applied_at ? ' · sudah diterapkan' : ' · belum diterapkan'}</p></div>
          <div className="flex items-center gap-3">{generation?.id === item.id && <span className="text-xs text-muted">Sedang ditampilkan</span>}<button type="button" disabled={busy} onClick={() => setSelected(item)} className="text-information underline">Tinjau</button></div>
        </li>)}</ul>}
    </section>
  </div>;
}
