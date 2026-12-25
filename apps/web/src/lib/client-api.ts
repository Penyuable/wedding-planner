'use client';
import { browserSupabase } from './supabase-browser';

export class ApiError extends Error { constructor(message: string, readonly status: number, readonly code?: string) { super(message); } }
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
    const text = await response.text().catch(()=> '');
    let body: {message?:string|string[];code?:string} = {};
    try { body = text ? JSON.parse(text) as {message?:string|string[];code?:string} : {}; } catch { body = {}; }
    const fallback = response.status >= 500
      ? 'Server API belum dapat dihubungi. Pastikan backend berjalan lalu coba lagi.'
      : 'Permintaan belum dapat diproses.';
    throw new ApiError(Array.isArray(body.message)?body.message.join(' '):body.message ?? fallback,response.status,body.code);
  }
  return response.json() as Promise<T>;
}
export function message(error: unknown): string { return error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.'; }
