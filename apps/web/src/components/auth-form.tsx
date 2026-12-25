'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { api, message } from '../lib/client-api';
import { browserSupabase } from '../lib/supabase-browser';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Notice } from './ui/notice';

export function AuthForm({mode}:{mode:'login'|'register'|'recovery'|'password'}) {
  const [busy,setBusy] = useState(false),[error,setError] = useState(''),[success,setSuccess] = useState('');
  const router=useRouter();
  const titles={login:'Masuk ke Akun',register:'Buat Akun',recovery:'Pulihkan Kata Sandi',password:'Atur Kata Sandi Baru'};
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setError('');setSuccess('');
    const form=new FormData(event.currentTarget);
    try {
      const body=mode==='password'?{password:form.get('password')}:mode==='recovery'?{email:form.get('email')}:
        {email:form.get('email'),password:form.get('password'),...(mode==='register'?{display_name:form.get('display_name')}:{})};
      const result=await api<{session?:Session;message?:string}>(`auth/${mode}`,{method:mode==='password'?'PATCH':'POST',body:JSON.stringify(body)},mode!=='password');
      if (result.session) {
        const {error}=await browserSupabase().auth.setSession(result.session);
        if(error) throw error;
        router.replace('/app');
      } else setSuccess(result.message??'Perubahan berhasil disimpan.');
    } catch(error) {setError(message(error));} finally {setBusy(false);}
  }
  return <div className="mx-auto max-w-md space-y-6">
    <div><h1 className="text-2xl font-semibold">{titles[mode]}</h1><p className="mt-2 text-sm text-muted">Kelola persiapan acara dengan lebih terstruktur.</p></div>
    {error&&<Notice tone="error" title={error}/>}{success&&<Notice tone="success" title={success}/>}
    <form onSubmit={submit} className="space-y-4">
      {mode==='register'&&<Input id="display_name" name="display_name" label="Nama Lengkap" required minLength={2} maxLength={100} autoComplete="name"/>}
      {mode!=='password'&&<Input id="email" name="email" label="Email" type="email" required maxLength={254} autoComplete="email"/>}
      {mode!=='recovery'&&<Input id="password" name="password" label="Kata Sandi" type="password" required minLength={8} maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'}/>}
      <Button disabled={busy} className="w-full">{busy?'Memproses…':mode==='login'?'Masuk':mode==='register'?'Daftar':mode==='password'?'Simpan Kata Sandi':'Kirim Tautan Pemulihan'}</Button>
    </form>
    <div className="flex flex-wrap justify-between gap-3 text-sm">
      <Link href={mode==='login'?'/register':'/login'} className="underline">{mode==='login'?'Belum punya akun? Daftar':'Kembali ke halaman masuk'}</Link>
      {mode==='login'&&<Link href="/forgot-password" className="underline">Lupa kata sandi?</Link>}
    </div>
  </div>;
}
