import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
export class OrganizationDto { @IsString() @MinLength(2) @MaxLength(100) name!: string }
export class InvitationDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsOptional() @IsUUID() event_id?: string;
  @IsIn(['member','manager','coordinator','staff','client','vendor']) role!: string;
}
