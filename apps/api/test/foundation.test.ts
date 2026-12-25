import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Controller, Get, Query } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsInt, Max, Min, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { ENVIRONMENT, readEnvironment, type Environment } from '../src/config/environment';
import { SupabaseService } from '../src/supabase/supabase.service';

const environment: Environment = {
  nodeEnv: 'test', port: 3001, webOrigin: 'http://localhost:3000',
  supabaseUrl: 'https://example.supabase.co', supabasePublishableKey: 'sb_publishable_test_only',
};

test('environment fails closed for missing config, secret keys, invalid ports and unsafe origins', () => {
  const valid = { SUPABASE_URL: environment.supabaseUrl, SUPABASE_PUBLISHABLE_KEY: environment.supabasePublishableKey, WEB_ORIGIN: environment.webOrigin };
  assert.equal(readEnvironment(valid).port, 3001);
  assert.throws(() => readEnvironment({}));
  assert.throws(() => readEnvironment({ ...valid, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_never_allowed' }));
  assert.throws(() => readEnvironment({ ...valid, PORT: '0' }));
  assert.throws(() => readEnvironment({ ...valid, PORT: '3abc' }));
  assert.throws(() => readEnvironment({ ...valid, WEB_ORIGIN: 'https://user:pass@example.com' }));
  assert.throws(() => readEnvironment({ ...valid, WEB_ORIGIN: 'https://example.com/path' }));
  assert.throws(() => readEnvironment({ ...valid, NODE_ENV: 'production' }));
});

class TestQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

@Controller('test-validation')
class ValidationTestController {
  @Get()
  get(@Query() query: TestQuery) { return { limit: query.limit }; }
}

test('API serves health/OpenAPI, enforces DTO validation, CORS, error sanitization and rate limits', async () => {
  let unavailable = false;
  const fixture = await Test.createTestingModule({ imports: [AppModule], controllers: [ValidationTestController] })
    .overrideProvider(ENVIRONMENT).useValue(environment)
    .overrideProvider(SupabaseService).useValue({ checkConnection: async () => { if (unavailable) throw new Error('private database details'); } })
    .compile();
  const app = fixture.createNestApplication({ logger: false });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  try {
    const health = await fetch(`${base}/api/v1/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(health.headers.get('x-request-id'));
    const ready = await fetch(`${base}/api/v1/health/ready`);
    assert.equal(ready.status, 200);
    unavailable = true;
    const failure = await fetch(`${base}/api/v1/health/ready`);
    assert.equal(failure.status, 500);
    const body = await failure.text();
    assert.ok(!body.includes('private database'));
    const unknown = await fetch(`${base}/missing`);
    assert.equal(unknown.status, 404);
    assert.equal((await unknown.json() as { code: string }).code, 'HTTP_404');
    const valid = await fetch(`${base}/api/v1/test-validation?limit=5`);
    assert.deepEqual(await valid.json(), { limit: 5 });
    assert.equal((await fetch(`${base}/api/v1/test-validation?limit=0`)).status, 400);
    assert.equal((await fetch(`${base}/api/v1/test-validation?extra=value`)).status, 400);
    const cors = await fetch(`${base}/api/v1/health`, { headers: { Origin: environment.webOrigin } });
    assert.equal(cors.headers.get('access-control-allow-origin'), environment.webOrigin);
    const disallowed = await fetch(`${base}/api/v1/health`, { headers: { Origin: 'https://untrusted.example' } });
    assert.notEqual(disallowed.headers.get('access-control-allow-origin'), 'https://untrusted.example');
    const docs = await fetch(`${base}/api/v1/docs-json`);
    assert.equal(docs.status, 200);
    assert.ok((await docs.json() as { paths: Record<string, unknown> }).paths['/api/v1/health']);
    let status = 200;
    for (let index = 0; index < 121; index++) status = (await fetch(`${base}/api/v1/health`)).status;
    assert.equal(status, 429);
  } finally { await app.close(); }
});

test('Supabase probe handles success, upstream failure and unexpected responses', async () => {
  const originalFetch = globalThis.fetch;
  const service = new SupabaseService(environment);
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ external: {} }), { status: 200 });
    await service.checkConnection();
    globalThis.fetch = async () => new Response('{}', { status: 401 });
    await assert.rejects(service.checkConnection(), { status: 503 });
    globalThis.fetch = async () => new Response('{}', { status: 200 });
    await assert.rejects(service.checkConnection(), { status: 503 });
    globalThis.fetch = async () => { throw new Error('Network timeout'); };
    await assert.rejects(service.checkConnection(), { status: 503 });
  } finally { globalThis.fetch = originalFetch; }
});
