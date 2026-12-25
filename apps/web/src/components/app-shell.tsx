'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { CalendarDays, LayoutDashboard, Users, LogOut, Bell, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from './auth-provider';
import { Notice } from './ui/notice';
import { browserSupabase } from '../lib/supabase-browser';
import { api, message } from '../lib/client-api';

export function AppShell({children}:{children:React.ReactNode}) {
  const {session,loading,error}=useAuth(),router=useRouter(),pathname=usePathname();
  const [logoutError,setLogoutError]=useState('');
  useEffect(()=>{if(!loading&&!session)router.replace('/login');},[loading,session,router]);
  if(loading)return <Notice title="Memuat ruang kerja…"/>;
  if(error)return <Notice title={error} tone="error"/>;
  if(!session)return <Notice title="Mengarahkan ke halaman masuk…"/>;
  const links=[['/app','Dashboard',LayoutDashboard],['/app/organizations','Organisasi',Users],['/app/calendar','Kalender',CalendarDays],['/app/notifications','Notifikasi',Bell],['/app/profile','Profil',UserRound]] as const;
  async function logout(){
    try {await api('auth/logout',{method:'POST'});await browserSupabase().auth.signOut({scope:'local'});router.replace('/login');}
    catch(error){setLogoutError(message(error));}
  }
  return <div className="grid gap-8 md:grid-cols-[180px_1fr]">
    <aside className="print:hidden"><nav aria-label="Menu utama" className="flex flex-wrap gap-1 md:flex-col">
      {links.map(([href,label,Icon])=><Link key={href} href={href} aria-current={pathname===href?'page':undefined} className={`flex items-center gap-2 rounded-md px-3 py-2.5 text-sm ${pathname===href?'bg-border font-medium':'text-muted hover:bg-surface'}`}><Icon size={17} aria-hidden="true"/>{label}</Link>)}
      <button onClick={()=>void logout()} className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm text-muted hover:bg-surface"><LogOut size={17}/>Keluar</button>
    </nav><p className="mt-5 break-all px-3 text-xs text-muted">{session.user.email}</p></aside>
    <section className="min-w-0 space-y-4">{logoutError&&<Notice title={logoutError} tone="error"/>}{children}</section>
  </div>;
}
