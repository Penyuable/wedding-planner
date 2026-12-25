'use client';
import { useId, useRef, useState, type FormEvent } from 'react';
import type { Page } from '@wedding/api-contracts';
import { api, message } from '../lib/client-api';
import { useApi } from '../lib/use-api';
import { dateTime, localDate, rupiah, statusLabels } from '../lib/format';
import { Button } from './ui/button';
import { Notice } from './ui/notice';
import { Input } from './ui/input';
import { Select } from './ui/select';

export interface Field {
  name:string;label:string;type?:'text'|'number'|'datetime-local'|'select'|'checkbox'|'list'|'multiselect'|'textarea';
  required?:boolean;min?:number;max?:number;defaultValue?:string|number|boolean;options?:{value:string;label:string}[];
}
export interface Column {name:string;label:string;format?:'date'|'money'|'status'|'boolean'|'list'}
export function ResourcePanel({title,listPath,resource,fields,columns,canWrite,onChange,rowActions}:{title:string;listPath:string;resource:string;fields:Field[];columns:Column[];canWrite:boolean;onChange?:()=>void;rowActions?:(row:Record<string,unknown>)=>React.ReactNode}) {
  const [page,setPage]=useState(1),[search,setSearch]=useState(''),[edit,setEdit]=useState<Record<string,unknown>|null>(null),[showForm,setShowForm]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const formId=useId();
  const submissionKey=useRef<string|null>(null);
  const {data,error:loadError,reload}=useApi<Page<Record<string,unknown>>>(`${listPath}?page=${page}&limit=20&search=${encodeURIComponent(search)}`);
  function changed(){reload();onChange?.();}
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError('');setSuccess('');
    const form=new FormData(event.currentTarget),body:Record<string,unknown>={};
    for(const field of fields){
      const value=String(form.get(field.name)??'').trim();
      if(field.type==='checkbox')body[field.name]=form.has(field.name);
      else if(field.type==='multiselect')body[field.name]=form.getAll(field.name);
      else if(field.type==='list')body[field.name]=value.split(',').map(value=>value.trim()).filter(Boolean);
      else if(field.type==='number'){if(value!=='')body[field.name]=Number(value);}
      else if(field.type==='datetime-local')body[field.name]=value?new Date(value).toISOString():null;
      else if(value||!field.name.endsWith('_id'))body[field.name]=value;
      else body[field.name]=null;
    }
    if(resource==='expenses'&&!edit){submissionKey.current??=crypto.randomUUID();body.idempotency_key=submissionKey.current;}
    try{
      await api(edit?`${resource}/${edit.id}`:listPath,{method:edit?'PATCH':'POST',body:JSON.stringify(body)});
      submissionKey.current=null;setEdit(null);setShowForm(false);setSuccess('Perubahan berhasil disimpan.');changed();
    }catch(error){setError(message(error));}finally{setBusy(false);}
  }
  async function remove(row:Record<string,unknown>){
    if(!window.confirm(`Hapus ${String(row.title??row.name??row.category??'data ini')}? Tindakan ini tidak dapat dibatalkan.`))return;
    setBusy(true);setError('');
    try{await api(`${resource}/${row.id}`,{method:'DELETE'});setSuccess('Data berhasil dihapus.');changed();}catch(error){setError(message(error));}finally{setBusy(false);}
  }
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">{title}</h2>{canWrite&&<Button onClick={()=>{submissionKey.current=null;setEdit(null);setShowForm(!showForm);}}>Tambah {title}</Button>}</div>
    {(error||loadError)&&<Notice title={error||loadError} tone="error"/>}{success&&<Notice title={success} tone="success"/>}
    {showForm&&canWrite&&<form key={String(edit?.id??'new')} onSubmit={submit} className="grid gap-4 rounded-md border border-border bg-surface p-5 sm:grid-cols-2">
      {fields.map(field=>{
        const value=edit?.[field.name]??field.defaultValue??'';const id=`${formId}-${field.name}`;
        if(field.type==='checkbox')return <label key={id} className="flex items-center gap-2 text-sm"><input name={field.name} type="checkbox" defaultChecked={Boolean(value)} className="size-4"/>{field.label}</label>;
        if(field.type==='select'||field.type==='multiselect')return <Select key={id} id={id} name={field.name} label={field.label} required={field.required} multiple={field.type==='multiselect'} defaultValue={Array.isArray(value)?value as string[]:String(value)}>
          {field.type==='select'&&!field.required&&<option value="">Belum ditentukan</option>}{field.options?.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>;
        if(field.type==='textarea')return <label key={id} className="space-y-1.5 text-sm sm:col-span-2"><span>{field.label}</span><textarea id={id} name={field.name} defaultValue={String(value)} maxLength={field.max??2000} className="min-h-24 w-full rounded-md border border-border px-3 py-2"/></label>;
        return <Input key={id} id={id} name={field.name} label={field.label} type={field.type==='list'?'text':field.type??'text'} required={field.required} min={field.min} max={field.type==='number'?field.max:undefined} step={field.type==='number'?'0.01':undefined} maxLength={field.type==='number'?undefined:field.max??250} defaultValue={field.type==='datetime-local'?localDate(value):Array.isArray(value)?value.join(', '):String(value)}/>;
      })}
      <div className="flex gap-3 sm:col-span-2"><Button disabled={busy}>{busy?'Menyimpan…':'Simpan Perubahan'}</Button><button type="button" onClick={()=>{setShowForm(false);setEdit(null);}} className="text-sm underline">Batalkan</button></div>
    </form>}
    <Input id={`${formId}-search`} label={`Cari ${title}`} value={search} onChange={event=>{setSearch(event.target.value);setPage(1);}} placeholder="Ketik untuk mencari…"/>
    {!data&&!loadError?<Notice title="Memuat data…"/>:data&&!data.items.length?<Notice title={`Belum ada ${title.toLowerCase()}.`}>Tambahkan data untuk melengkapi persiapan acara.</Notice>:data&&<>
      <div className="overflow-x-auto rounded-md border border-border bg-surface"><table className="w-full text-left text-sm"><thead className="border-b border-border text-muted"><tr>{columns.map(column=><th key={column.name} className="whitespace-nowrap px-4 py-3 font-medium">{column.label}</th>)}{(canWrite||rowActions)&&<th className="px-4 py-3">Tindakan</th>}</tr></thead><tbody>
        {data.items.map(row=><tr key={String(row.id)} className="border-b border-border last:border-0">{columns.map(column=>{
          const value=row[column.name];const text=column.format==='date'?dateTime(value):column.format==='money'?rupiah(value):column.format==='boolean'?value?'Ya':'Tidak':column.format==='status'?statusLabels[String(value)]??String(value):column.format==='list'?Array.isArray(value)?value.join(', '):'—':String(value??'—');
          return <td key={column.name} className="min-w-24 px-4 py-3 align-top">{text}</td>;
        })}{(canWrite||rowActions)&&<td className="px-4 py-3"><div className="flex gap-3">{canWrite&&<><button disabled={busy} onClick={()=>{setEdit(row);setShowForm(true);}} className="text-information underline">Ubah</button><button disabled={busy} onClick={()=>void remove(row)} className="text-danger underline">Hapus</button></>}{rowActions?.(row)}</div></td>}</tr>)}
      </tbody></table></div>
      <div className="flex items-center justify-between text-sm"><span>{data.total} data · Halaman {page}</span><div className="flex gap-3"><button disabled={page===1} onClick={()=>setPage(page-1)} className="disabled:opacity-40">Sebelumnya</button><button disabled={page*20>=data.total} onClick={()=>setPage(page+1)} className="disabled:opacity-40">Berikutnya</button></div></div>
    </>}
  </section>;
}
