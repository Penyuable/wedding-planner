'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { EventRecord, Organization, Page } from '@wedding/api-contracts';
import { useApi } from '../lib/use-api';
import { api, message } from '../lib/client-api';
import { localDate, statusLabels } from '../lib/format';
import { Input } from './ui/input';
import { Select } from './ui/select';
import { Button } from './ui/button';
import { Notice } from './ui/notice';

export function EventForm({event,onSaved}:{event?:EventRecord;onSaved?:()=>void}) {
  const {data:organizations,error:orgError}=useApi<Page<Organization>>('organizations?limit=100');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),router=useRouter();
  async function submit(action:FormEvent<HTMLFormElement>){
    action.preventDefault();setBusy(true);setError('');const form=new FormData(action.currentTarget);
    const body={name:form.get('name'),category:form.get('category'),venue:form.get('venue'),address:form.get('address'),description:form.get('description'),status:form.get('status'),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,
      starts_at:new Date(String(form.get('starts_at'))).toISOString(),ends_at:new Date(String(form.get('ends_at'))).toISOString(),...(!event?{organization_id:form.get('organization_id')}:{})};
    try{const result=await api<EventRecord>(event?`events/${event.id}`:'events',{method:event?'PATCH':'POST',body:JSON.stringify(body)});if(onSaved)onSaved();else router.push(`/app/events/${result.id}`);}
    catch(error){setError(message(error));}finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="grid gap-4 rounded-md border border-border bg-surface p-5 sm:grid-cols-2">
    {(error||orgError)&&<div className="sm:col-span-2"><Notice title={error||orgError} tone="error"/></div>}
    {!event&&<Select id="event-org" name="organization_id" label="Organisasi" required><option value="">Pilih organisasi</option>{organizations?.items.map(org=><option key={org.id} value={org.id}>{org.name}</option>)}</Select>}
    <Input id="event-name" name="name" label="Nama Acara" required minLength={2} maxLength={150} defaultValue={event?.name}/>
    <Select id="event-category" name="category" label="Jenis Acara" defaultValue={event?.category??'Wedding'}>{['Wedding','Engagement','Birthday','Corporate Event','Concert','Gathering','Seminar','Exhibition','Other'].map(value=><option key={value}>{value}</option>)}</Select>
    <Select id="event-status" name="status" label="Status" defaultValue={event?.status??'draft'}>{['draft','planning','ready','ongoing','completed','cancelled','archived'].map(value=><option key={value} value={value}>{statusLabels[value]}</option>)}</Select>
    <Input id="event-start" name="starts_at" label="Waktu Mulai" type="datetime-local" required defaultValue={localDate(event?.starts_at)}/>
    <Input id="event-end" name="ends_at" label="Waktu Selesai" type="datetime-local" required defaultValue={localDate(event?.ends_at)}/>
    <Input id="event-venue" name="venue" label="Venue" maxLength={250} defaultValue={event?.venue}/>
    <Input id="event-address" name="address" label="Alamat" maxLength={1000} defaultValue={event?.address}/>
    <label className="space-y-1.5 text-sm sm:col-span-2"><span>Deskripsi</span><textarea name="description" defaultValue={event?.description} maxLength={5000} className="min-h-24 w-full rounded-md border border-border p-3"/></label>
    <p className="text-xs text-muted sm:col-span-2">Waktu mengikuti zona waktu perangkat Anda. Acara baru hanya dapat dibuat oleh pemilik organisasi.</p>
    <div><Button disabled={busy}>{busy?'Menyimpan…':event?'Simpan Perubahan':'Buat Acara'}</Button></div>
  </form>;
}
