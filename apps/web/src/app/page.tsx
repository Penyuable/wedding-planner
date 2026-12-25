import { Notice } from '../components/ui/notice';
import { getApiHealth } from '../lib/api';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const online = await getApiHealth();
  return <div className="max-w-2xl space-y-8">
    <div>
      <p className="mb-3 text-sm font-medium text-primary-hover">Wedding Rundown & Event Planner</p>
      <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Setiap Acara, Terencana dengan Lebih Baik.</h1>
      <p className="mt-4 text-base leading-7 text-muted">Kelola rundown, tim, anggaran, dan seluruh persiapan acara dalam satu platform.</p>
    </div>
    <div className="flex flex-wrap gap-3"><Link href="/register" className="rounded-md bg-primary-hover px-5 py-3 text-sm font-medium text-white">Mulai Gratis</Link><Link href="/login" className="rounded-md border border-border bg-surface px-5 py-3 text-sm font-medium">Masuk</Link><Link href="/app" className="px-5 py-3 text-sm underline">Buka Dashboard</Link></div>
    <Notice title={online ? 'Layanan API tersedia' : 'Layanan API belum dapat dihubungi'} tone={online ? 'success' : 'warning'}>
      {online ? 'Koneksi web ke API berhasil diperiksa.' : 'Silakan muat ulang halaman beberapa saat lagi.'}
    </Notice>
  </div>;
}
