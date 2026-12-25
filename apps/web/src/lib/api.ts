import 'server-only';
import type { HealthResponse } from '@wedding/api-contracts';

export async function getApiHealth(): Promise<boolean> {
  const base = process.env.API_URL;
  if (!base) return false;
  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/api/v1/health`, {
      cache: 'no-store', signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) return false;
    const body = await response.json() as Partial<HealthResponse>;
    return body.status === 'ok';
  } catch { return false; }
}
