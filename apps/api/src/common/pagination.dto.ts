import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class PaginationDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() @MaxLength(100) search = '';
  @IsOptional() @IsString() @MaxLength(30) status?: string;
  @IsOptional() @IsIn(['asc','desc']) direction: 'asc' | 'desc' = 'asc';
}
export function pageRange(query: PaginationDto): [number, number] { return [(query.page - 1) * query.limit, query.page * query.limit - 1]; }
export function escapeSearch(value: string): string { return value.replace(/[\\%_]/g, '\\$&'); }
