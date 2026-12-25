export interface HealthResponse {
  status: 'ok';
}

export interface ReadinessResponse {
  status: 'ok';
  services: { supabaseAuth: 'reachable' };
}

export interface ApiErrorResponse {
  statusCode: number;
  code: string;
  message: string | string[];
  requestId: string;
  timestamp: string;
}
export * from './domain';
