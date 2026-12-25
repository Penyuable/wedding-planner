export interface Environment {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  webOrigin: string;
  supabaseUrl: string;
  supabasePublishableKey: string;
}

function httpUrl(value: string | undefined, name: string, production: boolean): string {
  if (!value) throw new Error(`${name} wajib diisi.`);
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash || (production && url.protocol !== 'https:')) {
    throw new Error(`${name} harus berupa origin HTTP${production ? 'S' : '(S)'} yang valid.`);
  }
  return url.origin;
}

export function readEnvironment(source: NodeJS.ProcessEnv): Environment {
  const nodeEnv = source.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(nodeEnv)) throw new Error('NODE_ENV tidak valid.');
  const port = Number(source.PORT ?? '3001');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT tidak valid.');
  const key = source.SUPABASE_PUBLISHABLE_KEY;
  if (!key?.startsWith('sb_publishable_') || key.length < 20) {
    throw new Error('SUPABASE_PUBLISHABLE_KEY harus menggunakan publishable key.');
  }
  return {
    nodeEnv: nodeEnv as Environment['nodeEnv'], port,
    webOrigin: httpUrl(source.WEB_ORIGIN, 'WEB_ORIGIN', nodeEnv === 'production'),
    supabaseUrl: httpUrl(source.SUPABASE_URL, 'SUPABASE_URL', nodeEnv === 'production'),
    supabasePublishableKey: key,
  };
}

export const ENVIRONMENT = Symbol('ENVIRONMENT');
