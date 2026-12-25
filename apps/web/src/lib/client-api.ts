'use client';
import { browserSupabase } from './supabase-browser';

export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }
export async function api<T>(path: string, options: RequestInit = {}, anonymous = false): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type','application/json');
  if (!anonymous) {
    const {data:{session}} = await browserSupabase().auth.getSession();
    if (!session) throw new ApiError('Sesi berakhir. Silakan masuk kembali.',401);
    headers.set('Authorization',`Bearer ${session.access_token}`);
  }
  const response = await fetch(`/api/v1/${path}`,{...options,headers,signal:options.signal ?? AbortSignal.timeout(15_000),cache:'no-store'});
  if (!response.ok) {
    const body: {message?:string|string[]} = await response.json().catch(()=>({}));
    throw new ApiError(Array.isArray(body.message)?body.message.join(' '):body.message ?? 'Permintaan belum dapat diproses.',response.status);
  }
  return response.json() as Promise<T>;
}
export function message(error: unknown): string { return error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.'; }
