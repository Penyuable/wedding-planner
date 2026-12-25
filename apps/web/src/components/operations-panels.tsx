'use client';
import { useState, type FormEvent } from 'react';
import type { BudgetSummary, EventMember, Invitation, Page, TaskRecord } from '@wedding/api-contracts';
import { api, message } from '../lib/client-api';
import { useApi } from '../lib/use-api';
import { dateTime, rupiah, statusLabels } from '../lib/format';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Notice } from './ui/notice';
import { Select } from './ui/select';
import { ResourcePanel, type Field } from './resource-panel';
import { useAuth } from './auth-provider';

interface ChecklistRecord { id: string; task_id: string; title: string; completed: boolean }

const taskFields: Field[] = [
  { name: 'title', label: 'Nama Tugas', required: true, max: 200 },
  { name: 'status', label: 'Status', type: 'select', required: true, defaultValue: 'todo', options: ['todo', 'ongoing', 'review', 'completed', 'cancelled'].map(value => ({ value, label: statusLabels[value] })) },
  { name: 'priority', label: 'Prioritas', type: 'select', required: true, defaultValue: 'normal', options: ['low', 'normal', 'high'].map(value => ({ value, label: statusLabels[value] })) },
  { name: 'due_at', label: 'Tenggat', type: 'datetime-local' },
  { name: 'assigned_to', label: 'Penanggung Jawab', max: 100 },
  { name: 'notes', label: 'Catatan', type: 'textarea' },
];

function TaskChecklist({ eventId, tasks, canWrite }: { eventId: string; tasks: TaskRecord[]; canWrite: boolean }) {
  const [taskId, setTaskId] = useState(''), [title, setTitle] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const { data, error: loadError, reload } = useApi<Page<ChecklistRecord>>(`events/${eventId}/checklists?limit=100`);
  const taskTitle = (id: string) => tasks.find(task => task.id === id)?.title ?? 'Tugas tidak ditemukan';
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try { await api(`events/${eventId}/checklists`, { method: 'POST', body: JSON.stringify({ task_id: taskId, title }) }); setTitle(''); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function toggle(item: ChecklistRecord) {
    setBusy(true); setError('');
    try { await api(`checklists/${item.id}`, { method: 'PATCH', body: JSON.stringify({ completed: !item.completed }) }); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm('Hapus item checklist ini?')) return;
    setBusy(true); setError('');
    try { await api(`checklists/${id}`, { method: 'DELETE' }); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  return <section className="space-y-3">
    <h3 className="text-base font-semibold">Checklist Persiapan</h3>
    {(error || loadError) && <Notice title={error || loadError} tone="error"/>}
    {canWrite && (tasks.length ? <form onSubmit={add} className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Select id="checklist-task" label="Tugas Induk" required value={taskId} onChange={event => setTaskId(event.target.value)}>
        <option value="">Pilih tugas</option>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
      </Select>
      <Input id="checklist-title" label="Item Checklist" required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} placeholder="Contoh: Konfirmasi jumlah kursi"/>
      <Button disabled={busy || !taskId}>{busy ? 'Menyimpan…' : 'Tambah Item'}</Button>
    </form> : <Notice title="Belum ada tugas.">Buat tugas terlebih dahulu sebelum menambahkan checklist.</Notice>)}
    {!data && !loadError ? <Notice title="Memuat checklist…"/>
      : data && !data.items.length ? <Notice title="Belum ada item checklist.">Tambahkan langkah persiapan pada tugas agar tim tidak melewatkan detail.</Notice>
      : <ul className="divide-y divide-border rounded-md border border-border bg-surface">{data?.items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <label className="flex min-w-0 items-center gap-3 text-sm"><input type="checkbox" className="size-4" checked={item.completed} disabled={busy || !canWrite} onChange={() => void toggle(item)}/><span className={item.completed ? 'text-muted line-through' : ''}>{item.title}</span></label>
        <div className="flex items-center gap-3 text-xs text-muted"><span className="max-w-48 truncate">{taskTitle(item.task_id)}</span>{canWrite && <button disabled={busy} onClick={() => void remove(item.id)} className="text-danger underline">Hapus</button>}</div>
      </li>)}</ul>}
  </section>;
}

export function TasksPanel({ eventId, canWrite }: { eventId: string; canWrite: boolean }) {
  const { data: tasks, reload: reloadTasks } = useApi<Page<TaskRecord>>(`events/${eventId}/tasks?limit=100`);
  const {data:team}=useApi<EventMember[]>(`events/${eventId}/members?limit=100`);
  const {session}=useAuth();const [version,setVersion]=useState(0),[statusError,setStatusError]=useState('');
  const fields:Field[]=[...taskFields,{name:'assignee_id',label:'Akun Penerima Tugas',type:'select',options:team?.map(member=>({value:member.user_id,label:member.display_name||member.user_id}))}];
  async function updateStatus(id:string,status:string){
    setStatusError('');
    try{await api(`tasks/${id}`,{method:'PATCH',body:JSON.stringify({status})});setVersion(value=>value+1);reloadTasks();}
    catch(error){setStatusError(message(error));}
  }
  return <div className="space-y-7">
    {statusError&&<Notice title={statusError} tone="error"/>}
    <ResourcePanel key={version} title="Tugas" listPath={`events/${eventId}/tasks`} resource="tasks" fields={fields} canWrite={canWrite} onChange={reloadTasks}
      rowActions={!canWrite?row=>row.assignee_id===session?.user.id?<select aria-label={`Status tugas ${row.title}`} value={String(row.status)} onChange={event=>void updateStatus(String(row.id),event.target.value)} className="rounded-md border border-border p-2">{['todo','ongoing','review','completed','cancelled'].map(status=><option key={status} value={status}>{statusLabels[status]}</option>)}</select>:null:undefined}
      columns={[{ name: 'title', label: 'Nama Tugas' }, { name: 'status', label: 'Status', format: 'status' }, { name: 'priority', label: 'Prioritas', format: 'status' }, { name: 'due_at', label: 'Tenggat', format: 'date' }, { name: 'assigned_to', label: 'Penanggung Jawab' }]}/>
    <TaskChecklist eventId={eventId} tasks={tasks?.items ?? []} canWrite={canWrite}/>
  </div>;
}

function BudgetPanelContent({ eventId }: { eventId: string }) {
  const { data: summary, error, reload } = useApi<BudgetSummary>(`events/${eventId}/budget-summary`);
  const budgetFields: Field[] = [
    { name: 'category', label: 'Kategori Anggaran', required: true, max: 100 },
    { name: 'estimated', label: 'Total Anggaran (Rp)', type: 'number', required: true, min: 0, max: 1000000000000 },
  ];
  const expenseFields: Field[] = [
    { name: 'title', label: 'Nama Pengeluaran', required: true, max: 200 },
    { name: 'category', label: 'Kategori', required: true, max: 100 },
    { name: 'amount', label: 'Nilai Pengeluaran (Rp)', type: 'number', required: true, min: 0, max: 1000000000000 },
    { name: 'paid_amount', label: 'Sudah Dibayar (Rp)', type: 'number', min: 0, max: 1000000000000 },
    { name: 'due_at', label: 'Jatuh Tempo Pembayaran', type: 'datetime-local' },
  ];
  return <div className="space-y-7">
    {error && <Notice title={error} tone="error"/>}
    {summary && <dl className="grid grid-cols-2 gap-4 border-y border-border py-5 lg:grid-cols-5">
      {[['Total Anggaran', summary.estimated], ['Pengeluaran Aktual', summary.actual], ['Sudah Dibayar', summary.paid], ['Sisa Anggaran', summary.remaining], ['Belum Dibayar', summary.outstanding]].map(([label, value]) =>
        <div key={String(label)}><dt className="text-xs text-muted">{label}</dt><dd className={`mt-2 text-lg font-semibold ${Number(value) < 0 ? 'text-danger' : ''}`}>{rupiah(value)}</dd></div>)}
    </dl>}
    <ResourcePanel title="Anggaran" listPath={`events/${eventId}/budgets`} resource="budgets" fields={budgetFields} canWrite onChange={reload}
      columns={[{ name: 'category', label: 'Kategori' }, { name: 'estimated', label: 'Total Anggaran', format: 'money' }]}/>
    <ResourcePanel title="Pengeluaran" listPath={`events/${eventId}/expenses`} resource="expenses" fields={expenseFields} canWrite onChange={reload}
      columns={[{ name: 'title', label: 'Pengeluaran' }, { name: 'category', label: 'Kategori' }, { name: 'amount', label: 'Nilai', format: 'money' }, { name: 'paid_amount', label: 'Sudah Dibayar', format: 'money' }, { name: 'due_at', label: 'Jatuh Tempo', format: 'date' }]}/>
  </div>;
}

export function BudgetPanel({ eventId, allowed }: { eventId: string; allowed: boolean }) {
  if (!allowed) return <Notice title="Akses anggaran terbatas.">Anda tidak memiliki izin untuk melihat data keuangan acara ini.</Notice>;
  return <BudgetPanelContent eventId={eventId}/>;
}

export function VendorsPanel({ eventId, allowed }: { eventId: string; allowed: boolean }) {
  if (!allowed) return <Notice title="Akses kontak terbatas.">Anda tidak memiliki izin untuk melihat daftar vendor acara ini.</Notice>;
  const fields: Field[] = [
    { name: 'name', label: 'Nama Vendor', required: true, max: 150 },
    { name: 'category', label: 'Kategori', max: 100 },
    { name: 'contact', label: 'Kontak', max: 250 },
    { name: 'notes', label: 'Catatan', type: 'textarea' },
  ];
  return <ResourcePanel title="Vendor" listPath={`events/${eventId}/vendors`} resource="vendors" fields={fields} canWrite
    columns={[{ name: 'name', label: 'Nama Vendor' }, { name: 'category', label: 'Kategori' }, { name: 'contact', label: 'Kontak' }, { name: 'notes', label: 'Catatan' }]}/>;
}

export function GuestsPanel({ eventId, allowed }: { eventId: string; allowed: boolean }) {
  if (!allowed) return <Notice title="Akses kontak terbatas.">Anda tidak memiliki izin untuk melihat daftar tamu acara ini.</Notice>;
  const fields: Field[] = [
    { name: 'name', label: 'Nama Tamu', required: true, max: 150 },
    { name: 'category', label: 'Kategori', max: 100 },
    { name: 'contact', label: 'Kontak', max: 250 },
    { name: 'rsvp', label: 'RSVP', type: 'select', defaultValue: 'pending', options: ['pending', 'confirmed', 'declined'].map(value => ({ value, label: statusLabels[value] })) },
    { name: 'guests_count', label: 'Jumlah Tamu', type: 'number', required: true, min: 1, max: 100, defaultValue: 1 },
    { name: 'table_name', label: 'Meja', max: 100 },
  ];
  return <ResourcePanel title="Tamu" listPath={`events/${eventId}/guests`} resource="guests" fields={fields} canWrite
    columns={[{ name: 'name', label: 'Nama Tamu' }, { name: 'category', label: 'Kategori' }, { name: 'rsvp', label: 'RSVP', format: 'status' }, { name: 'guests_count', label: 'Jumlah' }, { name: 'table_name', label: 'Meja' }, { name: 'contact', label: 'Kontak' }]}/>;
}

export function SessionsPanel({ eventId, canWrite }: { eventId: string; canWrite: boolean }) {
  const fields: Field[] = [
    { name: 'name', label: 'Nama Sesi', required: true, max: 150 },
    { name: 'starts_at', label: 'Waktu Mulai', type: 'datetime-local', required: true },
    { name: 'ends_at', label: 'Waktu Selesai', type: 'datetime-local', required: true },
  ];
  return <ResourcePanel title="Sesi Acara" listPath={`events/${eventId}/sessions`} resource="sessions" fields={fields} canWrite={canWrite}
    columns={[{ name: 'name', label: 'Sesi' }, { name: 'starts_at', label: 'Mulai', format: 'date' }, { name: 'ends_at', label: 'Selesai', format: 'date' }]}/>;
}

export function ActivityLogsPanel({ eventId, allowed }: { eventId: string; allowed: boolean }) {
  if (!allowed) return <Notice title="Akses riwayat terbatas.">Hanya Event Manager atau pemilik organisasi yang dapat melihat riwayat aktivitas.</Notice>;
  return <ResourcePanel title="Aktivitas" listPath={`events/${eventId}/activity-logs`} resource="activity_logs" canWrite={false}
    fields={[]} columns={[{ name: 'created_at', label: 'Waktu', format: 'date' }, { name: 'action', label: 'Tindakan' }, { name: 'entity', label: 'Data' }, { name: 'actor_id', label: 'Pelaku' }]}/>;
}

const eventRoles = ['manager', 'coordinator', 'staff', 'client', 'vendor'];

function MemberRow({ eventId, member, canManage, onChanged }: { eventId: string; member: EventMember; canManage: boolean; onChanged: () => void }) {
  const [role, setRole] = useState(member.role), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function save() {
    setBusy(true); setError('');
    try { await api(`events/${eventId}/members`, { method: 'PATCH', body: JSON.stringify({ user_id: member.user_id, role }) }); onChanged(); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  return <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
    <span className="break-all text-sm">{member.display_name||member.user_id}</span>
    {canManage&&member.role!=='owner' ? <div className="flex flex-wrap items-center gap-2">
      {error && <span className="text-xs text-danger">{error}</span>}
      <select aria-label="Peran anggota" value={role} onChange={event => setRole(event.target.value)} className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm">{eventRoles.map(value => <option key={value} value={value}>{statusLabels[value]}</option>)}</select>
      <button type="button" disabled={busy || role === member.role} onClick={() => void save()} className="rounded-md border border-border px-2.5 py-1.5 text-sm hover:bg-background disabled:opacity-40">{busy ? 'Menyimpan…' : 'Simpan Peran'}</button>
    </div> : <span className="rounded-md border border-border px-2 py-0.5 text-xs">{statusLabels[member.role] ?? member.role}</span>}
  </li>;
}

export function TeamPanel({ eventId, organizationId, canManage }: { eventId: string; organizationId: string; canManage: boolean }) {
  const { data: members, error: memberError, reload: reloadMembers } = useApi<EventMember[]>(`events/${eventId}/members?limit=100`);
  const { data: invitations, error: invitationError, reload: reloadInvitations } = useApi<Invitation[]>('invitations?limit=100');
  const [email, setEmail] = useState(''), [role, setRole] = useState('coordinator'), [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState('');
  const pending = (invitations ?? []).filter(invitation => invitation.event_id === eventId && !invitation.accepted_at);
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setSuccess('');
    try {
      await api(`organizations/${organizationId}/invitations`, { method: 'POST', body: JSON.stringify({ email, role, event_id: eventId }) });
      setEmail(''); setSuccess('Undangan anggota acara berhasil dikirim.'); reloadInvitations();
    } catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  return <div className="space-y-6">
    <div><h2 className="text-lg font-semibold">Anggota Acara</h2><p className="mt-1 text-sm text-muted">Atur peran anggota yang dapat mengakses acara ini. Undangan dikirim berdasarkan alamat email.</p></div>
    {error && <Notice title={error} tone="error"/>}{success && <Notice title={success} tone="success"/>}
    {(memberError || invitationError) && <Notice title={memberError || invitationError} tone="error"/>}
    {!members && !memberError ? <Notice title="Memuat anggota…"/>
      : members && !members.length ? <Notice title="Belum ada anggota acara.">Undang anggota tim untuk berkolaborasi pada acara ini.</Notice>
      : <ul className="divide-y divide-border rounded-md border border-border bg-surface">{members?.map(member => <MemberRow key={`${member.user_id}-${member.role}`} eventId={eventId} member={member} canManage={canManage} onChanged={reloadMembers}/>)}</ul>}
    {canManage ? <form onSubmit={invite} className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-[1fr_200px_auto] sm:items-end">
      <Input id="event-invite-email" label="Email Anggota" type="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} placeholder="email@contoh.com"/>
      <Select id="event-invite-role" label="Peran" value={role} onChange={event => setRole(event.target.value)}>{eventRoles.map(value => <option key={value} value={value}>{statusLabels[value]}</option>)}</Select>
      <Button disabled={busy}>{busy ? 'Mengirim…' : 'Kirim Undangan'}</Button>
      <p className="text-xs text-muted sm:col-span-3">Undangan tersedia di akun penerima. Hanya Event Manager atau pemilik organisasi dapat mengundang anggota acara.</p>
    </form> : <Notice title="Mode lihat saja.">Hanya Event Manager atau pemilik organisasi yang dapat mengubah anggota dan mengirim undangan.</Notice>}
    <section className="space-y-2"><h3 className="text-base font-semibold">Undangan Tertunda</h3>
      {!pending.length ? <p className="text-sm text-muted">Tidak ada undangan tertunda untuk acara ini.</p>
        : <ul className="divide-y divide-border rounded-md border border-border bg-surface">{pending.map(invitation => <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"><span>{invitation.email}</span><span className="text-xs text-muted">{statusLabels[invitation.role] ?? invitation.role} · berlaku sampai {dateTime(invitation.expires_at)}</span></li>)}</ul>}
    </section>
  </div>;
}
