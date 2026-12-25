import { PartialType } from '@nestjs/swagger';
import { IsISO8601, IsIn, IsOptional, IsString, IsTimeZone, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateEventDto {
  @IsUUID() organization_id!: string;
  @IsString() @MinLength(2) @MaxLength(150) name!: string;
  @IsOptional() @IsString() @MaxLength(50) category?: string;
  @IsISO8601({ strict: true }) starts_at!: string;
  @IsISO8601({ strict: true }) ends_at!: string;
  @IsOptional() @IsTimeZone() timezone?: string;
  @IsOptional() @IsString() @MaxLength(250) venue?: string;
  @IsOptional() @IsString() @MaxLength(1000) address?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsIn(['draft','planning','ready','ongoing','completed','cancelled','archived']) status?: string;
}
export class UpdateEventDto extends PartialType(CreateEventDto) {}
export class MemberDto {
  @IsUUID() user_id!: string;
  @IsIn(['manager','coordinator','staff','client','vendor']) role!: string;
}
