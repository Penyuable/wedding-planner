import { PartialType } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class ActivityDto {
  @IsString() @MinLength(1) @MaxLength(150) title!: string;
  @IsInt() @Min(1) @Max(1440) duration_minutes!: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) priority?: number;
  @IsOptional() @IsBoolean() required?: boolean;
  @IsOptional() @IsISO8601({ strict: true }) fixed_start?: string | null;
  @IsOptional() @IsISO8601({ strict: true }) starts_at?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(240) buffer_minutes?: number;
  @IsOptional() @IsInt() @Min(0) @Max(240) transition_minutes?: number;
  @IsOptional() @IsArray() @ArrayMaxSize(100) @ArrayUnique() @IsUUID('all', { each: true }) dependencies?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @ArrayUnique() @IsString({ each: true }) @MaxLength(100, { each: true }) resources?: string[];
  @IsOptional() @IsString() @MaxLength(100) pic?: string;
  @IsOptional() @IsString() @MaxLength(100) vendor?: string;
  @IsOptional() @IsUUID() pic_user_id?: string | null;
  @IsOptional() @IsUUID() vendor_user_id?: string | null;
  @IsOptional() @IsBoolean() client_visible?: boolean;
  @IsOptional() @IsString() @MaxLength(250) location?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsInt() @Min(0) @Max(10000) sort_order?: number;
}
export class UpdateActivityDto extends PartialType(ActivityDto) {}
export class LiveActivityDto {
  @IsIn(['pending','ongoing','completed','skipped']) status!: string;
}
export class ReorderDto { @IsArray() @ArrayMaxSize(500) @ArrayUnique() @IsUUID('all', { each: true }) ids!: string[] }
export class AvailabilityDto {
  @IsString() @MinLength(1) @MaxLength(100) resource!: string;
  @IsISO8601({ strict: true }) starts_at!: string;
  @IsISO8601({ strict: true }) ends_at!: string;
}
export class GenerateDto {
  @IsOptional() @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => AvailabilityDto) availability?: AvailabilityDto[];
}
