'use client';
import { useState, type FormEvent } from 'react';
import type { EventMember, Invitation, Organization, Page } from '@wedding/api-contracts';
import { api, message } from '../../../lib/client-api';
import { useApi } from '../../../lib/use-api';
import { dateTime, statusLabels } from '../../../lib/format';
import { useAuth } from '../../../components/auth-provider';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Notice } from '../../../components/ui/notice';
import { Select } from '../../../components/ui/select';

function OrganizationDetails({org}:{org:Organization}) {
  const {data:members,error:membersError}=useApi<EventMember[]>(`organizations/${org.id}/members?limit=100`);
  const [email,setEmail]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  async function invite(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError('');setSuccess('');
    try{await api(`organizations/${org.id}/invitations`,{method:'POST',body:JSON.stringify({email,role:'member'})});
      setEmail('');setSuccess('Undangan berhasil dikirim.');}
    catch(error){setError(message(error));}finally{setBusy(false);}
  }
  return <div className="space-y-4 border-t border-border pt-4">
    {error&&<Notice title={error} tone="error"/>}{success&&<Notice title={success} tone="success"/>}
    {membersError&&<Notice title={membersError} tone="error"/>}
    <div><h3 className="text-sm font-medium">Anggota Organisasi</h3>
      {!members&&!membersError?<p className="mt-2 text-sm text-muted">Memuat anggota…</p>
        :members?.length?<ul className="mt-2 divide-y divide-border rounded-md border border-border bg-surface">{members.map(member=><li key={member.user_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"><span className="break-all font-mono text-xs">{member.user_id}</span><span className="rounded-md border border-border px-2 py-0.5 text-xs">{statusLabels[member.role]??member.role}</span></li>)}</ul>
        :<p className="mt-2 text-sm text-muted">Belum ada anggota lain.</p>}
    </div>
    <form onSubmit={invite} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <Input id={`invite-${org.id}`} label="Undang Anggota Baru" type="email" required maxLength={254} value={email} onChange={event=>setEmail(event.target.value)} placeholder="email@contoh.com"/>
      <Button disabled={busy}>{busy?'Mengirim…':'Kirim Undangan'}</Button>
      <p className="text-xs text-muted sm:col-span-2">Undangan organisasi diberikan sebagai anggota. Akses acara diatur terpisah dari halaman acara.</p>
    </form>
  </div>;
}

export default function OrganizationsPage(){
  const {session}=useAuth();
  const [name,setName]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const {data:organizations,error:listError,reload}=useApi<Page<Organization>>('organizations?limit=100');
  const {data:invitations,error:inviteError,reload:reloadInvitations}=useApi<Invitation[]>('invitations?limit=100');
  const email=session?.user.email?.toLowerCase()??'';
  const pending=(invitations??[]).filter(invitation=>!invitation.accepted_at&&invitation.email.toLowerCase()===email);
  async function create(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError('');setSuccess('');
    try{await api('organizations',{method:'POST',body:JSON.stringify({name})});setName('');setSuccess('Organisasi berhasil dibuat.');reload();}
    catch(error){setError(message(error));}finally{setBusy(false);}
  }
  async function accept(invitation:Invitation){
    setBusy(true);setError('');setSuccess('');
    try{await api(`invitations/${invitation.id}/accept`,{method:'POST'});setSuccess('Undangan diterima. Organisasi kini tersedia di daftar Anda.');reload();reloadInvitations();}
    catch(error){setError(message(error));}finally{setBusy(false);}
  }
  return <div className="space-y-7">
    <div><h1 className="text-2xl font-semibold">Organisasi</h1><p className="mt-2 text-sm text-muted">Kelola organisasi, anggota, dan undangan kolaborasi.</p></div>
    {(error||listError||inviteError)&&<Notice title={error||listError||inviteError} tone="error"/>}{success&&<Notice title={success} tone="success"/>}
    {pending.length>0&&<section className="space-y-3">
      <h2 className="text-lg font-semibold">Undangan untuk Anda</h2>
      {pending.map(invitation=><div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface p-4">
        <div><p className="text-sm font-medium">Undangan bergabung sebagai {statusLabels[invitation.role]??invitation.role}</p><p className="mt-1 text-xs text-muted">Berlaku sampai {dateTime(invitation.expires_at)}</p></div>
        <Button disabled={busy} onClick={()=>void accept(invitation)}>Terima Undangan</Button>
      </div>)}
    </section>}
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Buat Organisasi</h2>
      <form onSubmit={create} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Input id="org-name" label="Nama Organisasi" required minLength={2} maxLength={100} value={name} onChange={event=>setName(event.target.value)} placeholder="Contoh: Studio Acara Nusantara"/>
        <Button disabled={busy}>{busy?'Menyimpan…':'Buat Organisasi'}</Button>
      </form>
    </section>
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Organisasi Anda</h2>
      {!organizations&&!listError?<Notice title="Memuat organisasi…"/>:organizations&&!organizations.items.length?<Notice title="Belum ada organisasi.">Buat organisasi untuk mulai mengelola acara dan mengundang anggota tim.</Notice>
        :organizations?.items.map(org=><article key={org.id} className="rounded-md border border-border bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-medium">{org.name}</h3><span className="text-xs text-muted">Dibuat {dateTime(org.created_at)}</span></div>
          <div className="mt-4"><OrganizationDetails org={org}/></div>
        </article>)}
    </section>
  </div>;
}
