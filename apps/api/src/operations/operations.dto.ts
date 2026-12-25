import { PartialType } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsISO8601, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
export class TaskDto {
  @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @IsOptional() @IsIn(['todo','ongoing','review','completed','cancelled']) status?: string;
  @IsOptional() @IsIn(['low','normal','high']) priority?: string;
  @IsOptional() @IsISO8601({ strict: true }) due_at?: string | null;
  @IsOptional() @IsUUID() assignee_id?: string | null;
  @IsOptional() @IsString() @MaxLength(100) assigned_to?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
export class UpdateTaskDto extends PartialType(TaskDto) {}
export class BudgetDto {
  @IsString() @MinLength(1) @MaxLength(100) category!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000000000000) estimated!: number;
}
export class UpdateBudgetDto extends PartialType(BudgetDto) {}
export class ExpenseDto {
  @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @IsString() @MinLength(1) @MaxLength(100) category!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000000000000) amount!: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000000000000) paid_amount?: number;
  @IsOptional() @IsISO8601({ strict: true }) due_at?: string | null;
  @IsUUID() idempotency_key!: string;
}
export class UpdateExpenseDto extends PartialType(ExpenseDto) {}
export class VendorDto {
  @IsString() @MinLength(1) @MaxLength(150) name!: string;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsString() @MaxLength(250) contact?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
export class UpdateVendorDto extends PartialType(VendorDto) {}
export class GuestDto {
  @IsString() @MinLength(1) @MaxLength(150) name!: string;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsString() @MaxLength(250) contact?: string;
  @IsOptional() @IsIn(['pending','confirmed','declined']) rsvp?: string;
  @IsOptional() @IsInt() @Min(1) @Max(100) guests_count?: number;
  @IsOptional() @IsString() @MaxLength(100) table_name?: string;
}
export class UpdateGuestDto extends PartialType(GuestDto) {}
export class ChecklistDto {
  @IsUUID() task_id!: string;
  @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @IsOptional() @IsBoolean() completed?: boolean;
}
export class UpdateChecklistDto extends PartialType(ChecklistDto) {}
export class SessionDto {
  @IsString() @MinLength(1) @MaxLength(150) name!: string;
  @IsISO8601({ strict: true }) starts_at!: string;
  @IsISO8601({ strict: true }) ends_at!: string;
}
export class UpdateSessionDto extends PartialType(SessionDto) {}
export class CalendarQueryDto {
  @IsISO8601({ strict: true }) from!: string;
  @IsISO8601({ strict: true }) to!: string;
}
