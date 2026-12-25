'use client';
import Link from 'next/link';
import { useAuth } from '../../../components/auth-provider';
import { Notice } from '../../../components/ui/notice';
export default function CallbackPage(){
  const {session,loading,error}=useAuth();
  return <div className="space-y-4"><Notice title={loading?'Memverifikasi akun…':session?'Akun berhasil diverifikasi':error||'Tautan verifikasi belum valid atau sudah kedaluwarsa.'} tone={session?'success':loading?'neutral':'error'}/><Link href={session?'/app':'/login'} className="underline">{session?'Buka Dashboard':'Kembali ke halaman masuk'}</Link></div>;
}
