import Link from 'next/link';
import { Notice } from '../components/ui/notice';
export default function NotFound() {
  return <div className="space-y-4"><Notice title="Halaman tidak ditemukan">Periksa alamat halaman yang Anda buka.</Notice><Link href="/" className="text-sm underline">Kembali ke Beranda</Link></div>;
}
