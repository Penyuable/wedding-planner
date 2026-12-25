import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Controller,Get,ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { dbResult } from '../src/common/database';
import { DatabaseSchemaNotReadyException } from '../src/common/database-schema.exception';
import { HttpExceptionFilter } from '../src/common/http-exception.filter';
import { PostgrestError } from '@supabase/supabase-js';

test('missing schema is actionable while unrelated database failures stay generic',()=>{
  for(const code of ['PGRST202','PGRST204','PGRST205','42703','42P01','42883']){
    assert.throws(()=>dbResult({data:null,error:new PostgrestError({code,message:'private schema details',details:'private record',hint:'private hint'})}),DatabaseSchemaNotReadyException);
  }
  assert.throws(()=>dbResult({data:null,error:new PostgrestError({code:'08006',message:'private host failure',details:'',hint:''})}),ServiceUnavailableException);
});

@Controller('errors')
class ErrorTestController {
  @Get('schema') schema(){throw new DatabaseSchemaNotReadyException();}
  @Get('upstream') upstream(){throw new ServiceUnavailableException('private upstream details');}
}
test('HTTP errors expose a stable schema-not-ready code without leaking database details',async()=>{
  const fixture=await Test.createTestingModule({controllers:[ErrorTestController]}).compile();
  const app=fixture.createNestApplication({logger:false});
  app.useGlobalFilters(new HttpExceptionFilter());await app.listen(0,'127.0.0.1');
  try{
    const base=await app.getUrl();const schema=await fetch(`${base}/errors/schema`);const body=await schema.json() as {code:string;message:string};
    assert.equal(schema.status,503);assert.equal(body.code,'DATABASE_SCHEMA_NOT_READY');assert.match(body.message,/belum diaktifkan/);
    const upstream=await fetch(`${base}/errors/upstream`);const failure=await upstream.json() as {code:string;message:string};
    assert.equal(failure.code,'HTTP_503');assert.equal(failure.message,'Layanan sementara tidak tersedia. Silakan coba lagi.');
    assert.ok(!JSON.stringify(failure).includes('private'));
  }finally{await app.close();}
});
