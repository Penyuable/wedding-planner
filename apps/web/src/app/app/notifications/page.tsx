'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { NotificationRecord, Page } from '@wedding/api-contracts';
import { api, message } from '../../../lib/client-api';
import { useApi } from '../../../lib/use-api';
import { dateTime } from '../../../lib/format';
import { Button } from '../../../components/ui/button';
import { Notice } from '../../../components/ui/notice';

export default function NotificationsPage() {
  const [page, setPage] = useState(1), [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState('');
  const { data, error:loadError, reload } = useApi<Page<NotificationRecord>>(`notifications?limit=20&page=${page}`);
  const unread = (data?.items ?? []).filter(item => !item.read_at).length;
  async function markRead(id: string) {
    setBusy(true); setError(''); setSuccess('');
    try { await api(`notifications/${id}/read`, { method: 'PATCH' }); setSuccess('Pemberitahuan ditandai sudah dibaca.'); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function markAllRead() {
    setBusy(true); setError(''); setSuccess('');
    try { await api('notifications/read-all', { method: 'PATCH' }); setSuccess('Semua pemberitahuan ditandai sudah dibaca.'); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-semibold">Notifikasi</h1><p className="mt-2 text-sm text-muted">Pantau undangan, penugasan, dan perubahan jadwal.</p></div>
      {unread > 0 && <Button disabled={busy} onClick={() => void markAllRead()}>Tandai Semua Dibaca</Button>}
    </div>
    {(error || loadError) && <Notice title={error || loadError} tone="error"/>}
    {success && <Notice title={success} tone="success"/>}
    {!data && !loadError ? <Notice title="Memuat pemberitahuan…"/>
      : data && !data.items.length ? <Notice title="Tidak ada pemberitahuan baru.">Pemberitahuan tentang tugas dan undangan akan muncul di sini.</Notice>
      : <ul className="divide-y divide-border rounded-md border border-border bg-surface">{data?.items.map(item => <li key={item.id} className={`flex flex-wrap items-start justify-between gap-3 p-4 ${item.read_at ? '' : 'bg-background/60'}`}>
        <div className="min-w-0 space-y-1">
          <p className={`text-sm ${item.read_at ? 'text-muted' : 'font-medium'}`}>{item.message}</p>
          <p className="text-xs text-muted">{dateTime(item.created_at)}{item.event_id && <> · <Link href={`/app/events/${item.event_id}`} className="underline">Lihat Acara</Link></>}</p>
        </div>
        {!item.read_at && <button disabled={busy} onClick={() => void markRead(item.id)} className="text-sm text-information underline">Tandai Dibaca</button>}
      </li>)}</ul>}
    {data && <div className="flex items-center justify-between text-sm"><span>{data.total} pemberitahuan · Halaman {page}</span><div className="flex gap-3"><button disabled={page === 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Sebelumnya</button><button disabled={page * 20 >= data.total} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Berikutnya</button></div></div>}
  </div>;
}
