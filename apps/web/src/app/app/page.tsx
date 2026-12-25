'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { EventRecord, Page } from '@wedding/api-contracts';
import { useApi } from '../../lib/use-api';
import { dateTime, statusLabels } from '../../lib/format';
import { Button } from '../../components/ui/button';
import { Notice } from '../../components/ui/notice';
import { Input } from '../../components/ui/input';
import { EventForm } from '../../components/event-form';

export default function Dashboard(){
  const [search,setSearch]=useState(''),[page,setPage]=useState(1),[creating,setCreating]=useState(false);
  const {data:overview,error:overviewError}=useApi<Record<string,number>>('dashboard/overview');
  const {data:events,error,reload}=useApi<Page<EventRecord>>(`events?limit=20&page=${page}&search=${encodeURIComponent(search)}`);
  return <div className="space-y-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold">Dashboard</h1><p className="mt-2 text-sm text-muted">Pantau seluruh aktivitas dan persiapan acara Anda.</p></div><Button onClick={()=>setCreating(!creating)}>{creating?'Tutup Form':'Buat Acara'}</Button></div>
    {overviewError&&<Notice title={overviewError} tone="error"/>}
    {overview&&<dl className="grid grid-cols-2 gap-4 border-y border-border py-5 sm:grid-cols-3 lg:grid-cols-6">{[['total_events','Total Acara'],['upcoming_events','Acara Mendatang'],['active_events','Berlangsung'],['completed_events','Acara Selesai'],['pending_tasks','Tugas Tertunda'],['overdue_tasks','Tugas Terlambat']].map(([key,label])=><div key={key}><dt className="text-xs text-muted">{label}</dt><dd className="mt-2 text-2xl font-semibold">{overview[key]}</dd></div>)}</dl>}
    {creating&&<EventForm/>}
    <Input id="event-search" label="Cari Acara" value={search} onChange={event=>{setSearch(event.target.value);setPage(1);}} placeholder="Cari berdasarkan nama acara…"/>
    {error&&<Notice title={error} tone="error"><button onClick={reload} className="underline">Coba Lagi</button></Notice>}
    {!events&&!error&&<Notice title="Memuat acara…"/>}
    {events&&!events.items.length&&<Notice title="Belum ada acara.">Buat organisasi, lalu tambahkan acara pertama untuk mulai mengelola persiapannya. <Link href="/app/organizations" className="underline">Kelola Organisasi</Link></Notice>}
    <div className="divide-y divide-border">{events?.items.map(event=><Link key={event.id} href={`/app/events/${event.id}`} className="flex flex-wrap items-center justify-between gap-3 py-5"><div><h2 className="font-medium">{event.name}</h2><p className="mt-1 text-sm text-muted">{dateTime(event.starts_at,event.timezone)} · {event.venue||'Venue belum ditentukan'}</p></div><span className="rounded-md border border-border px-3 py-1 text-xs">{statusLabels[event.status]}</span></Link>)}</div>
    {events&&<div className="flex justify-between text-sm"><span>{events.total} acara · Halaman {page}</span><div className="space-x-4"><button disabled={page===1} onClick={()=>setPage(page-1)} className="disabled:opacity-40">Sebelumnya</button><button disabled={page*20>=events.total} onClick={()=>setPage(page+1)} className="disabled:opacity-40">Berikutnya</button></div></div>}
  </div>;
}
