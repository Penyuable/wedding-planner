import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './globals.css';
import { AuthProvider } from '../components/auth-provider';

export const metadata: Metadata = {
  title: 'Wedding Rundown & Event Planner',
  description: 'Setiap Acara, Terencana dengan Lebih Baik.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body className="font-sans antialiased">
    <a href="#main" className="sr-only focus:not-sr-only focus:block focus:p-4">Lewati ke konten</a>
    <header className="border-b border-border bg-surface print:hidden">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-5 sm:px-8">
        <CalendarDays className="text-primary-hover" size={24} aria-hidden="true" />
        <Link href="/" className="text-sm font-semibold sm:text-base">Wedding Rundown & Event Planner</Link>
      </div>
    </header>
    <main id="main" className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12 print:p-0"><AuthProvider>{children}</AuthProvider></main>
    <footer className="mx-auto max-w-7xl border-t border-border px-5 py-6 text-sm text-muted sm:px-8 print:hidden">Setiap Acara, Terencana dengan Lebih Baik.</footer>
  </body></html>;
}
