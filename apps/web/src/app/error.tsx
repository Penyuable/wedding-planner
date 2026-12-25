'use client';

import { Button } from '../components/ui/button';
import { Notice } from '../components/ui/notice';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="max-w-xl space-y-4">
    <Notice tone="error" title="Halaman belum dapat dimuat">Silakan coba lagi beberapa saat lagi.</Notice>
    <Button onClick={reset}>Coba Lagi</Button>
  </div>;
}
