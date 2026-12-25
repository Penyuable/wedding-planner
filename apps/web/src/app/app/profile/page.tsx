'use client';
import { useState, type FormEvent } from 'react';
import { api, message } from '../../../lib/client-api';
import { useApi } from '../../../lib/use-api';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Notice } from '../../../components/ui/notice';

interface Me { id: string; email: string; profile: { id: string; display_name: string } }

export default function ProfilePage() {
  const { data, error: loadError, reload } = useApi<Me>('auth/me');
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [success, setSuccess] = useState('');
  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy('profile'); setError(''); setSuccess('');
    const form = new FormData(event.currentTarget);
    try { await api('auth/profile', { method: 'PATCH', body: JSON.stringify({ display_name: form.get('display_name') }) }); setSuccess('Nama tampilan berhasil diperbarui.'); reload(); }
    catch (error) { setError(message(error)); } finally { setBusy(''); }
  }
  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSuccess('');
    const form = new FormData(event.currentTarget);
    if (form.get('password') !== form.get('confirm_password')) { setError('Konfirmasi kata sandi tidak sama.'); return; }
    setBusy('password');
    const formElement = event.currentTarget;
    try { await api('auth/password', { method: 'PATCH', body: JSON.stringify({ password: form.get('password') }) }); formElement.reset(); setSuccess('Kata sandi berhasil diperbarui.'); }
    catch (error) { setError(message(error)); } finally { setBusy(''); }
  }
  return <div className="max-w-xl space-y-7">
    <div><h1 className="text-2xl font-semibold">Profil</h1><p className="mt-2 text-sm text-muted">Perbarui identitas dan keamanan akun Anda.</p></div>
    {(error || loadError) && <Notice title={error || loadError} tone="error"/>}
    {success && <Notice title={success} tone="success"/>}
    {!data && !loadError ? <Notice title="Memuat profil…"/> : data && <>
      <section className="space-y-4"><h2 className="text-lg font-semibold">Informasi Akun</h2>
        <p className="text-sm"><span className="text-muted">Email:</span> {data.email}</p>
        <form onSubmit={saveProfile} key={data.profile.display_name} className="space-y-4">
          <Input id="display_name" name="display_name" label="Nama Tampilan" required minLength={2} maxLength={100} defaultValue={data.profile.display_name}/>
          <Button disabled={busy === 'profile'}>{busy === 'profile' ? 'Menyimpan…' : 'Simpan Nama'}</Button>
        </form>
      </section>
      <section className="space-y-4 border-t border-border pt-6"><h2 className="text-lg font-semibold">Ubah Kata Sandi</h2>
        <form onSubmit={savePassword} className="space-y-4">
          <Input id="new-password" name="password" label="Kata Sandi Baru" type="password" required minLength={8} maxLength={128} autoComplete="new-password"/>
          <Input id="confirm-password" name="confirm_password" label="Konfirmasi Kata Sandi Baru" type="password" required minLength={8} maxLength={128} autoComplete="new-password"/>
          <Button disabled={busy === 'password'}>{busy === 'password' ? 'Memperbarui…' : 'Perbarui Kata Sandi'}</Button>
        </form>
      </section>
    </>}
  </div>;
}
